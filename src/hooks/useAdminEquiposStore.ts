import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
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
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!enabled) return;
    setLoading(true);
    try {
      const [eqRes, monRes] = await Promise.all([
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
      ]);
      if (eqRes.error) throw eqRes.error;
      if (monRes.error) throw monRes.error;
      setItems((eqRes.data ?? []) as AdminEquipoItem[]);
      setMonitores((monRes.data ?? []) as AdminMonitorItem[]);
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
      return;
    }

    void refresh();

    const channel = supabase
      .channel('admin-equipos-monitores-live')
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

  return {
    items,
    edificioEquipos,
    municipiosEquipos,
    monitores,
    loading,
    createAdminEquipo,
    updateAdminEquipo,
    deleteAdminEquipo,
    createAdminMonitor,
    updateAdminMonitor,
    deleteAdminMonitor,
    linkAdminMonitorToPc,
  };
}
