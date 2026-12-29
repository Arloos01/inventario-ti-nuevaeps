import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  CmdbActivo,
  CmdbActivoInput,
  CmdbStats,
  CmdbValidationResult,
  Equipo,
} from '../types/inventory';
import { findCmdbForEquipo, validateEquipoAgainstCmdb } from '../lib/cmdbLogic';
import { normalizeSerial } from '../lib/inventoryLogic';
import { supabase } from '../lib/supabase';

export interface CmdbQueryParams {
  search: string;
  regional: string;
  estado: string;
  categoria: string;
  page: number;
  pageSize: number;
}

export interface CmdbPageResult {
  rows: CmdbActivo[];
  total: number;
}

function sanitizeOrTerm(raw: string): string {
  // Strip PostgREST .or() delimiter characters so arbitrary user input never breaks syntax
  return raw.replace(/[,()]/g, ' ').replace(/%/g, '').trim();
}

function buildSearchOrClause(term: string): string {
  const safe = sanitizeOrTerm(term);
  const pattern = `*${safe}*`;
  return [
    `serial.ilike.${pattern}`,
    `monitor.ilike.${pattern}`,
    `nombre_pc.ilike.${pattern}`,
    `responsable.ilike.${pattern}`,
    `cedula.ilike.${pattern}`,
    `correo.ilike.${pattern}`,
    `agrupacion.ilike.${pattern}`,
    `ciudad.ilike.${pattern}`,
    `contrato.ilike.${pattern}`,
  ].join(',');
}

export function useCmdb(
  enabled: boolean,
  equipos: Equipo[],
  pushToast: (kind: 'success' | 'error' | 'info', text: string) => void
) {
  const [stats, setStats] = useState<CmdbStats | null>(null);
  const [cmdbBySerial, setCmdbBySerial] = useState<Map<string, CmdbActivo>>(new Map());
  const [cmdbByMonitor, setCmdbByMonitor] = useState<Map<string, CmdbActivo>>(new Map());
  const [loadingMatches, setLoadingMatches] = useState(false);

  const refreshStats = useCallback(async () => {
    if (!enabled) return;
    const { data, error } = await supabase.rpc('get_cmdb_stats');
    if (!error && data) {
      setStats(data as CmdbStats);
    }
  }, [enabled]);

  // Fetch matching CMDB records for all current local equipos in 1-2 fast .in() queries
  const refreshEquipoMatches = useCallback(async () => {
    if (!enabled) {
      setCmdbBySerial(new Map());
      setCmdbByMonitor(new Map());
      return;
    }

    const cpuSerials = [
      ...new Set(equipos.map((e) => normalizeSerial(e.serial_cpu)).filter(Boolean) as string[]),
    ];
    const monSerials = [
      ...new Set(
        equipos
          .map((e) => normalizeSerial(e.serial_monitor))
          .filter((s): s is string => Boolean(s && s !== 'SOLO ESCRITORIO'))
      ),
    ];

    if (cpuSerials.length === 0 && monSerials.length === 0) {
      setCmdbBySerial(new Map());
      setCmdbByMonitor(new Map());
      return;
    }

    setLoadingMatches(true);
    try {
      const serialMap = new Map<string, CmdbActivo>();
      const monitorMap = new Map<string, CmdbActivo>();

      const CHUNK = 150;
      for (let i = 0; i < cpuSerials.length; i += CHUNK) {
        const slice = cpuSerials.slice(i, i + CHUNK);
        const { data, error } = await supabase
          .from('cmdb_activos')
          .select('*')
          .in('serial', slice);
        if (!error && data) {
          for (const row of data as CmdbActivo[]) {
            serialMap.set(row.serial.toUpperCase(), row);
            if (row.monitor) monitorMap.set(row.monitor.toUpperCase(), row);
          }
        }
      }

      const missingMonitors = monSerials.filter((m) => !monitorMap.has(m));
      for (let i = 0; i < missingMonitors.length; i += CHUNK) {
        const slice = missingMonitors.slice(i, i + CHUNK);
        const { data, error } = await supabase
          .from('cmdb_activos')
          .select('*')
          .in('monitor', slice);
        if (!error && data) {
          for (const row of data as CmdbActivo[]) {
            serialMap.set(row.serial.toUpperCase(), row);
            if (row.monitor) monitorMap.set(row.monitor.toUpperCase(), row);
          }
        }
      }

      setCmdbBySerial(serialMap);
      setCmdbByMonitor(monitorMap);
    } finally {
      setLoadingMatches(false);
    }
  }, [enabled, equipos]);

  useEffect(() => {
    if (!enabled) {
      setStats(null);
      setCmdbBySerial(new Map());
      setCmdbByMonitor(new Map());
      return;
    }
    void refreshStats();
  }, [enabled, refreshStats]);

  // Re-fetch matches when the set of serials in equipos changes
  const serialSignature = useMemo(() => {
    return equipos
      .map((e) => `${normalizeSerial(e.serial_cpu) ?? ''}|${normalizeSerial(e.serial_monitor) ?? ''}`)
      .sort()
      .join(';');
  }, [equipos]);

  useEffect(() => {
    if (!enabled) return;
    void refreshEquipoMatches();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, serialSignature]);

  const validationByEquipoId = useMemo(() => {
    const map = new Map<string, CmdbValidationResult>();
    for (const eq of equipos) {
      const { cmdb, matchedBy } = findCmdbForEquipo(eq, cmdbBySerial, cmdbByMonitor);
      map.set(eq.id, validateEquipoAgainstCmdb(eq, cmdb, matchedBy));
    }
    return map;
  }, [equipos, cmdbBySerial, cmdbByMonitor]);

  const lookupCmdbSingle = useCallback(
    async (
      serialCpu: string | null,
      serialMonitor: string | null
    ): Promise<{ cmdb: CmdbActivo | null; matchedBy: 'serial_cpu' | 'serial_monitor' | null }> => {
      const normCpu = normalizeSerial(serialCpu);
      if (normCpu) {
        const cached = cmdbBySerial.get(normCpu);
        if (cached) return { cmdb: cached, matchedBy: 'serial_cpu' };
        const { data } = await supabase
          .from('cmdb_activos')
          .select('*')
          .eq('serial', normCpu)
          .maybeSingle();
        if (data) return { cmdb: data as CmdbActivo, matchedBy: 'serial_cpu' };
      }

      const normMon = normalizeSerial(serialMonitor);
      if (normMon && normMon !== 'SOLO ESCRITORIO') {
        const cached = cmdbByMonitor.get(normMon);
        if (cached) return { cmdb: cached, matchedBy: 'serial_monitor' };
        const { data } = await supabase
          .from('cmdb_activos')
          .select('*')
          .eq('monitor', normMon)
          .limit(1);
        if (data && data.length > 0) {
          return { cmdb: data[0] as CmdbActivo, matchedBy: 'serial_monitor' };
        }
      }

      return { cmdb: null, matchedBy: null };
    },
    [cmdbBySerial, cmdbByMonitor]
  );

  const searchCmdbQuick = useCallback(
    async (query: string, limit = 10): Promise<CmdbActivo[]> => {
      const safe = sanitizeOrTerm(query);
      if (safe.length < 2) return [];
      const { data, error } = await supabase
        .from('cmdb_activos')
        .select('*')
        .or(buildSearchOrClause(safe))
        .order('regional')
        .order('serial')
        .limit(limit);
      if (error || !data) return [];
      return data as CmdbActivo[];
    },
    []
  );

  const queryCmdbPage = useCallback(async (params: CmdbQueryParams): Promise<CmdbPageResult> => {
    const from = (params.page - 1) * params.pageSize;
    const to = from + params.pageSize - 1;

    let req = supabase
      .from('cmdb_activos')
      .select('*', { count: 'exact' })
      .order('agrupacion', { ascending: true, nullsFirst: false })
      .order('serial', { ascending: true })
      .range(from, to);

    if (params.regional !== 'all') {
      req = req.eq('regional', params.regional);
    }
    if (params.estado !== 'all') {
      req = req.eq('estado', params.estado);
    }
    if (params.categoria !== 'all') {
      req = req.eq('categoria', params.categoria);
    }
    const safe = sanitizeOrTerm(params.search);
    if (safe.length >= 1) {
      req = req.or(buildSearchOrClause(safe));
    }

    const { data, count, error } = await req;
    if (error) {
      throw new Error(error.message);
    }
    return {
      rows: (data ?? []) as CmdbActivo[],
      total: count ?? 0,
    };
  }, []);

  const uploadCmdbRows = useCallback(
    async (
      rows: CmdbActivoInput[],
      onProgress?: (done: number, total: number) => void
    ): Promise<{ uploaded: number; error?: string }> => {
      const CHUNK = 500;
      let uploaded = 0;
      for (let i = 0; i < rows.length; i += CHUNK) {
        const batch = rows.slice(i, i + CHUNK);
        const { error } = await supabase
          .from('cmdb_activos')
          .upsert(batch, { onConflict: 'serial' });
        if (error) {
          pushToast('error', `Error subiendo CMDB (lote ${i + 1}): ${error.message}`);
          return { uploaded, error: error.message };
        }
        uploaded += batch.length;
        onProgress?.(uploaded, rows.length);
      }
      await Promise.all([refreshStats(), refreshEquipoMatches()]);
      pushToast(
        'success',
        `CMDB Oficial actualizada: ${uploaded.toLocaleString('es-CO')} registros sincronizados.`
      );
      return { uploaded };
    },
    [pushToast, refreshStats, refreshEquipoMatches]
  );

  return {
    stats,
    cmdbBySerial,
    cmdbByMonitor,
    validationByEquipoId,
    loadingMatches,
    refreshStats,
    refreshEquipoMatches,
    lookupCmdbSingle,
    searchCmdbQuick,
    queryCmdbPage,
    uploadCmdbRows,
  };
}
