import type { EstadoCondicion } from '../types/inventory';

export const ESTADO_CONDICION_LABELS: Record<EstadoCondicion, string> = {
  FUNCIONAL: 'Funcional',
  FUNCIONAL_CON_DETALLE: 'Funcional con detalle',
  DANADO: 'Dañado',
};

export const ESTADO_CONDICION_SHORT_LABELS: Record<EstadoCondicion, string> = {
  FUNCIONAL: 'Funcional',
  FUNCIONAL_CON_DETALLE: 'Con detalle',
  DANADO: 'Dañado',
};

export const ESTADO_CONDICION_OPTIONS: Array<{
  value: EstadoCondicion;
  label: string;
  shortLabel: string;
  hint: string;
}> = [
  {
    value: 'FUNCIONAL',
    label: 'Funcional',
    shortLabel: 'Funcional',
    hint: 'Opera correctamente sin novedades',
  },
  {
    value: 'FUNCIONAL_CON_DETALLE',
    label: 'Funcional con detalle',
    shortLabel: 'Con detalle',
    hint: 'Funciona, pero presenta algún defecto o observación',
  },
  {
    value: 'DANADO',
    label: 'Dañado',
    shortLabel: 'Dañado',
    hint: 'No opera o requiere reemplazo/reparación',
  },
];

export function normalizeEstadoCondicion(value: string | null | undefined): EstadoCondicion {
  const cleaned = (value ?? '').trim().toUpperCase();
  if (cleaned === 'FUNCIONAL' || cleaned === 'BUENO' || cleaned === 'OK') {
    return 'FUNCIONAL';
  }
  if (
    cleaned === 'FUNCIONAL_CON_DETALLE' ||
    cleaned === 'CON_DETALLE' ||
    cleaned === 'FUNCIONAL CON DETALLE'
  ) {
    return 'FUNCIONAL_CON_DETALLE';
  }
  return 'DANADO';
}

export function validateEstadoCondicion(
  estado: EstadoCondicion,
  detalle: string | null | undefined
): string | null {
  if (estado === 'FUNCIONAL_CON_DETALLE' && !(detalle ?? '').trim()) {
    return 'Indica cuál es el detalle del elemento.';
  }
  return null;
}

export function buildEstadoCondicionPayload(
  estado: EstadoCondicion,
  detalle: string | null | undefined
): { estado: EstadoCondicion; detalle_estado: string | null } {
  if (estado === 'FUNCIONAL') {
    return { estado, detalle_estado: null };
  }
  const trimmed = (detalle ?? '').trim();
  return {
    estado,
    detalle_estado: trimmed.length > 0 ? trimmed : null,
  };
}

export function countByEstadoCondicion<T extends { estado?: string | null }>(
  items: T[]
): {
  total: number;
  FUNCIONAL: number;
  FUNCIONAL_CON_DETALLE: number;
  DANADO: number;
} {
  const counts = {
    total: items.length,
    FUNCIONAL: 0,
    FUNCIONAL_CON_DETALLE: 0,
    DANADO: 0,
  };
  for (const item of items) {
    const key = normalizeEstadoCondicion(item.estado);
    counts[key] += 1;
  }
  return counts;
}

export function matchesEstadoFilter(
  itemEstado: string | null | undefined,
  filter: 'all' | EstadoCondicion
): boolean {
  if (filter === 'all') return true;
  return normalizeEstadoCondicion(itemEstado) === filter;
}
