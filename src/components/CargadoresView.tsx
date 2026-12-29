import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { BatteryCharging, Save, Search, Trash2, X } from 'lucide-react';
import type {
  CargadorInput,
  CargadorItem,
  ComponenteRef,
  EstadoCondicion,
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
import { ResponsableCell, ResponsableField } from './ResponsableField';
import { SerialInputWithScan } from './SerialInputWithScan';
import { findDuplicateSerial } from '../lib/serialValidation';

interface CargadoresViewProps {
  items: CargadorItem[];
  allComponents: ComponenteRef[];
  getRelatedComponents: (tipo: TipoComponenteRelacion, id: string) => ComponenteRef[];
  onLink: (
    aTipo: TipoComponenteRelacion,
    aId: string,
    bTipo: TipoComponenteRelacion,
    bId: string
  ) => Promise<boolean>;
  onUnlink: (tipo: TipoComponenteRelacion, id: string) => Promise<boolean>;
  onCreate: (input: CargadorInput) => Promise<CargadorItem | null>;
  onUpdate: (
    id: string,
    patch: Partial<CargadorInput>,
    msg?: string
  ) => Promise<CargadorItem | null>;
  onDelete: (item: CargadorItem) => void;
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

const numCollator = new Intl.Collator('es', { numeric: true, sensitivity: 'base' });

export function CargadoresView({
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
}: CargadoresViewProps) {
  const [search, setSearch] = useState('');
  const [estadoFilter, setEstadoFilter] = useState<'all' | EstadoCondicion>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CargadorItem | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  const [numero, setNumero] = useState('');
  const [serial, setSerial] = useState('');
  const [responsable, setResponsable] = useState('');
  const [estado, setEstado] = useState<EstadoCondicion>('FUNCIONAL');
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
    setNumero(nextNumero);
    setSerial(initialSerial);
    setResponsable('');
    setEstado('FUNCIONAL');
    setDetalleEstado('');
    setEstadoError(null);
    setPendingLinks([]);
    setModalOpen(true);
  }

  function openEdit(row: CargadorItem) {
    setEditing(row);
    setNumero(row.identificacion ?? '');
    setSerial(row.serial);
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
      const payload: CargadorInput = {
        identificacion: numero.trim() || nextNumero,
        serial: serial.trim().toUpperCase(),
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
            await onLink('cargador', created.id, ref.tipo, ref.id);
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
          item.serial,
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
            <BatteryCharging className="w-5 h-5 text-amber-600" aria-hidden="true" />
            <h1 className="text-base font-bold text-slate-900">Cargadores</h1>
            <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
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
            placeholder="Buscar por número, serial, estado, detalle o responsable..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
        </div>
      </div>

      <div className="table-wrapper max-h-[74vh]">
        <table className="w-full min-w-[600px] border-separate border-spacing-0 text-left text-xs">
          <thead className="sticky top-0 z-10 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
            <tr>
              <th scope="col" className="border-b border-slate-200 px-4 py-3 w-20">#</th>
              <th scope="col" className="border-b border-slate-200 px-4 py-3">Serial</th>
              <th scope="col" className="border-b border-slate-200 px-4 py-3">Estado</th>
              <th scope="col" className="border-b border-slate-200 px-4 py-3">Responsable</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.length === 0 && (
              <tr>
                <td colSpan={4} className="px-6 py-14 text-center text-sm text-slate-500">
                  {items.length === 0
                    ? 'Aún no hay cargadores registrados. Haz clic en "+ Nuevo cargador" arriba para agregar el primero.'
                    : 'No hay cargadores que coincidan con tu búsqueda o filtro.'}
                </td>
              </tr>
            )}
            {filtered.map((c, idx) => (
              <tr
                key={c.id}
                onClick={() => openEdit(c)}
                className="hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <td className="px-4 py-3 font-mono font-bold text-slate-700 whitespace-nowrap">
                  {c.identificacion ?? idx + 1}
                </td>
                <td className="px-4 py-3 font-mono font-semibold text-slate-900 whitespace-nowrap">
                  {c.serial}
                </td>
                <td className="px-4 py-3">
                  <EstadoCondicionBadge estado={c.estado} detalle={c.detalle_estado} />
                </td>
                <td className="px-4 py-3 font-medium text-slate-900">
                  <ResponsableCell value={c.responsable} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-500">
        <span>
          Mostrando <strong className="text-slate-800">{filtered.length}</strong> de{' '}
          <strong className="text-slate-800">{items.length}</strong> cargadores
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
                ? `Editar cargador #${editing.identificacion ?? ''} · ${editing.serial}`
                : `Nuevo cargador (#${numero || nextNumero})`}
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
              <label className="block font-medium text-slate-700 mb-1">Número (#)</label>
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
              <SerialInputWithScan
                value={serial}
                onChange={setSerial}
                placeholder="Ej. WHGRE0BNJE6EOA"
                scanTitle="Escanear serial del cargador"
              />
              {duplicateSerial && (
                <p role="alert" className="mt-1.5 text-[11px] font-semibold text-rose-700">
                  El serial {duplicateSerial.serial} ya existe en Cargadores (
                  {duplicateSerial.identificacion ? `#${duplicateSerial.identificacion}` : 'registrado'}
                  ).{' '}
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
              currentTipo="cargador"
              currentId={editing?.id ?? null}
              allComponents={allComponents}
              relatedComponents={editing ? getRelatedComponents('cargador', editing.id) : []}
              pendingLinks={pendingLinks}
              onAddPending={(ref) => setPendingLinks((prev) => [...prev, ref])}
              onRemovePending={(ref) =>
                setPendingLinks((prev) =>
                  prev.filter((p) => !(p.tipo === ref.tipo && p.id === ref.id))
                )
              }
              onLink={async (t, id) => {
                if (!editing) return;
                await onLink('cargador', editing.id, t, id);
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
