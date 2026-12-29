import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Save, Search, Trash2, Wrench, X } from 'lucide-react';
import type {
  ComponenteRef,
  EstadoCondicion,
  PcAveriaInput,
  PcAveriaItem,
  TipoComponenteRelacion,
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

interface PcAveriaViewProps {
  items: PcAveriaItem[];
  allComponents: ComponenteRef[];
  getRelatedComponents: (tipo: TipoComponenteRelacion, id: string) => ComponenteRef[];
  onLink: (
    aTipo: TipoComponenteRelacion,
    aId: string,
    bTipo: TipoComponenteRelacion,
    bId: string
  ) => Promise<boolean>;
  onUnlink: (tipo: TipoComponenteRelacion, id: string) => Promise<boolean>;
  onCreate: (input: PcAveriaInput) => Promise<PcAveriaItem | null>;
  onUpdate: (
    id: string,
    patch: Partial<PcAveriaInput>,
    msg?: string
  ) => Promise<PcAveriaItem | null>;
  onDelete: (item: PcAveriaItem) => void;
  externalCreateTrigger: number;
}

function normalizeStr(v: string): string {
  return v
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

const numCollator = new Intl.Collator('es', { numeric: true, sensitivity: 'base' });

const MODELOS_PC = [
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

export function PcAveriaView({
  items,
  allComponents,
  getRelatedComponents,
  onLink,
  onUnlink,
  onCreate,
  onUpdate,
  onDelete,
  externalCreateTrigger,
}: PcAveriaViewProps) {
  const [search, setSearch] = useState('');
  const [estadoFilter, setEstadoFilter] = useState<'all' | EstadoCondicion>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PcAveriaItem | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  const [numero, setNumero] = useState('');
  const [serialPc, setSerialPc] = useState('');
  const [modelo, setModelo] = useState('');
  const [cargador, setCargador] = useState('');
  const [sinCargador, setSinCargador] = useState(false);
  const [responsable, setResponsable] = useState('');
  const [estado, setEstado] = useState<EstadoCondicion>('DANADO');
  const [detalleEstado, setDetalleEstado] = useState('');
  const [estadoError, setEstadoError] = useState<string | null>(null);
  const [pendingLinks, setPendingLinks] = useState<ComponenteRef[]>([]);
  const [saving, setSaving] = useState(false);

  const nextNumero = useMemo(() => {
    let maxNum = 0;
    for (const item of items) {
      const n = Number(item.identificacion);
      if (!Number.isNaN(n) && n > maxNum) maxNum = n;
    }
    return String(Math.max(maxNum, items.length) + 1);
  }, [items]);

  const prevTrigger = useRef(externalCreateTrigger);
  useEffect(() => {
    if (externalCreateTrigger !== prevTrigger.current) {
      prevTrigger.current = externalCreateTrigger;
      openCreate();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalCreateTrigger]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (modalOpen && !dialog.open) dialog.showModal();
    else if (!modalOpen && dialog.open) dialog.close();
  }, [modalOpen]);

  function openCreate() {
    setEditing(null);
    setNumero(nextNumero);
    setSerialPc('');
    setModelo('');
    setCargador('');
    setSinCargador(false);
    setResponsable('');
    setEstado('DANADO');
    setDetalleEstado('');
    setEstadoError(null);
    setPendingLinks([]);
    setModalOpen(true);
  }

  function openEdit(row: PcAveriaItem) {
    setEditing(row);
    setNumero(row.identificacion ?? '');
    setSerialPc(row.serial_pc);
    setModelo(row.marca_modelo ?? '');
    const isNoTiene = (row.serial_cargador ?? '').trim().toUpperCase() === 'NO TIENE';
    setSinCargador(isNoTiene);
    setCargador(isNoTiene ? '' : row.serial_cargador ?? '');
    setResponsable(row.responsable ?? '');
    setEstado(normalizeEstadoCondicion(row.estado));
    setDetalleEstado(row.detalle_estado ?? '');
    setEstadoError(null);
    setPendingLinks([]);
    setModalOpen(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!serialPc.trim()) return;
    const validationErr = validateEstadoCondicion(estado, detalleEstado);
    if (validationErr) {
      setEstadoError(validationErr);
      return;
    }
    setEstadoError(null);
    setSaving(true);
    try {
      const payload: PcAveriaInput = {
        identificacion: numero.trim() || nextNumero,
        serial_pc: serialPc.trim().toUpperCase(),
        marca_modelo: modelo.trim() || null,
        serial_cargador: sinCargador ? 'NO TIENE' : cargador.trim().toUpperCase() || null,
        responsable: responsable.trim() || null,
        ...buildEstadoCondicionPayload(estado, detalleEstado),
      };
      if (editing) {
        await onUpdate(editing.id, payload);
      } else {
        const created = await onCreate(payload);
        if (created && pendingLinks.length > 0) {
          for (const ref of pendingLinks) {
            await onLink('pc', created.id, ref.tipo, ref.id);
          }
        }
      }
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  }

  const estadoCounts = useMemo(() => countByEstadoCondicion(items), [items]);

  const filtered = useMemo(() => {
    const tokens = normalizeStr(search).split(/\s+/).filter(Boolean);
    const list = items.filter((item) => {
      if (!matchesEstadoFilter(item.estado, estadoFilter)) return false;
      if (tokens.length === 0) return true;
      const hay = normalizeStr(
        [
          item.identificacion,
          item.serial_pc,
          item.marca_modelo,
          item.serial_cargador,
          item.responsable,
          ESTADO_CONDICION_LABELS[normalizeEstadoCondicion(item.estado)],
          item.detalle_estado,
        ]
          .filter(Boolean)
          .join(' ')
      );
      return tokens.every((t) => hay.includes(t));
    });
    return [...list].sort((a, b) =>
      numCollator.compare(a.identificacion ?? '', b.identificacion ?? '')
    );
  }, [items, search, estadoFilter]);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
      <div className="p-4 border-b border-slate-200 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Wrench className="w-5 h-5 text-rose-600" aria-hidden="true" />
            <h1 className="text-base font-bold text-slate-900">PC en AverÃ­a</h1>
            <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
              {items.length}
            </span>
          </div>
          <EstadoCondicionFilterBar
            value={estadoFilter}
            onChange={setEstadoFilter}
            counts={estadoCounts}
          />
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
            placeholder="Buscar por nÃºmero, serial, modelo, cargador, estado, detalle o responsable..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
        </div>
      </div>

      <div className="table-wrapper max-h-[74vh]">
        <table className="w-full min-w-[680px] border-separate border-spacing-0 text-left text-xs">
          <thead className="sticky top-0 z-10 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
            <tr>
              <th scope="col" className="border-b border-slate-200 px-4 py-3 w-20">#</th>
              <th scope="col" className="border-b border-slate-200 px-4 py-3">Serial</th>
              <th scope="col" className="border-b border-slate-200 px-4 py-3">Modelo</th>
              <th scope="col" className="border-b border-slate-200 px-4 py-3">Cargador</th>
              <th scope="col" className="border-b border-slate-200 px-4 py-3">Estado</th>
              <th scope="col" className="border-b border-slate-200 px-4 py-3">Responsable</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="px-6 py-14 text-center text-sm text-slate-500">
                  {items.length === 0
                    ? 'AÃºn no hay PCs en averÃ­a. Haz clic en "+ Nuevo PC en averÃ­a" arriba para agregar el primero.'
                    : 'No hay registros que coincidan con tu bÃºsqueda o filtro.'}
                </td>
              </tr>
            )}
            {filtered.map((p, idx) => (
              <tr
                key={p.id}
                onClick={() => openEdit(p)}
                className="hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <td className="px-4 py-3 font-mono font-bold text-slate-700 whitespace-nowrap">
                  {p.identificacion ?? idx + 1}
                </td>
                <td className="px-4 py-3 font-mono font-semibold text-slate-900 whitespace-nowrap">
                  {p.serial_pc}
                </td>
                <td className="px-4 py-3 text-slate-800">{p.marca_modelo ?? 'â€”'}</td>
                <td className="px-4 py-3 font-mono text-slate-700 whitespace-nowrap">
                  {p.serial_cargador === 'NO TIENE' ? (
                    <span className="inline-flex rounded-full bg-slate-100 border border-slate-200 px-2 py-0.5 font-sans text-[11px] font-medium text-slate-600">
                      No tiene
                    </span>
                  ) : (
                    p.serial_cargador ?? 'â€”'
                  )}
                </td>
                <td className="px-4 py-3">
                  <EstadoCondicionBadge estado={p.estado} detalle={p.detalle_estado} />
                </td>
                <td className="px-4 py-3 font-medium text-slate-900">{p.responsable ?? 'â€”'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-500">
        <span>
          Mostrando <strong className="text-slate-800">{filtered.length}</strong> de{' '}
          <strong className="text-slate-800">{items.length}</strong> PCs en averÃ­a
        </span>
        <span>Haz clic en cualquier fila para editar, relacionar componentes o eliminar</span>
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
              {editing
                ? `Editar PC #${editing.identificacion ?? ''} Â· ${editing.serial_pc}`
                : `Nuevo PC en averÃ­a (#${numero || nextNumero})`}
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
              <label className="block font-medium text-slate-700 mb-1">NÃºmero (#)</label>
              <input
                type="text"
                value={numero}
                onChange={(e) => setNumero(e.target.value)}
                placeholder="1, 2, 3..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Serial *</label>
              <input
                type="text"
                required
                value={serialPc}
                onChange={(e) => setSerialPc(e.target.value)}
                placeholder="Ej. MXL00129BW"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono uppercase"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Modelo</label>
              <select
                value={modelo}
                onChange={(e) => setModelo(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm uppercase"
              >
                <option value="">Seleccionar modelo...</option>
                {modelo && !MODELOS_PC.includes(modelo.toUpperCase() as (typeof MODELOS_PC)[number]) && (
                  <option value={modelo}>{modelo.toUpperCase()}</option>
                )}
                {MODELOS_PC.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="font-medium text-slate-700">Cargador</label>
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sinCargador}
                    onChange={(e) => {
                      setSinCargador(e.target.checked);
                      if (e.target.checked) setCargador('');
                    }}
                    className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                  />
                  No tiene
                </label>
              </div>
              <input
                type="text"
                disabled={sinCargador}
                value={sinCargador ? 'NO TIENE' : cargador}
                onChange={(e) => setCargador(e.target.value)}
                placeholder="Serial del cargador (opcional)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono uppercase disabled:bg-slate-100 disabled:text-slate-500"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Responsable</label>
              <input
                type="text"
                value={responsable}
                onChange={(e) => setResponsable(e.target.value)}
                placeholder="Nombre del responsable"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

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
              currentTipo="pc"
              currentId={editing?.id ?? null}
              allComponents={allComponents}
              relatedComponents={editing ? getRelatedComponents('pc', editing.id) : []}
              pendingLinks={pendingLinks}
              onAddPending={(ref) => setPendingLinks((prev) => [...prev, ref])}
              onRemovePending={(ref) =>
                setPendingLinks((prev) =>
                  prev.filter((p) => !(p.tipo === ref.tipo && p.id === ref.id))
                )
              }
              onLink={async (t, id) => {
                if (!editing) return;
                await onLink('pc', editing.id, t, id);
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
