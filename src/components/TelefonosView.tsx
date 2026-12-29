import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Minus, Phone, Plus, Trash2, X } from 'lucide-react';
import type { TelefonoFijo, TelefonoFijoInput } from '../types/inventory';

interface TelefonosViewProps {
  telefonos: TelefonoFijo[];
  onCreate: (input: TelefonoFijoInput) => Promise<unknown>;
  onAdjust: (tel: TelefonoFijo, delta: number) => Promise<void>;
  onDelete: (tel: TelefonoFijo) => void;
  externalCreateTrigger: number;
}

export function TelefonosView({
  telefonos,
  onCreate,
  onAdjust,
  onDelete,
  externalCreateTrigger,
}: TelefonosViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [modelo, setModelo] = useState('');
  const [cantidad, setCantidad] = useState(1);
  const [ubicacion, setUbicacion] = useState('BARRANQUILLA REGIONAL');
  const [observacion, setObservacion] = useState('');
  const [saving, setSaving] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  const prevTrigger = useRef(externalCreateTrigger);
  useEffect(() => {
    if (externalCreateTrigger !== prevTrigger.current) {
      prevTrigger.current = externalCreateTrigger;
      setModalOpen(true);
    }
  }, [externalCreateTrigger]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (modalOpen && !dialog.open) dialog.showModal();
    else if (!modalOpen && dialog.open) dialog.close();
  }, [modalOpen]);

  const totalUnidades = telefonos.reduce((acc, t) => acc + t.cantidad, 0);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!modelo.trim()) return;
    setSaving(true);
    await onCreate({
      modelo: modelo.trim(),
      cantidad: Math.max(0, cantidad),
      ubicacion: ubicacion.trim() || null,
      observacion: observacion.trim() || null,
    });
    setSaving(false);
    setModelo('');
    setCantidad(1);
    setObservacion('');
    setModalOpen(false);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 shadow-xs shrink-0">
            <Phone className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-slate-900">Teléfonos Fijos</h1>
            <p className="text-xs text-slate-500">
              Total en inventario: <strong className="text-slate-900">{totalUnidades} unidades</strong> en{' '}
              {telefonos.length} modelos · Usa <kbd className="font-mono">-</kbd> / <kbd className="font-mono">+</kbd> para ajustar
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {telefonos.map((tel) => (
          <div
            key={tel.id}
            className="surface-card bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between gap-4 hover:border-slate-300 transition-colors"
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                  <Phone className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <div className="text-xs font-medium text-slate-500">Modelo</div>
                  <div className="text-lg font-bold font-mono text-slate-900">{tel.modelo}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onDelete(tel)}
                title="Eliminar modelo"
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-700 hover:bg-rose-50 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>

            {tel.ubicacion && (
              <div className="text-xs text-slate-500">
                Ubicación: <strong className="text-slate-700">{tel.ubicacion}</strong>
              </div>
            )}

            <div className="flex items-center justify-between pt-3 border-t border-slate-100">
              <span className="text-xs font-medium text-slate-500">Cantidad actual</span>
              <div className="inline-flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onAdjust(tel, -1)}
                  disabled={tel.cantidad <= 0}
                  aria-label={`Restar uno al modelo ${tel.modelo}`}
                  className="w-8 h-8 rounded-lg border border-slate-300 flex items-center justify-center hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-10 text-center text-xl font-bold tabular-nums text-slate-900">
                  {tel.cantidad}
                </span>
                <button
                  type="button"
                  onClick={() => onAdjust(tel, 1)}
                  aria-label={`Sumar uno al modelo ${tel.modelo}`}
                  className="w-8 h-8 rounded-lg bg-sky-600 text-white flex items-center justify-center hover:bg-sky-700 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <dialog
        ref={dialogRef}
        aria-labelledby="tel-modal-title"
        onClose={() => setModalOpen(false)}
        onClick={(e) => {
          if (e.target === dialogRef.current) setModalOpen(false);
        }}
        className="m-auto w-[min(420px,calc(100vw-2rem))] rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl"
      >
        <form onSubmit={handleSubmit}>
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <h1 id="tel-modal-title" className="text-base font-bold text-slate-900">
              Agregar modelo de teléfono fijo
            </h1>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="p-1 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="p-5 space-y-3 text-sm">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Modelo *</label>
              <input
                type="text"
                required
                autoFocus
                value={modelo}
                onChange={(e) => setModelo(e.target.value)}
                placeholder="Ej. 8841"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Cantidad inicial</label>
              <input
                type="number"
                min={0}
                value={cantidad}
                onChange={(e) => setCantidad(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Ubicación</label>
              <input
                type="text"
                value={ubicacion}
                onChange={(e) => setUbicacion(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Observación</label>
              <input
                type="text"
                value={observacion}
                onChange={(e) => setObservacion(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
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
              disabled={saving}
              className="rounded-xl bg-sky-600 hover:bg-sky-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              {saving ? 'Guardando...' : 'Guardar'}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
