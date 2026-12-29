import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  Equipo,
  EquipoInput,
  HistorialCambio,
  Impresora,
  ImpresoraInput,
  TelefonoFijo,
  TelefonoFijoInput,
} from '../types/inventory';
import { computeKpis, detectAnomalies } from '../lib/inventoryLogic';
import type { ImportPreview } from '../lib/excelService';
import { supabase } from '../lib/supabase';
import { isUniqueViolationError } from '../lib/serialValidation';

export interface ToastMessage {
  id: number;
  kind: 'success' | 'error' | 'info';
  text: string;
}

export interface AmbiguousResolution {
  rowNumber: number;
  decision: 'skip' | 'create' | string; // string = matchedId
}

export function useInventoryStore(enabled: boolean) {
  const [equipos, setEquipos] = useState<Equipo[]>([]);
  const [impresoras, setImpresoras] = useState<Impresora[]>([]);
  const [telefonos, setTelefonos] = useState<TelefonoFijo[]>([]);
  const [historial, setHistorial] = useState<HistorialCambio[]>([]);
  const [loading, setLoading] = useState(false);
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const toastSeq = useRef(0);

  const pushToast = useCallback((kind: ToastMessage['kind'], text: string) => {
    const id = ++toastSeq.current;
    setToasts((prev) => [...prev, { id, kind, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const fetchHistorial = useCallback(async () => {
    const { data, error } = await supabase
      .from('historial_cambios')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(500);
    if (!error && data) {
      setHistorial(data as HistorialCambio[]);
    }
  }, []);

  const refreshAll = useCallback(async () => {
    if (!enabled) return;
    setLoading(true);
    try {
      const [eqRes, impRes, telRes, histRes] = await Promise.all([
        supabase.from('equipos').select('*').order('agrupacion').order('piso').order('created_at'),
        supabase.from('impresoras').select('*').order('piso', { ascending: false }).order('serial'),
        supabase.from('telefonos_fijos').select('*').order('modelo'),
        supabase
          .from('historial_cambios')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(500),
      ]);

      if (eqRes.error) throw eqRes.error;
      if (impRes.error) throw impRes.error;
      if (telRes.error) throw telRes.error;
      if (histRes.error) throw histRes.error;

      setEquipos((eqRes.data ?? []) as Equipo[]);
      setImpresoras((impRes.data ?? []) as Impresora[]);
      setTelefonos((telRes.data ?? []) as TelefonoFijo[]);
      setHistorial((histRes.data ?? []) as HistorialCambio[]);
    } catch (err) {
      pushToast('error', `Error cargando inventario: ${(err as Error).message}`);
    } finally {
      setLoading(false);
    }
  }, [enabled, pushToast]);

  useEffect(() => {
    if (!enabled) {
      setEquipos([]);
      setImpresoras([]);
      setTelefonos([]);
      setHistorial([]);
      return;
    }

    void refreshAll();

    const channel = supabase
      .channel('inventario-ti-live')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'equipos' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const row = payload.new as Equipo;
            setEquipos((prev) => (prev.some((e) => e.id === row.id) ? prev : [row, ...prev]));
          } else if (payload.eventType === 'UPDATE') {
            const row = payload.new as Equipo;
            setEquipos((prev) => prev.map((e) => (e.id === row.id ? row : e)));
          } else if (payload.eventType === 'DELETE') {
            const oldId = (payload.old as { id: string }).id;
            setEquipos((prev) => prev.filter((e) => e.id !== oldId));
          }
          void fetchHistorial();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'impresoras' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const row = payload.new as Impresora;
            setImpresoras((prev) => (prev.some((i) => i.id === row.id) ? prev : [row, ...prev]));
          } else if (payload.eventType === 'UPDATE') {
            const row = payload.new as Impresora;
            setImpresoras((prev) => prev.map((i) => (i.id === row.id ? row : i)));
          } else if (payload.eventType === 'DELETE') {
            const oldId = (payload.old as { id: string }).id;
            setImpresoras((prev) => prev.filter((i) => i.id !== oldId));
          }
          void fetchHistorial();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'telefonos_fijos' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const row = payload.new as TelefonoFijo;
            setTelefonos((prev) => (prev.some((t) => t.id === row.id) ? prev : [...prev, row]));
          } else if (payload.eventType === 'UPDATE') {
            const row = payload.new as TelefonoFijo;
            setTelefonos((prev) => prev.map((t) => (t.id === row.id ? row : t)));
          } else if (payload.eventType === 'DELETE') {
            const oldId = (payload.old as { id: string }).id;
            setTelefonos((prev) => prev.filter((t) => t.id !== oldId));
          }
          void fetchHistorial();
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'historial_cambios' },
        (payload) => {
          const row = payload.new as HistorialCambio;
          setHistorial((prev) =>
            prev.some((h) => h.id === row.id) ? prev : [row, ...prev].slice(0, 500)
          );
        }
      )
      .subscribe((status) => {
        setRealtimeConnected(status === 'SUBSCRIBED');
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [enabled, refreshAll, fetchHistorial]);

  const anomalies = useMemo(() => detectAnomalies(equipos), [equipos]);
  const kpis = useMemo(() => computeKpis(equipos, anomalies), [equipos, anomalies]);

  const createEquipo = useCallback(
    async (input: Partial<EquipoInput>) => {
      const { data, error } = await supabase
        .from('equipos')
        .insert(input)
        .select('*')
        .single();
      if (error) {
        pushToast('error', `No se pudo crear el equipo: ${error.message}`);
        return null;
      }
      const created = data as Equipo;
      setEquipos((prev) => (prev.some((e) => e.id === created.id) ? prev : [created, ...prev]));
      pushToast('success', `Equipo ${created.serial_cpu ?? created.serial_monitor ?? ''} agregado.`);
      void fetchHistorial();
      return created;
    },
    [pushToast, fetchHistorial]
  );

  const updateEquipo = useCallback(
    async (id: string, patch: Partial<Equipo>, successMsg?: string) => {
      const { data, error } = await supabase
        .from('equipos')
        .update(patch)
        .eq('id', id)
        .select('*')
        .single();
      if (error) {
        pushToast('error', `No se pudo actualizar: ${error.message}`);
        return null;
      }
      const updated = data as Equipo;
      setEquipos((prev) => prev.map((e) => (e.id === id ? updated : e)));
      pushToast('success', successMsg ?? 'Equipo actualizado.');
      void fetchHistorial();
      return updated;
    },
    [pushToast, fetchHistorial]
  );

  const deleteEquipo = useCallback(
    async (id: string) => {
      const { error } = await supabase.from('equipos').delete().eq('id', id);
      if (error) {
        pushToast('error', `No se pudo eliminar: ${error.message}`);
        return false;
      }
      setEquipos((prev) => prev.filter((e) => e.id !== id));
      pushToast('info', 'Equipo eliminado.');
      void fetchHistorial();
      return true;
    },
    [pushToast, fetchHistorial]
  );

  const bulkUpdateEquipos = useCallback(
    async (ids: string[], patch: Partial<Equipo>) => {
      if (ids.length === 0) return false;
      const { data, error } = await supabase
        .from('equipos')
        .update(patch)
        .in('id', ids)
        .select('*');
      if (error) {
        pushToast('error', `Error en actualización masiva: ${error.message}`);
        return false;
      }
      const updatedMap = new Map(((data ?? []) as Equipo[]).map((r) => [r.id, r]));
      setEquipos((prev) => prev.map((e) => updatedMap.get(e.id) ?? e));
      pushToast('success', `${ids.length} equipos actualizados.`);
      void fetchHistorial();
      return true;
    },
    [pushToast, fetchHistorial]
  );

  const createImpresora = useCallback(
    async (input: ImpresoraInput) => {
      const { data, error } = await supabase
        .from('impresoras')
        .insert(input)
        .select('*')
        .single();
      if (error) {
        pushToast(
          'error',
          isUniqueViolationError(error)
            ? `El serial ${input.serial} ya existe en Impresoras.`
            : `No se pudo crear la impresora: ${error.message}`
        );
        return null;
      }
      const created = data as Impresora;
      setImpresoras((prev) => (prev.some((i) => i.id === created.id) ? prev : [created, ...prev]));
      pushToast('success', `Impresora ${created.serial} agregada.`);
      void fetchHistorial();
      return created;
    },
    [pushToast, fetchHistorial]
  );

  const updateImpresora = useCallback(
    async (id: string, patch: Partial<ImpresoraInput>) => {
      const { data, error } = await supabase
        .from('impresoras')
        .update(patch)
        .eq('id', id)
        .select('*')
        .single();
      if (error) {
        pushToast(
          'error',
          isUniqueViolationError(error)
            ? `El serial ${patch.serial ?? ''} ya existe en Impresoras.`
            : `No se pudo actualizar impresora: ${error.message}`
        );
        return null;
      }
      const updated = data as Impresora;
      setImpresoras((prev) => prev.map((i) => (i.id === id ? updated : i)));
      pushToast('success', 'Impresora actualizada.');
      void fetchHistorial();
      return updated;
    },
    [pushToast, fetchHistorial]
  );

  const deleteImpresora = useCallback(
    async (id: string) => {
      const { error } = await supabase.from('impresoras').delete().eq('id', id);
      if (error) {
        pushToast('error', `No se pudo eliminar impresora: ${error.message}`);
        return false;
      }
      setImpresoras((prev) => prev.filter((i) => i.id !== id));
      pushToast('info', 'Impresora eliminada.');
      void fetchHistorial();
      return true;
    },
    [pushToast, fetchHistorial]
  );

  const createTelefono = useCallback(
    async (input: TelefonoFijoInput) => {
      const { data, error } = await supabase
        .from('telefonos_fijos')
        .insert(input)
        .select('*')
        .single();
      if (error) {
        pushToast('error', `No se pudo agregar modelo: ${error.message}`);
        return null;
      }
      const created = data as TelefonoFijo;
      setTelefonos((prev) => (prev.some((t) => t.id === created.id) ? prev : [...prev, created]));
      pushToast('success', `Teléfono ${created.modelo} agregado.`);
      void fetchHistorial();
      return created;
    },
    [pushToast, fetchHistorial]
  );

  const updateTelefono = useCallback(
    async (id: string, patch: Partial<TelefonoFijoInput>) => {
      const { data, error } = await supabase
        .from('telefonos_fijos')
        .update(patch)
        .eq('id', id)
        .select('*')
        .single();
      if (error) {
        pushToast('error', `No se pudo actualizar teléfono: ${error.message}`);
        return null;
      }
      const updated = data as TelefonoFijo;
      setTelefonos((prev) => prev.map((t) => (t.id === id ? updated : t)));
      void fetchHistorial();
      return updated;
    },
    [pushToast, fetchHistorial]
  );

  const adjustTelefonoStock = useCallback(
    async (tel: TelefonoFijo, delta: number) => {
      const next = Math.max(0, tel.cantidad + delta);
      if (next === tel.cantidad) return;
      const updated = await updateTelefono(tel.id, { cantidad: next });
      if (updated) {
        pushToast('success', `Stock modelo ${tel.modelo}: ${next}`);
      }
    },
    [updateTelefono, pushToast]
  );

  const deleteTelefono = useCallback(
    async (id: string) => {
      const { error } = await supabase.from('telefonos_fijos').delete().eq('id', id);
      if (error) {
        pushToast('error', `No se pudo eliminar teléfono: ${error.message}`);
        return false;
      }
      setTelefonos((prev) => prev.filter((t) => t.id !== id));
      pushToast('info', 'Modelo de teléfono eliminado.');
      void fetchHistorial();
      return true;
    },
    [pushToast, fetchHistorial]
  );

  const applyImport = useCallback(
    async (preview: ImportPreview, resolutions: Record<string, string>) => {
      let created = 0;
      let updated = 0;
      let errors = 0;

      for (const row of preview.equipos) {
        const key = `${row.sheetName}:${row.rowNumber}`;
        if (row.action === 'skip') continue;
        if (row.action === 'ambiguous') {
          const decision = resolutions[key] ?? 'skip';
          if (decision === 'skip') continue;
          if (decision === 'create') {
            const { error } = await supabase.from('equipos').insert({
              sede: row.defaultSede,
              agrupacion: 'BARRANQUILLA REGIONAL',
              tipo: row.inferredTipo,
              estado: row.defaultSede === 'solo_averia' ? 'averiado' : 'pendiente',
              es_averia: row.defaultSede === 'solo_averia',
              ...row.payload,
            });
            if (error) errors += 1;
            else created += 1;
          } else {
            const { error } = await supabase.from('equipos').update(row.payload).eq('id', decision);
            if (error) errors += 1;
            else updated += 1;
          }
        } else if (row.action === 'update' && row.matchedId) {
          const { error } = await supabase
            .from('equipos')
            .update(row.payload)
            .eq('id', row.matchedId);
          if (error) errors += 1;
          else updated += 1;
        } else if (row.action === 'create') {
          const { error } = await supabase.from('equipos').insert(row.payload);
          if (error) errors += 1;
          else created += 1;
        }
      }

      for (const row of preview.impresoras) {
        if (row.action === 'update' && row.matchedId) {
          const { error } = await supabase
            .from('impresoras')
            .update(row.payload)
            .eq('id', row.matchedId);
          if (error) errors += 1;
          else updated += 1;
        } else if (row.action === 'create') {
          const { error } = await supabase.from('impresoras').insert(row.payload);
          if (error) errors += 1;
          else created += 1;
        }
      }

      for (const row of preview.telefonos) {
        if (row.action === 'update' && row.matchedId) {
          const { error } = await supabase
            .from('telefonos_fijos')
            .update(row.payload)
            .eq('id', row.matchedId);
          if (error) errors += 1;
          else updated += 1;
        } else if (row.action === 'create') {
          const { error } = await supabase.from('telefonos_fijos').insert(row.payload);
          if (error) errors += 1;
          else created += 1;
        }
      }

      await refreshAll();
      if (errors > 0) {
        pushToast(
          'error',
          `Importación completada con avisos: ${created} creados, ${updated} actualizados, ${errors} errores.`
        );
      } else {
        pushToast('success', `Importación lista: ${created} creados, ${updated} actualizados.`);
      }
      return { created, updated, errors };
    },
    [refreshAll, pushToast]
  );

  return {
    equipos,
    impresoras,
    telefonos,
    historial,
    anomalies,
    kpis,
    loading,
    realtimeConnected,
    toasts,
    pushToast,
    dismissToast,
    refreshAll,
    fetchHistorial,
    createEquipo,
    updateEquipo,
    deleteEquipo,
    bulkUpdateEquipos,
    createImpresora,
    updateImpresora,
    deleteImpresora,
    createTelefono,
    updateTelefono,
    adjustTelefonoStock,
    deleteTelefono,
    applyImport,
  };
}
