import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Copy, ExternalLink, Pencil, Printer, Search, Trash2, X } from 'lucide-react';
import type { EstadoImpresora, Impresora, ImpresoraInput } from '../types/inventory';
import { ESTADO_IMPRESORA_LABELS } from '../lib/inventoryLogic';
import { ImpresoraBadge } from './StatusBadge';
import { SerialInputWithScan } from './SerialInputWithScan';
import { findDuplicateSerial } from '../lib/serialValidation';

interface ImpresorasViewProps {
  impresoras: Impresora[];
  onCreate: (input: ImpresoraInput) => Promise<unknown>;
  onUpdate: (id: string, patch: Partial<ImpresoraInput>) => Promise<unknown>;
  onDelete: (imp: Impresora) => void;
  onCopyIp: (ip: string) => void;
  externalCreateTrigger: number;
  prefillSerial?: string | null;
  onConsumedPrefill?: () => void;
  editItemId?: string | null;
  onConsumedEdit?: () => void;
}

export function ImpresorasView({
  impresoras,
  onCreate,
  onUpdate,
  onDelete,
  onCopyIp,
  externalCreateTrigger,
  prefillSerial,
  onConsumedPrefill,
  editItemId,
  onConsumedEdit,
}: ImpresorasViewProps) {
  const [search, setSearch] = useState('');
  const [pisoFilter, setPisoFilter] = useState('all');
  const [editing, setEditing] = useState<Impresora | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const [serial, setSerial] = useState('');
  const [marcaModelo, setMarcaModelo] = useState('');
  const [codigoRef, setCodigoRef] = useState('');
  const [ip, setIp] = useState('');
  const [piso, setPiso] = useState('');
  const [nota, setNota] = useState('');
  const [estado, setEstado] = useState<EstadoImpresora>('activa');
  const [saving, setSaving] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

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
      const target = impresoras.find((i) => i.id === editItemId);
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
    setMarcaModelo('');
    setCodigoRef('');
    setIp('');
    setPiso('1');
    setNota('');
    setEstado('activa');
    setModalOpen(true);
  }

  function openEdit(imp: Impresora) {
    setEditing(imp);
    setSerial(imp.serial);
    setMarcaModelo(imp.marca_modelo);
    setCodigoRef(imp.codigo_referencia ?? '');
    setIp(imp.ip ?? '');
    setPiso(imp.piso ?? '');
    setNota(imp.ubicacion_nota ?? '');
    setEstado(imp.estado);
    setModalOpen(true);
  }

  const duplicateSerial = useMemo(
    () => findDuplicateSerial(impresoras, (i) => i.serial, serial, editing?.id),
    [impresoras, serial, editing?.id]
  );

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!serial.trim() || !marcaModelo.trim() || duplicateSerial) return;
    setSaving(true);
    try {
      const payload: ImpresoraInput = {
        serial: serial.trim().toUpperCase(),
        marca_modelo: marcaModelo.trim(),
        codigo_referencia: codigoRef.trim() || null,
        ip: ip.trim() || null,
        piso: piso.trim() || null,
        ubicacion_nota: nota.trim() || null,
        estado,
      };
      const result = editing ? await onUpdate(editing.id, payload) : await onCreate(payload);
      if (!result) return;
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  }

  const pisos = useMemo(
    () => [...new Set(impresoras.map((i) => i.piso).filter(Boolean) as string[])].sort(),
    [impresoras]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return impresoras.filter((imp) => {
      if (pisoFilter !== 'all' && (imp.piso ?? '') !== pisoFilter) return false;
      if (!q) return true;
      return [imp.serial, imp.marca_modelo, imp.codigo_referencia, imp.ip, imp.piso, imp.ubicacion_nota]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [impresoras, search, pisoFilter]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-700 shadow-xs shrink-0">
            <Printer className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-slate-900">Impresoras</h1>
            <p className="text-xs text-slate-500">
              {impresoras.length} impresoras registradas · Acceso rápido a IP, piso y estado
            </p>
          </div>
        </div>
      </div>

      <div className="surface-card bg-white rounded-2xl border border-slate-200 overflow-hidden">
      <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar serial, modelo, referencia o IP..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>
          <select
            aria-label="Filtrar impresoras por piso"
            value={pisoFilter}
            onChange={(e) => setPisoFilter(e.target.value)}
            className="text-xs font-medium rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-slate-700"
          >
            <option value="all">Todos los pisos</option>
            {pisos.map((p) => (
              <option key={p} value={p}>
                Piso {p}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div tabIndex={0} role="region" aria-label="Tabla de impresoras" className="table-wrapper">
        <table className="w-full min-w-[760px] text-left text-sm border-separate border-spacing-0">
          <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <tr>
              <th scope="col" className="border-b border-slate-200 px-4 py-3">Serial</th>
              <th scope="col" className="border-b border-slate-200 px-4 py-3">Marca / Modelo</th>
              <th scope="col" className="border-b border-slate-200 px-4 py-3">Ref.</th>
              <th scope="col" className="border-b border-slate-200 px-4 py-3">Dirección IP</th>
              <th scope="col" className="border-b border-slate-200 px-4 py-3">Piso / Nota</th>
              <th scope="col" className="border-b border-slate-200 px-4 py-3">Estado</th>
              <th scope="col" className="border-b border-slate-200 px-4 py-3 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((imp) => (
              <tr key={imp.id} className="hover:bg-slate-50">
                <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900">
                  {imp.serial}
                </td>
                <td className="px-4 py-3 font-medium text-slate-800">
                  <span className="inline-flex items-center gap-2">
                    <Printer className="w-4 h-4 text-violet-600 shrink-0" aria-hidden="true" />
                    {imp.marca_modelo}
                  </span>
                </td>
                <td className="px-4 py-3 font-mono text-xs text-slate-600">
                  {imp.codigo_referencia ?? '-'}
                </td>
                <td className="px-4 py-3">
                  {imp.ip ? (
                    <div className="inline-flex items-center gap-1.5">
                      <span className="font-mono text-xs font-semibold text-sky-800 bg-sky-50 border border-sky-200 rounded px-2 py-0.5">
                        {imp.ip}
                      </span>
                      <button
                        type="button"
                        onClick={() => onCopyIp(imp.ip!)}
                        title="Copiar IP"
                        className="p-1 rounded hover:bg-slate-200 text-slate-500 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <a
                        href={`http://${imp.ip}`}
                        target="_blank"
                        rel="noreferrer"
                        title="Abrir panel web de la impresora"
                        className="p-1 rounded hover:bg-slate-200 text-slate-500"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  ) : (
                    <span className="text-xs text-slate-400">Sin IP</span>
                  )}
                </td>
                <td className="px-4 py-3 text-xs">
                  <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
                    Piso {imp.piso ?? '-'}
                  </span>
                  {imp.ubicacion_nota && (
                    <span className="ml-2 text-slate-600 font-medium">{imp.ubicacion_nota}</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <ImpresoraBadge estado={imp.estado} />
                </td>
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => openEdit(imp)}
                    title="Editar impresora"
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 hover:text-slate-900 cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(imp)}
                    title="Eliminar impresora"
                    className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      </div>

      {/* Add/Edit Printer Dialog */}
      <dialog
        ref={dialogRef}
        aria-labelledby="imp-modal-title"
        onClose={() => setModalOpen(false)}
        onClick={(e) => {
          if (e.target === dialogRef.current) setModalOpen(false);
        }}
        className="m-auto w-[min(480px,calc(100vw-2rem))] rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl"
      >
        <form onSubmit={handleSubmit}>
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <h1 id="imp-modal-title" className="text-base font-bold text-slate-900">
              {editing ? `Editar impresora ${editing.serial}` : 'Nueva impresora'}
            </h1>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="p-1 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="p-5 grid grid-cols-2 gap-3 text-sm">
            <div className="col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Serial *</label>
              <SerialInputWithScan
                value={serial}
                onChange={setSerial}
                autoFocus
                inputClassName="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono uppercase"
                scanTitle="Escanear serial de la impresora"
              />
              {duplicateSerial && (
                <p role="alert" className="mt-1.5 text-[11px] font-semibold text-rose-700">
                  El serial {duplicateSerial.serial} ya existe en Impresoras (
                  {duplicateSerial.marca_modelo}).{' '}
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
              <label className="block text-xs font-medium text-slate-700 mb-1">Referencia</label>
              <input
                type="text"
                value={codigoRef}
                onChange={(e) => setCodigoRef(e.target.value)}
                placeholder="Ej. 1PU51A"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono uppercase"
              />
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Marca / Modelo *</label>
              <input
                type="text"
                required
                value={marcaModelo}
                onChange={(e) => setMarcaModelo(e.target.value)}
                placeholder="Ej. HP LaserJet E50145"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">IP</label>
              <input
                type="text"
                value={ip}
                onChange={(e) => setIp(e.target.value)}
                placeholder="172.16.30.xx"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Piso</label>
              <input
                type="text"
                value={piso}
                onChange={(e) => setPiso(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Nota / Ubicación</label>
              <input
                type="text"
                value={nota}
                onChange={(e) => setNota(e.target.value)}
                placeholder="Ej. Jefe"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Estado</label>
              <select
                value={estado}
                onChange={(e) => setEstado(e.target.value as EstadoImpresora)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {(Object.keys(ESTADO_IMPRESORA_LABELS) as EstadoImpresora[]).map((st) => (
                  <option key={st} value={st}>
                    {ESTADO_IMPRESORA_LABELS[st]}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving || Boolean(duplicateSerial)}
              className="rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-60 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              {saving ? 'Guardando...' : 'Guardar'}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
