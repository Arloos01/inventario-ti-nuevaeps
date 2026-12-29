import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CheckCircle2, RefreshCw, Trash2, Wrench, X } from 'lucide-react';
import type {
  AveriaDetails,
  Equipo,
  EstadoAveria,
  ResolveDestination,
} from '../types/inventory';
import { ESTADO_AVERIA_LABELS } from '../lib/inventoryLogic';

/* 1. Resolver CMDB Modal */
interface ResolveCmdbModalProps {
  equipo: Equipo | null;
  onClose: () => void;
  onConfirm: (equipo: Equipo, copyActualToCmdb: boolean) => Promise<void>;
}

export function ResolveCmdbModal({ equipo, onClose, onConfirm }: ResolveCmdbModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const [copyActual, setCopyActual] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (equipo && !dialog.open) {
      setCopyActual(true);
      dialog.showModal();
    } else if (!equipo && dialog.open) {
      dialog.close();
    }
  }, [equipo]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!equipo) return;
    setSaving(true);
    await onConfirm(equipo, copyActual);
    setSaving(false);
    onClose();
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby="resolve-cmdb-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className="m-auto w-[min(460px,calc(100vw-2rem))] rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl"
    >
      {equipo && (
        <form onSubmit={handleSubmit}>
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <h1 id="resolve-cmdb-title" className="text-base font-bold text-slate-900 flex items-center gap-2">
              <RefreshCw className="w-4 h-4 text-amber-600" aria-hidden="true" />
              Sincronizar / Resolver CMDB
            </h1>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar"
              className="p-1 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="p-5 space-y-4 text-sm">
            <p className="text-slate-600">
              El equipo <strong className="font-mono text-slate-900">{equipo.serial_cpu ?? equipo.serial_monitor}</strong>{' '}
              pasará a estado <strong className="text-emerald-700">OK</strong> y se limpiará el campo de otro responsable.
            </p>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs space-y-1">
              <div>
                <span className="text-slate-500">Responsable físico:</span>{' '}
                <strong className="text-slate-900">{equipo.responsable_actual ?? 'Sin asignar'}</strong>
              </div>
              <div>
                <span className="text-slate-500">CMDB actual:</span>{' '}
                <strong className="text-amber-800">{equipo.responsable_cmdb ?? 'Vacío'}</strong>
              </div>
            </div>
            <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={copyActual}
                onChange={(e) => setCopyActual(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-sky-600"
              />
              <span>
                Actualizar <strong>Nombre en CMDB</strong> con el responsable físico actual (
                {equipo.responsable_actual ?? 'vacío'}).
              </span>
            </label>
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              autoFocus
              className="rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              {saving ? 'Aplicando...' : 'Marcar CMDB resuelto'}
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}

/* 2. Enviar / Editar Avería Modal */
interface SendAveriaModalProps {
  equipo: Equipo | null;
  onClose: () => void;
  onConfirm: (equipo: Equipo, mode: 'equipo' | 'accesorio', details: AveriaDetails) => Promise<void>;
}

export function SendAveriaModal({ equipo, onClose, onConfirm }: SendAveriaModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<'equipo' | 'accesorio'>('equipo');
  const [estadoAveria, setEstadoAveria] = useState<EstadoAveria>('reportado');
  const [serialCargador, setSerialCargador] = useState('');
  const [inconsCargador, setInconsCargador] = useState('');
  const [serialMouse, setSerialMouse] = useState('');
  const [inconsMouse, setInconsMouse] = useState('');
  const [bolso, setBolso] = useState('');
  const [observacion, setObservacion] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (equipo && !dialog.open) {
      setMode(
        equipo.estado === 'averiado' || equipo.estado === 'baja' || !equipo.es_averia
          ? 'equipo'
          : 'accesorio'
      );
      setEstadoAveria(equipo.estado_averia ?? 'reportado');
      setSerialCargador(equipo.serial_cargador ?? '');
      setInconsCargador(equipo.inconsistencia_cargador ?? '');
      setSerialMouse(equipo.serial_mouse ?? '');
      setInconsMouse(equipo.inconsistencia_mouse ?? '');
      setBolso(equipo.bolso ?? '');
      setObservacion(equipo.observacion ?? '');
      dialog.showModal();
    } else if (!equipo && dialog.open) {
      dialog.close();
    }
  }, [equipo]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!equipo) return;
    setSaving(true);
    await onConfirm(equipo, mode, {
      estado_averia: estadoAveria,
      serial_cargador: serialCargador,
      inconsistencia_cargador: inconsCargador,
      serial_mouse: serialMouse,
      inconsistencia_mouse: inconsMouse,
      bolso,
      observacion,
    });
    setSaving(false);
    onClose();
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby="send-averia-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className="m-auto w-[min(520px,calc(100vw-2rem))] rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl"
    >
      {equipo && (
        <form onSubmit={handleSubmit}>
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 bg-rose-50">
            <h1 id="send-averia-title" className="text-base font-bold text-rose-950 flex items-center gap-2">
              <Wrench className="w-4 h-4 text-rose-600" aria-hidden="true" />
              Reportar avería · {equipo.serial_cpu ?? equipo.serial_monitor}
            </h1>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar"
              className="p-1 rounded-lg hover:bg-rose-100 text-rose-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="p-5 space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setMode('equipo')}
                className={`rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                  mode === 'equipo'
                    ? 'border-rose-500 bg-rose-50 text-rose-900'
                    : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                }`}
              >
                <div className="text-xs font-bold">Equipo completo</div>
                <div className="text-[11px] opacity-80 mt-0.5">
                  Marca el PC como Averiado y lo lleva a Averías.
                </div>
              </button>
              <button
                type="button"
                onClick={() => setMode('accesorio')}
                className={`rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                  mode === 'accesorio'
                    ? 'border-amber-500 bg-amber-50 text-amber-900'
                    : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                }`}
              >
                <div className="text-xs font-bold">Solo accesorio</div>
                <div className="text-[11px] opacity-80 mt-0.5">
                  Conserva estado del PC; reporta cargador/mouse/bolso.
                </div>
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Estado de la avería
              </label>
              <select
                value={estadoAveria}
                onChange={(e) => setEstadoAveria(e.target.value as EstadoAveria)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {(Object.keys(ESTADO_AVERIA_LABELS) as EstadoAveria[]).map((st) => (
                  <option key={st} value={st}>
                    {ESTADO_AVERIA_LABELS[st]}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Cargador</label>
                <input
                  type="text"
                  value={serialCargador}
                  onChange={(e) => setSerialCargador(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-mono uppercase"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Inconsistencia cargador
                </label>
                <input
                  type="text"
                  value={inconsCargador}
                  onChange={(e) => setInconsCargador(e.target.value)}
                  placeholder="Ej. No Aparece"
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Mouse</label>
                <input
                  type="text"
                  value={serialMouse}
                  onChange={(e) => setSerialMouse(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-mono uppercase"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Inconsistencia mouse
                </label>
                <input
                  type="text"
                  value={inconsMouse}
                  onChange={(e) => setInconsMouse(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Bolso</label>
                <input
                  type="text"
                  value={bolso}
                  onChange={(e) => setBolso(e.target.value)}
                  placeholder="HP"
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">Observación</label>
                <input
                  type="text"
                  value={observacion}
                  onChange={(e) => setObservacion(e.target.value)}
                  placeholder="Detalle del fallo o bodega"
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                />
              </div>
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-rose-600 hover:bg-rose-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              {saving ? 'Guardando...' : 'Guardar en Averías'}
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}

/* 3. Resolver Avería (solo_averia relocation modal) */
interface ResolveAveriaModalProps {
  equipo: Equipo | null;
  onClose: () => void;
  onConfirm: (equipo: Equipo, destination: ResolveDestination) => Promise<void>;
}

export function ResolveAveriaModal({ equipo, onClose, onConfirm }: ResolveAveriaModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const [choice, setChoice] = useState<'move_edificio' | 'move_municipio' | 'archive_resuelta'>(
    'move_edificio'
  );
  const [piso, setPiso] = useState('3');
  const [municipio, setMunicipio] = useState('SOLEDAD');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (equipo && !dialog.open) {
      setChoice('move_edificio');
      dialog.showModal();
    } else if (!equipo && dialog.open) {
      dialog.close();
    }
  }, [equipo]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!equipo) return;
    setSaving(true);
    const dest: ResolveDestination =
      choice === 'move_edificio'
        ? { action: 'move_edificio', piso }
        : choice === 'move_municipio'
          ? { action: 'move_municipio', agrupacion: municipio }
          : { action: 'archive_resuelta' };
    await onConfirm(equipo, dest);
    setSaving(false);
    onClose();
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby="resolve-averia-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className="m-auto w-[min(460px,calc(100vw-2rem))] rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl"
    >
      {equipo && (
        <form onSubmit={handleSubmit}>
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <h1 id="resolve-averia-title" className="text-base font-bold text-slate-900 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" aria-hidden="true" />
              Resolver equipo de Averías
            </h1>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar"
              className="p-1 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="p-5 space-y-3 text-sm">
            <p className="text-xs text-slate-600">
              Este equipo provenía solo de la hoja de Averías. Elige dónde quieres ubicarlo al marcarlo{' '}
              <strong>Resuelto / OK</strong> para que nunca quede oculto:
            </p>

            <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 p-3 cursor-pointer">
              <input
                type="radio"
                name="dest"
                checked={choice === 'move_edificio'}
                onChange={() => setChoice('move_edificio')}
              />
              <div className="flex-1 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold">Mover a Edificio Administrativo</span>
                {choice === 'move_edificio' && (
                  <input
                    type="text"
                    value={piso}
                    onChange={(e) => setPiso(e.target.value)}
                    placeholder="Piso"
                    className="w-20 rounded border border-slate-300 px-2 py-1 text-xs"
                  />
                )}
              </div>
            </label>

            <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 p-3 cursor-pointer">
              <input
                type="radio"
                name="dest"
                checked={choice === 'move_municipio'}
                onChange={() => setChoice('move_municipio')}
              />
              <div className="flex-1 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold">Mover a Municipios Atlántico</span>
                {choice === 'move_municipio' && (
                  <input
                    type="text"
                    value={municipio}
                    onChange={(e) => setMunicipio(e.target.value)}
                    placeholder="Municipio"
                    className="w-28 rounded border border-slate-300 px-2 py-1 text-xs uppercase"
                  />
                )}
              </div>
            </label>

            <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 p-3 cursor-pointer">
              <input
                type="radio"
                name="dest"
                checked={choice === 'archive_resuelta'}
                onChange={() => setChoice('archive_resuelta')}
              />
              <span className="text-xs font-semibold">
                Mantener archivado en Averías → Resueltas / Bajas
              </span>
            </label>
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              autoFocus
              className="rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              {saving ? 'Aplicando...' : 'Confirmar resolución'}
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}

/* 4. Confirm Delete Modal */
interface ConfirmDeleteDialogProps {
  title: string;
  description: string;
  open: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}

export function ConfirmDeleteDialog({
  title,
  description,
  open,
  onClose,
  onConfirm,
}: ConfirmDeleteDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  async function handleConfirm() {
    setDeleting(true);
    await onConfirm();
    setDeleting(false);
    onClose();
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby="confirm-del-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className="m-auto w-[min(420px,calc(100vw-2rem))] rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl"
    >
      <div className="p-5 space-y-3">
        <div className="flex items-center gap-2.5 text-rose-700">
          <div className="w-9 h-9 rounded-full bg-rose-100 flex items-center justify-center shrink-0">
            <Trash2 className="w-4 h-4" aria-hidden="true" />
          </div>
          <h1 id="confirm-del-title" className="text-base font-bold text-slate-900">
            {title}
          </h1>
        </div>
        <p className="text-sm text-slate-600">{description}</p>
        <p className="text-xs text-slate-400">
          El borrado quedará registrado automáticamente en el Historial de cambios.
        </p>
      </div>
      <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
        <button
          type="button"
          autoFocus
          onClick={onClose}
          className="rounded-xl border border-slate-300 bg-white hover:bg-slate-100 px-3.5 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
        >
          Cancelar
        </button>
        <button
          type="button"
          disabled={deleting}
          onClick={handleConfirm}
          className="rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
        >
          {deleting ? 'Eliminando...' : 'Sí, eliminar'}
        </button>
      </div>
    </dialog>
  );
}
