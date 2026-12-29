import { AlertTriangle, CheckCircle2, Layers, XCircle } from 'lucide-react';
import type { EstadoCondicion } from '../types/inventory';
import {
  ESTADO_CONDICION_LABELS,
  ESTADO_CONDICION_OPTIONS,
  ESTADO_CONDICION_SHORT_LABELS,
  normalizeEstadoCondicion,
} from '../lib/condicionLogic';

const BADGE_STYLES: Record<EstadoCondicion, string> = {
  FUNCIONAL: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  FUNCIONAL_CON_DETALLE: 'bg-amber-50 text-amber-800 border-amber-200',
  DANADO: 'bg-rose-50 text-rose-700 border-rose-200',
};

const DOT_STYLES: Record<EstadoCondicion, string> = {
  FUNCIONAL: 'bg-emerald-500',
  FUNCIONAL_CON_DETALLE: 'bg-amber-500',
  DANADO: 'bg-rose-500',
};

export function EstadoCondicionBadge({
  estado,
  detalle,
  compact = false,
}: {
  estado: EstadoCondicion | string | null | undefined;
  detalle?: string | null;
  compact?: boolean;
}) {
  const normalized = normalizeEstadoCondicion(estado);
  const label = compact
    ? ESTADO_CONDICION_SHORT_LABELS[normalized]
    : ESTADO_CONDICION_LABELS[normalized];
  const cleanDetalle = (detalle ?? '').trim();

  if (compact) {
    return (
      <span
        title={
          cleanDetalle
            ? `${ESTADO_CONDICION_LABELS[normalized]}: ${cleanDetalle}`
            : ESTADO_CONDICION_LABELS[normalized]
        }
        className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px] font-semibold whitespace-nowrap shrink-0 ${BADGE_STYLES[normalized]}`}
      >
        <span className={`w-1.5 h-1.5 rounded-full ${DOT_STYLES[normalized]}`} aria-hidden="true" />
        {label}
      </span>
    );
  }

  return (
    <div className="space-y-1">
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap ${BADGE_STYLES[normalized]}`}
      >
        <span className={`w-1.5 h-1.5 rounded-full ${DOT_STYLES[normalized]}`} aria-hidden="true" />
        {label}
      </span>
      {cleanDetalle && (
        <div className="text-[11px] text-slate-600 leading-snug max-w-[260px] break-words">
          {cleanDetalle}
        </div>
      )}
    </div>
  );
}

interface EstadoCondicionFilterBarProps {
  value: 'all' | EstadoCondicion;
  onChange: (next: 'all' | EstadoCondicion) => void;
  counts: {
    total: number;
    FUNCIONAL: number;
    FUNCIONAL_CON_DETALLE: number;
    DANADO: number;
  };
}

export function EstadoCondicionFilterBar({
  value,
  onChange,
  counts,
}: EstadoCondicionFilterBarProps) {
  const cards: Array<{
    key: 'all' | EstadoCondicion;
    label: string;
    count: number;
    icon: typeof Layers;
    activeClass: string;
    iconWrapClass: string;
    barClass: string;
  }> = [
    {
      key: 'all',
      label: 'Total registrados',
      count: counts.total,
      icon: Layers,
      activeClass: 'border-sky-500/80 ring-2 ring-sky-500/20',
      iconWrapClass: 'bg-sky-50 text-sky-700 border-sky-200',
      barClass: 'bg-sky-500',
    },
    {
      key: 'FUNCIONAL',
      label: 'Funcionales',
      count: counts.FUNCIONAL,
      icon: CheckCircle2,
      activeClass: 'border-emerald-500/80 ring-2 ring-emerald-500/20',
      iconWrapClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      barClass: 'bg-emerald-500',
    },
    {
      key: 'FUNCIONAL_CON_DETALLE',
      label: 'Con detalle',
      count: counts.FUNCIONAL_CON_DETALLE,
      icon: AlertTriangle,
      activeClass: 'border-amber-500/80 ring-2 ring-amber-500/20',
      iconWrapClass: 'bg-amber-50 text-amber-800 border-amber-200',
      barClass: 'bg-amber-500',
    },
    {
      key: 'DANADO',
      label: 'Dañados',
      count: counts.DANADO,
      icon: XCircle,
      activeClass: 'border-rose-500/80 ring-2 ring-rose-500/20',
      iconWrapClass: 'bg-rose-50 text-rose-700 border-rose-200',
      barClass: 'bg-rose-500',
    },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {cards.map((card) => {
        const Icon = card.icon;
        const active = value === card.key;
        const pct = counts.total > 0 ? Math.round((card.count / counts.total) * 100) : 0;
        return (
          <button
            key={card.key}
            type="button"
            onClick={() => onChange(card.key)}
            className={`surface-card group relative text-left rounded-2xl border bg-white p-4 transition-all duration-200 cursor-pointer overflow-hidden ${
              active
                ? card.activeClass
                : 'border-slate-200/90 hover:border-slate-300 hover:-translate-y-0.5'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  {card.label}
                </div>
                <div className="mt-1.5 text-2xl font-extrabold tracking-tight tabular-nums text-slate-900">
                  {card.count}
                </div>
              </div>
              <span
                className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${card.iconWrapClass}`}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
              </span>
            </div>

            <div className="mt-3 flex items-center gap-2">
              <div className="h-1.5 flex-1 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${card.barClass}`}
                  style={{ width: `${card.key === 'all' ? (counts.total > 0 ? 100 : 0) : pct}%` }}
                />
              </div>
              <span className="text-[10px] font-semibold tabular-nums text-slate-500 w-8 text-right">
                {card.key === 'all' ? (counts.total > 0 ? '100%' : '0%') : `${pct}%`}
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}

interface EstadoCondicionFieldProps {
  estado: EstadoCondicion;
  detalle: string;
  error?: string | null;
  onChangeEstado: (next: EstadoCondicion) => void;
  onChangeDetalle: (next: string) => void;
}

const OPTION_ACTIVE_CLASSES: Record<EstadoCondicion, string> = {
  FUNCIONAL: 'border-emerald-500 bg-emerald-50 text-emerald-800 ring-2 ring-emerald-500/20',
  FUNCIONAL_CON_DETALLE: 'border-amber-500 bg-amber-50 text-amber-900 ring-2 ring-amber-500/20',
  DANADO: 'border-rose-500 bg-rose-50 text-rose-800 ring-2 ring-rose-500/20',
};

function OptionIcon({ value, active }: { value: EstadoCondicion; active: boolean }) {
  if (value === 'FUNCIONAL') {
    return (
      <CheckCircle2
        className={`w-4 h-4 shrink-0 ${active ? 'text-emerald-600' : 'text-slate-400'}`}
        aria-hidden="true"
      />
    );
  }
  if (value === 'FUNCIONAL_CON_DETALLE') {
    return (
      <AlertTriangle
        className={`w-4 h-4 shrink-0 ${active ? 'text-amber-600' : 'text-slate-400'}`}
        aria-hidden="true"
      />
    );
  }
  return (
    <XCircle
      className={`w-4 h-4 shrink-0 ${active ? 'text-rose-600' : 'text-slate-400'}`}
      aria-hidden="true"
    />
  );
}

export function EstadoCondicionField({
  estado,
  detalle,
  error,
  onChangeEstado,
  onChangeDetalle,
}: EstadoCondicionFieldProps) {
  const showDetail = estado === 'FUNCIONAL_CON_DETALLE' || estado === 'DANADO';
  const detailRequired = estado === 'FUNCIONAL_CON_DETALLE';

  return (
    <div className="space-y-2.5">
      <div>
        <label className="block font-medium text-slate-700 mb-1.5">Estado del elemento *</label>
        <div
          className="grid grid-cols-1 sm:grid-cols-3 gap-2"
          role="radiogroup"
          aria-label="Estado del elemento"
        >
          {ESTADO_CONDICION_OPTIONS.map((opt) => {
            const active = estado === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onChangeEstado(opt.value)}
                className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-all cursor-pointer ${
                  active
                    ? OPTION_ACTIVE_CLASSES[opt.value]
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <OptionIcon value={opt.value} active={active} />
                <span className="leading-tight">{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {showDetail && (
        <div>
          <label className="block font-medium text-slate-700 mb-1">
            {detailRequired ? '¿Qué detalle tiene? *' : 'Detalle del daño (opcional)'}
          </label>
          <input
            type="text"
            required={detailRequired}
            value={detalle}
            onChange={(e) => onChangeDetalle(e.target.value)}
            placeholder={
              detailRequired
                ? 'Ej. Rayón en pantalla, clic derecho duro, falta tecla...'
                : 'Ej. No enciende, pantalla rota, cable cortado...'
            }
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
          {error && <p className="mt-1 text-[11px] font-medium text-rose-600">{error}</p>}
        </div>
      )}
    </div>
  );
}
