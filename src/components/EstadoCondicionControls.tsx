import { AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';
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
        title={cleanDetalle ? `${ESTADO_CONDICION_LABELS[normalized]}: ${cleanDetalle}` : ESTADO_CONDICION_LABELS[normalized]}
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
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
      <button
        type="button"
        onClick={() => onChange('all')}
        className={`rounded-full px-2.5 py-1 border cursor-pointer transition-colors ${
          value === 'all'
            ? 'bg-slate-900 text-white border-slate-900'
            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
        }`}
      >
        Todos ({counts.total})
      </button>
      <button
        type="button"
        onClick={() => onChange('FUNCIONAL')}
        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 border cursor-pointer transition-colors ${
          value === 'FUNCIONAL'
            ? 'bg-emerald-600 text-white border-emerald-600'
            : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
        }`}
      >
        <span
          className={`w-1.5 h-1.5 rounded-full ${value === 'FUNCIONAL' ? 'bg-white' : 'bg-emerald-500'}`}
          aria-hidden="true"
        />
        Funcional ({counts.FUNCIONAL})
      </button>
      <button
        type="button"
        onClick={() => onChange('FUNCIONAL_CON_DETALLE')}
        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 border cursor-pointer transition-colors ${
          value === 'FUNCIONAL_CON_DETALLE'
            ? 'bg-amber-600 text-white border-amber-600'
            : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
        }`}
      >
        <span
          className={`w-1.5 h-1.5 rounded-full ${
            value === 'FUNCIONAL_CON_DETALLE' ? 'bg-white' : 'bg-amber-500'
          }`}
          aria-hidden="true"
        />
        Con detalle ({counts.FUNCIONAL_CON_DETALLE})
      </button>
      <button
        type="button"
        onClick={() => onChange('DANADO')}
        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 border cursor-pointer transition-colors ${
          value === 'DANADO'
            ? 'bg-rose-600 text-white border-rose-600'
            : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
        }`}
      >
        <span
          className={`w-1.5 h-1.5 rounded-full ${value === 'DANADO' ? 'bg-white' : 'bg-rose-500'}`}
          aria-hidden="true"
        />
        Dañado ({counts.DANADO})
      </button>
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
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2" role="radiogroup" aria-label="Estado del elemento">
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
