import { useMemo, useState } from 'react';
import {
  BatteryCharging,
  Keyboard,
  Link2,
  Monitor,
  Mouse,
  ScanBarcode,
  Search,
  Wrench,
  X,
} from 'lucide-react';
import type { ComponenteRef, TipoComponenteRelacion } from '../types/inventory';
import { EstadoCondicionBadge } from './EstadoCondicionControls';
import { BarcodeScannerModal } from './BarcodeScannerModal';

interface RelatedComponentsSectionProps {
  currentTipo: TipoComponenteRelacion;
  currentId: string | null; // null when creating a brand-new record
  allComponents: ComponenteRef[];
  relatedComponents: ComponenteRef[];
  pendingLinks?: ComponenteRef[];
  onAddPending?: (ref: ComponenteRef) => void;
  onRemovePending?: (ref: ComponenteRef) => void;
  onLink: (targetTipo: TipoComponenteRelacion, targetId: string) => Promise<void>;
  onUnlink: (targetTipo: TipoComponenteRelacion, targetId: string) => Promise<void>;
}

function normalizeStr(v: string): string {
  return v
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function TypeIcon({ etiqueta }: { etiqueta: ComponenteRef['etiquetaTipo'] }) {
  if (etiqueta === 'PC') return <Wrench className="w-3.5 h-3.5 text-rose-600 shrink-0" />;
  if (etiqueta === 'Monitor') return <Monitor className="w-3.5 h-3.5 text-sky-600 shrink-0" />;
  if (etiqueta === 'Teclado') return <Keyboard className="w-3.5 h-3.5 text-indigo-600 shrink-0" />;
  if (etiqueta === 'Cargador') return <BatteryCharging className="w-3.5 h-3.5 text-amber-600 shrink-0" />;
  return <Mouse className="w-3.5 h-3.5 text-violet-600 shrink-0" />;
}

function typeBadgeClass(etiqueta: ComponenteRef['etiquetaTipo']): string {
  if (etiqueta === 'PC') return 'bg-rose-50 text-rose-700 border-rose-200';
  if (etiqueta === 'Monitor') return 'bg-sky-50 text-sky-700 border-sky-200';
  if (etiqueta === 'Teclado') return 'bg-indigo-50 text-indigo-700 border-indigo-200';
  if (etiqueta === 'Cargador') return 'bg-amber-50 text-amber-800 border-amber-200';
  return 'bg-violet-50 text-violet-700 border-violet-200';
}

export function RelatedComponentsSection({
  currentTipo,
  currentId,
  allComponents,
  relatedComponents,
  pendingLinks = [],
  onAddPending,
  onRemovePending,
  onLink,
  onUnlink,
}: RelatedComponentsSectionProps) {
  const [query, setQuery] = useState('');
  const [showList, setShowList] = useState(false);
  const [busy, setBusy] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);

  const displayedLinks = currentId ? relatedComponents : pendingLinks;

  const linkedKeySet = useMemo(() => {
    const s = new Set<string>();
    if (currentId) s.add(`${currentTipo}:${currentId}`);
    for (const r of displayedLinks) s.add(`${r.tipo}:${r.id}`);
    return s;
  }, [currentTipo, currentId, displayedLinks]);

  const available = useMemo(() => {
    return allComponents.filter((c) => !linkedKeySet.has(`${c.tipo}:${c.id}`));
  }, [allComponents, linkedKeySet]);

  const filteredMatches = useMemo(() => {
    const tokens = normalizeStr(query).split(/\s+/).filter(Boolean);
    if (tokens.length === 0) return available.slice(0, 12);
    return available
      .filter((c) => {
        const hay = normalizeStr([c.serial, c.etiquetaTipo, c.detalle].filter(Boolean).join(' '));
        return tokens.every((t) => hay.includes(t));
      })
      .slice(0, 12);
  }, [available, query]);

  async function handleSelect(ref: ComponenteRef) {
    if (!currentId) {
      onAddPending?.(ref);
      setQuery('');
      return;
    }

    setBusy(true);
    try {
      await onLink(ref.tipo, ref.id);
      setQuery('');
    } finally {
      setBusy(false);
    }
  }

  async function handleRemove(ref: ComponenteRef) {
    if (!currentId) {
      onRemovePending?.(ref);
      return;
    }
    setBusy(true);
    try {
      await onUnlink(ref.tipo, ref.id);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="pt-3 mt-3 border-t border-slate-200 space-y-2.5">
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700">
          <Link2 className="w-3.5 h-3.5 text-sky-600" aria-hidden="true" />
          Componentes relacionados ({displayedLinks.length})
        </span>
        <span className="text-[11px] text-slate-400">Se guarda en todos</span>
      </div>

      {/* Selected / Linked components stacked on top with X to remove */}
      {displayedLinks.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {displayedLinks.map((ref) => (
            <div
              key={`${ref.tipo}:${ref.id}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 pl-2 pr-1.5 py-1.5 max-w-full"
            >
              <TypeIcon etiqueta={ref.etiquetaTipo} />
              <span
                className={`rounded-full border px-1.5 py-0.5 text-[10px] font-semibold shrink-0 ${typeBadgeClass(
                  ref.etiquetaTipo
                )}`}
              >
                {ref.etiquetaTipo}
              </span>
              <span className="font-mono text-xs font-semibold text-slate-900 truncate">
                {ref.serial}
              </span>
              <EstadoCondicionBadge estado={ref.estado} detalle={ref.detalleEstado} compact />
              {ref.detalle && (
                <span className="text-[11px] text-slate-500 truncate max-w-[130px]">
                  · {ref.detalle}
                </span>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleRemove(ref)}
                aria-label={`Quitar ${ref.etiquetaTipo} ${ref.serial}`}
                title="Quitar relación"
                className="ml-0.5 p-0.5 rounded-full text-slate-400 hover:text-rose-700 hover:bg-rose-100 cursor-pointer shrink-0 disabled:opacity-50"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Search input + instant selectable list */}
      {available.length > 0 ? (
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5">
            <div className="relative flex-1">
              <Search
                className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onFocus={() => setShowList(true)}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setShowList(true);
                }}
                placeholder="Escribe o escanea el serial para relacionar..."
                className="w-full pl-8 pr-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              title="Escanear componente para relacionar"
              aria-label="Escanear componente para relacionar"
              className="inline-flex items-center justify-center rounded-lg border border-sky-200 bg-sky-50 hover:bg-sky-100 p-2 text-sky-700 shrink-0 cursor-pointer"
            >
              <ScanBarcode className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <BarcodeScannerModal
            open={scannerOpen}
            title="Escanear componente relacionado"
            subtitle="Escanea el serial del componente para vincularlo"
            onDetected={(serial) => {
              setQuery(serial);
              setShowList(true);
            }}
            onClose={() => setScannerOpen(false)}
          />

          {(showList || query.trim().length > 0) && (
            <div className="max-h-40 overflow-y-auto rounded-lg border border-slate-200 bg-white divide-y divide-slate-100 shadow-xs">
              {filteredMatches.length === 0 ? (
                <div className="px-3 py-2.5 text-[11px] text-slate-400 text-center">
                  No se encontró ningún componente con “{query}”.
                </div>
              ) : (
                filteredMatches.map((ref) => (
                  <button
                    key={`${ref.tipo}:${ref.id}`}
                    type="button"
                    disabled={busy}
                    onClick={() => void handleSelect(ref)}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2 text-left hover:bg-sky-50 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <TypeIcon etiqueta={ref.etiquetaTipo} />
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold shrink-0 ${typeBadgeClass(
                          ref.etiquetaTipo
                        )}`}
                      >
                        {ref.etiquetaTipo}
                      </span>
                      <span className="font-mono text-xs font-semibold text-slate-900 truncate">
                        {ref.serial}
                      </span>
                      <EstadoCondicionBadge estado={ref.estado} detalle={ref.detalleEstado} compact />
                      {ref.detalle && (
                        <span className="text-[11px] text-slate-500 truncate">{ref.detalle}</span>
                      )}
                    </div>
                    <span className="text-[10px] font-semibold text-sky-600 shrink-0">
                      Seleccionar
                    </span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      ) : (
        <p className="text-[11px] text-slate-400">
          No hay otros componentes disponibles para relacionar.
        </p>
      )}
    </div>
  );
}
