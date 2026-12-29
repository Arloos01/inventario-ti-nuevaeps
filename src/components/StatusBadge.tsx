import { AlertTriangle } from 'lucide-react';
import type {
  AnomalyInfo,
  EstadoAveria,
  EstadoEquipo,
  EstadoImpresora,
} from '../types/inventory';
import {
  ESTADO_AVERIA_LABELS,
  ESTADO_IMPRESORA_LABELS,
  ESTADO_LABELS,
} from '../lib/inventoryLogic';

const ESTADO_STYLES: Record<EstadoEquipo, string> = {
  ok: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  pendiente_cmdb: 'bg-amber-50 text-amber-800 border-amber-200',
  cambio_responsable: 'bg-yellow-50 text-yellow-800 border-yellow-300',
  bodega: 'bg-sky-50 text-sky-700 border-sky-200',
  prestamo: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  averiado: 'bg-rose-50 text-rose-700 border-rose-200',
  sin_equipo: 'bg-slate-100 text-slate-600 border-slate-300',
  pendiente: 'bg-slate-50 text-slate-700 border-slate-200',
  baja: 'bg-neutral-200 text-neutral-700 border-neutral-300 line-through',
};

const DOT_STYLES: Record<EstadoEquipo, string> = {
  ok: 'bg-emerald-500',
  pendiente_cmdb: 'bg-amber-500',
  cambio_responsable: 'bg-yellow-500',
  bodega: 'bg-sky-500',
  prestamo: 'bg-indigo-500',
  averiado: 'bg-rose-500',
  sin_equipo: 'bg-slate-400',
  pendiente: 'bg-slate-400',
  baja: 'bg-neutral-500',
};

export function EstadoBadge({ estado }: { estado: EstadoEquipo }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${ESTADO_STYLES[estado]}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${DOT_STYLES[estado]}`} aria-hidden="true" />
      {ESTADO_LABELS[estado]}
    </span>
  );
}

const AVERIA_STYLES: Record<EstadoAveria, string> = {
  reportado: 'bg-rose-50 text-rose-700 border-rose-200',
  en_bodega: 'bg-orange-50 text-orange-800 border-orange-200',
  en_garantia: 'bg-violet-50 text-violet-700 border-violet-200',
  resuelto: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  baja: 'bg-neutral-200 text-neutral-700 border-neutral-300',
};

export function AveriaBadge({ estado }: { estado: EstadoAveria | null }) {
  const key = estado ?? 'reportado';
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${AVERIA_STYLES[key]}`}
    >
      {ESTADO_AVERIA_LABELS[key]}
    </span>
  );
}

const IMPRESORA_STYLES: Record<EstadoImpresora, string> = {
  activa: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  mantenimiento: 'bg-amber-50 text-amber-800 border-amber-200',
  averiada: 'bg-rose-50 text-rose-700 border-rose-200',
  bodega: 'bg-sky-50 text-sky-700 border-sky-200',
};

export function ImpresoraBadge({ estado }: { estado: EstadoImpresora }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${IMPRESORA_STYLES[estado]}`}
    >
      {ESTADO_IMPRESORA_LABELS[estado]}
    </span>
  );
}

export function AnomalyPill({ anomalies }: { anomalies?: AnomalyInfo[] }) {
  if (!anomalies || anomalies.length === 0) return null;
  const title = anomalies.map((a) => a.message).join(' · ');
  return (
    <span
      title={title}
      className="inline-flex items-center gap-1 rounded-md bg-amber-100 text-amber-900 border border-amber-300 px-1.5 py-0.5 text-[11px] font-semibold"
    >
      <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
      {anomalies.length === 1 ? 'Alerta' : `${anomalies.length} alertas`}
    </span>
  );
}
