import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  CargadorInput,
  CargadorItem,
  ComponenteGrupoRow,
  ComponenteRef,
  MonitorInput,
  MonitorItem,
  PcAveriaInput,
  PcAveriaItem,
  PerifericoAveriaInput,
  PerifericoAveriaItem,
  TipoComponenteRelacion,
} from '../types/inventory';
import { supabase } from '../lib/supabase';
import { normalizeEstadoCondicion } from '../lib/condicionLogic';
import { isUniqueViolationError } from '../lib/serialValidation';

export function useMonitoresAveriaStore(
  enabled: boolean,
  pushToast: (kind: 'success' | 'error' | 'info', text: string) => void
) {
  const [monitores, setMonitores] = useState<MonitorItem[]>([]);
  const [pcsAveria, setPcsAveria] = useState<PcAveriaItem[]>([]);
  const [perifericos, setPerifericos] = useState<PerifericoAveriaItem[]>([]);
  const [cargadores, setCargadores] = useState<CargadorItem[]>([]);
  const [grupos, setGrupos] = useState<ComponenteGrupoRow[]>([]);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!enabled) return;
    setLoading(true);
    try {
      const [mRes, pRes, perRes, carRes, gRes] = await Promise.all([
        supabase.from('monitores').select('*').order('created_at', { ascending: false }),
        supabase.from('pc_averia').select('*').order('created_at', { ascending: false }),
        supabase.from('perifericos_averia').select('*').order('created_at', { ascending: false }),
        supabase.from('cargadores_averia').select('*').order('created_at', { ascending: false }),
        supabase.from('componente_grupos').select('*'),
      ]);
      if (mRes.error) throw mRes.error;
      if (pRes.error) throw pRes.error;
      if (perRes.error) throw perRes.error;
      if (carRes.error) throw carRes.error;
      if (gRes.error) throw gRes.error;
      setMonitores((mRes.data ?? []) as MonitorItem[]);
      setPcsAveria((pRes.data ?? []) as PcAveriaItem[]);
      setPerifericos((perRes.data ?? []) as PerifericoAveriaItem[]);
      setCargadores((carRes.data ?? []) as CargadorItem[]);
      setGrupos((gRes.data ?? []) as ComponenteGrupoRow[]);
    } catch (err) {
      pushToast('error', `Error cargando datos: ${(err as Error).message}`);
    } finally {
      setLoading(false);
    }
  }, [enabled, pushToast]);

  const refreshGrupos = useCallback(async () => {
    const { data, error } = await supabase.from('componente_grupos').select('*');
    if (!error && data) {
      setGrupos(data as ComponenteGrupoRow[]);
    }
  }, []);

  useEffect(() => {
    if (!enabled) {
      setMonitores([]);
      setPcsAveria([]);
      setPerifericos([]);
      setCargadores([]);
      setGrupos([]);
      return;
    }

    void refresh();

    const channel = supabase
      .channel('monitores-pc-perifericos-live')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'monitores' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const row = payload.new as MonitorItem;
            setMonitores((prev) => (prev.some((m) => m.id === row.id) ? prev : [row, ...prev]));
          } else if (payload.eventType === 'UPDATE') {
            const row = payload.new as MonitorItem;
            setMonitores((prev) => prev.map((m) => (m.id === row.id ? row : m)));
          } else if (payload.eventType === 'DELETE') {
            const oldId = (payload.old as { id: string }).id;
            setMonitores((prev) => prev.filter((m) => m.id !== oldId));
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'pc_averia' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const row = payload.new as PcAveriaItem;
            setPcsAveria((prev) => (prev.some((p) => p.id === row.id) ? prev : [row, ...prev]));
          } else if (payload.eventType === 'UPDATE') {
            const row = payload.new as PcAveriaItem;
            setPcsAveria((prev) => prev.map((p) => (p.id === row.id ? row : p)));
          } else if (payload.eventType === 'DELETE') {
            const oldId = (payload.old as { id: string }).id;
            setPcsAveria((prev) => prev.filter((p) => p.id !== oldId));
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'perifericos_averia' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const row = payload.new as PerifericoAveriaItem;
            setPerifericos((prev) => (prev.some((p) => p.id === row.id) ? prev : [row, ...prev]));
          } else if (payload.eventType === 'UPDATE') {
            const row = payload.new as PerifericoAveriaItem;
            setPerifericos((prev) => prev.map((p) => (p.id === row.id ? row : p)));
          } else if (payload.eventType === 'DELETE') {
            const oldId = (payload.old as { id: string }).id;
            setPerifericos((prev) => prev.filter((p) => p.id !== oldId));
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'cargadores_averia' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const row = payload.new as CargadorItem;
            setCargadores((prev) => (prev.some((c) => c.id === row.id) ? prev : [row, ...prev]));
          } else if (payload.eventType === 'UPDATE') {
            const row = payload.new as CargadorItem;
            setCargadores((prev) => prev.map((c) => (c.id === row.id ? row : c)));
          } else if (payload.eventType === 'DELETE') {
            const oldId = (payload.old as { id: string }).id;
            setCargadores((prev) => prev.filter((c) => c.id !== oldId));
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'componente_grupos' },
        () => {
          void refreshGrupos();
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [enabled, refresh, refreshGrupos]);

  // Build unified catalog of all linkable components
  const allComponents = useMemo<ComponenteRef[]>(() => {
    const list: ComponenteRef[] = [];
    for (const p of pcsAveria) {
      list.push({
        tipo: 'pc',
        id: p.id,
        etiquetaTipo: 'PC',
        serial: p.serial_pc,
        detalle:
          [p.identificacion ? `#${p.identificacion}` : null, p.marca_modelo, p.responsable]
            .filter(Boolean)
            .join(' · ') || null,
        estado: normalizeEstadoCondicion(p.estado),
        detalleEstado: p.detalle_estado ?? null,
      });
    }
    for (const m of monitores) {
      list.push({
        tipo: 'monitor',
        id: m.id,
        etiquetaTipo: 'Monitor',
        serial: m.serial,
        detalle:
          [m.identificacion ? `#${m.identificacion}` : null, m.responsable]
            .filter(Boolean)
            .join(' · ') || null,
        estado: normalizeEstadoCondicion(m.estado),
        detalleEstado: m.detalle_estado ?? null,
      });
    }
    for (const per of perifericos) {
      list.push({
        tipo: 'periferico',
        id: per.id,
        etiquetaTipo: per.tipo === 'Teclado' ? 'Teclado' : 'Mouse',
        serial: per.serial,
        detalle: [per.modelo, per.responsable].filter(Boolean).join(' · ') || null,
        estado: normalizeEstadoCondicion(per.estado),
        detalleEstado: per.detalle_estado ?? null,
      });
    }
    for (const car of cargadores) {
      list.push({
        tipo: 'cargador',
        id: car.id,
        etiquetaTipo: 'Cargador',
        serial: car.serial,
        detalle:
          [car.identificacion ? `#${car.identificacion}` : null, car.responsable]
            .filter(Boolean)
            .join(' · ') || null,
        estado: normalizeEstadoCondicion(car.estado),
        detalleEstado: car.detalle_estado ?? null,
      });
    }
    return list;
  }, [pcsAveria, monitores, perifericos, cargadores]);

  const componentByKey = useMemo(() => {
    const map = new Map<string, ComponenteRef>();
    for (const c of allComponents) {
      map.set(`${c.tipo}:${c.id}`, c);
    }
    return map;
  }, [allComponents]);

  const getRelatedComponents = useCallback(
    (tipo: TipoComponenteRelacion, itemId: string): ComponenteRef[] => {
      const own = grupos.find((g) => g.tipo === tipo && g.item_id === itemId);
      if (!own) return [];
      const related: ComponenteRef[] = [];
      for (const g of grupos) {
        if (g.grupo_id !== own.grupo_id) continue;
        if (g.tipo === tipo && g.item_id === itemId) continue;
        const ref = componentByKey.get(`${g.tipo}:${g.item_id}`);
        if (ref) related.push(ref);
      }
      return related;
    },
    [grupos, componentByKey]
  );

  const linkComponents = useCallback(
    async (
      aTipo: TipoComponenteRelacion,
      aId: string,
      bTipo: TipoComponenteRelacion,
      bId: string
    ) => {
      if (aTipo === bTipo && aId === bId) return false;
      const rowA = grupos.find((g) => g.tipo === aTipo && g.item_id === aId);
      const rowB = grupos.find((g) => g.tipo === bTipo && g.item_id === bId);

      try {
        if (rowA && rowB) {
          if (rowA.grupo_id === rowB.grupo_id) return true;
          // Merge B's group into A's group
          const { error } = await supabase
            .from('componente_grupos')
            .update({ grupo_id: rowA.grupo_id })
            .eq('grupo_id', rowB.grupo_id);
          if (error) throw error;
        } else if (rowA && !rowB) {
          const { error } = await supabase
            .from('componente_grupos')
            .insert({ grupo_id: rowA.grupo_id, tipo: bTipo, item_id: bId });
          if (error) throw error;
        } else if (!rowA && rowB) {
          const { error } = await supabase
            .from('componente_grupos')
            .insert({ grupo_id: rowB.grupo_id, tipo: aTipo, item_id: aId });
          if (error) throw error;
        } else {
          const newGrupoId = crypto.randomUUID();
          const { error } = await supabase.from('componente_grupos').insert([
            { grupo_id: newGrupoId, tipo: aTipo, item_id: aId },
            { grupo_id: newGrupoId, tipo: bTipo, item_id: bId },
          ]);
          if (error) throw error;
        }
        await refreshGrupos();
        // If a charger was linked with a PC, mark that PC as having a charger ('SI TIENE')
        const linkedPcId =
          aTipo === 'pc' && bTipo === 'cargador'
            ? aId
            : bTipo === 'pc' && aTipo === 'cargador'
              ? bId
              : null;
        if (linkedPcId) {
          const pcRow = pcsAveria.find((p) => p.id === linkedPcId);
          if (pcRow && pcRow.serial_cargador !== 'SI TIENE') {
            const { data: upd } = await supabase
              .from('pc_averia')
              .update({ serial_cargador: 'SI TIENE' })
              .eq('id', linkedPcId)
              .select('*')
              .single();
            if (upd) {
              setPcsAveria((prev) => prev.map((p) => (p.id === linkedPcId ? (upd as PcAveriaItem) : p)));
            }
          }
        }
        pushToast('success', 'Componente relacionado en ambos registros.');
        return true;
      } catch (err) {
        pushToast('error', `No se pudo relacionar: ${(err as Error).message}`);
        return false;
      }
    },
    [grupos, pcsAveria, refreshGrupos, pushToast]
  );

  const linkComponentsBatch = useCallback(
    async (members: Array<{ tipo: TipoComponenteRelacion; id: string }>) => {
      const uniqueMap = new Map<string, { tipo: TipoComponenteRelacion; id: string }>();
      for (const m of members) {
        uniqueMap.set(`${m.tipo}:${m.id}`, m);
      }
      const unique = Array.from(uniqueMap.values());
      if (unique.length < 2) return true;

      try {
        const { data: liveRows, error: fetchErr } = await supabase
          .from('componente_grupos')
          .select('*');
        if (fetchErr) throw fetchErr;
        const rows = (liveRows ?? []) as ComponenteGrupoRow[];

        const existingGroupIds: string[] = [];
        for (const m of unique) {
          const found = rows.find((r) => r.tipo === m.tipo && r.item_id === m.id);
          if (found && !existingGroupIds.includes(found.grupo_id)) {
            existingGroupIds.push(found.grupo_id);
          }
        }

        const targetGrupoId = existingGroupIds[0] ?? crypto.randomUUID();

        // Merge any secondary groups into targetGrupoId
        for (const otherGroupId of existingGroupIds.slice(1)) {
          const { error: mergeErr } = await supabase
            .from('componente_grupos')
            .update({ grupo_id: targetGrupoId })
            .eq('grupo_id', otherGroupId);
          if (mergeErr) throw mergeErr;
        }

        const toInsert = unique
          .filter((m) => !rows.some((r) => r.tipo === m.tipo && r.item_id === m.id))
          .map((m) => ({ grupo_id: targetGrupoId, tipo: m.tipo, item_id: m.id }));

        if (toInsert.length > 0) {
          const { error: insErr } = await supabase.from('componente_grupos').insert(toInsert);
          if (insErr) throw insErr;
        }

        const pcMember = unique.find((m) => m.tipo === 'pc');
        const hasCar = unique.some((m) => m.tipo === 'cargador');
        if (pcMember && hasCar) {
          const { data: upd } = await supabase
            .from('pc_averia')
            .update({ serial_cargador: 'SI TIENE' })
            .eq('id', pcMember.id)
            .select('*')
            .single();
          if (upd) {
            setPcsAveria((prev) =>
              prev.map((p) => (p.id === pcMember.id ? (upd as PcAveriaItem) : p))
            );
          }
        }

        await refreshGrupos();
        return true;
      } catch (err) {
        pushToast('error', `No se pudieron vincular los componentes: ${(err as Error).message}`);
        return false;
      }
    },
    [refreshGrupos, pushToast]
  );

  const unlinkComponent = useCallback(
    async (tipo: TipoComponenteRelacion, itemId: string, silent = false) => {
      const own = grupos.find((g) => g.tipo === tipo && g.item_id === itemId);
      if (!own) return true;
      try {
        const siblings = grupos.filter((g) => g.grupo_id === own.grupo_id);
        if (siblings.length <= 2) {
          // Removing this leaves at most 1 orphan -> clear whole group
          const { error } = await supabase
            .from('componente_grupos')
            .delete()
            .eq('grupo_id', own.grupo_id);
          if (error) throw error;
        } else {
          const { error } = await supabase
            .from('componente_grupos')
            .delete()
            .eq('id', own.id);
          if (error) throw error;
        }
        await refreshGrupos();
        if (!silent) pushToast('info', 'Relación eliminada.');
        return true;
      } catch (err) {
        if (!silent) pushToast('error', `No se pudo desvincular: ${(err as Error).message}`);
        return false;
      }
    },
    [grupos, refreshGrupos, pushToast]
  );

  const createMonitor = useCallback(
    async (input: MonitorInput) => {
      const { data, error } = await supabase
        .from('monitores')
        .insert(input)
        .select('*')
        .single();
      if (error) {
        pushToast(
          'error',
          isUniqueViolationError(error)
            ? `El serial ${input.serial} ya existe en Monitores en Avería.`
            : `No se pudo agregar monitor: ${error.message}`
        );
        return null;
      }
      const created = data as MonitorItem;
      setMonitores((prev) => (prev.some((m) => m.id === created.id) ? prev : [created, ...prev]));
      pushToast('success', `Monitor ${created.serial} agregado.`);
      return created;
    },
    [pushToast]
  );

  const updateMonitor = useCallback(
    async (id: string, patch: Partial<MonitorInput>, msg?: string) => {
      const { data, error } = await supabase
        .from('monitores')
        .update(patch)
        .eq('id', id)
        .select('*')
        .single();
      if (error) {
        pushToast(
          'error',
          isUniqueViolationError(error)
            ? `El serial ${patch.serial ?? ''} ya existe en Monitores en Avería.`
            : `No se pudo actualizar monitor: ${error.message}`
        );
        return null;
      }
      const updated = data as MonitorItem;
      setMonitores((prev) => prev.map((m) => (m.id === id ? updated : m)));
      pushToast('success', msg ?? `Monitor ${updated.serial} actualizado.`);
      return updated;
    },
    [pushToast]
  );

  const deleteMonitor = useCallback(
    async (id: string) => {
      await unlinkComponent('monitor', id, true);
      const { error } = await supabase.from('monitores').delete().eq('id', id);
      if (error) {
        pushToast('error', `No se pudo eliminar monitor: ${error.message}`);
        return false;
      }
      setMonitores((prev) => prev.filter((m) => m.id !== id));
      pushToast('info', 'Monitor eliminado.');
      return true;
    },
    [unlinkComponent, pushToast]
  );

  const createPcAveria = useCallback(
    async (input: PcAveriaInput) => {
      const { data, error } = await supabase
        .from('pc_averia')
        .insert(input)
        .select('*')
        .single();
      if (error) {
        pushToast(
          'error',
          isUniqueViolationError(error)
            ? `El serial ${input.serial_pc} ya existe en PC en Avería.`
            : `No se pudo agregar PC en avería: ${error.message}`
        );
        return null;
      }
      const created = data as PcAveriaItem;
      setPcsAveria((prev) => (prev.some((p) => p.id === created.id) ? prev : [created, ...prev]));
      pushToast('success', `PC ${created.serial_pc} agregado a averías.`);
      return created;
    },
    [pushToast]
  );

  const updatePcAveria = useCallback(
    async (id: string, patch: Partial<PcAveriaInput>, msg?: string) => {
      const { data, error } = await supabase
        .from('pc_averia')
        .update(patch)
        .eq('id', id)
        .select('*')
        .single();
      if (error) {
        pushToast(
          'error',
          isUniqueViolationError(error)
            ? `El serial ${patch.serial_pc ?? ''} ya existe en PC en Avería.`
            : `No se pudo actualizar PC en avería: ${error.message}`
        );
        return null;
      }
      const updated = data as PcAveriaItem;
      setPcsAveria((prev) => prev.map((p) => (p.id === id ? updated : p)));
      pushToast('success', msg ?? `PC ${updated.serial_pc} actualizado.`);
      return updated;
    },
    [pushToast]
  );

  const deletePcAveria = useCallback(
    async (id: string) => {
      await unlinkComponent('pc', id, true);
      const { error } = await supabase.from('pc_averia').delete().eq('id', id);
      if (error) {
        pushToast('error', `No se pudo eliminar PC en avería: ${error.message}`);
        return false;
      }
      setPcsAveria((prev) => prev.filter((p) => p.id !== id));
      pushToast('info', 'PC en avería eliminado.');
      return true;
    },
    [unlinkComponent, pushToast]
  );

  const createPeriferico = useCallback(
    async (input: PerifericoAveriaInput) => {
      const { data, error } = await supabase
        .from('perifericos_averia')
        .insert(input)
        .select('*')
        .single();
      if (error) {
        pushToast(
          'error',
          isUniqueViolationError(error)
            ? `El serial ${input.serial} ya existe en Mouse y Teclado.`
            : `No se pudo agregar: ${error.message}`
        );
        return null;
      }
      const created = data as PerifericoAveriaItem;
      setPerifericos((prev) => (prev.some((p) => p.id === created.id) ? prev : [created, ...prev]));
      pushToast('success', `${created.tipo} ${created.serial} agregado.`);
      return created;
    },
    [pushToast]
  );

  const updatePeriferico = useCallback(
    async (id: string, patch: Partial<PerifericoAveriaInput>, msg?: string) => {
      const { data, error } = await supabase
        .from('perifericos_averia')
        .update(patch)
        .eq('id', id)
        .select('*')
        .single();
      if (error) {
        pushToast(
          'error',
          isUniqueViolationError(error)
            ? `El serial ${patch.serial ?? ''} ya existe en Mouse y Teclado.`
            : `No se pudo actualizar: ${error.message}`
        );
        return null;
      }
      const updated = data as PerifericoAveriaItem;
      setPerifericos((prev) => prev.map((p) => (p.id === id ? updated : p)));
      pushToast('success', msg ?? `${updated.tipo} ${updated.serial} actualizado.`);
      return updated;
    },
    [pushToast]
  );

  const deletePeriferico = useCallback(
    async (id: string) => {
      await unlinkComponent('periferico', id, true);
      const { error } = await supabase.from('perifericos_averia').delete().eq('id', id);
      if (error) {
        pushToast('error', `No se pudo eliminar: ${error.message}`);
        return false;
      }
      setPerifericos((prev) => prev.filter((p) => p.id !== id));
      pushToast('info', 'Registro eliminado.');
      return true;
    },
    [unlinkComponent, pushToast]
  );

  const createCargador = useCallback(
    async (input: CargadorInput) => {
      const { data, error } = await supabase
        .from('cargadores_averia')
        .insert(input)
        .select('*')
        .single();
      if (error) {
        pushToast(
          'error',
          isUniqueViolationError(error)
            ? `El serial ${input.serial} ya existe en Cargadores.`
            : `No se pudo agregar cargador: ${error.message}`
        );
        return null;
      }
      const created = data as CargadorItem;
      setCargadores((prev) => (prev.some((c) => c.id === created.id) ? prev : [created, ...prev]));
      pushToast('success', `Cargador ${created.serial} agregado.`);
      return created;
    },
    [pushToast]
  );

  const updateCargador = useCallback(
    async (id: string, patch: Partial<CargadorInput>, msg?: string) => {
      const { data, error } = await supabase
        .from('cargadores_averia')
        .update(patch)
        .eq('id', id)
        .select('*')
        .single();
      if (error) {
        pushToast(
          'error',
          isUniqueViolationError(error)
            ? `El serial ${patch.serial ?? ''} ya existe en Cargadores.`
            : `No se pudo actualizar cargador: ${error.message}`
        );
        return null;
      }
      const updated = data as CargadorItem;
      setCargadores((prev) => prev.map((c) => (c.id === id ? updated : c)));
      pushToast('success', msg ?? `Cargador ${updated.serial} actualizado.`);
      return updated;
    },
    [pushToast]
  );

  const deleteCargador = useCallback(
    async (id: string) => {
      await unlinkComponent('cargador', id, true);
      const { error } = await supabase.from('cargadores_averia').delete().eq('id', id);
      if (error) {
        pushToast('error', `No se pudo eliminar cargador: ${error.message}`);
        return false;
      }
      setCargadores((prev) => prev.filter((c) => c.id !== id));
      pushToast('info', 'Cargador eliminado.');
      return true;
    },
    [unlinkComponent, pushToast]
  );

  return {
    monitores,
    pcsAveria,
    perifericos,
    cargadores,
    allComponents,
    loading,
    getRelatedComponents,
    linkComponents,
    linkComponentsBatch,
    unlinkComponent,
    createMonitor,
    updateMonitor,
    deleteMonitor,
    createPcAveria,
    updatePcAveria,
    deletePcAveria,
    createPeriferico,
    updatePeriferico,
    deletePeriferico,
    createCargador,
    updateCargador,
    deleteCargador,
  };
}
