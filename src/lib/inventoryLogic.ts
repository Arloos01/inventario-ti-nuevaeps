import type {
  AnomalyInfo,
  AveriaDetails,
  Equipo,
  EstadoAveria,
  EstadoEquipo,
  EstadoImpresora,
  KpiSummary,
  ResolveDestination,
  SedeEquipo,
  TipoEquipo,
} from '../types/inventory';

export const ESTADO_LABELS: Record<EstadoEquipo, string> = {
  ok: 'OK',
  pendiente_cmdb: 'Pendiente CMDB',
  cambio_responsable: 'Cambio responsable',
  bodega: 'Bodega',
  prestamo: 'Préstamo',
  averiado: 'Averiado',
  sin_equipo: 'Sin equipo',
  pendiente: 'Pendiente',
  baja: 'Dado de baja',
};

export const ESTADO_AVERIA_LABELS: Record<EstadoAveria, string> = {
  reportado: 'Reportado',
  en_bodega: 'En bodega',
  en_garantia: 'En garantía',
  resuelto: 'Resuelto',
  baja: 'Baja definitiva',
};

export const SEDE_LABELS: Record<SedeEquipo, string> = {
  edificio_administrativo: 'Edificio Administrativo',
  municipios_atlantico: 'Municipios Atlántico',
  solo_averia: 'Solo Avería',
};

export const ESTADO_IMPRESORA_LABELS: Record<EstadoImpresora, string> = {
  activa: 'Activa',
  mantenimiento: 'Mantenimiento',
  averiada: 'Averiada',
  bodega: 'Bodega',
};

const NON_SERIAL_PLACEHOLDERS = new Set([
  'SOLO ESCRITORIO',
  'NO LEGIBLE',
  'NO APARECE',
  'PENDIENTE',
  'SIN SERIAL',
]);

export function normalizeText(raw: string | null | undefined): string | null {
  if (raw == null) return null;
  const cleaned = raw
    .replace(/[\r\n]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
  if (!cleaned) return null;
  const upper = cleaned.toUpperCase();
  if (upper === 'N/A' || upper === 'NA' || upper === '-') return null;
  return cleaned;
}

export function normalizeSerial(raw: string | null | undefined): string | null {
  const cleaned = normalizeText(raw);
  return cleaned ? cleaned.toUpperCase() : null;
}

export function inferTipoEquipo(
  modelo: string | null | undefined,
  serialCpu: string | null | undefined,
  serialMonitor: string | null | undefined
): TipoEquipo {
  const cleanModel = normalizeText(modelo);
  const cleanCpu = normalizeSerial(serialCpu);
  const cleanMonitor = normalizeSerial(serialMonitor);

  if (cleanModel) {
    if (/probook|laptop|portatil|portátil|lenovo\s*v14|thinkpad|elitebook|ideapad/i.test(cleanModel)) {
      return 'Portatil';
    }
    if (/elitedesk|prodesk|pro\s*sff|escritorio|optiplex|desktop|mini/i.test(cleanModel)) {
      return 'Escritorio';
    }
    if (/pantalla|monitor/i.test(cleanModel)) {
      return 'Pantalla';
    }
  }

  if (!cleanCpu && cleanMonitor) return 'Pantalla';
  if (cleanCpu && !cleanMonitor) return 'Portatil';
  return 'Escritorio';
}

export function detectAnomalies(equipos: Equipo[]): Map<string, AnomalyInfo[]> {
  const cpuCounts = new Map<string, number>();
  const monitorCounts = new Map<string, number>();

  for (const eq of equipos) {
    if (eq.estado === 'baja') continue;
    const cpu = normalizeSerial(eq.serial_cpu);
    const mon = normalizeSerial(eq.serial_monitor);
    if (cpu && !NON_SERIAL_PLACEHOLDERS.has(cpu)) {
      cpuCounts.set(cpu, (cpuCounts.get(cpu) ?? 0) + 1);
    }
    if (mon && !NON_SERIAL_PLACEHOLDERS.has(mon)) {
      monitorCounts.set(mon, (monitorCounts.get(mon) ?? 0) + 1);
    }
  }

  const result = new Map<string, AnomalyInfo[]>();

  for (const eq of equipos) {
    if (eq.estado === 'baja') continue;
    const list: AnomalyInfo[] = [];
    const cpu = normalizeSerial(eq.serial_cpu);
    const mon = normalizeSerial(eq.serial_monitor);
    const mod = normalizeSerial(eq.modelo);

    if (cpu && (cpuCounts.get(cpu) ?? 0) > 1) {
      list.push({
        kind: 'duplicate_cpu',
        message: `Serial CPU duplicado (${cpu})`,
      });
    }
    if (mon && (monitorCounts.get(mon) ?? 0) > 1) {
      list.push({
        kind: 'duplicate_monitor',
        message: `Serial monitor duplicado (${mon})`,
      });
    }
    if (cpu && mon && cpu === mon) {
      list.push({
        kind: 'cpu_equals_monitor',
        message: 'Serial de CPU y monitor son idénticos',
      });
    }
    if (cpu && mod && mod === cpu) {
      list.push({
        kind: 'serial_in_model',
        message: 'El campo Modelo contiene el serial del CPU',
      });
    }

    if (list.length > 0) {
      result.set(eq.id, list);
    }
  }

  return result;
}

export function computeKpis(
  equipos: Equipo[],
  anomalies: Map<string, AnomalyInfo[]>
): KpiSummary {
  let activos = 0;
  let ok = 0;
  let pendienteCmdb = 0;
  let averiasActivas = 0;
  let sinEquipo = 0;
  let alertas = 0;
  let bajas = 0;

  for (const eq of equipos) {
    if (eq.estado === 'baja') {
      bajas += 1;
      continue;
    }
    activos += 1;
    if (eq.estado === 'ok') ok += 1;
    if (eq.estado === 'pendiente_cmdb' || eq.estado === 'cambio_responsable') {
      pendienteCmdb += 1;
    }
    if (
      eq.es_averia &&
      eq.estado_averia !== 'resuelto' &&
      eq.estado_averia !== 'baja'
    ) {
      averiasActivas += 1;
    }
    if (eq.estado === 'sin_equipo') sinEquipo += 1;
    if (anomalies.has(eq.id)) alertas += 1;
  }

  return { activos, ok, pendienteCmdb, averiasActivas, sinEquipo, alertas, bajas };
}

export function buildResolveCmdbPatch(
  equipo: Equipo,
  copyActualToCmdb: boolean
): Partial<Equipo> {
  return {
    estado: 'ok',
    responsable_cmdb: copyActualToCmdb
      ? normalizeText(equipo.responsable_actual)
      : equipo.responsable_cmdb,
    otro_responsable: null,
  };
}

export function buildAveriaPatch(
  equipo: Equipo,
  mode: 'equipo' | 'accesorio',
  details: AveriaDetails
): Partial<Equipo> {
  const estadoAveria: EstadoAveria = details.estado_averia ?? 'reportado';
  const nextEstado: EstadoEquipo =
    estadoAveria === 'baja'
      ? 'baja'
      : mode === 'equipo' || equipo.estado === 'baja'
        ? 'averiado'
        : equipo.estado;

  const patch: Partial<Equipo> = {
    estado: nextEstado,
    es_averia: true,
    estado_averia: estadoAveria,
  };

  if ('serial_cargador' in details) {
    patch.serial_cargador = normalizeSerial(details.serial_cargador);
  }
  if ('inconsistencia_cargador' in details) {
    patch.inconsistencia_cargador = normalizeText(details.inconsistencia_cargador);
  }
  if ('serial_mouse' in details) {
    patch.serial_mouse = normalizeSerial(details.serial_mouse);
  }
  if ('inconsistencia_mouse' in details) {
    patch.inconsistencia_mouse = normalizeText(details.inconsistencia_mouse);
  }
  if ('bolso' in details) {
    patch.bolso = normalizeText(details.bolso);
  }
  if ('observacion' in details) {
    patch.observacion = normalizeText(details.observacion);
  }

  return patch;
}

export function sanitizeDrawerSavePayload(input: {
  sede: SedeEquipo;
  estado: EstadoEquipo;
  es_averia: boolean;
  estado_averia: EstadoAveria | null;
}): {
  estado: EstadoEquipo;
  es_averia: boolean;
  estado_averia: EstadoAveria | null;
} {
  let { estado, es_averia, estado_averia } = input;

  if (estado === 'baja') {
    return { estado: 'baja', es_averia: true, estado_averia: 'baja' };
  }

  // Reverting away from baja must clear estado_averia='baja' so DB trigger does not revert estado back
  if (estado_averia === 'baja') {
    estado_averia = es_averia ? 'reportado' : 'resuelto';
  }

  if (estado === 'averiado') {
    es_averia = true;
    if (!estado_averia || estado_averia === 'resuelto') {
      estado_averia = 'reportado';
    }
  }

  // Prevent solo_averia records from vanishing across all tabs when es_averia is unchecked
  if (input.sede === 'solo_averia' && !es_averia) {
    estado_averia = 'resuelto';
  }

  return { estado, es_averia, estado_averia };
}

export function canUseQuickCmdb(equipo: Equipo): boolean {
  if (equipo.estado === 'baja' || equipo.sede === 'solo_averia') {
    return false;
  }
  return (
    equipo.estado === 'cambio_responsable' ||
    equipo.estado === 'pendiente_cmdb' ||
    Boolean(equipo.responsable_cmdb)
  );
}

export function buildResolveAveriaPatch(
  equipo: Equipo,
  destination: ResolveDestination
): Partial<Equipo> {
  const base: Partial<Equipo> = {
    estado: 'ok',
    es_averia: false,
    estado_averia: 'resuelto',
  };

  if (destination.action === 'move_edificio') {
    return {
      ...base,
      sede: 'edificio_administrativo',
      agrupacion: 'BARRANQUILLA REGIONAL',
      piso: normalizeText(destination.piso) ?? '1',
    };
  }

  if (destination.action === 'move_municipio') {
    return {
      ...base,
      sede: 'municipios_atlantico',
      agrupacion: (normalizeText(destination.agrupacion) ?? 'ATLANTICO').toUpperCase(),
      piso: null,
    };
  }

  return {
    ...base,
    sede: equipo.sede,
  };
}
