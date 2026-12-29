import { useEffect, useRef, useState } from 'react';
import {
  ArrowRightLeft,
  BatteryCharging,
  Building2,
  Keyboard,
  Link2,
  MapPin,
  Monitor,
  Mouse,
  Pencil,
  Plus,
  Printer,
  ScanBarcode,
  Warehouse,
  Wrench,
  X,
} from 'lucide-react';
import type { ActiveTab, AdminTab, EstadoCondicion, EstadoImpresora } from '../types/inventory';
import { EstadoCondicionBadge } from './EstadoCondicionControls';
import { ResponsableCell } from './ResponsableField';
import { ImpresoraBadge } from './StatusBadge';

export type ScanTargetTab =
  | 'monitores'
  | 'pc_averia'
  | 'perifericos'
  | 'cargadores'
  | 'impresoras'
  | 'admin_edificio'
  | 'admin_monitores'
  | 'admin_cargadores'
  | 'admin_municipios';

export interface ScannedItemDetail {
  tab: ScanTargetTab;
  tabLabel: string;
  etiquetaTipo:
    | 'PC'
    | 'Monitor'
    | 'Mouse'
    | 'Teclado'
    | 'Cargador'
    | 'Impresora'
    | 'Edificio'
    | 'Municipio';
  id: string;
  numero?: string | null;
  serial: string;
  modelo?: string | null;
  tieneCargador?: boolean;
  responsable?: string | null;
  estadoCondicion?: EstadoCondicion | null;
  detalleEstado?: string | null;
  ip?: string | null;
  piso?: string | null;
  ubicacionNota?: string | null;
  referencia?: string | null;
  estadoImpresora?: EstadoImpresora | null;
  serialMonitor?: string | null;
  serialCargador?: string | null;
  agrupacion?: string | null;
  cmdb?: string | null;
}

export interface ExistingScanMatch {
  item: ScannedItemDetail;
  related: ScannedItemDetail[];
}

export interface MoveScannedParams {
  item: ScannedItemDetail;
  destination: 'bodega' | 'administrativo';
  estadoBodega: EstadoCondicion;
  pisoAdmin: string;
  includeRelated: boolean;
  related: ScannedItemDetail[];
}

export function getMoveDestination(tab: ScanTargetTab): 'bodega' | 'administrativo' | null {
  if (tab === 'admin_edificio' || tab === 'admin_monitores' || tab === 'admin_cargadores') {
    return 'bodega';
  }
  if (tab === 'pc_averia' || tab === 'monitores' || tab === 'cargadores') {
    return 'administrativo';
  }
  return null;
}

interface ScannedActionModalProps {
  serial: string | null;
  existingMatch: ExistingScanMatch | null;
  currentTab: ActiveTab | AdminTab;
  onOpenExisting: (target: ScannedItemDetail) => void;
  onCreateInTab: (tab: ScanTargetTab, serial: string) => void;
  onMoveItem: (params: MoveScannedParams) => Promise<void>;
  onScanAgain: () => void;
  onClose: () => void;
}

const TARGET_OPTIONS: Array<{
  tab: ScanTargetTab;
  label: string;
  icon: typeof Wrench;
  colorClass: string;
}> = [
  {
    tab: 'pc_averia',
    label: 'PC en Avería',
    icon: Wrench,
    colorClass: 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100',
  },
  {
    tab: 'monitores',
    label: 'Monitores en Avería',
    icon: Monitor,
    colorClass: 'bg-sky-50 text-sky-700 border-sky-200 hover:bg-sky-100',
  },
  {
    tab: 'perifericos',
    label: 'Mouse y Teclado',
    icon: Mouse,
    colorClass: 'bg-violet-50 text-violet-700 border-violet-200 hover:bg-violet-100',
  },
  {
    tab: 'cargadores',
    label: 'Cargadores',
    icon: BatteryCharging,
    colorClass: 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100',
  },
  {
    tab: 'impresoras',
    label: 'Impresoras',
    icon: Printer,
    colorClass: 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100',
  },
  {
    tab: 'admin_edificio',
    label: 'PC (Edificio Administrativo)',
    icon: Building2,
    colorClass: 'bg-sky-50 text-sky-700 border-sky-200 hover:bg-sky-100',
  },
  {
    tab: 'admin_monitores',
    label: 'Monitores (Edificio Administrativo)',
    icon: Monitor,
    colorClass: 'bg-violet-50 text-violet-700 border-violet-200 hover:bg-violet-100',
  },
  {
    tab: 'admin_cargadores',
    label: 'Cargadores (Edificio Administrativo)',
    icon: BatteryCharging,
    colorClass: 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100',
  },
  {
    tab: 'admin_municipios',
    label: 'Municipios Atlántico',
    icon: MapPin,
    colorClass: 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100',
  },
];

export function isScanTargetTab(tab: ActiveTab | AdminTab): tab is ScanTargetTab {
  return (
    tab === 'monitores' ||
    tab === 'pc_averia' ||
    tab === 'perifericos' ||
    tab === 'cargadores' ||
    tab === 'impresoras' ||
    tab === 'admin_edificio' ||
    tab === 'admin_monitores' ||
    tab === 'admin_cargadores' ||
    tab === 'admin_municipios'
  );
}

function TypeIcon({
  etiqueta,
  className = 'w-4 h-4 shrink-0',
}: {
  etiqueta: ScannedItemDetail['etiquetaTipo'];
  className?: string;
}) {
  if (etiqueta === 'PC') return <Wrench className={`${className} text-rose-600`} />;
  if (etiqueta === 'Monitor') return <Monitor className={`${className} text-sky-600`} />;
  if (etiqueta === 'Teclado') return <Keyboard className={`${className} text-indigo-600`} />;
  if (etiqueta === 'Cargador') return <BatteryCharging className={`${className} text-amber-600`} />;
  if (etiqueta === 'Impresora') return <Printer className={`${className} text-indigo-600`} />;
  if (etiqueta === 'Edificio') return <Building2 className={`${className} text-sky-600`} />;
  if (etiqueta === 'Municipio') return <MapPin className={`${className} text-emerald-600`} />;
  return <Mouse className={`${className} text-violet-600`} />;
}

function typeBadgeClass(etiqueta: ScannedItemDetail['etiquetaTipo']): string {
  if (etiqueta === 'PC') return 'bg-rose-50 text-rose-700 border-rose-200';
  if (etiqueta === 'Monitor') return 'bg-sky-50 text-sky-700 border-sky-200';
  if (etiqueta === 'Teclado') return 'bg-indigo-50 text-indigo-700 border-indigo-200';
  if (etiqueta === 'Cargador') return 'bg-amber-50 text-amber-800 border-amber-200';
  if (etiqueta === 'Impresora') return 'bg-indigo-50 text-indigo-700 border-indigo-200';
  if (etiqueta === 'Edificio') return 'bg-sky-50 text-sky-700 border-sky-200';
  if (etiqueta === 'Municipio') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  return 'bg-violet-50 text-violet-700 border-violet-200';
}

function ComponentInfoCard({
  detail,
  primary = false,
  onEdit,
}: {
  detail: ScannedItemDetail;
  primary?: boolean;
  onEdit?: () => void;
}) {
  return (
    <div
      className={`rounded-xl border p-3.5 space-y-2.5 ${
        primary
          ? 'border-sky-200 bg-sky-50/40'
          : 'border-slate-200 bg-white hover:border-slate-300 transition-colors'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <TypeIcon etiqueta={detail.etiquetaTipo} className="w-4 h-4 shrink-0" />
            <span
              className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${typeBadgeClass(
                detail.etiquetaTipo
              )}`}
            >
              {detail.etiquetaTipo}
            </span>
            {detail.numero && (
              <span className="rounded-md bg-slate-200/80 px-1.5 py-0.5 font-mono text-[11px] font-bold text-slate-800">
                #{detail.numero}
              </span>
            )}
          </div>
          <div className="font-mono text-sm font-bold text-slate-900 break-all">
            {detail.serial}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {detail.estadoImpresora ? (
            <ImpresoraBadge estado={detail.estadoImpresora} />
          ) : detail.estadoCondicion ? (
            <EstadoCondicionBadge estado={detail.estadoCondicion} detalle={detail.detalleEstado} />
          ) : null}
          {!primary && onEdit && (
            <button
              type="button"
              onClick={onEdit}
              title={`Editar ${detail.etiquetaTipo} ${detail.serial}`}
              className="p-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 text-xs pt-1 border-t border-slate-200/70">
        {detail.etiquetaTipo !== 'Impresora' && (
          <div>
            <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Responsable
            </dt>
            <dd className="mt-0.5 font-medium text-slate-900">
              <ResponsableCell value={detail.responsable} />
            </dd>
          </div>
        )}

        {(detail.etiquetaTipo === 'PC' ||
          detail.etiquetaTipo === 'Mouse' ||
          detail.etiquetaTipo === 'Teclado' ||
          detail.etiquetaTipo === 'Impresora' ||
          detail.etiquetaTipo === 'Edificio' ||
          detail.etiquetaTipo === 'Municipio') && (
          <div>
            <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Modelo
            </dt>
            <dd className="mt-0.5 font-medium text-slate-900">{detail.modelo ?? '—'}</dd>
          </div>
        )}

        {(detail.etiquetaTipo === 'Edificio' || detail.etiquetaTipo === 'Municipio') && (
          <>
            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                {detail.etiquetaTipo === 'Municipio' ? 'Municipio' : 'Piso / Sede'}
              </dt>
              <dd className="mt-0.5 font-medium text-slate-900">
                {detail.etiquetaTipo === 'Municipio'
                  ? detail.agrupacion ?? '—'
                  : [detail.piso ? `PISO ${detail.piso}` : null, detail.agrupacion]
                      .filter(Boolean)
                      .join(' · ') || '—'}
              </dd>
            </div>
            {detail.serialMonitor && (
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Serial Monitor
                </dt>
                <dd className="mt-0.5 font-mono font-semibold text-slate-900">
                  {detail.serialMonitor}
                </dd>
              </div>
            )}
            {detail.serialCargador && (
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Serial Cargador
                </dt>
                <dd className="mt-0.5 font-mono font-semibold text-slate-900">
                  {detail.serialCargador}
                </dd>
              </div>
            )}
            {detail.cmdb && (
              <div className="sm:col-span-2">
                <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  CMDB
                </dt>
                <dd className="mt-0.5 font-medium text-slate-800">{detail.cmdb}</dd>
              </div>
            )}
          </>
        )}

        {detail.etiquetaTipo === 'PC' && (
          <div>
            <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Cargador
            </dt>
            <dd className="mt-0.5">
              {detail.tieneCargador ? (
                <span className="inline-flex rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                  SÍ TIENE
                </span>
              ) : (
                <span className="inline-flex rounded-full bg-slate-100 border border-slate-200 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                  NO TIENE
                </span>
              )}
            </dd>
          </div>
        )}

        {detail.etiquetaTipo === 'Impresora' && (
          <>
            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Dirección IP
              </dt>
              <dd className="mt-0.5 font-mono font-semibold text-sky-800">
                {detail.ip ?? 'SIN IP'}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Piso / Ubicación
              </dt>
              <dd className="mt-0.5 font-medium text-slate-900">
                {[detail.piso ? `PISO ${detail.piso}` : null, detail.ubicacionNota]
                  .filter(Boolean)
                  .join(' · ') || '—'}
              </dd>
            </div>
            {detail.referencia && (
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Referencia
                </dt>
                <dd className="mt-0.5 font-mono font-medium text-slate-800">{detail.referencia}</dd>
              </div>
            )}
          </>
        )}

        {detail.detalleEstado && (
          <div className="sm:col-span-2">
            <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Detalle del estado / daño
            </dt>
            <dd className="mt-0.5 text-slate-800 bg-white/80 rounded-lg border border-slate-200/80 px-2.5 py-1.5">
              {detail.detalleEstado}
            </dd>
          </div>
        )}
      </dl>
    </div>
  );
}

export function ScannedActionModal({
  serial,
  existingMatch,
  currentTab,
  onOpenExisting,
  onCreateInTab,
  onMoveItem,
  onScanAgain,
  onClose,
}: ScannedActionModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const open = serial !== null;

  const [movePanelOpen, setMovePanelOpen] = useState(false);
  const [estadoBodega, setEstadoBodega] = useState<EstadoCondicion>('DANADO');
  const [pisoAdmin, setPisoAdmin] = useState('');
  const [includeRelated, setIncludeRelated] = useState(false);
  const [moving, setMoving] = useState(false);

  const moveDestination = existingMatch ? getMoveDestination(existingMatch.item.tab) : null;
  const movableRelated = existingMatch
    ? existingMatch.related.filter((r) => getMoveDestination(r.tab) === moveDestination)
    : [];

  useEffect(() => {
    setMovePanelOpen(false);
    setMoving(false);
    setIncludeRelated(false);
    setPisoAdmin(existingMatch?.item.piso ?? '');
    if (existingMatch?.item.tab === 'admin_cargadores') {
      setEstadoBodega('FUNCIONAL');
    } else {
      setEstadoBodega('DANADO');
    }
  }, [serial, existingMatch]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  async function handleConfirmMove() {
    if (!existingMatch || !moveDestination) return;
    setMoving(true);
    try {
      await onMoveItem({
        item: existingMatch.item,
        destination: moveDestination,
        estadoBodega,
        pisoAdmin: pisoAdmin.trim(),
        includeRelated,
        related: movableRelated,
      });
    } finally {
      setMoving(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      className="m-auto w-[min(540px,calc(100vw-1.5rem))] max-h-[90dvh] rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl overflow-hidden"
    >
      {serial && (
        <div className="flex flex-col max-h-[90dvh]">
          <div className="flex items-center justify-between bg-slate-900 text-white px-5 py-4 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <ScanBarcode className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
              <h2 className="text-sm font-bold truncate">
                {existingMatch
                  ? `Información de ${existingMatch.item.tabLabel}`
                  : 'Serial escaneado'}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar"
              className="p-1 rounded-lg text-slate-300 hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
            {existingMatch ? (
              <>
                <ComponentInfoCard detail={existingMatch.item} primary />

                {/* Move between Bodega <-> Administrativo (ONLY shown when item already exists) */}
                {moveDestination && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 space-y-2.5">
                    {!movePanelOpen ? (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs text-slate-600">
                          <ArrowRightLeft className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                          <span>
                            Actualmente en{' '}
                            <strong className="text-slate-900">
                              {moveDestination === 'bodega' ? 'Edificio Administrativo' : 'Bodega'}
                            </strong>
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setMovePanelOpen(true)}
                          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                            moveDestination === 'bodega'
                              ? 'bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100'
                              : 'bg-sky-50 border-sky-200 text-sky-700 hover:bg-sky-100'
                          }`}
                        >
                          {moveDestination === 'bodega' ? (
                            <Warehouse className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : (
                            <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          {moveDestination === 'bodega'
                            ? 'Mover a Bodega'
                            : 'Mover a Administrativo'}
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-3 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-900 inline-flex items-center gap-1.5">
                            {moveDestination === 'bodega' ? (
                              <Warehouse className="w-4 h-4 text-amber-600" />
                            ) : (
                              <Building2 className="w-4 h-4 text-sky-600" />
                            )}
                            {moveDestination === 'bodega'
                              ? 'Trasladar a Bodega'
                              : 'Trasladar a Edificio Administrativo'}
                          </span>
                          <button
                            type="button"
                            onClick={() => setMovePanelOpen(false)}
                            className="text-slate-500 hover:text-slate-800 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {moveDestination === 'bodega' ? (
                          <div>
                            <label className="block font-medium text-slate-600 mb-1.5">
                              Estado en Bodega
                            </label>
                            <div className="grid grid-cols-3 gap-1.5">
                              {(
                                [
                                  { val: 'FUNCIONAL', label: 'Funcional' },
                                  { val: 'FUNCIONAL_CON_DETALLE', label: 'Con detalle' },
                                  { val: 'DANADO', label: 'Dañado' },
                                ] as Array<{ val: EstadoCondicion; label: string }>
                              ).map((opt) => (
                                <button
                                  key={opt.val}
                                  type="button"
                                  onClick={() => setEstadoBodega(opt.val)}
                                  className={`rounded-lg border px-2 py-1.5 text-[11px] font-semibold cursor-pointer transition-colors ${
                                    estadoBodega === opt.val
                                      ? 'bg-sky-600 text-white border-sky-600'
                                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        ) : (
                          <div>
                            <label className="block font-medium text-slate-600 mb-1">
                              Piso en Edificio Administrativo (opcional)
                            </label>
                            <input
                              type="text"
                              value={pisoAdmin}
                              onChange={(e) => setPisoAdmin(e.target.value)}
                              placeholder="Ej. 1, 2, 3, 4, 5..."
                              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs uppercase"
                            />
                          </div>
                        )}

                        {movableRelated.length > 0 && (
                          <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={includeRelated}
                              onChange={(e) => setIncludeRelated(e.target.checked)}
                              className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                            />
                            Mover también sus {movableRelated.length} componente(s) relacionado(s)
                          </label>
                        )}

                        <div className="flex items-center justify-end gap-2 pt-1">
                          <button
                            type="button"
                            disabled={moving}
                            onClick={() => setMovePanelOpen(false)}
                            className="rounded-lg border border-slate-300 bg-white hover:bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 cursor-pointer"
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            disabled={moving}
                            onClick={() => void handleConfirmMove()}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 disabled:opacity-60 px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
                          >
                            <ArrowRightLeft className="w-3.5 h-3.5" />
                            {moving ? 'Moviendo...' : 'Confirmar traslado'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {existingMatch.item.tab !== 'impresoras' &&
                  existingMatch.item.tab !== 'admin_municipios' && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h3 className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 uppercase tracking-wide">
                        <Link2 className="w-3.5 h-3.5 text-sky-600" aria-hidden="true" />
                        Componentes relacionados ({existingMatch.related.length})
                      </h3>
                    </div>

                    {existingMatch.related.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-4 text-center text-xs text-slate-500">
                        Este componente no tiene otros equipos relacionados todavía.
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {existingMatch.related.map((rel) => (
                          <ComponentInfoCard
                            key={`${rel.tab}:${rel.id}`}
                            detail={rel}
                            onEdit={() => onOpenExisting(rel)}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {isScanTargetTab(currentTab) && existingMatch.item.tab !== currentTab && (
                  <button
                    type="button"
                    onClick={() => onCreateInTab(currentTab, serial)}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    Registrar este serial también en la sección actual
                  </button>
                )}
              </>
            ) : (
              <>
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-center">
                  <div className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">
                    Código detectado (no registrado aún)
                  </div>
                  <div className="mt-0.5 font-mono text-base font-bold text-slate-900 break-all">
                    {serial}
                  </div>
                </div>

                <div className="space-y-2.5">
                  <p className="text-xs font-semibold text-slate-700">
                    ¿En qué sección quieres registrar este equipo?
                  </p>
                  <div className="grid grid-cols-1 gap-2">
                    {TARGET_OPTIONS.map((opt) => {
                      const Icon = opt.icon;
                      return (
                        <button
                          key={opt.tab}
                          type="button"
                          onClick={() => onCreateInTab(opt.tab, serial)}
                          className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${opt.colorClass}`}
                        >
                          <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-4 sm:px-5 py-3 shrink-0">
            <button
              type="button"
              onClick={onScanAgain}
              className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 hover:bg-sky-100 px-3.5 py-2 text-xs font-semibold text-sky-700 cursor-pointer"
            >
              <ScanBarcode className="w-4 h-4" aria-hidden="true" />
              Escanear otro
            </button>

            <div className="flex items-center gap-2">
              {existingMatch && (
                <button
                  type="button"
                  onClick={() => onOpenExisting(existingMatch.item)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                  Editar / relacionar
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-300 bg-white hover:bg-slate-100 px-3.5 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </dialog>
  );
}
