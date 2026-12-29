import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Headphones, Pencil, Save, Search, Trash2, X } from 'lucide-react';
import type { CasoExterno, CasoExternoInput } from '../types/inventory';

interface CasosExternosViewProps {
  items: CasoExterno[];
  onCreate: (input: CasoExternoInput) => Promise<CasoExterno | null>;
  onUpdate: (
    id: string,
    patch: Partial<CasoExternoInput>,
    msg?: string
  ) => Promise<CasoExterno | null>;
  onDelete: (item: CasoExterno) => void;
  externalCreateTrigger: number;
}

function normalizeStr(v: string): string {
  return v
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function CasosExternosView({
  items,
  onCreate,
  onUpdate,
  onDelete,
  externalCreateTrigger,
}: CasosExternosViewProps) {
  const [search, setSearch] = useState('');
  const [ciudadFilter, setCiudadFilter] = useState('all');
  const [estadoFilter, setEstadoFilter] = useState<'all' | 'PENDIENTE' | 'SOLUCIONADO'>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CasoExterno | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  // Form fields
  const [caso, setCaso] = useState('');
  const [cliente, setCliente] = useState('');
  const [ciudad, setCiudad] = useState('');
  const [direccion, setDireccion] = useState('');
  const [asignadoA, setAsignadoA] = useState('');
  const [celular, setCelular] = useState('');
  const [cc, setCc] = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [estado, setEstado] = useState('PENDIENTE');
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
    setCaso('');
    setCliente('');
    setCiudad('');
    setDireccion('');
    setAsignadoA('');
    setCelular('');
    setCc('');
    setObservaciones('');
    setEstado('PENDIENTE');
    setModalOpen(true);
  }

  function openEdit(row: CasoExterno) {
    setEditing(row);
    setCaso(row.caso);
    setCliente(row.cliente ?? '');
    setCiudad(row.ciudad ?? '');
    setDireccion(row.direccion ?? '');
    setAsignadoA(row.asignado_a ?? '');
    setCelular(row.celular ?? '');
    setCc(row.cc ?? '');
    setObservaciones(row.observaciones ?? '');
    setEstado(row.estado);
    setModalOpen(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!caso.trim()) return;
    setSaving(true);
    try {
      const payload: CasoExternoInput = {
        categoria: 'soporte_externo',
        caso: caso.trim(),
        cliente: cliente.trim() || null,
        ciudad: ciudad.trim() || null,
        direccion: direccion.trim() || null,
        asignado_a: asignadoA.trim() || null,
        celular: celular.trim() || null,
        cc: cc.trim() || null,
        observaciones: observaciones.trim() || null,
        estado: estado.trim().toUpperCase() || 'PENDIENTE',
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

  const ciudades = useMemo(() => {
    const set = new Set<string>();
    for (const i of items) {
      if (i.ciudad) set.add(i.ciudad.toUpperCase());
    }
    return [...set].sort();
  }, [items]);

  const filtered = useMemo(() => {
    const tokens = normalizeStr(search).split(/\s+/).filter(Boolean);
    return items.filter((item) => {
      if (estadoFilter !== 'all' && item.estado.toUpperCase() !== estadoFilter) return false;
      if (ciudadFilter !== 'all' && (item.ciudad ?? '').toUpperCase() !== ciudadFilter) {
        return false;
      }
      if (tokens.length > 0) {
        const hay = normalizeStr(
          [
            item.caso,
            item.cliente,
            item.ciudad,
            item.direccion,
            item.asignado_a,
            item.celular,
            item.cc,
            item.observaciones,
            item.estado,
          ]
            .filter(Boolean)
            .join(' ')
        );
        if (!tokens.every((t) => hay.includes(t))) return false;
      }
      return true;
    });
  }, [items, search, ciudadFilter, estadoFilter]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-700 shadow-xs shrink-0">
            <Headphones className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-slate-900">Soporte Externo</h1>
            <p className="text-xs text-slate-500">
              {items.length} casos registrados · Seguimiento por ciudad, técnico y estado
            </p>
          </div>
        </div>
      </div>

      <div className="surface-card bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {/* Toolbar */}
        <div className="p-4 border-b border-slate-200 space-y-3">

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[220px]">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por caso, cliente, ciudad, dirección, celular, CC u observación..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <select
            aria-label="Filtrar por estado"
            value={estadoFilter}
            onChange={(e) => setEstadoFilter(e.target.value as 'all' | 'PENDIENTE' | 'SOLUCIONADO')}
            className="text-xs font-medium rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-slate-700"
          >
            <option value="all">Todos los estados</option>
            <option value="PENDIENTE">Pendiente</option>
            <option value="SOLUCIONADO">Solucionado</option>
          </select>

          {ciudades.length > 0 && (
            <select
              aria-label="Filtrar por ciudad"
              value={ciudadFilter}
              onChange={(e) => setCiudadFilter(e.target.value)}
              className="text-xs font-medium rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-slate-700"
            >
              <option value="all">Todas las ciudades</option>
              {ciudades.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="table-wrapper max-h-[74vh]">
        <table className="w-full min-w-[1000px] border-separate border-spacing-0 text-left text-xs">
          <thead className="sticky top-0 z-10 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
            <tr>
              <th scope="col" className="border-b border-slate-200 px-3 py-3">Caso</th>
              <th scope="col" className="border-b border-slate-200 px-3 py-3">Cliente</th>
              <th scope="col" className="border-b border-slate-200 px-3 py-3">Ciudad</th>
              <th scope="col" className="border-b border-slate-200 px-3 py-3">Dirección</th>
              <th scope="col" className="border-b border-slate-200 px-3 py-3">Asignado A</th>
              <th scope="col" className="border-b border-slate-200 px-3 py-3">Celular</th>
              <th scope="col" className="border-b border-slate-200 px-3 py-3">CC</th>
              <th scope="col" className="border-b border-slate-200 px-3 py-3">Observaciones</th>
              <th scope="col" className="border-b border-slate-200 px-3 py-3">Estado</th>
              <th scope="col" className="border-b border-slate-200 px-3 py-3 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.length === 0 && (
              <tr>
                <td colSpan={10} className="px-6 py-12 text-center text-sm text-slate-500">
                  No hay registros de Soporte Externo que coincidan con tu búsqueda.
                </td>
              </tr>
            )}
            {filtered.map((r) => (
              <tr
                key={r.id}
                onClick={() => openEdit(r)}
                className="hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <td className="px-3 py-2.5 font-mono font-semibold text-slate-900 whitespace-nowrap">
                  {r.caso}
                </td>
                <td className="px-3 py-2.5 font-medium text-slate-900 max-w-[200px]">
                  <div className="truncate" title={r.cliente ?? ''}>
                    {r.cliente ?? '—'}
                  </div>
                </td>
                <td className="px-3 py-2.5 text-slate-700 whitespace-nowrap capitalize">
                  {r.ciudad ?? '—'}
                </td>
                <td className="px-3 py-2.5 text-slate-700 max-w-[200px]">
                  <div className="truncate" title={r.direccion ?? ''}>
                    {r.direccion ?? '—'}
                  </div>
                </td>
                <td className="px-3 py-2.5 text-slate-700 whitespace-nowrap">
                  {r.asignado_a ?? '—'}
                </td>
                <td className="px-3 py-2.5 font-mono text-slate-700 whitespace-nowrap">
                  {r.celular ?? '—'}
                </td>
                <td className="px-3 py-2.5 font-mono text-slate-700 whitespace-nowrap">
                  {r.cc ?? '—'}
                </td>
                <td className="px-3 py-2.5 text-slate-700 max-w-[300px]">
                  <div className="line-clamp-2" title={r.observaciones ?? ''}>
                    {r.observaciones ?? '—'}
                  </div>
                </td>
                <td
                  className="px-3 py-2.5 whitespace-nowrap"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => {
                      const next =
                        r.estado.toUpperCase() === 'SOLUCIONADO' ? 'PENDIENTE' : 'SOLUCIONADO';
                      void onUpdate(r.id, { estado: next }, `${r.caso} → ${next}`);
                    }}
                    title="Haz clic para alternar Pendiente / Solucionado"
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold cursor-pointer ${
                      r.estado.toUpperCase() === 'SOLUCIONADO'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                        : 'bg-rose-50 border-rose-200 text-rose-700'
                    }`}
                  >
                    {r.estado}
                  </button>
                </td>
                <td
                  className="px-3 py-2.5 text-right whitespace-nowrap"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => openEdit(r)}
                    title="Editar"
                    className="p-1.5 rounded-lg text-slate-500 hover:text-sky-700 hover:bg-sky-50 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(r)}
                    title="Eliminar"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-700 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-500">
        <span>
          Mostrando <strong className="text-slate-800">{filtered.length}</strong> de{' '}
          <strong className="text-slate-800">{items.length}</strong> registros
        </span>
        <span>Haz clic en cualquier fila para editar</span>
      </div>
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
              {editing ? `Editar ${editing.caso} (Soporte Externo)` : 'Nuevo Soporte Externo'}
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
              <label className="block font-medium text-slate-700 mb-1">Caso *</label>
              <input
                type="text"
                required
                value={caso}
                onChange={(e) => setCaso(e.target.value)}
                placeholder="Ej. IM-515"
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
                <option value="SOLUCIONADO">SOLUCIONADO</option>
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Cliente</label>
              <input
                type="text"
                value={cliente}
                onChange={(e) => setCliente(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Ciudad</label>
              <input
                type="text"
                value={ciudad}
                onChange={(e) => setCiudad(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-medium text-slate-700 mb-1">Dirección</label>
              <input
                type="text"
                value={direccion}
                onChange={(e) => setDireccion(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Asignado A</label>
              <input
                type="text"
                value={asignadoA}
                onChange={(e) => setAsignadoA(e.target.value)}
                placeholder="Ej. Abelardo R"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Celular</label>
              <input
                type="text"
                value={celular}
                onChange={(e) => setCelular(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">CC (Cédula)</label>
              <input
                type="text"
                value={cc}
                onChange={(e) => setCc(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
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
