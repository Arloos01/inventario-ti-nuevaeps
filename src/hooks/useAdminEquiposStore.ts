import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  AdminCargadorInput,
  AdminCargadorItem,
  AdminEquipoInput,
  AdminEquipoItem,
  AdminMonitorInput,
  AdminMonitorItem,
} from '../types/inventory';
import { supabase } from '../lib/supabase';
import { isUniqueViolationError } from '../lib/serialValidation';

export function useAdminEquiposStore(
  enabled: boolean,
  pushToast: (kind: 'success' | 'error' | 'info', text: string) => void
) {
  const [items, setItems] = useState<AdminEquipoItem[]>([]);
  const [monitores, setMonitores] = useState<AdminMonitorItem[]>([]);
  const [cargadores, setCargadores] = useState<AdminCargadorItem[]>([]);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!enabled) return;
    setLoading(true);
    try {
      const [eqRes, monRes, carRes] = await Promise.all([
        supabase
          .from('admin_equipos')
          .select('*')
          .order('orden', { ascending: true })
          .order('created_at', { ascending: true }),
        supabase
          .from('admin_monitores')
          .select('*')
          .order('orden', { ascending: true })
          .order('created_at', { ascending: true }),
        supabase
          .from('admin_cargadores')
          .select('*')
          .order('orden', { ascending: true })
          .order('created_at', { ascending: true }),
      ]);
      if (eqRes.error) throw eqRes.error;
      if (monRes.error) throw monRes.error;
      if (carRes.error) throw carRes.error;
      setItems((eqRes.data ?? []) as AdminEquipoItem[]);
      setMonitores((monRes.data ?? []) as AdminMonitorItem[]);
      setCargadores((carRes.data ?? []) as AdminCargadorItem[]);
    } catch (err) {
      pushToast('error', `Error cargando administrativo: ${(err as Error).message}`);
    } finally {
      setLoading(false);
    }
  }, [enabled, pushToast]);

  useEffect(() => {
    if (!enabled) {
      setItems([]);
      setMonitores([]);
      setCargadores([]);
      return;
    }

    void refresh();

    const channel = supabase
      .channel('admin-equipos-monitores-cargadores-live')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'admin_equipos' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const row = payload.new as AdminEquipoItem;
            setItems((prev) => (prev.some((i) => i.id === row.id) ? prev : [...prev, row]));
          } else if (payload.eventType === 'UPDATE') {
            const row = payload.new as AdminEquipoItem;
            setItems((prev) => prev.map((i) => (i.id === row.id ? row : i)));
          } else if (payload.eventType === 'DELETE') {
            const oldId = (payload.old as { id: string }).id;
            setItems((prev) => prev.filter((i) => i.id !== oldId));
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'admin_monitores' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const row = payload.new as AdminMonitorItem;
            setMonitores((prev) => (prev.some((m) => m.id === row.id) ? prev : [...prev, row]));
          } else if (payload.eventType === 'UPDATE') {
            const row = payload.new as AdminMonitorItem;
            setMonitores((prev) => prev.map((m) => (m.id === row.id ? row : m)));
          } else if (payload.eventType === 'DELETE') {
            const oldId = (payload.old as { id: string }).id;
            setMonitores((prev) => prev.filter((m) => m.id !== oldId));
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'admin_cargadores' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const row = payload.new as AdminCargadorItem;
            setCargadores((prev) => (prev.some((c) => c.id === row.id) ? prev : [...prev, row]));
          } else if (payload.eventType === 'UPDATE') {
            const row = payload.new as AdminCargadorItem;
            setCargadores((prev) => prev.map((c) => (c.id === row.id ? row : c)));
          } else if (payload.eventType === 'DELETE') {
            const oldId = (payload.old as { id: string }).id;
            setCargadores((prev) => prev.filter((c) => c.id !== oldId));
          }
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [enabled, refresh]);

  const edificioEquipos = useMemo(
    () => items.filter((i) => i.sede === 'edificio_administrativo'),
    [items]
  );

  const municipiosEquipos = useMemo(
    () => items.filter((i) => i.sede === 'municipios_atlantico'),
    [items]
  );

  const createAdminEquipo = useCallback(
    async (input: AdminEquipoInput) => {
      const sameSede = items.filter((i) => i.sede === input.sede);
      const nextOrden =
        sameSede.reduce((max, r) => (r.orden > max ? r.orden : max), 0) + 1;

      const { data, error } = await supabase
        .from('admin_equipos')
        .insert({ ...input, orden: nextOrden })
        .select('*')
        .single();
      if (error) {
        pushToast('error', `No se pudo agregar el registro: ${error.message}`);
        return null;
      }
      const created = data as AdminEquipoItem;
      setItems((prev) => (prev.some((i) => i.id === created.id) ? prev : [...prev, created]));
      pushToast(
        'success',
        `Equipo ${created.serial_cpu ?? created.serial_monitor ?? created.responsable ?? ''} agregado.`
      );
      return created;
    },
    [items, pushToast]
  );

  const updateAdminEquipo = useCallback(
    async (id: string, patch: Partial<AdminEquipoInput>, msg?: string) => {
      const { data, error } = await supabase
        .from('admin_equipos')
        .update(patch)
        .eq('id', id)
        .select('*')
        .single();
      if (error) {
        pushToast('error', `No se pudo actualizar el registro: ${error.message}`);
        return null;
      }
      const updated = data as AdminEquipoItem;
      setItems((prev) => prev.map((i) => (i.id === id ? updated : i)));
      pushToast('success', msg ?? 'Registro actualizado.');
      return updated;
    },
    [pushToast]
  );

  const deleteAdminEquipo = useCallback(
    async (id: string) => {
      const { error } = await supabase.from('admin_equipos').delete().eq('id', id);
      if (error) {
        pushToast('error', `No se pudo eliminar el registro: ${error.message}`);
        return false;
      }
      setItems((prev) => prev.filter((i) => i.id !== id));
      setMonitores((prev) => prev.map((m) => (m.pc_id === id ? { ...m, pc_id: null } : m)));
      setCargadores((prev) => prev.map((c) => (c.pc_id === id ? { ...c, pc_id: null } : c)));
      pushToast('info', 'Registro eliminado.');
      return true;
    },
    [pushToast]
  );

  const createAdminMonitor = useCallback(
    async (input: AdminMonitorInput) => {
      const nextOrden = monitores.reduce((max, r) => (r.orden > max ? r.orden : max), 0) + 1;
      const { data, error } = await supabase
        .from('admin_monitores')
        .insert({ ...input, orden: nextOrden })
        .select('*')
        .single();
      if (error) {
        pushToast(
          'error',
          isUniqueViolationError(error)
            ? `El serial ${input.serial} ya existe en Monitores (Administrativo).`
            : `No se pudo agregar monitor: ${error.message}`
        );
        return null;
      }
      const created = data as AdminMonitorItem;
      setMonitores((prev) => (prev.some((m) => m.id === created.id) ? prev : [...prev, created]));
      pushToast('success', `Monitor ${created.serial} agregado.`);
      return created;
    },
    [monitores, pushToast]
  );

  const updateAdminMonitor = useCallback(
    async (id: string, patch: Partial<AdminMonitorInput>, msg?: string) => {
      const { data, error } = await supabase
        .from('admin_monitores')
        .update(patch)
        .eq('id', id)
        .select('*')
        .single();
      if (error) {
        pushToast(
          'error',
          isUniqueViolationError(error)
            ? `El serial ${patch.serial ?? ''} ya existe en Monitores (Administrativo).`
            : `No se pudo actualizar monitor: ${error.message}`
        );
        return null;
      }
      const updated = data as AdminMonitorItem;
      setMonitores((prev) => prev.map((m) => (m.id === id ? updated : m)));
      pushToast('success', msg ?? `Monitor ${updated.serial} actualizado.`);
      return updated;
    },
    [pushToast]
  );

  const deleteAdminMonitor = useCallback(
    async (id: string) => {
      const { error } = await supabase.from('admin_monitores').delete().eq('id', id);
      if (error) {
        pushToast('error', `No se pudo eliminar monitor: ${error.message}`);
        return false;
      }
      setMonitores((prev) => prev.filter((m) => m.id !== id));
      pushToast('info', 'Monitor eliminado.');
      return true;
    },
    [pushToast]
  );

  const linkAdminMonitorToPc = useCallback(
    async (monitorId: string, pcId: string | null) => {
      const { data, error } = await supabase
        .from('admin_monitores')
        .update({ pc_id: pcId })
        .eq('id', monitorId)
        .select('*')
        .single();
      if (error) {
        pushToast('error', `No se pudo actualizar la relación: ${error.message}`);
        return false;
      }
      const updated = data as AdminMonitorItem;
      setMonitores((prev) => prev.map((m) => (m.id === monitorId ? updated : m)));
      pushToast('success', pcId ? 'Monitor y PC relacionados.' : 'Relación eliminada.');
      return true;
    },
    [pushToast]
  );

  const createAdminCargador = useCallback(
    async (input: AdminCargadorInput) => {
      const nextOrden = cargadores.reduce((max, r) => (r.orden > max ? r.orden : max), 0) + 1;
      const { data, error } = await supabase
        .from('admin_cargadores')
        .insert({ ...input, orden: nextOrden })
        .select('*')
        .single();
      if (error) {
        pushToast(
          'error',
          isUniqueViolationError(error)
            ? `El serial ${input.serial} ya existe en Cargadores (Administrativo).`
            : `No se pudo agregar cargador: ${error.message}`
        );
        return null;
      }
      const created = data as AdminCargadorItem;
      setCargadores((prev) => (prev.some((c) => c.id === created.id) ? prev : [...prev, created]));
      if (created.pc_id) {
        const { data: updPc } = await supabase
          .from('admin_equipos')
          .update({ serial_cargador: 'SI TIENE' })
          .eq('id', created.pc_id)
          .select('*')
          .single();
        if (updPc) {
          setItems((prev) =>
            prev.map((p) => (p.id === created.pc_id ? (updPc as AdminEquipoItem) : p))
          );
        }
      }
      pushToast('success', `Cargador ${created.serial} agregado.`);
      return created;
    },
    [cargadores, pushToast]
  );

  const updateAdminCargador = useCallback(
    async (id: string, patch: Partial<AdminCargadorInput>, msg?: string) => {
      const { data, error } = await supabase
        .from('admin_cargadores')
        .update(patch)
        .eq('id', id)
        .select('*')
        .single();
      if (error) {
        pushToast(
          'error',
          isUniqueViolationError(error)
            ? `El serial ${patch.serial ?? ''} ya existe en Cargadores (Administrativo).`
            : `No se pudo actualizar cargador: ${error.message}`
        );
        return null;
      }
      const updated = data as AdminCargadorItem;
      setCargadores((prev) => prev.map((c) => (c.id === id ? updated : c)));
      pushToast('success', msg ?? `Cargador ${updated.serial} actualizado.`);
      return updated;
    },
    [pushToast]
  );

  const deleteAdminCargador = useCallback(
    async (id: string) => {
      const { error } = await supabase.from('admin_cargadores').delete().eq('id', id);
      if (error) {
        pushToast('error', `No se pudo eliminar cargador: ${error.message}`);
        return false;
      }
      setCargadores((prev) => prev.filter((c) => c.id !== id));
      pushToast('info', 'Cargador eliminado.');
      return true;
    },
    [pushToast]
  );

  const linkAdminCargadorToPc = useCallback(
    async (cargadorId: string, pcId: string | null) => {
      const { data, error } = await supabase
        .from('admin_cargadores')
        .update({ pc_id: pcId })
        .eq('id', cargadorId)
        .select('*')
        .single();
      if (error) {
        pushToast('error', `No se pudo actualizar la relación: ${error.message}`);
        return false;
      }
      const updated = data as AdminCargadorItem;
      setCargadores((prev) => prev.map((c) => (c.id === cargadorId ? updated : c)));
      if (pcId) {
        const { data: updPc } = await supabase
          .from('admin_equipos')
          .update({ serial_cargador: 'SI TIENE' })
          .eq('id', pcId)
          .select('*')
          .single();
        if (updPc) {
          setItems((prev) => prev.map((p) => (p.id === pcId ? (updPc as AdminEquipoItem) : p)));
        }
      }
      pushToast('success', pcId ? 'Cargador y PC relacionados.' : 'Relación eliminada.');
      return true;
    },
    [pushToast]
  );

  return {
    items,
    edificioEquipos,
    municipiosEquipos,
    monitores,
    cargadores,
    loading,
    createAdminEquipo,
    updateAdminEquipo,
    deleteAdminEquipo,
    createAdminMonitor,
    updateAdminMonitor,
    deleteAdminMonitor,
    linkAdminMonitorToPc,
    createAdminCargador,
    updateAdminCargador,
    deleteAdminCargador,
    linkAdminCargadorToPc,
  };
}
