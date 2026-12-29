import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  BatteryCharging,
  Briefcase,
  Database,
  History,
  Monitor,
  Mouse,
  Save,
  X,
} from 'lucide-react';
import type {
  CmdbActivo,
  Equipo,
  EquipoInput,
  EstadoAveria,
  EstadoEquipo,
  HistorialCambio,
  SedeEquipo,
  TipoEquipo,
} from '../types/inventory';
import {
  ESTADO_AVERIA_LABELS,
  ESTADO_LABELS,
  SEDE_LABELS,
  inferTipoEquipo,
  normalizeSerial,
  normalizeText,
  sanitizeDrawerSavePayload,
} from '../lib/inventoryLogic';
import { getCmdbEstadoTone } from './CmdbView';

interface EquipoDrawerProps {
  open: boolean;
  equipo: Equipo | null; // null = create mode
  initialDraft?: Partial<EquipoInput> | null;
  defaultSede: SedeEquipo;
  allEquipos: Equipo[];
  historial: HistorialCambio[];
  lookupCmdbSingle: (
    serialCpu: string | null,
    serialMonitor: string | null
  ) => Promise<{ cmdb: CmdbActivo | null; matchedBy: 'serial_cpu' | 'serial_monitor' | null }>;
  onClose: () => void;
  onSave: (id: string | null, data: Partial<EquipoInput>) => Promise<void>;
}

export function EquipoDrawer({
  open,
  equipo,
  initialDraft,
  defaultSede,
  allEquipos,
  historial,
  lookupCmdbSingle,
  onClose,
  onSave,
}: EquipoDrawerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [saving, setSaving] = useState(false);
  const [tipoTouched, setTipoTouched] = useState(false);

  const [sede, setSede] = useState<SedeEquipo>(defaultSede);
  const [agrupacion, setAgrupacion] = useState('BARRANQUILLA REGIONAL');
  const [piso, setPiso] = useState('');
  const [tipo, setTipo] = useState<TipoEquipo>('Escritorio');
  const [modelo, setModelo] = useState('');
  const [serialCpu, setSerialCpu] = useState('');
  const [serialMonitor, setSerialMonitor] = useState('');
  const [serialCargador, setSerialCargador] = useState('');
  const [estado, setEstado] = useState<EstadoEquipo>('ok');
  const [responsableActual, setResponsableActual] = useState('');
  const [responsableCmdb, setResponsableCmdb] = useState('');
  const [otroResponsable, setOtroResponsable] = useState('');
  const [observacion, setObservacion] = useState('');
  const [enBodega, setEnBodega] = useState(false);
  const [esAveria, setEsAveria] = useState(false);
  const [estadoAveria, setEstadoAveria] = useState<EstadoAveria | ''>('');
  const [inconsCargador, setInconsCargador] = useState('');
  const [serialMouse, setSerialMouse] = useState('');
  const [inconsMouse, setInconsMouse] = useState('');
  const [bolso, setBolso] = useState('');
  const [cmdbMatch, setCmdbMatch] = useState<{
    cmdb: CmdbActivo | null;
    matchedBy: 'serial_cpu' | 'serial_monitor' | null;
  }>({ cmdb: null, matchedBy: null });
  const [checkingCmdb, setCheckingCmdb] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    if (equipo) {
      setTipoTouched(true);
      setSede(equipo.sede);
      setAgrupacion(equipo.agrupacion);
      setPiso(equipo.piso ?? '');
      setTipo(equipo.tipo);
      setModelo(equipo.modelo ?? '');
      setSerialCpu(equipo.serial_cpu ?? '');
      setSerialMonitor(equipo.serial_monitor ?? '');
      setSerialCargador(equipo.serial_cargador ?? '');
      setEstado(equipo.estado);
      setResponsableActual(equipo.responsable_actual ?? '');
      setResponsableCmdb(equipo.responsable_cmdb ?? '');
      setOtroResponsable(equipo.otro_responsable ?? '');
      setObservacion(equipo.observacion ?? '');
      setEnBodega(Boolean(equipo.en_bodega));
      setEsAveria(equipo.es_averia);
      setEstadoAveria(equipo.estado_averia ?? '');
      setInconsCargador(equipo.inconsistencia_cargador ?? '');
      setSerialMouse(equipo.serial_mouse ?? '');
      setInconsMouse(equipo.inconsistencia_mouse ?? '');
      setBolso(equipo.bolso ?? '');
    } else {
      setTipoTouched(Boolean(initialDraft?.tipo));
      setSede(initialDraft?.sede ?? defaultSede);
      setAgrupacion(
        initialDraft?.agrupacion ??
          (defaultSede === 'municipios_atlantico' ? '' : 'BARRANQUILLA REGIONAL')
      );
      setPiso(
        initialDraft?.piso ?? (defaultSede === 'edificio_administrativo' ? '1' : '')
      );
      setTipo(initialDraft?.tipo ?? 'Escritorio');
      setModelo(initialDraft?.modelo ?? '');
      setSerialCpu(initialDraft?.serial_cpu ?? '');
      setSerialMonitor(initialDraft?.serial_monitor ?? '');
      setSerialCargador(initialDraft?.serial_cargador ?? '');
      setEstado(initialDraft?.estado ?? (defaultSede === 'solo_averia' ? 'averiado' : 'ok'));
      setResponsableActual(initialDraft?.responsable_actual ?? '');
      setResponsableCmdb(initialDraft?.responsable_cmdb ?? '');
      setOtroResponsable(initialDraft?.otro_responsable ?? '');
      setObservacion(initialDraft?.observacion ?? '');
      setEnBodega(Boolean(initialDraft?.en_bodega));
      setEsAveria(initialDraft?.es_averia ?? defaultSede === 'solo_averia');
      setEstadoAveria(initialDraft?.estado_averia ?? (defaultSede === 'solo_averia' ? 'reportado' : ''));
      setInconsCargador('');
      setSerialMouse('');
      setInconsMouse('');
      setBolso('');
    }
  }, [open, equipo, initialDraft, defaultSede]);

  // Live CMDB validation whenever serialCpu or serialMonitor changes inside the drawer
  useEffect(() => {
    if (!open) return;
    const normCpu = normalizeSerial(serialCpu);
    const normMon = normalizeSerial(serialMonitor);
    if (!normCpu && (!normMon || normMon === 'SOLO ESCRITORIO')) {
      setCmdbMatch({ cmdb: null, matchedBy: null });
      setCheckingCmdb(false);
      return;
    }
    let cancelled = false;
    setCheckingCmdb(true);
    const timer = window.setTimeout(() => {
      lookupCmdbSingle(normCpu, normMon)
        .then((res) => {
          if (!cancelled) setCmdbMatch(res);
        })
        .finally(() => {
          if (!cancelled) setCheckingCmdb(false);
        });
    }, 200);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, serialCpu, serialMonitor, lookupCmdbSingle]);

  // Smart Tipo inference when creating and user hasn't manually overridden Tipo
  useEffect(() => {
    if (tipoTouched) return;
    setTipo(inferTipoEquipo(modelo, serialCpu, serialMonitor));
  }, [modelo, serialCpu, serialMonitor, tipoTouched]);

  const suggestions = useMemo(() => {
    const modelos = new Set<string>();
    const agrupaciones = new Set<string>();
    const pisos = new Set<string>(['1', '2', '3', '4', '5', 'TT', 'Bodega']);
    for (const eq of allEquipos) {
      if (eq.modelo) modelos.add(eq.modelo);
      if (eq.agrupacion) agrupaciones.add(eq.agrupacion);
      if (eq.piso) pisos.add(eq.piso);
    }
    return {
      modelos: [...modelos].sort(),
      agrupaciones: [...agrupaciones].sort(),
      pisos: [...pisos].sort(),
    };
  }, [allEquipos]);

  const liveWarnings = useMemo(() => {
    const warnings: string[] = [];
    const normCpu = normalizeSerial(serialCpu);
    const normMon = normalizeSerial(serialMonitor);

    if (normCpu) {
      const dup = allEquipos.find(
        (e) => e.id !== equipo?.id && e.estado !== 'baja' && normalizeSerial(e.serial_cpu) === normCpu
      );
      if (dup) {
        warnings.push(
          `El serial CPU ${normCpu} ya está registrado (${dup.responsable_actual ?? dup.agrupacion}).`
        );
      }
    }
    if (normMon && normMon !== 'SOLO ESCRITORIO') {
      const dupMon = allEquipos.find(
        (e) => e.id !== equipo?.id && e.estado !== 'baja' && normalizeSerial(e.serial_monitor) === normMon
      );
      if (dupMon) {
        warnings.push(
          `El serial de monitor ${normMon} ya está vinculado a ${dupMon.serial_cpu ?? dupMon.responsable_actual ?? 'otro registro'}.`
        );
      }
    }
    if (normCpu && normMon && normCpu === normMon) {
      warnings.push('El serial de CPU y el serial de monitor son idénticos.');
    }
    return warnings;
  }, [serialCpu, serialMonitor, allEquipos, equipo]);

  const itemHistory = useMemo(() => {
    if (!equipo) return [];
    return historial.filter((h) => h.tabla === 'equipos' && h.registro_id === equipo.id).slice(0, 8);
  }, [historial, equipo]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const normalizedStatus = sanitizeDrawerSavePayload({
        sede,
        estado,
        es_averia: esAveria,
        estado_averia: (estadoAveria || null) as EstadoAveria | null,
      });
      const payload: Partial<EquipoInput> = {
        sede,
        agrupacion: (normalizeText(agrupacion) ?? 'BARRANQUILLA REGIONAL').toUpperCase(),
        piso: normalizeText(piso),
        tipo,
        modelo: normalizeText(modelo),
        serial_cpu: normalizeSerial(serialCpu),
        serial_monitor: normalizeSerial(serialMonitor),
        serial_cargador: normalizeSerial(serialCargador),
        estado: normalizedStatus.estado,
        responsable_actual: normalizeText(responsableActual),
        responsable_cmdb: normalizeText(responsableCmdb),
        otro_responsable: normalizeText(otroResponsable),
        observacion: normalizeText(observacion),
        en_bodega: enBodega,
        es_averia: normalizedStatus.es_averia,
        estado_averia: normalizedStatus.estado_averia,
        inconsistencia_cargador: normalizeText(inconsCargador),
        serial_mouse: normalizeSerial(serialMouse),
        inconsistencia_mouse: normalizeText(inconsMouse),
        bolso: normalizeText(bolso),
      };
      await onSave(equipo?.id ?? null, payload);
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="equipo-drawer-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      className="m-0 ml-auto h-screen max-h-screen w-[min(600px,100vw)] border-l border-slate-200 bg-white p-0 shadow-2xl"
    >
      <form onSubmit={handleSubmit} className="flex flex-col h-full">
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-slate-900 text-white">
          <div>
            <h1 id="equipo-drawer-title" className="text-base font-bold">
              {equipo
                ? `Editar equipo · ${equipo.serial_cpu ?? equipo.serial_monitor ?? 'Sin serial'}`
                : 'Agregar nuevo equipo'}
            </h1>
            <p className="text-xs text-slate-400">
              Los seriales se normalizan automáticamente a MAYÚSCULAS al guardar.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar panel"
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {liveWarnings.length > 0 && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900 space-y-1">
              <div className="font-semibold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-600" aria-hidden="true" />
                Validación en vivo
              </div>
              {liveWarnings.map((w) => (
                <p key={w}>• {w}</p>
              ))}
            </div>
          )}

          {/* Section 1: PC Identification */}
          <section className="space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              1. Identificación del PC
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Serial CPU / PC</label>
                <input
                  type="text"
                  autoFocus
                  value={serialCpu}
                  onChange={(e) => setSerialCpu(e.target.value)}
                  placeholder="Ej. MXL00126JZ"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Modelo</label>
                <input
                  type="text"
                  list="dl-modelos"
                  value={modelo}
                  onChange={(e) => setModelo(e.target.value)}
                  placeholder="Ej. ELITEDESK 705 G4"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
                <datalist id="dl-modelos">
                  {suggestions.modelos.map((m) => (
                    <option key={m} value={m} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Tipo</label>
                <select
                  value={tipo}
                  onChange={(e) => {
                    setTipoTouched(true);
                    setTipo(e.target.value as TipoEquipo);
                  }}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                >
                  <option value="Escritorio">Escritorio</option>
                  <option value="Portatil">Portátil</option>
                  <option value="Pantalla">Pantalla (Monitor suelto)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Estado</label>
                <select
                  value={estado}
                  onChange={(e) => {
                    const next = e.target.value as EstadoEquipo;
                    setEstado(next);
                    if (next === 'averiado' || next === 'baja') {
                      setEsAveria(true);
                      setEstadoAveria(next === 'baja' ? 'baja' : estadoAveria === 'baja' || !estadoAveria ? 'reportado' : estadoAveria);
                    } else if (estadoAveria === 'baja') {
                      setEstadoAveria(esAveria ? 'reportado' : 'resuelto');
                    }
                  }}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                >
                  {(Object.keys(ESTADO_LABELS) as EstadoEquipo[]).map((st) => (
                    <option key={st} value={st}>
                      {ESTADO_LABELS[st]}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          {/* Simple Read-Only CMDB Reference Card */}
          {(checkingCmdb || cmdbMatch.cmdb) && (
            <section className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="font-semibold text-slate-800 flex items-center gap-1.5">
                  <Database className="w-3.5 h-3.5 text-sky-600" aria-hidden="true" />
                  {checkingCmdb ? 'Buscando en hoja CMDB...' : 'Dato en hoja CMDB Oficial'}
                </div>
                {cmdbMatch.cmdb && (
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${getCmdbEstadoTone(
                      cmdbMatch.cmdb.estado
                    )}`}
                  >
                    {cmdbMatch.cmdb.estado ?? 'CMDB'}
                  </span>
                )}
              </div>
              {cmdbMatch.cmdb && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-[11px] text-slate-700">
                  <div>
                    <span className="text-slate-500">Responsable: </span>
                    <strong className="text-slate-900">{cmdbMatch.cmdb.responsable ?? '—'}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Nombre PC: </span>
                    <span className="font-mono">{cmdbMatch.cmdb.nombre_pc ?? '—'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Monitor: </span>
                    <span className="font-mono">{cmdbMatch.cmdb.monitor ?? 'N/A'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Ubicación: </span>
                    <span>
                      {[cmdbMatch.cmdb.agrupacion ?? cmdbMatch.cmdb.ciudad, cmdbMatch.cmdb.piso]
                        .filter(Boolean)
                        .join(' · ') || '—'}
                    </span>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* Section 2: Linked Peripherals */}
          <section className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
              <Monitor className="w-3.5 h-3.5 text-sky-600" aria-hidden="true" />
              2. Monitor, Cargador y Periféricos vinculados a este PC
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Serial Monitor</label>
                <input
                  type="text"
                  value={serialMonitor}
                  onChange={(e) => setSerialMonitor(e.target.value)}
                  placeholder="Ej. 3CQ9362T4G"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
              <div>
                <label className="flex items-center gap-1 text-xs font-medium text-slate-700 mb-1">
                  <BatteryCharging className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                  Serial Cargador
                </label>
                <input
                  type="text"
                  value={serialCargador}
                  onChange={(e) => setSerialCargador(e.target.value)}
                  placeholder="Ej. WHHRE0A3UE8EK8"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Inconsistencia Cargador
                </label>
                <input
                  type="text"
                  value={inconsCargador}
                  onChange={(e) => setInconsCargador(e.target.value)}
                  placeholder="Ej. No Aparece o serial distinto"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
              <div>
                <label className="flex items-center gap-1 text-xs font-medium text-slate-700 mb-1">
                  <Mouse className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                  Serial Mouse
                </label>
                <input
                  type="text"
                  value={serialMouse}
                  onChange={(e) => setSerialMouse(e.target.value)}
                  placeholder="Ej. FCMHH0CQWEADE1"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Inconsistencia Mouse
                </label>
                <input
                  type="text"
                  value={inconsMouse}
                  onChange={(e) => setInconsMouse(e.target.value)}
                  placeholder="Serial distinto o faltante"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
              <div>
                <label className="flex items-center gap-1 text-xs font-medium text-slate-700 mb-1">
                  <Briefcase className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                  Bolso / Maletín
                </label>
                <input
                  type="text"
                  value={bolso}
                  onChange={(e) => setBolso(e.target.value)}
                  placeholder="Ej. HP"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
            </div>
          </section>

          {/* Section 3: Location & Responsible */}
          <section className="space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              3. Ubicación y Responsables
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Sección / Sede</label>
                <select
                  value={sede}
                  onChange={(e) => setSede(e.target.value as SedeEquipo)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                >
                  {(Object.keys(SEDE_LABELS) as SedeEquipo[]).map((s) => (
                    <option key={s} value={s}>
                      {SEDE_LABELS[s]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Agrupación / Municipio
                </label>
                <input
                  type="text"
                  list="dl-agrupaciones"
                  value={agrupacion}
                  onChange={(e) => setAgrupacion(e.target.value)}
                  placeholder="BARRANQUILLA REGIONAL"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
                <datalist id="dl-agrupaciones">
                  {suggestions.agrupaciones.map((a) => (
                    <option key={a} value={a} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Piso / Zona</label>
                <input
                  type="text"
                  list="dl-pisos"
                  value={piso}
                  onChange={(e) => setPiso(e.target.value)}
                  placeholder="1, 2, 3, 4, 5, TT"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
                <datalist id="dl-pisos">
                  {suggestions.pisos.map((p) => (
                    <option key={p} value={p} />
                  ))}
                </datalist>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Responsable Actual (Físico)
                </label>
                <input
                  type="text"
                  value={responsableActual}
                  onChange={(e) => setResponsableActual(e.target.value)}
                  placeholder="Nombre completo o Bodega"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nombre en CMDB
                </label>
                <input
                  type="text"
                  value={responsableCmdb}
                  onChange={(e) => setResponsableCmdb(e.target.value)}
                  placeholder="Solo si difiere o para avería"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Otro Responsable (opcional)
              </label>
              <input
                type="text"
                value={otroResponsable}
                onChange={(e) => setOtroResponsable(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Observación</label>
              <textarea
                rows={2}
                value={observacion}
                onChange={(e) => setObservacion(e.target.value)}
                placeholder="Notas de ubicación, préstamo, cambio de monitor..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50/50 px-4 py-3">
              <label className="inline-flex items-center gap-2 text-sm font-semibold text-amber-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={enBodega}
                  onChange={(e) => setEnBodega(e.target.checked)}
                  className="rounded border-amber-400 text-amber-600 focus:ring-amber-500"
                />
                Está en bodega
              </label>
            </div>
          </section>

          {/* Section 4: Averia Flag */}
          <section className="rounded-xl border border-rose-200 bg-rose-50/40 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <label className="inline-flex items-center gap-2 text-sm font-semibold text-rose-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={esAveria}
                  onChange={(e) => {
                    setEsAveria(e.target.checked);
                    if (e.target.checked && !estadoAveria) setEstadoAveria('reportado');
                  }}
                  className="rounded border-rose-300 text-rose-600 focus:ring-rose-500"
                />
                Mostrar en pestaña Averías / Dañados
              </label>
              {esAveria && (
                <select
                  aria-label="Estado de avería"
                  value={estadoAveria}
                  onChange={(e) => setEstadoAveria(e.target.value as EstadoAveria | '')}
                  className="rounded-lg border border-rose-300 bg-white px-2.5 py-1.5 text-xs font-medium text-rose-900"
                >
                  {(Object.keys(ESTADO_AVERIA_LABELS) as EstadoAveria[]).map((ea) => (
                    <option key={ea} value={ea}>
                      {ESTADO_AVERIA_LABELS[ea]}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </section>

          {/* Mini History */}
          {itemHistory.length > 0 && (
            <section className="space-y-2 pt-2 border-t border-slate-200">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <History className="w-3.5 h-3.5" aria-hidden="true" />
                Últimos cambios en este equipo
              </h2>
              <div className="space-y-1.5">
                {itemHistory.map((h) => (
                  <div
                    key={h.id}
                    className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs"
                  >
                    <div className="flex items-center justify-between text-slate-500">
                      <span className="font-semibold text-slate-700">
                        {h.accion} · {h.usuario_email ?? 'Sistema'}
                      </span>
                      <span>{new Date(h.created_at).toLocaleString('es-CO')}</span>
                    </div>
                    {h.campos_modificados && h.campos_modificados[0] !== '*' && (
                      <div className="mt-1 text-slate-600">
                        Campos: <span className="font-mono">{h.campos_modificados.join(', ')}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Drawer Footer */}
        <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 bg-slate-50 px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 bg-white hover:bg-slate-100 px-4 py-2 text-sm font-medium text-slate-700 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-60 px-4 py-2 text-sm font-semibold text-white shadow-xs cursor-pointer"
          >
            <Save className="w-4 h-4" aria-hidden="true" />
            {saving ? 'Guardando...' : 'Guardar cambios'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
