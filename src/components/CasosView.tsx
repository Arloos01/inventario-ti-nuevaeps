import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  Check,
  ClipboardList,
  Headphones,
  Pencil,
  Plus,
  Save,
  Search,
  Tablet,
  Trash2,
  X,
} from 'lucide-react';
import type {
  ActiveTab,
  CasoExterno,
  CasoSoporte,
  CasoSoporteInput,
  CategoriaCasoExterno,
} from '../types/inventory';

interface CasosViewProps {
  casos: CasoSoporte[];
  casosExternos: CasoExterno[];
  onCreate: (input: CasoSoporteInput) => Promise<CasoSoporte | null>;
  onUpdate: (
    id: string,
    patch: Partial<CasoSoporteInput>,
    msg?: string
  ) => Promise<CasoSoporte | null>;
  onDelete: (caso: CasoSoporte) => void;
  onCopyToExternal: (caso: CasoSoporte, target: CategoriaCasoExterno) => Promise<void>;
  onGoToTab: (tab: ActiveTab) => void;
  externalCreateTrigger: number;
}

function normalizeStr(v: string): string {
  return v
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function getEstadoTone(estado: string): string {
  const e = estado.toUpperCase();
  if (e === 'SOLUCIONADO') return 'bg-emerald-50 border-emerald-200 text-emerald-700';
  if (e === 'PENDIENTE') return 'bg-rose-50 border-rose-200 text-rose-700';
  if (e === 'ASIGNADO') return 'bg-amber-50 border-amber-200 text-amber-800';
  return 'bg-slate-100 border-slate-200 text-slate-700';
}

const NEXT_ESTADO: Record<string, string> = {
  PENDIENTE: 'ASIGNADO',
  ASIGNADO: 'SOLUCIONADO',
  SOLUCIONADO: 'PENDIENTE',
};

export function CasosView({
  casos,
  casosExternos,
  onCreate,
  onUpdate,
  onDelete,
  onCopyToExternal,
  onGoToTab,
  externalCreateTrigger,
}: CasosViewProps) {
  const [search, setSearch] = useState('');
  const [estadoFilter, setEstadoFilter] = useState<
    'all' | 'PENDIENTE' | 'ASIGNADO' | 'SOLUCIONADO' | 'en_soporte_externo' | 'en_tablet'
  >('all');
  const [copyingKey, setCopyingKey] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CasoSoporte | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  // Form fields
  const [numeroCaso, setNumeroCaso] = useState('');
  const [estado, setEstado] = useState('PENDIENTE');
  const [casoAsignado, setCasoAsignado] = useState('');
  const [asignadoA, setAsignadoA] = useState('');
  const [fechaCaso, setFechaCaso] = useState('');
  const [fechaAsignacion, setFechaAsignacion] = useState('');
  const [solucion, setSolucion] = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [saving, setSaving] = useState(false);

  const prevTrigger = useRef(externalCreateTrigger);
  useEffect(() => {
    if (externalCreateTrigger !== prevTrigger.current) {
      prevTrigger.current = externalCreateTrigger;
      openCreate();
    }
  }, [externalCreateTrigger]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (modalOpen && !dialog.open) dialog.showModal();
    else if (!modalOpen && dialog.open) dialog.close();
  }, [modalOpen]);

  function openCreate() {
    setEditing(null);
    setNumeroCaso('');
    setEstado('PENDIENTE');
    setCasoAsignado('');
    setAsignadoA('');
    setFechaCaso(new Date().toLocaleDateString('es-CO'));
    setFechaAsignacion('');
    setSolucion('');
    setObservaciones('');
    setModalOpen(true);
  }

  function openEdit(row: CasoSoporte) {
    setEditing(row);
    setNumeroCaso(row.numero_caso);
    setEstado(row.estado);
    setCasoAsignado(row.caso_asignado ?? '');
    setAsignadoA(row.asignado_a ?? '');
    setFechaCaso(row.fecha_caso ?? '');
    setFechaAsignacion(row.fecha_asignacion ?? '');
    setSolucion(row.solucion ?? '');
    setObservaciones(row.observaciones ?? '');
    setModalOpen(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!numeroCaso.trim()) return;
    setSaving(true);
    try {
      const payload: CasoSoporteInput = {
        numero_caso: numeroCaso.trim(),
        estado: estado.trim().toUpperCase() || 'PENDIENTE',
        caso_asignado: casoAsignado.trim() || null,
        asignado_a: asignadoA.trim() || null,
        fecha_caso: fechaCaso.trim() || null,
        fecha_asignacion: fechaAsignacion.trim() || null,
        solucion: solucion.trim() || null,
        observaciones: observaciones.trim() || null,
      };
      if (editing) {
        await onUpdate(editing.id, payload);
      } else {
        await onCreate(payload);
      }
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  }

  const linkedSets = useMemo(() => {
    const sopExt = new Set<string>();
    const tablet = new Set<string>();
    for (const item of casosExternos) {
      const key = item.caso.trim().toUpperCase();
      if (!key) continue;
      if (item.categoria === 'soporte_externo') sopExt.add(key);
      if (item.categoria === 'tablet') tablet.add(key);
    }
    return { sopExt, tablet };
  }, [casosExternos]);

  const counts = useMemo(() => {
    let pendiente = 0;
    let asignado = 0;
    let solucionado = 0;
    let enSopExt = 0;
    let enTablet = 0;
    for (const c of casos) {
      const e = c.estado.toUpperCase();
      if (e === 'PENDIENTE') pendiente += 1;
      else if (e === 'ASIGNADO') asignado += 1;
      else if (e === 'SOLUCIONADO') solucionado += 1;
      const key = c.numero_caso.trim().toUpperCase();
      if (linkedSets.sopExt.has(key)) enSopExt += 1;
      if (linkedSets.tablet.has(key)) enTablet += 1;
    }
    return { pendiente, asignado, solucionado, enSopExt, enTablet };
  }, [casos, linkedSets]);

  const filtered = useMemo(() => {
    const tokens = normalizeStr(search).split(/\s+/).filter(Boolean);
    return casos.filter((c) => {
      const key = c.numero_caso.trim().toUpperCase();
      if (estadoFilter === 'en_soporte_externo') {
        if (!linkedSets.sopExt.has(key)) return false;
      } else if (estadoFilter === 'en_tablet') {
        if (!linkedSets.tablet.has(key)) return false;
      } else if (estadoFilter !== 'all' && c.estado.toUpperCase() !== estadoFilter) {
        return false;
      }
      if (tokens.length > 0) {
        const hay = normalizeStr(
          [
            c.numero_caso,
            c.estado,
            c.caso_asignado,
            c.asignado_a,
            c.fecha_caso,
            c.fecha_asignacion,
            c.solucion,
            c.observaciones,
          ]
            .filter(Boolean)
            .join(' ')
        );
        if (!tokens.every((t) => hay.includes(t))) return false;
      }
      return true;
    });
  }, [casos, search, estadoFilter, linkedSets]);

  async function handleSendTo(c: CasoSoporte, target: CategoriaCasoExterno) {
    const busyId = `${c.id}:${target}`;
    setCopyingKey(busyId);
    try {
      await onCopyToExternal(c, target);
    } finally {
      setCopyingKey(null);
    }
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
      {/* Toolbar */}
      <div className="p-4 border-b border-slate-200 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <ClipboardList className="w-5 h-5 text-sky-600" aria-hidden="true" />
          <h1 className="text-base font-bold text-slate-900">Casos</h1>
          <div className="flex flex-wrap items-center gap-1.5 ml-2 text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => setEstadoFilter('all')}
              className={`rounded-full px-2.5 py-0.5 border cursor-pointer ${
                estadoFilter === 'all'
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              Todos ({casos.length})
            </button>
            <button
              type="button"
              onClick={() => setEstadoFilter('PENDIENTE')}
              className={`rounded-full px-2.5 py-0.5 border cursor-pointer ${
                estadoFilter === 'PENDIENTE'
                  ? 'bg-rose-600 text-white border-rose-600'
                  : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
              }`}
            >
              Pendiente ({counts.pendiente})
            </button>
            <button
              type="button"
              onClick={() => setEstadoFilter('ASIGNADO')}
              className={`rounded-full px-2.5 py-0.5 border cursor-pointer ${
                estadoFilter === 'ASIGNADO'
                  ? 'bg-amber-600 text-white border-amber-600'
                  : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
              }`}
            >
              Asignado ({counts.asignado})
            </button>
            <button
              type="button"
              onClick={() => setEstadoFilter('SOLUCIONADO')}
              className={`rounded-full px-2.5 py-0.5 border cursor-pointer ${
                estadoFilter === 'SOLUCIONADO'
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
              }`}
            >
              Solucionado ({counts.solucionado})
            </button>
            <button
              type="button"
              onClick={() => setEstadoFilter('en_soporte_externo')}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 border cursor-pointer ${
                estadoFilter === 'en_soporte_externo'
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100'
              }`}
            >
              <Headphones className="w-3 h-3" aria-hidden="true" />
              En Sop. Ext ({counts.enSopExt})
            </button>
            <button
              type="button"
              onClick={() => setEstadoFilter('en_tablet')}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 border cursor-pointer ${
                estadoFilter === 'en_tablet'
                  ? 'bg-violet-600 text-white border-violet-600'
                  : 'bg-violet-50 text-violet-700 border-violet-200 hover:bg-violet-100'
              }`}
            >
              <Tablet className="w-3 h-3" aria-hidden="true" />
              En Tablet ({counts.enTablet})
            </button>
          </div>
        </div>

        <div className="relative">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por número de caso (ej. IM-4341, 249182), asignado, fecha u observación..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
        </div>
      </div>

      {/* Table */}
      <div className="table-wrapper max-h-[72vh]">
        <table className="w-full min-w-[1040px] border-separate border-spacing-0 text-left text-xs">
          <thead className="sticky top-0 z-10 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
            <tr>
              <th scope="col" className="border-b border-slate-200 px-3 py-3">Casos</th>
              <th scope="col" className="border-b border-slate-200 px-3 py-3">Estado</th>
              <th scope="col" className="border-b border-slate-200 px-3 py-3">También en</th>
              <th scope="col" className="border-b border-slate-200 px-3 py-3">Caso Asignado</th>
              <th scope="col" className="border-b border-slate-200 px-3 py-3">Asignado A</th>
              <th scope="col" className="border-b border-slate-200 px-3 py-3">Fecha de Caso</th>
              <th scope="col" className="border-b border-slate-200 px-3 py-3">Fecha Asignación</th>
              <th scope="col" className="border-b border-slate-200 px-3 py-3">Solución</th>
              <th scope="col" className="border-b border-slate-200 px-3 py-3">Observaciones</th>
              <th scope="col" className="border-b border-slate-200 px-3 py-3 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.length === 0 && (
              <tr>
                <td colSpan={10} className="px-6 py-12 text-center text-sm text-slate-500">
                  No hay casos que coincidan con tu búsqueda.
                </td>
              </tr>
            )}
            {filtered.map((c) => {
              const key = c.numero_caso.trim().toUpperCase();
              const inSopExt = linkedSets.sopExt.has(key);
              const inTablet = linkedSets.tablet.has(key);
              return (
              <tr
                key={c.id}
                onClick={() => openEdit(c)}
                className="hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <td className="px-3 py-2.5 font-mono font-semibold text-slate-900 whitespace-nowrap">
                  {c.numero_caso}
                </td>
                <td
                  className="px-3 py-2.5 whitespace-nowrap"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => {
                      const next = NEXT_ESTADO[c.estado.toUpperCase()] ?? 'SOLUCIONADO';
                      void onUpdate(c.id, { estado: next }, `Caso ${c.numero_caso} → ${next}`);
                    }}
                    title="Haz clic para cambiar el estado"
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold cursor-pointer ${getEstadoTone(
                      c.estado
                    )}`}
                  >
                    {c.estado}
                  </button>
                </td>
                <td
                  className="px-3 py-2.5 whitespace-nowrap"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="inline-flex items-center gap-1">
                    {inSopExt ? (
                      <button
                        type="button"
                        onClick={() => onGoToTab('soporte_externo')}
                        title="Este caso ya está en Soporte Externo (clic para abrir sección)"
                        className="inline-flex items-center gap-1 rounded-full bg-indigo-100 border border-indigo-300 px-2 py-0.5 text-[10px] font-semibold text-indigo-800 hover:bg-indigo-200 cursor-pointer"
                      >
                        <Check className="w-3 h-3" aria-hidden="true" />
                        Sop. Ext
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={copyingKey === `${c.id}:soporte_externo`}
                        onClick={() => void handleSendTo(c, 'soporte_externo')}
                        title="Copiar este caso a Soporte Externo (se mantiene también en Casos)"
                        className="inline-flex items-center gap-0.5 rounded-full border border-dashed border-slate-300 bg-white hover:border-indigo-400 hover:bg-indigo-50 hover:text-indigo-700 px-2 py-0.5 text-[10px] font-medium text-slate-500 cursor-pointer disabled:opacity-50"
                      >
                        <Plus className="w-2.5 h-2.5" aria-hidden="true" />
                        Sop. Ext
                      </button>
                    )}

                    {inTablet ? (
                      <button
                        type="button"
                        onClick={() => onGoToTab('tablet')}
                        title="Este caso ya está en Tablet (clic para abrir sección)"
                        className="inline-flex items-center gap-1 rounded-full bg-violet-100 border border-violet-300 px-2 py-0.5 text-[10px] font-semibold text-violet-800 hover:bg-violet-200 cursor-pointer"
                      >
                        <Check className="w-3 h-3" aria-hidden="true" />
                        Tablet
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={copyingKey === `${c.id}:tablet`}
                        onClick={() => void handleSendTo(c, 'tablet')}
                        title="Copiar este caso a Tablet (se mantiene también en Casos)"
                        className="inline-flex items-center gap-0.5 rounded-full border border-dashed border-slate-300 bg-white hover:border-violet-400 hover:bg-violet-50 hover:text-violet-700 px-2 py-0.5 text-[10px] font-medium text-slate-500 cursor-pointer disabled:opacity-50"
                      >
                        <Plus className="w-2.5 h-2.5" aria-hidden="true" />
                        Tablet
                      </button>
                    )}
                  </div>
                </td>
                <td className="px-3 py-2.5 text-slate-700 max-w-[180px]">
                  <div className="truncate" title={c.caso_asignado ?? ''}>
                    {c.caso_asignado ?? '—'}
                  </div>
                </td>
                <td className="px-3 py-2.5 text-slate-800 whitespace-nowrap">
                  {c.asignado_a ?? '—'}
                </td>
                <td className="px-3 py-2.5 font-mono text-slate-700 whitespace-nowrap">
                  {c.fecha_caso ?? '—'}
                </td>
                <td className="px-3 py-2.5 text-slate-700 max-w-[180px]">
                  <div className="truncate" title={c.fecha_asignacion ?? ''}>
                    {c.fecha_asignacion ?? '—'}
                  </div>
                </td>
                <td className="px-3 py-2.5 text-slate-700 max-w-[180px]">
                  <div className="truncate" title={c.solucion ?? ''}>
                    {c.solucion ?? '—'}
                  </div>
                </td>
                <td className="px-3 py-2.5 text-slate-700 max-w-[340px]">
                  <div className="line-clamp-2" title={c.observaciones ?? ''}>
                    {c.observaciones ?? '—'}
                  </div>
                </td>
                <td
                  className="px-3 py-2.5 text-right whitespace-nowrap"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => openEdit(c)}
                    title="Editar"
                    className="p-1.5 rounded-lg text-slate-500 hover:text-sky-700 hover:bg-sky-50 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(c)}
                    title="Eliminar"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-700 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </td>
              </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-500">
        <span>
          Mostrando <strong className="text-slate-800">{filtered.length}</strong> de{' '}
          <strong className="text-slate-800">{casos.length}</strong> casos
        </span>
        <span>Haz clic en el estado para cambiarlo o en la fila para editar</span>
      </div>

      {/* Create / Edit Modal */}
      <dialog
        ref={dialogRef}
        onClose={() => setModalOpen(false)}
        onClick={(e) => {
          if (e.target === dialogRef.current) setModalOpen(false);
        }}
        className="m-auto w-[min(600px,calc(100vw-2rem))] rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl"
      >
        <form onSubmit={handleSubmit}>
          <div className="flex items-center justify-between bg-slate-900 text-white px-5 py-4">
            <h2 className="text-sm font-bold">
              {editing ? `Editar caso ${editing.numero_caso}` : 'Nuevo caso'}
            </h2>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="p-1 rounded-lg text-slate-300 hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Número de Caso *</label>
              <input
                type="text"
                required
                value={numeroCaso}
                onChange={(e) => setNumeroCaso(e.target.value)}
                placeholder="Ej. IM-4635 o 249182"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Estado</label>
              <select
                value={estado}
                onChange={(e) => setEstado(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="PENDIENTE">PENDIENTE</option>
                <option value="ASIGNADO">ASIGNADO</option>
                <option value="SOLUCIONADO">SOLUCIONADO</option>
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Caso Asignado</label>
              <input
                type="text"
                value={casoAsignado}
                onChange={(e) => setCasoAsignado(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Asignado A</label>
              <input
                type="text"
                value={asignadoA}
                onChange={(e) => setAsignadoA(e.target.value)}
                placeholder="Ej. Abelardo R, Fabian Navarro"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Fecha de Caso</label>
              <input
                type="text"
                value={fechaCaso}
                onChange={(e) => setFechaCaso(e.target.value)}
                placeholder="dd/mm/aaaa"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Fecha Asignación</label>
              <input
                type="text"
                value={fechaAsignacion}
                onChange={(e) => setFechaAsignacion(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-medium text-slate-700 mb-1">Solución</label>
              <input
                type="text"
                value={solucion}
                onChange={(e) => setSolucion(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-medium text-slate-700 mb-1">Observaciones</label>
              <textarea
                rows={3}
                value={observaciones}
                onChange={(e) => setObservaciones(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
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
        </form>
      </dialog>
    </div>
  );
}
