import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Keyboard, Mouse, Plus, Save, Search, Trash2, X } from 'lucide-react';
import type {
  ComponenteRef,
  EstadoCondicion,
  PerifericoAveriaInput,
  PerifericoAveriaItem,
  TipoComponenteRelacion,
  TipoPeriferico,
} from '../types/inventory';
import {
  buildEstadoCondicionPayload,
  countByEstadoCondicion,
  ESTADO_CONDICION_LABELS,
  matchesEstadoFilter,
  normalizeEstadoCondicion,
  validateEstadoCondicion,
} from '../lib/condicionLogic';
import {
  EstadoCondicionBadge,
  EstadoCondicionField,
  EstadoCondicionFilterBar,
} from './EstadoCondicionControls';
import { RelatedComponentsSection } from './RelatedComponentsSection';
import { ResponsableCell, ResponsableField } from './ResponsableField';
import { SerialInputWithScan } from './SerialInputWithScan';
import { findDuplicateSerial } from '../lib/serialValidation';

interface PerifericosViewProps {
  items: PerifericoAveriaItem[];
  allComponents: ComponenteRef[];
  getRelatedComponents: (tipo: TipoComponenteRelacion, id: string) => ComponenteRef[];
  onLink: (
    aTipo: TipoComponenteRelacion,
    aId: string,
    bTipo: TipoComponenteRelacion,
    bId: string
  ) => Promise<boolean>;
  onUnlink: (tipo: TipoComponenteRelacion, id: string) => Promise<boolean>;
  onCreate: (input: PerifericoAveriaInput) => Promise<PerifericoAveriaItem | null>;
  onUpdate: (
    id: string,
    patch: Partial<PerifericoAveriaInput>,
    msg?: string
  ) => Promise<PerifericoAveriaItem | null>;
  onDelete: (item: PerifericoAveriaItem) => void;
  externalCreateTrigger: number;
  prefillSerial?: string | null;
  onConsumedPrefill?: () => void;
  editItemId?: string | null;
  onConsumedEdit?: () => void;
}

function normalizeStr(v: string): string {
  return v
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function PerifericosView({
  items,
  allComponents,
  getRelatedComponents,
  onLink,
  onUnlink,
  onCreate,
  onUpdate,
  onDelete,
  externalCreateTrigger,
  prefillSerial,
  onConsumedPrefill,
  editItemId,
  onConsumedEdit,
}: PerifericosViewProps) {
  const [search, setSearch] = useState('');
  const [tipoFilter, setTipoFilter] = useState<'all' | TipoPeriferico>('all');
  const [estadoFilter, setEstadoFilter] = useState<'all' | EstadoCondicion>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PerifericoAveriaItem | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  const [tipo, setTipo] = useState<TipoPeriferico>('Mouse');
  const [serial, setSerial] = useState('');
  const [modelo, setModelo] = useState('');
  const [responsable, setResponsable] = useState('');
  const [estado, setEstado] = useState<EstadoCondicion>('DANADO');
  const [detalleEstado, setDetalleEstado] = useState('');
  const [estadoError, setEstadoError] = useState<string | null>(null);
  const [pendingLinks, setPendingLinks] = useState<ComponenteRef[]>([]);
  const [saving, setSaving] = useState(false);

  const prevTrigger = useRef(externalCreateTrigger);
  useEffect(() => {
    if (externalCreateTrigger !== prevTrigger.current) {
      prevTrigger.current = externalCreateTrigger;
      openCreate();
    }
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
    setTipo('Mouse');
    setSerial(initialSerial);
    setModelo('');
    setResponsable('');
    setEstado('DANADO');
    setDetalleEstado('');
    setEstadoError(null);
    setPendingLinks([]);
    setModalOpen(true);
  }

  function openEdit(row: PerifericoAveriaItem) {
    setEditing(row);
    setTipo(row.tipo);
    setSerial(row.serial);
    setModelo(row.modelo ?? '');
    setResponsable(row.responsable ?? '');
    setEstado(normalizeEstadoCondicion(row.estado));
    setDetalleEstado(row.detalle_estado ?? '');
    setEstadoError(null);
    setPendingLinks([]);
    setModalOpen(true);
  }

  const duplicateSerial = useMemo(
    () => findDuplicateSerial(items, (i) => i.serial, serial, editing?.id),
    [items, serial, editing?.id]
  );

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!serial.trim() || duplicateSerial) return;
    const validationErr = validateEstadoCondicion(estado, detalleEstado);
    if (validationErr) {
      setEstadoError(validationErr);
      return;
    }
    setEstadoError(null);
    setSaving(true);
    try {
      const payload: PerifericoAveriaInput = {
        tipo,
        serial: serial.trim().toUpperCase(),
        modelo: modelo.trim() || null,
        responsable: responsable.trim() || null,
        ...buildEstadoCondicionPayload(estado, detalleEstado),
      };
      if (editing) {
        const updated = await onUpdate(editing.id, payload);
        if (!updated) return;
      } else {
        const created = await onCreate(payload);
        if (!created) return;
        if (pendingLinks.length > 0) {
          for (const ref of pendingLinks) {
            await onLink('periferico', created.id, ref.tipo, ref.id);
          }
        }
      }
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  }

  const counts = useMemo(() => {
    let mouse = 0;
    let teclado = 0;
    for (const i of items) {
      if (i.tipo === 'Teclado') teclado += 1;
      else mouse += 1;
    }
    return { mouse, teclado };
  }, [items]);

  const estadoCounts = useMemo(() => {
    const byTipo = tipoFilter === 'all' ? items : items.filter((i) => i.tipo === tipoFilter);
    return countByEstadoCondicion(byTipo);
  }, [items, tipoFilter]);

  const filtered = useMemo(() => {
    const tokens = normalizeStr(search).split(/\s+/).filter(Boolean);
    return items.filter((item) => {
      if (tipoFilter !== 'all' && item.tipo !== tipoFilter) return false;
      if (!matchesEstadoFilter(item.estado, estadoFilter)) return false;
      if (tokens.length > 0) {
        const hay = normalizeStr(
          [
            item.tipo,
            item.serial,
            item.modelo,
            item.responsable,
            ESTADO_CONDICION_LABELS[normalizeEstadoCondicion(item.estado)],
            item.detalle_estado,
          ]
            .filter(Boolean)
            .join(' ')
        );
        if (!tokens.every((t) => hay.includes(t))) return false;
      }
      return true;
    });
  }, [items, search, tipoFilter, estadoFilter]);

  const related = editing ? getRelatedComponents('periferico', editing.id) : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-violet-50 border border-violet-200 flex items-center justify-center text-violet-700 shadow-xs shrink-0">
            <Mouse className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-slate-900">
              Mouse y Teclado
            </h1>
            <p className="text-xs text-slate-500">
              Periféricos registrados en bodega y su relación con equipos
            </p>
          </div>
        </div>

        <div className="inline-flex items-center gap-1 rounded-xl bg-white border border-slate-200 p-1 shadow-xs text-xs font-semibold">
          <button
            type="button"
            onClick={() => setTipoFilter('all')}
            className={`rounded-lg px-3 py-1.5 transition-colors cursor-pointer ${
              tipoFilter === 'all'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Todos ({items.length})
          </button>
          <button
            type="button"
            onClick={() => setTipoFilter('Mouse')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition-colors cursor-pointer ${
              tipoFilter === 'Mouse'
                ? 'bg-violet-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Mouse className="w-3.5 h-3.5" aria-hidden="true" />
            Mouse ({counts.mouse})
          </button>
          <button
            type="button"
            onClick={() => setTipoFilter('Teclado')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition-colors cursor-pointer ${
              tipoFilter === 'Teclado'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Keyboard className="w-3.5 h-3.5" aria-hidden="true" />
            Teclado ({counts.teclado})
          </button>
        </div>
      </div>

      <EstadoCondicionFilterBar
        value={estadoFilter}
        onChange={setEstadoFilter}
        counts={estadoCounts}
      />

      <div className="surface-card bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[240px]">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por tipo, serial, modelo, estado, detalle o responsable..."
              className="w-full pl-10 pr-3 py-2.5 text-sm rounded-xl border border-slate-300 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/40"
            />
          </div>
          {estadoFilter !== 'all' && (
            <button
              type="button"
              onClick={() => setEstadoFilter('all')}
              className="text-xs font-semibold text-sky-700 hover:underline px-2 py-1 cursor-pointer"
            >
              Ver todos
            </button>
          )}
        </div>

        <div className="table-wrapper max-h-[66vh]">
          <table className="w-full min-w-[660px] border-separate border-spacing-0 text-left text-xs">
            <thead className="sticky top-0 z-10 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th scope="col" className="border-b border-slate-200 px-5 py-3.5">Tipo</th>
                <th scope="col" className="border-b border-slate-200 px-5 py-3.5">Serial</th>
                <th scope="col" className="border-b border-slate-200 px-5 py-3.5">Modelo</th>
                <th scope="col" className="border-b border-slate-200 px-5 py-3.5">Estado</th>
                <th scope="col" className="border-b border-slate-200 px-5 py-3.5">Responsable</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-16 text-center">
                    <div className="natural-case flex flex-col items-center justify-center max-w-sm mx-auto space-y-3">
                      <div className="w-14 h-14 rounded-2xl bg-violet-50 border border-violet-200 flex items-center justify-center text-violet-700">
                        <Mouse className="w-7 h-7" aria-hidden="true" />
                      </div>
                      <div className="space-y-1">
                        <div className="text-sm font-bold text-slate-900">
                          {items.length === 0
                            ? 'Aún no hay mouse ni teclados'
                            : 'Sin resultados para tu búsqueda'}
                        </div>
                        <p className="text-xs text-slate-500">
                          {items.length === 0
                            ? 'Registra el primer periférico o escanéalo desde arriba.'
                            : 'Prueba otro serial, modelo o quita el filtro activo.'}
                        </p>
                      </div>
                      {items.length === 0 && (
                        <button
                          type="button"
                          onClick={() => openCreate()}
                          className="mt-1 inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-600 hover:to-blue-700 px-4 py-2 text-xs font-semibold text-white shadow-md shadow-sky-500/20 cursor-pointer"
                        >
                          <Plus className="w-4 h-4" aria-hidden="true" />
                          Agregar mouse / teclado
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
                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                        item.tipo === 'Teclado'
                          ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                          : 'bg-violet-50 border-violet-200 text-violet-700'
                      }`}
                    >
                      {item.tipo === 'Teclado' ? (
                        <Keyboard className="w-3 h-3" aria-hidden="true" />
                      ) : (
                        <Mouse className="w-3 h-3" aria-hidden="true" />
                      )}
                      {item.tipo}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 font-mono text-[13px] font-semibold text-slate-900 whitespace-nowrap">
                    {item.serial}
                  </td>
                  <td className="px-5 py-3.5 text-slate-800">{item.modelo ?? '—'}</td>
                  <td className="px-5 py-3.5">
                    <EstadoCondicionBadge estado={item.estado} detalle={item.detalle_estado} />
                  </td>
                  <td className="px-5 py-3.5 font-medium text-slate-900">
                    <ResponsableCell value={item.responsable} />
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
          <span>Haz clic en cualquier fila para editar, relacionar componentes o eliminar</span>
        </div>
      </div>

      <dialog
        ref={dialogRef}
        onClose={() => setModalOpen(false)}
        onClick={(e) => {
          if (e.target === dialogRef.current) setModalOpen(false);
        }}
        className="m-auto w-[min(520px,calc(100vw-2rem))] max-h-[90vh] rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl overflow-hidden"
      >
        <form onSubmit={handleSubmit} className="flex flex-col max-h-[90vh]">
          <div className="flex items-center justify-between bg-slate-900 text-white px-5 py-4">
            <h2 className="text-sm font-bold">
              {editing ? `Editar ${editing.tipo} ${editing.serial}` : 'Nuevo Mouse / Teclado'}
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
              <label className="block font-medium text-slate-700 mb-1">Tipo *</label>
              <select
                value={tipo}
                onChange={(e) => setTipo(e.target.value as TipoPeriferico)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="Mouse">Mouse</option>
                <option value="Teclado">Teclado</option>
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Serial *</label>
              <SerialInputWithScan
                value={serial}
                onChange={setSerial}
                placeholder="Ej. FCMHH0CQWEADE1"
                scanTitle="Escanear serial de mouse/teclado"
              />
              {duplicateSerial && (
                <p role="alert" className="mt-1.5 text-[11px] font-semibold text-rose-700">
                  El serial {duplicateSerial.serial} ya existe en Mouse y Teclado (
                  {duplicateSerial.tipo}).{' '}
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
            <div>
              <label className="block font-medium text-slate-700 mb-1">Modelo</label>
              <input
                type="text"
                value={modelo}
                onChange={(e) => setModelo(e.target.value)}
                placeholder="Ej. HP, Lenovo, Logitech"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <ResponsableField value={responsable} onChange={setResponsable} />

            <EstadoCondicionField
              estado={estado}
              detalle={detalleEstado}
              error={estadoError}
              onChangeEstado={(next) => {
                setEstado(next);
                setEstadoError(null);
              }}
              onChangeDetalle={(next) => {
                setDetalleEstado(next);
                if (estadoError) setEstadoError(null);
              }}
            />

            <RelatedComponentsSection
              currentTipo="periferico"
              currentId={editing?.id ?? null}
              allComponents={allComponents}
              relatedComponents={related}
              pendingLinks={pendingLinks}
              onAddPending={(ref) => setPendingLinks((prev) => [...prev, ref])}
              onRemovePending={(ref) =>
                setPendingLinks((prev) =>
                  prev.filter((p) => !(p.tipo === ref.tipo && p.id === ref.id))
                )
              }
              onLink={async (t, id) => {
                if (!editing) return;
                await onLink('periferico', editing.id, t, id);
              }}
              onUnlink={async (t, id) => {
                await onUnlink(t, id);
              }}
            />
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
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
