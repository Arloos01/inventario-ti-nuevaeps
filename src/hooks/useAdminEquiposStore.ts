import { useCallback, useEffect, useMemo, useState } from 'react';
import type { AdminEquipoInput, AdminEquipoItem } from '../types/inventory';
import { supabase } from '../lib/supabase';

export function useAdminEquiposStore(
  enabled: boolean,
  pushToast: (kind: 'success' | 'error' | 'info', text: string) => void
) {
  const [items, setItems] = useState<AdminEquipoItem[]>([]);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!enabled) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('admin_equipos')
        .select('*')
        .order('orden', { ascending: true })
        .order('created_at', { ascending: true });
      if (error) throw error;
      setItems((data ?? []) as AdminEquipoItem[]);
    } catch (err) {
      pushToast('error', `Error cargando administrativo: ${(err as Error).message}`);
    } finally {
      setLoading(false);
    }
  }, [enabled, pushToast]);

  useEffect(() => {
    if (!enabled) {
      setItems([]);
      return;
    }

    void refresh();

    const channel = supabase
      .channel('admin-equipos-live')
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
      pushToast('info', 'Registro eliminado.');
      return true;
    },
    [pushToast]
  );

  return {
    items,
    edificioEquipos,
    municipiosEquipos,
    loading,
    createAdminEquipo,
    updateAdminEquipo,
    deleteAdminEquipo,
  };
}
