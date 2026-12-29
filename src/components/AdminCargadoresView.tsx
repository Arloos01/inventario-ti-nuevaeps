import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  BatteryCharging,
  CheckCircle2,
  Clock,
  Layers,
  Link2,
  PcCase,
  Plus,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { AdminCargadorInput, AdminCargadorItem, AdminEquipoItem } from '../types/inventory';
import { ResponsableCell, ResponsableField } from './ResponsableField';
import { SerialInputWithScan } from './SerialInputWithScan';
import { findDuplicateSerial } from '../lib/serialValidation';

interface AdminCargadoresViewProps {
  items: AdminCargadorItem[];
  pcs: AdminEquipoItem[];
  onCreate: (input: AdminCargadorInput) => Promise<AdminCargadorItem | null>;
  onUpdate: (
    id: string,
    patch: Partial<AdminCargadorInput>,
    msg?: string
  ) => Promise<AdminCargadorItem | null>;
  onDelete: (item: AdminCargadorItem) => void;
  onLinkToPc: (cargadorId: string, pcId: string | null) => Promise<boolean>;
  externalCreateTrigger: number;
  prefillSerial?: string | null;
  onConsumedPrefill?: () => void;
  editItemId?: string | null;
  onConsumedEdit?: () => void;
}

type StatusFilter = 'all' | 'ok' | 'novedad' | 'sin_dato';
type SortKey = 'serial' | 'responsable' | 'piso' | 'observacion' | 'cmdb';
type SortDir = 'asc' | 'desc';

const collator = new Intl.Collator('es', { numeric: true, sensitivity: 'base' });

function normalizeStr(v: string): string {
  return v
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function classifyStatus(item: AdminCargadorItem): 'ok' | 'novedad' | 'sin_dato' {
  const obs = (item.observacion ?? '').trim().toUpperCase();
  const cmdb = (item.cmdb ?? '').trim();
  if (obs === 'OK' && !cmdb) return 'ok';
  if (obs || cmdb) return 'novedad';
  return 'sin_dato';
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
  const isDanger = /AVERIA|DAÑAD|NO ENCONTRADA/i.test(obs);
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

export function AdminCargadoresView({
  items,
  pcs,
  onCreate,
  onUpdate,
  onDelete,
  onLinkToPc,
  externalCreateTrigger,
  prefillSerial,
  onConsumedPrefill,
  editItemId,
  onConsumedEdit,
}: AdminCargadoresViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [pisoFilter, setPisoFilter] = useState('all');
  const [sortKey, setSortKey] = useState<SortKey | null>(null);
  const [sortDir, setSortDir] = useState<SortDir>('asc');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdminCargadorItem | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  const [serial, setSerial] = useState('');
  const [responsable, setResponsable] = useState('');
  const [piso, setPiso] = useState('');
  const [observacion, setObservacion] = useState('');
  const [cmdb, setCmdb] = useState('');
  const [pcId, setPcId] = useState<string | null>(null);
  const [pcQuery, setPcQuery] = useState('');
  const [showPcList, setShowPcList] = useState(false);
  const [saving, setSaving] = useState(false);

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
    setSerial(initialSerial);
    setResponsable('');
    setPiso('');
    setObservacion('OK');
    setCmdb('');
    setPcId(null);
    setPcQuery('');
    setShowPcList(false);
    setModalOpen(true);
  }

  function openEdit(row: AdminCargadorItem) {
    setEditing(row);
    setSerial(row.serial);
    setResponsable(row.responsable ?? '');
    setPiso(row.piso ?? '');
    setObservacion(row.observacion ?? '');
    setCmdb(row.cmdb ?? '');
    setPcId(row.pc_id ?? null);
    setPcQuery('');
    setShowPcList(false);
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

  const duplicateSerial = useMemo(
    () => findDuplicateSerial(items, (i) => i.serial, serial, editing?.id),
    [items, serial, editing?.id]
  );

  const linkedPc = useMemo(() => (pcId ? pcs.find((p) => p.id === pcId) ?? null : null), [pcs, pcId]);

  const matchingPcs = useMemo(() => {
    const tokens = normalizeStr(pcQuery).split(/\s+/).filter(Boolean);
    const pool = pcs.filter((p) => p.id !== pcId);
    if (tokens.length === 0) return pool.slice(0, 10);
    return pool
      .filter((p) => {
        const hay = normalizeStr(
          [p.serial_cpu, p.modelo, p.responsable, p.piso ? `piso ${p.piso}` : null]
            .filter(Boolean)
            .join(' ')
        );
        return tokens.every((t) => hay.includes(t));
      })
      .slice(0, 10);
  }, [pcs, pcId, pcQuery]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!serial.trim() || duplicateSerial) return;
    setSaving(true);
    try {
      const payload: AdminCargadorInput = {
        serial: serial.trim().toUpperCase(),
        responsable: responsable.trim() || null,
        piso: piso.trim() || null,
        observacion: observacion.trim() || null,
        cmdb: cmdb.trim() || null,
        pc_id: pcId,
      };
      if (editing) {
        const upd = await onUpdate(editing.id, payload);
        if (!upd) return;
      } else {
        const created = await onCreate(payload);
        if (!created) return;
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
      const st = classifyStatus(item);
      if (st === 'ok') ok += 1;
      else if (st === 'novedad') novedad += 1;
      else sinDato += 1;
    }
    return { total: items.length, ok, novedad, sinDato };
  }, [items]);

  const pisos = useMemo(() => {
    const set = new Set<string>();
    for (const item of items) {
      if (item.piso && item.piso.trim()) set.add(item.piso.trim().toUpperCase());
    }
    return [...set].sort((a, b) => collator.compare(a, b));
  }, [items]);

  const filtered = useMemo(() => {
    const tokens = normalizeStr(search).split(/\s+/).filter(Boolean);
    const list = items.filter((item) => {
      if (statusFilter !== 'all' && classifyStatus(item) !== statusFilter) return false;
      if (pisoFilter !== 'all' && (item.piso ?? '').trim().toUpperCase() !== pisoFilter) return false;
      if (tokens.length === 0) return true;
      const hay = normalizeStr(
        [item.serial, item.responsable, item.piso, item.observacion, item.cmdb]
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
  }, [items, search, statusFilter, pisoFilter, sortKey, sortDir]);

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
      label: 'Total cargadores',
      count: stats.total,
      icon: Layers,
      activeClass: 'border-sky-500/80 ring-2 ring-sky-500/20',
      iconWrapClass: 'bg-sky-50 text-sky-700 border-sky-200',
      barClass: 'bg-sky-500',
    },
    {
      key: 'ok',
      label: 'Estado OK',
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
      label: 'Sin observación',
      count: stats.sinDato,
      icon: Clock,
      activeClass: 'border-indigo-500/80 ring-2 ring-indigo-500/20',
      iconWrapClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
      barClass: 'bg-indigo-500',
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-800 shadow-xs shrink-0">
            <BatteryCharging className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-slate-900">Cargadores</h1>
            <p className="text-xs text-slate-500">
              Edificio Administrativo · Cargadores por piso relacionados con su PC
            </p>
          </div>
        </div>
      </div>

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
              placeholder="Buscar por serial, responsable, piso, CMDB u observación..."
              className="w-full pl-10 pr-3 py-2.5 text-sm rounded-xl border border-slate-300 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/40"
            />
          </div>

          <select
            aria-label="Filtrar cargadores por piso"
            value={pisoFilter}
            onChange={(e) => setPisoFilter(e.target.value)}
            className="text-xs font-semibold rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-slate-700 cursor-pointer"
          >
            <option value="all">Todos los pisos</option>
            {pisos.map((p) => (
              <option key={p} value={p}>
                PISO {p}
              </option>
            ))}
          </select>

          {(statusFilter !== 'all' || pisoFilter !== 'all' || sortKey !== null) && (
            <button
              type="button"
              onClick={() => {
                setStatusFilter('all');
                setPisoFilter('all');
                setSortKey(null);
              }}
              className="text-xs font-semibold text-sky-700 hover:underline px-2 py-1 cursor-pointer"
            >
              Limpiar
            </button>
          )}
        </div>

        <div className="table-wrapper max-h-[66vh]">
          <table className="w-full min-w-[740px] border-separate border-spacing-0 text-left text-xs">
            <thead className="sticky top-0 z-10 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                {(
                  [
                    { key: 'serial', label: 'Serial' },
                    { key: 'responsable', label: 'Responsable' },
                    { key: 'piso', label: 'Piso' },
                    { key: 'observacion', label: 'Observación' },
                    { key: 'cmdb', label: 'CMDB' },
                  ] as Array<{ key: SortKey; label: string }>
                ).map((col) => (
                  <th key={col.key} scope="col" className="border-b border-slate-200 px-5 py-3.5">
                    <button
                      type="button"
                      onClick={() => toggleSort(col.key)}
                      className="inline-flex items-center gap-1.5 uppercase tracking-wider hover:text-slate-900 cursor-pointer"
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
                  <td colSpan={5} className="px-6 py-16 text-center">
                    <div className="natural-case flex flex-col items-center justify-center max-w-sm mx-auto space-y-3">
                      <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-800">
                        <BatteryCharging className="w-7 h-7" aria-hidden="true" />
                      </div>
                      <div className="space-y-1">
                        <div className="text-sm font-bold text-slate-900">
                          {items.length === 0
                            ? 'Aún no hay cargadores registrados'
                            : 'Sin resultados para tu búsqueda'}
                        </div>
                        <p className="text-xs text-slate-500">
                          {items.length === 0
                            ? 'Agrega el primer cargador o escanéalo desde arriba.'
                            : 'Prueba otro serial, piso o quita los filtros activos.'}
                        </p>
                      </div>
                      {items.length === 0 && (
                        <button
                          type="button"
                          onClick={() => openCreate()}
                          className="mt-1 inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-600 hover:to-blue-700 px-4 py-2 text-xs font-semibold text-white shadow-md shadow-sky-500/20 cursor-pointer"
                        >
                          <Plus className="w-4 h-4" aria-hidden="true" />
                          Agregar cargador
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              )}

              {filtered.map((c) => (
                <tr
                  key={c.id}
                  onClick={() => openEdit(c)}
                  className="hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <td className="px-5 py-3.5 font-mono text-[13px] font-semibold text-slate-900 whitespace-nowrap">
                    {c.serial}
                  </td>
                  <td className="px-5 py-3.5 font-medium text-slate-900">
                    <ResponsableCell value={c.responsable} />
                  </td>
                  <td className="px-5 py-3.5 whitespace-nowrap">
                    {c.piso ? (
                      <span className="inline-flex items-center justify-center min-w-[2rem] rounded-lg bg-slate-100 border border-slate-200/80 px-2 py-0.5 font-mono text-xs font-bold text-slate-700">
                        {c.piso}
                      </span>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                  <td className="px-5 py-3.5">
                    <ObservacionCell observacion={c.observacion} />
                  </td>
                  <td className="px-5 py-3.5 text-slate-700 max-w-[240px] break-words">
                    {c.cmdb ?? <span className="text-slate-400">—</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3 text-xs text-slate-500">
          <span>
            Mostrando <strong className="text-slate-800">{filtered.length}</strong> de{' '}
            <strong className="text-slate-800">{items.length}</strong> cargadores
          </span>
          <span>Haz clic en cualquier fila para editar, relacionar con su PC o eliminar</span>
        </div>
      </div>

      {/* Create / Edit Modal */}
      <dialog
        ref={dialogRef}
        onClose={() => setModalOpen(false)}
        onClick={(e) => {
          if (e.target === dialogRef.current) setModalOpen(false);
        }}
        className="m-auto w-[min(520px,calc(100vw-1.5rem))] max-h-[90vh] rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl overflow-hidden"
      >
        <form onSubmit={handleSubmit} className="flex flex-col max-h-[90vh]">
          <div className="flex items-center justify-between bg-slate-900 text-white px-5 py-4 shrink-0">
            <h2 className="text-sm font-bold truncate">
              {editing ? `Editar cargador · ${editing.serial}` : 'Nuevo cargador · Administrativo'}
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
            <div>
              <label className="block font-medium text-slate-700 mb-1">Serial *</label>
              <SerialInputWithScan
                value={serial}
                onChange={setSerial}
                placeholder="Ej. WHHWK0CDDGSCG3"
                scanTitle="Escanear serial del cargador"
              />
              {duplicateSerial && (
                <p role="alert" className="mt-1.5 text-[11px] font-semibold text-rose-700">
                  El serial {duplicateSerial.serial} ya existe en Cargadores.{' '}
                  <button
                    type="button"
                    onClick={() => openEdit(duplicateSerial)}
                    className="underline hover:text-rose-900 cursor-pointer"
                  >
                    Abrir existente
                  </button>
                </p>
              )}
            </div>

            <ResponsableField value={responsable} onChange={setResponsable} />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                  placeholder="Ej. OK, CAMBIAR PISO..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
                />
              </div>
            </div>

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

            {/* PC Relacionado */}
            <div className="pt-3 mt-3 border-t border-slate-200 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700">
                  <Link2 className="w-3.5 h-3.5 text-sky-600" aria-hidden="true" />
                  PC relacionado ({linkedPc ? 1 : 0})
                </span>
                <span className="text-[11px] text-slate-400">Marca SÍ TIENE en el PC</span>
              </div>

              {linkedPc && (
                <div className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 pl-2.5 pr-1.5 py-1.5 max-w-full">
                  <PcCase className="w-3.5 h-3.5 text-sky-600 shrink-0" aria-hidden="true" />
                  <span className="rounded-full border border-sky-200 bg-sky-50 px-1.5 py-0.5 text-[10px] font-semibold text-sky-700 shrink-0">
                    PC
                  </span>
                  <span className="font-mono text-xs font-semibold text-slate-900 truncate">
                    {linkedPc.serial_cpu ?? 'SIN SERIAL'}
                  </span>
                  {linkedPc.responsable && (
                    <span className="text-[11px] text-slate-500 truncate max-w-[160px]">
                      · {linkedPc.responsable}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setPcId(null);
                      if (editing) void onLinkToPc(editing.id, null);
                    }}
                    title="Quitar relación"
                    className="ml-0.5 p-0.5 rounded-full text-slate-400 hover:text-rose-700 hover:bg-rose-100 cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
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
                    value={pcQuery}
                    onFocus={() => setShowPcList(true)}
                    onChange={(e) => {
                      setPcQuery(e.target.value);
                      setShowPcList(true);
                    }}
                    placeholder="Escribe el serial o responsable del PC para relacionar..."
                    className="w-full pl-8 pr-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>

                {(showPcList || pcQuery.trim().length > 0) && (
                  <div className="max-h-36 overflow-y-auto rounded-lg border border-slate-200 bg-white divide-y divide-slate-100 shadow-xs">
                    {matchingPcs.length === 0 ? (
                      <div className="px-3 py-2.5 text-[11px] text-slate-400 text-center">
                        No se encontró ningún PC con “{pcQuery}”.
                      </div>
                    ) : (
                      matchingPcs.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setPcId(p.id);
                            setPcQuery('');
                            setShowPcList(false);
                            if (editing) void onLinkToPc(editing.id, p.id);
                          }}
                          className="w-full flex items-center justify-between gap-2 px-3 py-2 text-left hover:bg-sky-50 transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <PcCase className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                            <span className="font-mono text-xs font-semibold text-slate-900 truncate">
                              {p.serial_cpu ?? 'SIN SERIAL'}
                            </span>
                            <span className="text-[11px] text-slate-500 truncate">
                              {[p.modelo, p.responsable].filter(Boolean).join(' · ')}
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
                disabled={saving || Boolean(duplicateSerial)}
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
