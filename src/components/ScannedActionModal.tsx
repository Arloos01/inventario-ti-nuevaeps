import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  BatteryCharging,
  Building2,
  CheckCircle2,
  Info,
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
import {
  analyzeTransfer,
  computeDefaultSelectedKeys,
  transferNodeKey,
  type DestinationLookup,
  type TransferAnalysis,
  type TransferKind,
  type TransferNode,
} from '../lib/transferLogic';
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
  analysis: TransferAnalysis;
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

export function toTransferKind(tab: ScanTargetTab): TransferKind | null {
  if (tab === 'admin_edificio' || tab === 'pc_averia') return 'pc';
  if (tab === 'admin_monitores' || tab === 'monitores') return 'monitor';
  if (tab === 'admin_cargadores' || tab === 'cargadores') return 'cargador';
  return null;
}

function transferLabel(kind: TransferKind): string {
  if (kind === 'pc') return 'PC';
  if (kind === 'monitor') return 'Monitor';
  return 'Cargador';
}

interface ScannedActionModalProps {
  serial: string | null;
  existingMatch: ExistingScanMatch | null;
  destinationLookup: DestinationLookup | null;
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
  destinationLookup,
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
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [acknowledgeConflicts, setAcknowledgeConflicts] = useState(false);
  const [moving, setMoving] = useState(false);

  const moveDestination = existingMatch ? getMoveDestination(existingMatch.item.tab) : null;

  const sourceTransferNodes = useMemo<TransferNode[]>(() => {
    if (!existingMatch || !moveDestination) return [];
    const primaryKind = toTransferKind(existingMatch.item.tab);
    if (!primaryKind) return [];
    const list: TransferNode[] = [
      {
        kind: primaryKind,
        id: existingMatch.item.id,
        serial: existingMatch.item.serial,
        label: transferLabel(primaryKind),
        tab: existingMatch.item.tab,
      },
    ];
    for (const rel of existingMatch.related) {
      if (getMoveDestination(rel.tab) !== moveDestination) continue;
      const relKind = toTransferKind(rel.tab);
      if (!relKind) continue;
      list.push({
        kind: relKind,
        id: rel.id,
        serial: rel.serial,
        label: transferLabel(relKind),
        tab: rel.tab,
      });
    }
    return list;
  }, [existingMatch, moveDestination]);

  const nonMovableRelated = useMemo(() => {
    if (!existingMatch || !moveDestination) return [];
    return existingMatch.related.filter((r) => getMoveDestination(r.tab) !== moveDestination);
  }, [existingMatch, moveDestination]);

  const primaryNode = sourceTransferNodes[0] ?? null;
  const primaryKey = primaryNode ? transferNodeKey(primaryNode) : '';

  const primaryAlreadyInDest = useMemo(() => {
    if (!primaryNode || !destinationLookup) return false;
    return destinationLookup.findByKindAndSerial(primaryNode.kind, primaryNode.serial) !== null;
  }, [primaryNode, destinationLookup]);

  const scanSessionKey = `${serial ?? ''}|${existingMatch?.item.tab ?? ''}|${existingMatch?.item.id ?? ''}`;

  useEffect(() => {
    setMovePanelOpen(false);
    setMoving(false);
    setAcknowledgeConflicts(false);
    setPisoAdmin(existingMatch?.item.piso ?? '');
    if (existingMatch?.item.tab === 'admin_cargadores') {
      setEstadoBodega('FUNCIONAL');
    } else {
      setEstadoBodega('DANADO');
    }

    if (moveDestination && primaryKey && destinationLookup && sourceTransferNodes.length > 0) {
      setSelectedKeys(
        computeDefaultSelectedKeys({
          destination: moveDestination,
          primaryKey,
          sourceItems: sourceTransferNodes,
          destinationLookup,
        })
      );
    } else if (primaryKey) {
      setSelectedKeys([primaryKey]);
    } else {
      setSelectedKeys([]);
    }
    // Only reset move panel state when a different scanned item opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scanSessionKey]);

  useEffect(() => {
    setAcknowledgeConflicts(false);
  }, [selectedKeys]);

  const analysis = useMemo<TransferAnalysis | null>(() => {
    if (!moveDestination || !primaryKey || !destinationLookup || sourceTransferNodes.length === 0) {
      return null;
    }
    return analyzeTransfer({
      destination: moveDestination,
      primaryKey,
      sourceItems: sourceTransferNodes,
      selectedKeys,
      destinationLookup,
    });
  }, [moveDestination, primaryKey, destinationLookup, sourceTransferNodes, selectedKeys]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  function toggleNodeKey(key: string) {
    setSelectedKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  }

  const executableCount = analysis
    ? analysis.actions.filter((a) => a.action !== 'conflict_blocked').length
    : 0;

  const canConfirm =
    Boolean(analysis) &&
    !moving &&
    executableCount > 0 &&
    (!analysis?.hasConflicts || acknowledgeConflicts);

  async function handleConfirmMove() {
    if (!existingMatch || !moveDestination || !analysis || !canConfirm) return;
    setMoving(true);
    try {
      await onMoveItem({
        item: existingMatch.item,
        destination: moveDestination,
        estadoBodega,
        pisoAdmin: pisoAdmin.trim(),
        analysis,
      });
    } finally {
      setMoving(false);
    }
  }

  const destLabel = moveDestination === 'bodega' ? 'Bodega' : 'Edificio Administrativo';
  const originLabel = moveDestination === 'bodega' ? 'Edificio Administrativo' : 'Bodega';

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      className="m-auto w-[min(560px,calc(100vw-1.5rem))] max-h-[90dvh] rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl overflow-hidden"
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
                  <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 space-y-3">
                    {!movePanelOpen ? (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                          <ArrowRightLeft className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                          <span>
                            Actualmente en{' '}
                            <strong className="text-slate-900">{originLabel}</strong>
                          </span>
                          {primaryAlreadyInDest && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                              <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                              Ya existe en {destLabel}
                            </span>
                          )}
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
                              Estado en Bodega (para equipos nuevos en Bodega)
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

                        {/* Granular component selection checklist */}
                        {sourceTransferNodes.length > 0 && (
                          <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-slate-700">
                                Elige qué componentes trasladar ({selectedKeys.length} de{' '}
                                {sourceTransferNodes.length})
                              </span>
                              {sourceTransferNodes.length > 1 && (
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setSelectedKeys([primaryKey])}
                                    className="rounded-md border border-slate-200 bg-white hover:bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700 cursor-pointer"
                                  >
                                    Solo este
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setSelectedKeys(sourceTransferNodes.map(transferNodeKey))
                                    }
                                    className="rounded-md border border-slate-200 bg-white hover:bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700 cursor-pointer"
                                  >
                                    Todos
                                  </button>
                                </div>
                              )}
                            </div>

                            <div className="space-y-1.5">
                              {sourceTransferNodes.map((node) => {
                                const key = transferNodeKey(node);
                                const checked = selectedKeys.includes(key);
                                const planned = analysis?.actions.find(
                                  (a) => transferNodeKey(a.node) === key
                                );
                                const existsInDest =
                                  destinationLookup?.findByKindAndSerial(node.kind, node.serial) !==
                                  null;
                                const isMatching = Boolean(
                                  analysis?.matchingComplements.some(
                                    (m) => transferNodeKey(m) === key
                                  )
                                );
                                const isMissing = Boolean(
                                  analysis?.missingInDest.some((m) => transferNodeKey(m) === key)
                                );

                                let badgeText = checked ? 'Se moverá' : 'Se queda';
                                let badgeCls = checked
                                  ? 'bg-sky-50 border-sky-200 text-sky-700'
                                  : 'bg-slate-100 border-slate-200 text-slate-500';

                                if (planned?.action === 'conflict_blocked') {
                                  badgeText = 'Conflicto en destino';
                                  badgeCls = 'bg-rose-50 border-rose-200 text-rose-700';
                                } else if (existsInDest && isMatching) {
                                  badgeText = checked
                                    ? 'Ya coincide · quitar duplicado'
                                    : 'Ya coincide en destino';
                                  badgeCls = 'bg-emerald-50 border-emerald-200 text-emerald-700';
                                } else if (existsInDest) {
                                  badgeText = checked
                                    ? 'Ya existe · quitar duplicado'
                                    : 'Ya existe en destino';
                                  badgeCls = 'bg-amber-50 border-amber-200 text-amber-800';
                                } else if (isMissing) {
                                  badgeText = checked
                                    ? 'Falta en destino · se pasará'
                                    : 'Falta en destino (sin marcar)';
                                  badgeCls = 'bg-sky-50 border-sky-200 text-sky-700';
                                }

                                return (
                                  <label
                                    key={key}
                                    className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 cursor-pointer transition-colors ${
                                      checked
                                        ? 'border-sky-200 bg-white'
                                        : 'border-slate-200/80 bg-slate-50/50 opacity-85 hover:opacity-100'
                                    }`}
                                  >
                                    <div className="flex items-center gap-2 min-w-0">
                                      <input
                                        type="checkbox"
                                        checked={checked}
                                        onChange={() => toggleNodeKey(key)}
                                        className="rounded border-slate-300 text-sky-600 focus:ring-sky-500 shrink-0"
                                      />
                                      <span className="font-bold text-slate-800 shrink-0">
                                        {node.label}
                                      </span>
                                      <span className="font-mono text-slate-700 truncate">
                                        {node.serial}
                                      </span>
                                      {key === primaryKey && (
                                        <span className="text-[10px] text-slate-500 shrink-0">
                                          (escaneado)
                                        </span>
                                      )}
                                    </div>
                                    <span
                                      className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap shrink-0 ${badgeCls}`}
                                    >
                                      {badgeText}
                                    </span>
                                  </label>
                                );
                              })}
                            </div>

                            {nonMovableRelated.length > 0 && (
                              <p className="text-[11px] text-slate-500">
                                {nonMovableRelated.map((r) => `${r.etiquetaTipo} ${r.serial}`).join(', ')}{' '}
                                permanecerán en {originLabel}.
                              </p>
                            )}
                          </div>
                        )}

                        {/* Live analysis box: duplicates, missing complements, and conflicts */}
                        {analysis &&
                          (analysis.hasDuplicates ||
                            analysis.hasConflicts ||
                            analysis.extraInDest.length > 0) && (
                            <div className="space-y-2">
                              {analysis.conflicts.length > 0 && (
                                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 space-y-2">
                                  <div className="flex items-start gap-2 text-rose-800 font-bold">
                                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                                    <span>Tiene otro componente diferente en {destLabel}</span>
                                  </div>
                                  <ul className="list-disc pl-5 space-y-1 text-[11px] text-rose-800">
                                    {analysis.conflicts.map((c, idx) => (
                                      <li key={idx}>{c.message}</li>
                                    ))}
                                  </ul>
                                  <p className="text-[11px] text-rose-700">
                                    El componente en conflicto NO se sobrescribirá ni se eliminará de{' '}
                                    {originLabel}.
                                  </p>
                                  {executableCount > 0 && (
                                    <label className="flex items-start gap-2 pt-1 text-[11px] font-semibold text-rose-800 cursor-pointer select-none">
                                      <input
                                        type="checkbox"
                                        checked={acknowledgeConflicts}
                                        onChange={(e) => setAcknowledgeConflicts(e.target.checked)}
                                        className="mt-0.5 rounded border-rose-300 text-rose-600 focus:ring-rose-500"
                                      />
                                      <span>
                                        Entendido, conservar el componente de {destLabel} y aplicar solo los cambios sin conflicto
                                      </span>
                                    </label>
                                  )}
                                </div>
                              )}

                              {analysis.extraInDest.length > 0 && (
                                <div className="rounded-xl border border-amber-200 bg-amber-50 p-2.5 space-y-1">
                                  <div className="flex items-start gap-2 text-amber-900 font-bold">
                                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                                    <span>Aviso: ya tiene otro componente en {destLabel}</span>
                                  </div>
                                  <ul className="list-disc pl-5 space-y-0.5 text-[11px] text-amber-800">
                                    {analysis.extraInDest.map((ex, idx) => (
                                      <li key={idx}>{ex.message}</li>
                                    ))}
                                  </ul>
                                  <p className="text-[11px] text-amber-800">
                                    Ese componente se conservará intacto en {destLabel}.
                                  </p>
                                </div>
                              )}

                              {analysis.hasDuplicates && (
                                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-2.5 space-y-1 text-[11px] text-emerald-900">
                                  <div className="flex items-center gap-1.5 font-bold">
                                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                    <span>Análisis de duplicado en {destLabel}</span>
                                  </div>
                                  <p>
                                    El equipo ya existe en <strong>{destLabel}</strong>: se
                                    completarán datos faltantes y se eliminará el duplicado de{' '}
                                    <strong>{originLabel}</strong>.
                                  </p>
                                  {analysis.matchingComplements.length > 0 && (
                                    <p className="flex items-center gap-1">
                                      <Info className="w-3 h-3 shrink-0" />
                                      Mismos complementos en destino:{' '}
                                      <strong>
                                        {analysis.matchingComplements
                                          .map((m) => `${m.label} ${m.serial}`)
                                          .join(', ')}
                                      </strong>
                                    </p>
                                  )}
                                  {analysis.missingInDest.length > 0 && (
                                    <p className="flex items-center gap-1">
                                      <Info className="w-3 h-3 shrink-0" />
                                      Complementos faltantes en {destLabel}:{' '}
                                      <strong>
                                        {analysis.missingInDest
                                          .map((m) => `${m.label} ${m.serial}`)
                                          .join(', ')}
                                      </strong>
                                    </p>
                                  )}
                                </div>
                              )}
                            </div>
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
                            disabled={!canConfirm}
                            onClick={() => void handleConfirmMove()}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 disabled:opacity-50 disabled:cursor-not-allowed px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
                          >
                            <ArrowRightLeft className="w-3.5 h-3.5" />
                            {moving
                              ? 'Procesando...'
                              : analysis?.hasDuplicates
                                ? 'Sincronizar y eliminar duplicado'
                                : `Confirmar traslado (${executableCount})`}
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
