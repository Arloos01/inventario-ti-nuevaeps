import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  BatteryCharging,
  CheckCircle2,
  Clock,
  Laptop,
  Layers,
  Link2,
  MapPin,
  Monitor,
  PcCase,
  Plus,
  Save,
  Search,
  Trash2,
  UserX,
  X,
} from 'lucide-react';
import type {
  AdminCargadorItem,
  AdminEquipoInput,
  AdminEquipoItem,
  AdminMonitorItem,
  AdminSede,
} from '../types/inventory';
import { ResponsableCell, ResponsableField } from './ResponsableField';
import { SerialInputWithScan } from './SerialInputWithScan';
import { findDuplicateSerial } from '../lib/serialValidation';

interface AdminEquiposViewProps {
  sede: AdminSede;
  items: AdminEquipoItem[];
  monitores?: AdminMonitorItem[];
  cargadores?: AdminCargadorItem[];
  onLinkMonitor?: (monitorId: string, pcId: string | null) => Promise<boolean>;
  onLinkCargador?: (cargadorId: string, pcId: string | null) => Promise<boolean>;
  onCreate: (input: AdminEquipoInput) => Promise<AdminEquipoItem | null>;
  onUpdate: (
    id: string,
    patch: Partial<AdminEquipoInput>,
    msg?: string
  ) => Promise<AdminEquipoItem | null>;
  onDelete: (item: AdminEquipoItem) => void;
  externalCreateTrigger: number;
  prefillSerial?: string | null;
  onConsumedPrefill?: () => void;
  editItemId?: string | null;
  onConsumedEdit?: () => void;
}

type StatusFilter = 'all' | 'ok' | 'novedad' | 'sin_dato';
type TipoFilter = 'all' | 'ESCRITORIO' | 'PORTATIL';
type SortKey =
  | 'agrupacion'
  | 'tipo'
  | 'modelo'
  | 'serial_cpu'
  | 'serial_monitor'
  | 'serial_cargador'
  | 'responsable'
  | 'piso'
  | 'observacion'
  | 'cmdb';
type SortDir = 'asc' | 'desc';

const collator = new Intl.Collator('es', { numeric: true, sensitivity: 'base' });

const MODELOS_PREDEFINIDOS = [
  'HP ELITEDESK 705 G3',
  'HP ELITEDESK 705 G4',
  'HP PRODESK 400 G6 DM',
  'HP PRO SFF 400 G9',
  'HP PROBOOK 645 G3',
  'HP PROBOOK 445R G6',
  'HP PROBOOK 445 G7',
  'HP PROBOOK 440 G8',
  'HP PROBOOK 445 G8',
  'HP PROBOOK 445 G10',
  'LENOVO V14 G4 IRU',
] as const;

function normalizeStr(v: string): string {
  return v
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function classifyStatus(item: AdminEquipoItem, isMunicipios: boolean): 'ok' | 'novedad' | 'sin_dato' {
  const obs = (item.observacion ?? '').trim().toUpperCase();
  const cmdb = (item.cmdb ?? '').trim();
  const hasSerial = Boolean((item.serial_cpu ?? '').trim() || (item.serial_monitor ?? '').trim());

  if (isMunicipios) {
    if (!hasSerial && !obs) return 'sin_dato';
    if (obs === 'OK' && !cmdb) return 'ok';
    if (obs || cmdb) return 'novedad';
    return 'sin_dato';
  }

  if (obs === 'OK' && !cmdb) return 'ok';
  if (obs || cmdb) return 'novedad';
  return 'sin_dato';
}

function TipoBadge({ tipo }: { tipo: string | null }) {
  const t = (tipo ?? '').toUpperCase();
  if (t === 'PORTATIL') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 whitespace-nowrap">
        <Laptop className="w-3 h-3" aria-hidden="true" />
        PORTÁTIL
      </span>
    );
  }
  if (t === 'ESCRITORIO') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 border border-sky-200 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700 whitespace-nowrap">
        <PcCase className="w-3 h-3" aria-hidden="true" />
        ESCRITORIO
      </span>
    );
  }
  return (
    <span className="inline-flex rounded-full bg-slate-100 border border-slate-200 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 whitespace-nowrap">
      SIN ASIGNAR
    </span>
  );
}

function ObservacionCell({ observacion }: { observacion: string | null }) {
  const obs = (observacion ?? '').trim().toUpperCase();
  if (!obs) return <span className="text-slate-400">—</span>;
  if (obs === 'OK') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 whitespace-nowrap">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
        OK
      </span>
    );
  }
  const isDanger = /AVERIA|DAÑAD|NO PERTENECE|NO CONCUERDA|NO ENCONTRADA/i.test(obs);
  return (
    <span
      className={`inline-flex items-start gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold leading-snug max-w-[260px] break-words ${
        isDanger
          ? 'bg-rose-50 border-rose-200 text-rose-700'
          : 'bg-amber-50 border-amber-200 text-amber-800'
      }`}
    >
      {obs}
    </span>
  );
}

export function AdminEquiposView({
  sede,
  items,
  monitores = [],
  cargadores = [],
  onLinkMonitor,
  onLinkCargador,
  onCreate,
  onUpdate,
  onDelete,
  externalCreateTrigger,
  prefillSerial,
  onConsumedPrefill,
  editItemId,
  onConsumedEdit,
}: AdminEquiposViewProps) {
  const isMunicipios = sede === 'municipios_atlantico';

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [tipoFilter, setTipoFilter] = useState<TipoFilter>('all');
  const [ubicacionFilter, setUbicacionFilter] = useState('all');
  const [sortKey, setSortKey] = useState<SortKey | null>(null);
  const [sortDir, setSortDir] = useState<SortDir>('asc');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdminEquipoItem | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  // Form fields
  const [tipo, setTipo] = useState('ESCRITORIO');
  const [modelo, setModelo] = useState('');
  const [modeloCustom, setModeloCustom] = useState(false);
  const [serialCpu, setSerialCpu] = useState('');
  const [serialMonitor, setSerialMonitor] = useState('');
  const [tieneCargador, setTieneCargador] = useState<'SI TIENE' | 'NO TIENE'>('NO TIENE');
  const [responsable, setResponsable] = useState('');
  const [agrupacion, setAgrupacion] = useState(isMunicipios ? '' : 'BARRANQUILLA REGIONAL');
  const [piso, setPiso] = useState('');
  const [observacion, setObservacion] = useState('');
  const [cmdb, setCmdb] = useState('');
  const [otroResponsable, setOtroResponsable] = useState('');
  const [pendingMonitorIds, setPendingMonitorIds] = useState<string[]>([]);
  const [monQuery, setMonQuery] = useState('');
  const [showMonList, setShowMonList] = useState(false);
  const [pendingCargadorIds, setPendingCargadorIds] = useState<string[]>([]);
  const [carQuery, setCarQuery] = useState('');
  const [showCarList, setShowCarList] = useState(false);
  const [saving, setSaving] = useState(false);

  function pcTieneCargador(row: AdminEquipoItem): boolean {
    if (!isMunicipios && cargadores.some((c) => c.pc_id === row.id)) return true;
    const val = (row.serial_cargador ?? '').trim().toUpperCase();
    return Boolean(val && val !== 'NO TIENE' && val !== 'N/A');
  }

  // Reset filters when switching sede
  useEffect(() => {
    setSearch('');
    setStatusFilter('all');
    setTipoFilter('all');
    setUbicacionFilter('all');
    setSortKey(null);
  }, [sede]);

  const prevTrigger = useRef(externalCreateTrigger);
  useEffect(() => {
    if (externalCreateTrigger !== prevTrigger.current) {
      prevTrigger.current = externalCreateTrigger;
      openCreate();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalCreateTrigger]);

  useEffect(() => {
    if (prefillSerial) {
      openCreate(prefillSerial);
      onConsumedPrefill?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefillSerial]);

  useEffect(() => {
    if (editItemId) {
      const target = items.find((i) => i.id === editItemId);
      if (target) openEdit(target);
      onConsumedEdit?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editItemId]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (modalOpen && !dialog.open) dialog.showModal();
    else if (!modalOpen && dialog.open) dialog.close();
  }, [modalOpen]);

  function openCreate(initialSerial = '') {
    setEditing(null);
    setTipo('ESCRITORIO');
    setModelo('');
    setModeloCustom(false);
    setSerialCpu(initialSerial);
    setSerialMonitor('');
    setTieneCargador('NO TIENE');
    setResponsable('');
    setAgrupacion(isMunicipios ? '' : 'BARRANQUILLA REGIONAL');
    setPiso('');
    setObservacion('OK');
    setCmdb('');
    setOtroResponsable('');
    setPendingMonitorIds([]);
    setMonQuery('');
    setShowMonList(false);
    setPendingCargadorIds([]);
    setCarQuery('');
    setShowCarList(false);
    setModalOpen(true);
  }

  function openEdit(row: AdminEquipoItem) {
    setEditing(row);
    setTipo(row.tipo ?? '');
    const m = (row.modelo ?? '').toUpperCase();
    const isPredefined =
      !m || MODELOS_PREDEFINIDOS.includes(m as (typeof MODELOS_PREDEFINIDOS)[number]);
    setModelo(m);
    setModeloCustom(!isPredefined);
    setSerialCpu(row.serial_cpu ?? '');
    setSerialMonitor(row.serial_monitor ?? '');
    setTieneCargador(pcTieneCargador(row) ? 'SI TIENE' : 'NO TIENE');
    setResponsable(row.responsable ?? '');
    setAgrupacion(row.agrupacion ?? (isMunicipios ? '' : 'BARRANQUILLA REGIONAL'));
    setPiso(row.piso ?? '');
    setObservacion(row.observacion ?? '');
    setCmdb(row.cmdb ?? '');
    setOtroResponsable(row.otro_responsable ?? '');
    setPendingMonitorIds([]);
    setMonQuery('');
    setShowMonList(false);
    setPendingCargadorIds([]);
    setCarQuery('');
    setShowCarList(false);
    setModalOpen(true);
  }

  function toggleSort(key: SortKey) {
    if (sortKey !== key) {
      setSortKey(key);
      setSortDir('asc');
    } else if (sortDir === 'asc') {
      setSortDir('desc');
    } else {
      setSortKey(null);
    }
  }

  function SortIcon({ col }: { col: SortKey }) {
    if (sortKey !== col) {
      return <ArrowUpDown className="w-3 h-3 text-slate-400 opacity-60 shrink-0" aria-hidden="true" />;
    }
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-sky-600 shrink-0" aria-hidden="true" />
    ) : (
      <ArrowDown className="w-3 h-3 text-sky-600 shrink-0" aria-hidden="true" />
    );
  }

  const duplicateCpu = useMemo(() => {
    if (!serialCpu.trim()) return null;
    return findDuplicateSerial(items, (i) => i.serial_cpu ?? '', serialCpu, editing?.id);
  }, [items, serialCpu, editing?.id]);

  // Linked monitors for PC (in Edificio Administrativo)
  const linkedMonitors = useMemo(() => {
    if (isMunicipios) return [];
    if (editing) return monitores.filter((m) => m.pc_id === editing.id);
    return monitores.filter((m) => pendingMonitorIds.includes(m.id));
  }, [isMunicipios, editing, monitores, pendingMonitorIds]);

  const availableMonitors = useMemo(() => {
    if (isMunicipios) return [];
    const linkedSet = new Set(linkedMonitors.map((m) => m.id));
    const tokens = normalizeStr(monQuery).split(/\s+/).filter(Boolean);
    const pool = monitores.filter((m) => !linkedSet.has(m.id));
    if (tokens.length === 0) return pool.slice(0, 10);
    return pool
      .filter((m) => {
        const hay = normalizeStr(
          [m.serial, m.responsable, m.piso ? `piso ${m.piso}` : null].filter(Boolean).join(' ')
        );
        return tokens.every((t) => hay.includes(t));
      })
      .slice(0, 10);
  }, [isMunicipios, monitores, linkedMonitors, monQuery]);

  // Linked chargers for PC (in Edificio Administrativo)
  const linkedCargadores = useMemo(() => {
    if (isMunicipios) return [];
    if (editing) return cargadores.filter((c) => c.pc_id === editing.id);
    return cargadores.filter((c) => pendingCargadorIds.includes(c.id));
  }, [isMunicipios, editing, cargadores, pendingCargadorIds]);

  const availableCargadores = useMemo(() => {
    if (isMunicipios) return [];
    const linkedSet = new Set(linkedCargadores.map((c) => c.id));
    const tokens = normalizeStr(carQuery).split(/\s+/).filter(Boolean);
    const pool = cargadores.filter((c) => !linkedSet.has(c.id));
    if (tokens.length === 0) return pool.slice(0, 10);
    return pool
      .filter((c) => {
        const hay = normalizeStr(
          [c.serial, c.responsable, c.piso ? `piso ${c.piso}` : null].filter(Boolean).join(' ')
        );
        return tokens.every((t) => hay.includes(t));
      })
      .slice(0, 10);
  }, [isMunicipios, cargadores, linkedCargadores, carQuery]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!responsable.trim() && !serialCpu.trim() && !serialMonitor.trim()) return;
    setSaving(true);
    try {
      const finalCargador = isMunicipios
        ? null
        : tieneCargador === 'SI TIENE' || pendingCargadorIds.length > 0
          ? 'SI TIENE'
          : 'NO TIENE';

      const payload: AdminEquipoInput = {
        sede,
        tipo: tipo.trim() || null,
        modelo: modelo.trim() || null,
        serial_cpu: serialCpu.trim() || null,
        serial_monitor: isMunicipios ? serialMonitor.trim() || null : editing?.serial_monitor ?? null,
        serial_cargador: finalCargador,
        responsable: responsable.trim() || null,
        agrupacion: agrupacion.trim() || (isMunicipios ? null : 'BARRANQUILLA REGIONAL'),
        piso: isMunicipios ? null : piso.trim() || null,
        observacion: observacion.trim() || null,
        cmdb: cmdb.trim() || null,
        otro_responsable: isMunicipios ? otroResponsable.trim() || null : null,
      };
      if (editing) {
        const upd = await onUpdate(editing.id, payload);
        if (!upd) return;
      } else {
        const created = await onCreate(payload);
        if (!created) return;
        if (!isMunicipios && onLinkMonitor && pendingMonitorIds.length > 0) {
          for (const mid of pendingMonitorIds) {
            await onLinkMonitor(mid, created.id);
          }
        }
        if (!isMunicipios && onLinkCargador && pendingCargadorIds.length > 0) {
          for (const cid of pendingCargadorIds) {
            await onLinkCargador(cid, created.id);
          }
        }
      }
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  }

  const stats = useMemo(() => {
    let ok = 0;
    let novedad = 0;
    let sinDato = 0;
    for (const item of items) {
      const st = classifyStatus(item, isMunicipios);
      if (st === 'ok') ok += 1;
      else if (st === 'novedad') novedad += 1;
      else sinDato += 1;
    }
    return { total: items.length, ok, novedad, sinDato };
  }, [items, isMunicipios]);

  const ubicaciones = useMemo(() => {
    const set = new Set<string>();
    for (const item of items) {
      const val = isMunicipios ? item.agrupacion : item.piso;
      if (val && val.trim()) set.add(val.trim().toUpperCase());
    }
    return [...set].sort((a, b) => collator.compare(a, b));
  }, [items, isMunicipios]);

  const filtered = useMemo(() => {
    const tokens = normalizeStr(search).split(/\s+/).filter(Boolean);
    const list = items.filter((item) => {
      if (statusFilter !== 'all' && classifyStatus(item, isMunicipios) !== statusFilter) {
        return false;
      }
      if (tipoFilter !== 'all' && (item.tipo ?? '').toUpperCase() !== tipoFilter) {
        return false;
      }
      if (ubicacionFilter !== 'all') {
        const val = ((isMunicipios ? item.agrupacion : item.piso) ?? '').trim().toUpperCase();
        if (val !== ubicacionFilter) return false;
      }
      if (tokens.length === 0) return true;
      const hay = normalizeStr(
        [
          item.tipo,
          item.modelo,
          item.serial_cpu,
          isMunicipios ? item.serial_monitor : null,
          item.serial_cargador,
          item.responsable,
          item.agrupacion,
          item.piso,
          item.observacion,
          item.cmdb,
          item.otro_responsable,
        ]
          .filter(Boolean)
          .join(' ')
      );
      return tokens.every((t) => hay.includes(t));
    });

    if (!sortKey) return list;

    return [...list].sort((a, b) => {
      const va = (a[sortKey] ?? '').trim();
      const vb = (b[sortKey] ?? '').trim();
      if (!va && !vb) return 0;
      if (!va) return 1;
      if (!vb) return -1;
      const cmp = collator.compare(va, vb);
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [items, isMunicipios, search, statusFilter, tipoFilter, ubicacionFilter, sortKey, sortDir]);

  const kpiCards: Array<{
    key: StatusFilter;
    label: string;
    count: number;
    icon: typeof Layers;
    activeClass: string;
    iconWrapClass: string;
    barClass: string;
  }> = [
    {
      key: 'all',
      label: isMunicipios ? 'Total registros' : 'Total PCs',
      count: stats.total,
      icon: Layers,
      activeClass: 'border-sky-500/80 ring-2 ring-sky-500/20',
      iconWrapClass: 'bg-sky-50 text-sky-700 border-sky-200',
      barClass: 'bg-sky-500',
    },
    {
      key: 'ok',
      label: isMunicipios ? 'Con equipo (OK)' : 'Estado OK',
      count: stats.ok,
      icon: CheckCircle2,
      activeClass: 'border-emerald-500/80 ring-2 ring-emerald-500/20',
      iconWrapClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      barClass: 'bg-emerald-500',
    },
    {
      key: 'novedad',
      label: 'Con novedad / CMDB',
      count: stats.novedad,
      icon: AlertTriangle,
      activeClass: 'border-amber-500/80 ring-2 ring-amber-500/20',
      iconWrapClass: 'bg-amber-50 text-amber-800 border-amber-200',
      barClass: 'bg-amber-500',
    },
    {
      key: 'sin_dato',
      label: isMunicipios ? 'Sin equipo asignado' : 'Sin observación',
      count: stats.sinDato,
      icon: isMunicipios ? UserX : Clock,
      activeClass: 'border-indigo-500/80 ring-2 ring-indigo-500/20',
      iconWrapClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
      barClass: 'bg-indigo-500',
    },
  ];

  const columns: Array<{ key: SortKey; label: string }> = isMunicipios
    ? [
        { key: 'agrupacion', label: 'Municipio' },
        { key: 'tipo', label: 'Tipo' },
        { key: 'modelo', label: 'Modelo' },
        { key: 'serial_cpu', label: 'Serial CPU' },
        { key: 'serial_monitor', label: 'Serial Monitor' },
        { key: 'responsable', label: 'Responsable' },
        { key: 'observacion', label: 'Observación' },
        { key: 'cmdb', label: 'CMDB / Otro Resp.' },
      ]
    : [
        { key: 'tipo', label: 'Tipo' },
        { key: 'modelo', label: 'Modelo' },
        { key: 'serial_cpu', label: 'Serial CPU' },
        { key: 'serial_cargador', label: 'Cargador' },
        { key: 'responsable', label: 'Responsable' },
        { key: 'piso', label: 'Piso' },
        { key: 'observacion', label: 'Observación' },
        { key: 'cmdb', label: 'CMDB' },
      ];

  return (
    <div className="space-y-5">
      {/* Section Hero Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3.5">
          <div
            className={`w-11 h-11 rounded-2xl border flex items-center justify-center shadow-xs shrink-0 ${
              isMunicipios
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : 'bg-sky-50 border-sky-200 text-sky-700'
            }`}
          >
            {isMunicipios ? (
              <MapPin className="w-5 h-5" aria-hidden="true" />
            ) : (
              <PcCase className="w-5 h-5" aria-hidden="true" />
            )}
          </div>
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-slate-900">
              {isMunicipios ? 'Municipios Atlántico' : 'PC'}
            </h1>
            <p className="text-xs text-slate-500">
              {isMunicipios
                ? 'Control de equipos y responsables en municipios del Atlántico'
                : 'Edificio Administrativo · Escritorios y portátiles por piso (monitores relacionados al hacer clic)'}
            </p>
          </div>
        </div>

        {/* Segmented Tipo Filter */}
        <div className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-white border border-slate-200 p-1 shadow-xs text-xs font-semibold">
          {(
            [
              { id: 'all', label: 'Todos' },
              { id: 'ESCRITORIO', label: 'Escritorio' },
              { id: 'PORTATIL', label: 'Portátil' },
            ] as Array<{ id: TipoFilter; label: string }>
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setTipoFilter(opt.id)}
              className={`rounded-lg px-3 py-1.5 transition-colors cursor-pointer ${
                tipoFilter === opt.id
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* 4 Interactive KPI Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          const active = statusFilter === card.key;
          const pct = stats.total > 0 ? Math.round((card.count / stats.total) * 100) : 0;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => setStatusFilter(card.key)}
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
                    style={{
                      width: `${card.key === 'all' ? (stats.total > 0 ? 100 : 0) : pct}%`,
                    }}
                  />
                </div>
                <span className="text-[10px] font-semibold tabular-nums text-slate-500 w-8 text-right">
                  {card.key === 'all' ? (stats.total > 0 ? '100%' : '0%') : `${pct}%`}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Elevated Table Card */}
      <div className="surface-card bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[240px]">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                isMunicipios
                  ? 'Buscar por municipio, serial CPU, monitor, modelo, responsable u observación...'
                  : 'Buscar por serial CPU, cargador, modelo, piso, responsable, CMDB u observación...'
              }
              className="w-full pl-10 pr-3 py-2.5 text-sm rounded-xl border border-slate-300 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/40"
            />
          </div>

          <select
            aria-label={isMunicipios ? 'Filtrar por municipio' : 'Filtrar por piso'}
            value={ubicacionFilter}
            onChange={(e) => setUbicacionFilter(e.target.value)}
            className="text-xs font-semibold rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-slate-700 cursor-pointer"
          >
            <option value="all">{isMunicipios ? 'Todos los municipios' : 'Todos los pisos'}</option>
            {ubicaciones.map((u) => (
              <option key={u} value={u}>
                {isMunicipios ? u : `PISO ${u}`}
              </option>
            ))}
          </select>

          {(statusFilter !== 'all' ||
            tipoFilter !== 'all' ||
            ubicacionFilter !== 'all' ||
            sortKey !== null) && (
            <button
              type="button"
              onClick={() => {
                setStatusFilter('all');
                setTipoFilter('all');
                setUbicacionFilter('all');
                setSortKey(null);
              }}
              className="text-xs font-semibold text-sky-700 hover:underline px-2 py-1 cursor-pointer"
            >
              Limpiar
            </button>
          )}
        </div>

        <div className="table-wrapper max-h-[66vh]">
          <table className="w-full min-w-[900px] border-separate border-spacing-0 text-left text-xs">
            <thead className="sticky top-0 z-10 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                {columns.map((col) => (
                  <th key={col.key} scope="col" className="border-b border-slate-200 px-4 py-3.5">
                    <button
                      type="button"
                      onClick={() => toggleSort(col.key)}
                      className="inline-flex items-center gap-1.5 uppercase tracking-wider hover:text-slate-900 cursor-pointer whitespace-nowrap"
                    >
                      <span>{col.label}</span>
                      <SortIcon col={col.key} />
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={columns.length} className="px-6 py-16 text-center">
                    <div className="natural-case flex flex-col items-center justify-center max-w-sm mx-auto space-y-3">
                      <div className="w-14 h-14 rounded-2xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-700">
                        {isMunicipios ? (
                          <MapPin className="w-7 h-7" aria-hidden="true" />
                        ) : (
                          <PcCase className="w-7 h-7" aria-hidden="true" />
                        )}
                      </div>
                      <div className="space-y-1">
                        <div className="text-sm font-bold text-slate-900">
                          {items.length === 0
                            ? 'Aún no hay equipos registrados'
                            : 'Sin resultados para tu búsqueda'}
                        </div>
                        <p className="text-xs text-slate-500">
                          {items.length === 0
                            ? 'Agrega el primer equipo o escanéalo desde arriba.'
                            : 'Prueba otro serial, responsable o quita los filtros activos.'}
                        </p>
                      </div>
                      {items.length === 0 && (
                        <button
                          type="button"
                          onClick={() => openCreate()}
                          className="mt-1 inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-600 hover:to-blue-700 px-4 py-2 text-xs font-semibold text-white shadow-md shadow-sky-500/20 cursor-pointer"
                        >
                          <Plus className="w-4 h-4" aria-hidden="true" />
                          Agregar equipo
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              )}

              {filtered.map((item) => (
                <tr
                  key={item.id}
                  onClick={() => openEdit(item)}
                  className="hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  {isMunicipios && (
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span className="inline-flex rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                        {item.agrupacion ?? '—'}
                      </span>
                    </td>
                  )}
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <TipoBadge tipo={item.tipo} />
                  </td>
                  <td className="px-4 py-3.5 font-medium text-slate-800 whitespace-nowrap">
                    {item.modelo ?? '—'}
                  </td>
                  <td className="px-4 py-3.5 font-mono text-[13px] font-semibold text-slate-900 whitespace-nowrap">
                    {item.serial_cpu ?? '—'}
                  </td>
                  {isMunicipios ? (
                    <td className="px-4 py-3.5 font-mono text-slate-700 whitespace-nowrap">
                      {item.serial_monitor ?? '—'}
                    </td>
                  ) : (
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      {pcTieneCargador(item) ? (
                        <span className="inline-flex rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                          SÍ TIENE
                        </span>
                      ) : (
                        <span className="inline-flex rounded-full bg-slate-100 border border-slate-200 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                          NO TIENE
                        </span>
                      )}
                    </td>
                  )}
                  <td className="px-4 py-3.5 font-medium text-slate-900">
                    <ResponsableCell value={item.responsable} />
                  </td>
                  {!isMunicipios && (
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      {item.piso ? (
                        <span className="inline-flex items-center justify-center min-w-[2rem] rounded-lg bg-slate-100 border border-slate-200/80 px-2 py-0.5 font-mono text-xs font-bold text-slate-700">
                          {item.piso}
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                  )}
                  <td className="px-4 py-3.5">
                    <ObservacionCell observacion={item.observacion} />
                  </td>
                  <td className="px-4 py-3.5 text-slate-700 max-w-[220px]">
                    <div className="space-y-0.5 break-words">
                      {item.cmdb && <div>{item.cmdb}</div>}
                      {isMunicipios && item.otro_responsable && (
                        <div className="text-[11px] font-semibold text-amber-800">
                          OTRO: {item.otro_responsable}
                        </div>
                      )}
                      {!item.cmdb && !(isMunicipios && item.otro_responsable) && (
                        <span className="text-slate-400">—</span>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3 text-xs text-slate-500">
          <span>
            Mostrando <strong className="text-slate-800">{filtered.length}</strong> de{' '}
            <strong className="text-slate-800">{items.length}</strong> registros
          </span>
          <span>
            {isMunicipios
              ? 'Haz clic en cualquier fila para editar o eliminar · Clic en columnas para ordenar'
              : 'Haz clic en cualquier fila para editar, ver/relacionar monitor o eliminar · Clic en columnas para ordenar'}
          </span>
        </div>
      </div>

      {/* Create / Edit Modal */}
      <dialog
        ref={dialogRef}
        onClose={() => setModalOpen(false)}
        onClick={(e) => {
          if (e.target === dialogRef.current) setModalOpen(false);
        }}
        className="m-auto w-[min(560px,calc(100vw-1.5rem))] max-h-[90vh] rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl overflow-hidden"
      >
        <form onSubmit={handleSubmit} className="flex flex-col max-h-[90vh]">
          <div className="flex items-center justify-between bg-slate-900 text-white px-5 py-4 shrink-0">
            <h2 className="text-sm font-bold truncate">
              {editing
                ? `Editar PC · ${editing.serial_cpu ?? editing.responsable ?? ''}`
                : isMunicipios
                  ? 'Nuevo registro · Municipios Atlántico'
                  : 'Nuevo PC · Edificio Administrativo'}
            </h2>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="p-1 rounded-lg text-slate-300 hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-5 space-y-3 text-xs overflow-y-auto">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Tipo</label>
                <select
                  value={tipo}
                  onChange={(e) => setTipo(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm uppercase"
                >
                  <option value="ESCRITORIO">ESCRITORIO</option>
                  <option value="PORTATIL">PORTÁTIL</option>
                  {isMunicipios && <option value="">SIN ASIGNAR</option>}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-medium text-slate-700">Modelo</label>
                  <button
                    type="button"
                    onClick={() => setModeloCustom((c) => !c)}
                    className="text-[11px] font-semibold text-sky-700 hover:underline cursor-pointer"
                  >
                    {modeloCustom ? 'Elegir lista' : 'Escribir otro'}
                  </button>
                </div>
                {modeloCustom ? (
                  <input
                    type="text"
                    value={modelo}
                    onChange={(e) => setModelo(e.target.value)}
                    placeholder="Ej. HP ELITEDESK 705 G4"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
                  />
                ) : (
                  <select
                    value={modelo}
                    onChange={(e) => setModelo(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm uppercase"
                  >
                    <option value="">Seleccionar modelo...</option>
                    {MODELOS_PREDEFINIDOS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">Serial CPU</label>
              <SerialInputWithScan
                value={serialCpu}
                onChange={setSerialCpu}
                required={false}
                placeholder="Ej. MXL8232QLR"
                scanTitle="Escanear serial CPU"
              />
              {duplicateCpu && (
                <p role="alert" className="mt-1.5 text-[11px] font-semibold text-amber-800">
                  Aviso: el serial CPU {duplicateCpu.serial_cpu} ya figura en otro registro (
                  {duplicateCpu.responsable ?? 'sin responsable'}).
                </p>
              )}
            </div>

            {isMunicipios ? (
              <div>
                <label className="block font-medium text-slate-700 mb-1">Serial Monitor</label>
                <SerialInputWithScan
                  value={serialMonitor}
                  onChange={setSerialMonitor}
                  required={false}
                  placeholder="Ej. 3CQ933271L"
                  scanTitle="Escanear serial Monitor"
                />
              </div>
            ) : (
              <div>
                <label className="block font-medium text-slate-700 mb-1">¿Tiene cargador?</label>
                <select
                  value={tieneCargador}
                  onChange={(e) => setTieneCargador(e.target.value as 'SI TIENE' | 'NO TIENE')}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm uppercase"
                >
                  <option value="NO TIENE">NO TIENE</option>
                  <option value="SI TIENE">SÍ TIENE</option>
                </select>
              </div>
            )}

            <ResponsableField value={responsable} onChange={setResponsable} />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  {isMunicipios ? 'Municipio *' : 'Agrupación'}
                </label>
                <input
                  type="text"
                  required={isMunicipios}
                  value={agrupacion}
                  onChange={(e) => setAgrupacion(e.target.value)}
                  placeholder={isMunicipios ? 'Ej. SOLEDAD, BARANOA...' : 'BARRANQUILLA REGIONAL'}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
                />
              </div>

              {!isMunicipios && (
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Piso</label>
                  <input
                    type="text"
                    value={piso}
                    onChange={(e) => setPiso(e.target.value)}
                    placeholder="1, 2, 3, 4, 5, TT..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
                  />
                </div>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="font-medium text-slate-700">Observación</label>
                <button
                  type="button"
                  onClick={() => setObservacion('OK')}
                  className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                >
                  Marcar OK
                </button>
              </div>
              <input
                type="text"
                value={observacion}
                onChange={(e) => setObservacion(e.target.value)}
                placeholder="Ej. OK, CAMBIAR PISO, OTRO RESPONSABLE..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
              />
            </div>

            <div className={isMunicipios ? 'grid grid-cols-1 sm:grid-cols-2 gap-3' : ''}>
              <div>
                <label className="block font-medium text-slate-700 mb-1">CMDB</label>
                <input
                  type="text"
                  value={cmdb}
                  onChange={(e) => setCmdb(e.target.value)}
                  placeholder="Responsable o nota en CMDB (opcional)"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
                />
              </div>

              {isMunicipios && (
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Otro Responsable</label>
                  <input
                    type="text"
                    value={otroResponsable}
                    onChange={(e) => setOtroResponsable(e.target.value)}
                    placeholder="Opcional"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
                  />
                </div>
              )}
            </div>

            {/* Monitor relacionado (en Edificio Administrativo) */}
            {!isMunicipios && onLinkMonitor && (
              <div className="pt-3 mt-3 border-t border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700">
                    <Link2 className="w-3.5 h-3.5 text-sky-600" aria-hidden="true" />
                    Monitor relacionado ({linkedMonitors.length})
                  </span>
                  <span className="text-[11px] text-slate-400">Se refleja en Monitores</span>
                </div>

                {linkedMonitors.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {linkedMonitors.map((m) => (
                      <div
                        key={m.id}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 pl-2.5 pr-1.5 py-1.5 max-w-full"
                      >
                        <Monitor className="w-3.5 h-3.5 text-violet-600 shrink-0" />
                        <span className="rounded-full border border-violet-200 bg-violet-50 px-1.5 py-0.5 text-[10px] font-semibold text-violet-700 shrink-0">
                          Monitor
                        </span>
                        <span className="font-mono text-xs font-semibold text-slate-900 truncate">
                          {m.serial}
                        </span>
                        {m.piso && (
                          <span className="text-[11px] text-slate-500">· Piso {m.piso}</span>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            if (editing) void onLinkMonitor(m.id, null);
                            else setPendingMonitorIds((prev) => prev.filter((id) => id !== m.id));
                          }}
                          title="Quitar relación"
                          className="ml-0.5 p-0.5 rounded-full text-slate-400 hover:text-rose-700 hover:bg-rose-100 cursor-pointer shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="space-y-1.5">
                  <div className="relative">
                    <Search
                      className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={monQuery}
                      onFocus={() => setShowMonList(true)}
                      onChange={(e) => {
                        setMonQuery(e.target.value);
                        setShowMonList(true);
                      }}
                      placeholder="Escribe el serial del monitor para relacionar..."
                      className="w-full pl-8 pr-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                  </div>

                  {(showMonList || monQuery.trim().length > 0) && (
                    <div className="max-h-36 overflow-y-auto rounded-lg border border-slate-200 bg-white divide-y divide-slate-100 shadow-xs">
                      {availableMonitors.length === 0 ? (
                        <div className="px-3 py-2.5 text-[11px] text-slate-400 text-center">
                          No se encontró ningún monitor con “{monQuery}”.
                        </div>
                      ) : (
                        availableMonitors.map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => {
                              if (editing) void onLinkMonitor(m.id, editing.id);
                              else setPendingMonitorIds((prev) => [...prev, m.id]);
                              setMonQuery('');
                              setShowMonList(false);
                            }}
                            className="w-full flex items-center justify-between gap-2 px-3 py-2 text-left hover:bg-sky-50 transition-colors cursor-pointer"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <Monitor className="w-3.5 h-3.5 text-violet-600 shrink-0" />
                              <span className="font-mono text-xs font-semibold text-slate-900 truncate">
                                {m.serial}
                              </span>
                              <span className="text-[11px] text-slate-500 truncate">
                                {[m.responsable, m.piso ? `Piso ${m.piso}` : null]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </span>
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
              </div>
            )}
            {/* Cargador relacionado (en Edificio Administrativo) */}
            {!isMunicipios && onLinkCargador && (
              <div className="pt-3 mt-3 border-t border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700">
                    <BatteryCharging className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                    Cargador relacionado ({linkedCargadores.length})
                  </span>
                  <span className="text-[11px] text-slate-400">Se refleja en Cargadores</span>
                </div>

                {linkedCargadores.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {linkedCargadores.map((c) => (
                      <div
                        key={c.id}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 pl-2.5 pr-1.5 py-1.5 max-w-full"
                      >
                        <BatteryCharging className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        <span className="rounded-full border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 shrink-0">
                          Cargador
                        </span>
                        <span className="font-mono text-xs font-semibold text-slate-900 truncate">
                          {c.serial}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            if (editing) void onLinkCargador(c.id, null);
                            else setPendingCargadorIds((prev) => prev.filter((id) => id !== c.id));
                          }}
                          title="Quitar relación"
                          className="ml-0.5 p-0.5 rounded-full text-slate-400 hover:text-rose-700 hover:bg-rose-100 cursor-pointer shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="space-y-1.5">
                  <div className="relative">
                    <Search
                      className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={carQuery}
                      onFocus={() => setShowCarList(true)}
                      onChange={(e) => {
                        setCarQuery(e.target.value);
                        setShowCarList(true);
                      }}
                      placeholder="Escribe el serial del cargador para relacionar..."
                      className="w-full pl-8 pr-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                  </div>

                  {(showCarList || carQuery.trim().length > 0) && (
                    <div className="max-h-36 overflow-y-auto rounded-lg border border-slate-200 bg-white divide-y divide-slate-100 shadow-xs">
                      {availableCargadores.length === 0 ? (
                        <div className="px-3 py-2.5 text-[11px] text-slate-400 text-center">
                          No se encontró ningún cargador con “{carQuery}”.
                        </div>
                      ) : (
                        availableCargadores.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => {
                              if (editing) void onLinkCargador(c.id, editing.id);
                              else setPendingCargadorIds((prev) => [...prev, c.id]);
                              setTieneCargador('SI TIENE');
                              setCarQuery('');
                              setShowCarList(false);
                            }}
                            className="w-full flex items-center justify-between gap-2 px-3 py-2 text-left hover:bg-sky-50 transition-colors cursor-pointer"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <BatteryCharging className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                              <span className="font-mono text-xs font-semibold text-slate-900 truncate">
                                {c.serial}
                              </span>
                              <span className="text-[11px] text-slate-500 truncate">
                                {[c.responsable, c.piso ? `Piso ${c.piso}` : null]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </span>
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
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3 shrink-0">
            {editing ? (
              <button
                type="button"
                onClick={() => {
                  const target = editing;
                  setModalOpen(false);
                  onDelete(target);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 px-3 py-2 text-xs font-semibold text-rose-700 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                Eliminar
              </button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-xl border border-slate-300 bg-white hover:bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-60 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" aria-hidden="true" />
                {saving ? 'Guardando...' : 'Guardar'}
              </button>
            </div>
          </div>
        </form>
      </dialog>
    </div>
  );
}
