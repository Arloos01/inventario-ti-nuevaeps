import { useCallback, useEffect, useState } from 'react';
import type {
  CasoExterno,
  CasoExternoInput,
  CasoSoporte,
  CasoSoporteInput,
} from '../types/inventory';
import { supabase } from '../lib/supabase';

export function useCasosStore(
  enabled: boolean,
  pushToast: (kind: 'success' | 'error' | 'info', text: string) => void
) {
  const [casos, setCasos] = useState<CasoSoporte[]>([]);
  const [casosExternos, setCasosExternos] = useState<CasoExterno[]>([]);
  const [loading, setLoading] = useState(false);

  const refreshCasos = useCallback(async () => {
    if (!enabled) return;
    setLoading(true);
    try {
      const [cRes, extRes] = await Promise.all([
        supabase
          .from('casos_soporte')
          .select('*')
          .order('created_at', { ascending: false })
          .order('orden', { ascending: false }),
        supabase
          .from('casos_externos')
          .select('*')
          .order('orden', { ascending: true })
          .order('created_at', { ascending: false }),
      ]);
      if (cRes.error) throw cRes.error;
      if (extRes.error) throw extRes.error;
      setCasos((cRes.data ?? []) as CasoSoporte[]);
      setCasosExternos((extRes.data ?? []) as CasoExterno[]);
    } catch (err) {
      pushToast('error', `Error cargando casos: ${(err as Error).message}`);
    } finally {
      setLoading(false);
    }
  }, [enabled, pushToast]);

  useEffect(() => {
    if (!enabled) {
      setCasos([]);
      setCasosExternos([]);
      return;
    }

    void refreshCasos();

    const channel = supabase
      .channel('casos-ti-live')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'casos_soporte' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const row = payload.new as CasoSoporte;
            setCasos((prev) => (prev.some((c) => c.id === row.id) ? prev : [row, ...prev]));
          } else if (payload.eventType === 'UPDATE') {
            const row = payload.new as CasoSoporte;
            setCasos((prev) => prev.map((c) => (c.id === row.id ? row : c)));
          } else if (payload.eventType === 'DELETE') {
            const oldId = (payload.old as { id: string }).id;
            setCasos((prev) => prev.filter((c) => c.id !== oldId));
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'casos_externos' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const row = payload.new as CasoExterno;
            setCasosExternos((prev) => (prev.some((c) => c.id === row.id) ? prev : [row, ...prev]));
          } else if (payload.eventType === 'UPDATE') {
            const row = payload.new as CasoExterno;
            setCasosExternos((prev) => prev.map((c) => (c.id === row.id ? row : c)));
          } else if (payload.eventType === 'DELETE') {
            const oldId = (payload.old as { id: string }).id;
            setCasosExternos((prev) => prev.filter((c) => c.id !== oldId));
          }
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [enabled, refreshCasos]);

  const createCaso = useCallback(
    async (input: CasoSoporteInput) => {
      const nextOrden = casos.reduce((max, c) => Math.max(max, c.orden), 0) + 1;
      const { data, error } = await supabase
        .from('casos_soporte')
        .insert({ ...input, orden: nextOrden })
        .select('*')
        .single();
      if (error) {
        pushToast('error', `No se pudo crear el caso: ${error.message}`);
        return null;
      }
      const created = data as CasoSoporte;
      setCasos((prev) => (prev.some((c) => c.id === created.id) ? prev : [created, ...prev]));
      pushToast('success', `Caso ${created.numero_caso} agregado.`);
      return created;
    },
    [casos, pushToast]
  );

  const updateCaso = useCallback(
    async (id: string, patch: Partial<CasoSoporteInput>, successMsg?: string) => {
      const { data, error } = await supabase
        .from('casos_soporte')
        .update(patch)
        .eq('id', id)
        .select('*')
        .single();
      if (error) {
        pushToast('error', `No se pudo actualizar el caso: ${error.message}`);
        return null;
      }
      const updated = data as CasoSoporte;
      setCasos((prev) => prev.map((c) => (c.id === id ? updated : c)));
      pushToast('success', successMsg ?? `Caso ${updated.numero_caso} actualizado.`);
      return updated;
    },
    [pushToast]
  );

  const deleteCaso = useCallback(
    async (id: string) => {
      const { error } = await supabase.from('casos_soporte').delete().eq('id', id);
      if (error) {
        pushToast('error', `No se pudo eliminar el caso: ${error.message}`);
        return false;
      }
      setCasos((prev) => prev.filter((c) => c.id !== id));
      pushToast('info', 'Caso eliminado.');
      return true;
    },
    [pushToast]
  );

  const createCasoExterno = useCallback(
    async (input: CasoExternoInput) => {
      const nextOrden = casosExternos.reduce((max, c) => Math.max(max, c.orden), 0) + 1;
      const { data, error } = await supabase
        .from('casos_externos')
        .insert({ ...input, orden: nextOrden })
        .select('*')
        .single();
      if (error) {
        pushToast('error', `No se pudo crear el registro: ${error.message}`);
        return null;
      }
      const created = data as CasoExterno;
      setCasosExternos((prev) => (prev.some((c) => c.id === created.id) ? prev : [created, ...prev]));
      pushToast('success', `Caso ${created.caso} agregado.`);
      return created;
    },
    [casosExternos, pushToast]
  );

  const updateCasoExterno = useCallback(
    async (id: string, patch: Partial<CasoExternoInput>, successMsg?: string) => {
      const { data, error } = await supabase
        .from('casos_externos')
        .update(patch)
        .eq('id', id)
        .select('*')
        .single();
      if (error) {
        pushToast('error', `No se pudo actualizar: ${error.message}`);
        return null;
      }
      const updated = data as CasoExterno;
      setCasosExternos((prev) => prev.map((c) => (c.id === id ? updated : c)));
      pushToast('success', successMsg ?? `Caso ${updated.caso} actualizado.`);
      return updated;
    },
    [pushToast]
  );

  const deleteCasoExterno = useCallback(
    async (id: string) => {
      const { error } = await supabase.from('casos_externos').delete().eq('id', id);
      if (error) {
        pushToast('error', `No se pudo eliminar: ${error.message}`);
        return false;
      }
      setCasosExternos((prev) => prev.filter((c) => c.id !== id));
      pushToast('info', 'Registro eliminado.');
      return true;
    },
    [pushToast]
  );

  return {
    casos,
    casosExternos,
    loading,
    refreshCasos,
    createCaso,
    updateCaso,
    deleteCaso,
    createCasoExterno,
    updateCasoExterno,
    deleteCasoExterno,
  };
}
