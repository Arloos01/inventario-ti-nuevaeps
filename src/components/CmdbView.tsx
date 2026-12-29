import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Database,
  Laptop,
  Mail,
  MapPin,
  Monitor,
  PlusCircle,
  Search,
  ShieldAlert,
  Upload,
  User,
  X,
} from 'lucide-react';
import type { CmdbActivo, CmdbActivoInput, CmdbStats, Equipo } from '../types/inventory';
import { parseCmdbWorkbook } from '../lib/cmdbLogic';
import { normalizeSerial } from '../lib/inventoryLogic';
import type { CmdbPageResult, CmdbQueryParams } from '../hooks/useCmdb';

interface CmdbViewProps {
  stats: CmdbStats | null;
  equipos: Equipo[];
  queryCmdbPage: (params: CmdbQueryParams) => Promise<CmdbPageResult>;
  uploadCmdbRows: (
    rows: CmdbActivoInput[],
    onProgress?: (done: number, total: number) => void
  ) => Promise<{ uploaded: number; error?: string }>;
  onOpenLocalEquipo: (eq: Equipo) => void;
  onCreateFromCmdb: (cmdb: CmdbActivo) => void;
  selectedExternalCmdb: CmdbActivo | null;
  onClearExternalCmdb: () => void;
}

export function getCmdbEstadoTone(estado: string | null): string {
  const e = (estado ?? '').toUpperCase();
  if (e === 'PRODUCCION') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (e === 'SINIESTRO DE HURTO') return 'bg-rose-100 text-rose-800 border-rose-300';
  if (e.includes('AVERIA') || e.includes('OBSOLETO')) {
    return 'bg-rose-50 text-rose-700 border-rose-200';
  }
  if (e.includes('DISPONIBLE') || e.includes('VACANTE')) {
    return 'bg-sky-50 text-sky-700 border-sky-200';
  }
  if (e.includes('GARANTIA') || e.includes('TRANSITO') || e.includes('TEMPORAL')) {
    return 'bg-amber-50 text-amber-800 border-amber-200';
  }
  return 'bg-slate-100 text-slate-700 border-slate-200';
}

export function CmdbDetailDialog({
  cmdb,
  linkedEquipo,
  onClose,
  onOpenLocalEquipo,
  onCreateFromCmdb,
}: {
  cmdb: CmdbActivo | null;
  linkedEquipo: Equipo | null;
  onClose: () => void;
  onOpenLocalEquipo: (eq: Equipo) => void;
  onCreateFromCmdb: (cmdb: CmdbActivo) => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (cmdb && !dialog.open) {
      dialog.showModal();
    } else if (!cmdb && dialog.open) {
      dialog.close();
    }
  }, [cmdb]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="cmdb-detail-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      className="m-auto w-[min(760px,calc(100vw-2rem))] max-h-[90vh] rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl overflow-hidden"
    >
      {cmdb && (
        <div className="flex flex-col max-h-[90vh]">
          <div className="flex items-center justify-between bg-slate-900 text-white px-6 py-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Database className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
                <h1 id="cmdb-detail-title" className="font-mono text-base font-bold">
                  {cmdb.serial}
                </h1>
                {cmdb.nombre_pc && (
                  <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-xs text-sky-300">
                    {cmdb.nombre_pc}
                  </span>
                )}
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getCmdbEstadoTone(
                    cmdb.estado
                  )}`}
                >
                  {cmdb.estado ?? 'Sin estado'}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                CMDB Oficial #{cmdb.cmdb_id ?? '—'} · {cmdb.marca ?? ''} {cmdb.modelo ?? ''}{' '}
                {cmdb.categoria ? `(${cmdb.categoria})` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar detalle CMDB"
              className="p-1.5 rounded-lg text-slate-300 hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-6 space-y-5">
            {/* Cross-link banner with local inventory */}
            {linkedEquipo ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
                <div className="flex items-start gap-2.5 text-xs text-emerald-900">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                  <div>
                    <div className="font-semibold">Registrado en tu inventario local</div>
                    <div className="text-emerald-800 mt-0.5">
                      Físico: <strong>{linkedEquipo.responsable_actual ?? 'Sin asignar'}</strong> ·{' '}
                      {linkedEquipo.agrupacion}
                      {linkedEquipo.piso ? ` (Piso ${linkedEquipo.piso})` : ''}
                      {linkedEquipo.serial_monitor ? ` · Mon: ${linkedEquipo.serial_monitor}` : ''}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenLocalEquipo(linkedEquipo);
                  }}
                  className="rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                >
                  Abrir en inventario local
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
                <div className="text-xs text-slate-700">
                  <span className="font-semibold text-slate-900">No está en tu inventario local</span>{' '}
                  (solo aparece en el reporte oficial de la CMDB).
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onCreateFromCmdb(cmdb);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                >
                  <PlusCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  Agregar a inventario local
                </button>
              </div>
            )}

            {/* Responsible & Org */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <section className="rounded-xl border border-slate-200 p-4 space-y-2">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-sky-600" aria-hidden="true" />
                  Responsable Oficial
                </h2>
                <dl className="grid grid-cols-[110px_1fr] gap-y-1.5 text-xs">
                  <dt className="text-slate-500">Nombre</dt>
                  <dd className="font-semibold text-slate-900">{cmdb.responsable ?? '—'}</dd>
                  <dt className="text-slate-500">Cédula</dt>
                  <dd className="font-mono text-slate-800">{cmdb.cedula ?? '—'}</dd>
                  <dt className="text-slate-500">Cargo</dt>
                  <dd className="text-slate-700">{cmdb.cargo ?? '—'}</dd>
                  <dt className="text-slate-500">Correo</dt>
                  <dd className="text-sky-700 break-all">{cmdb.correo ?? '—'}</dd>
                  <dt className="text-slate-500">Vicepresidencia</dt>
                  <dd className="text-slate-700">{cmdb.vicepresidencia ?? '—'}</dd>
                  <dt className="text-slate-500">Gerencia</dt>
                  <dd className="text-slate-700">{cmdb.gerencia ?? '—'}</dd>
                  <dt className="text-slate-500">Régimen</dt>
                  <dd className="text-slate-700">{cmdb.regimen ?? '—'}</dd>
                </dl>
              </section>

              <section className="rounded-xl border border-slate-200 p-4 space-y-2">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-sky-600" aria-hidden="true" />
                  Ubicación y Contrato
                </h2>
                <dl className="grid grid-cols-[110px_1fr] gap-y-1.5 text-xs">
                  <dt className="text-slate-500">Regional</dt>
                  <dd className="font-semibold text-slate-900">{cmdb.regional ?? '—'}</dd>
                  <dt className="text-slate-500">Agrupación</dt>
                  <dd className="text-slate-800">{cmdb.agrupacion ?? '—'}</dd>
                  <dt className="text-slate-500">Ciudad / Depto</dt>
                  <dd className="text-slate-700">
                    {[cmdb.ciudad, cmdb.departamento].filter(Boolean).join(' · ') || '—'}
                  </dd>
                  <dt className="text-slate-500">Dirección</dt>
                  <dd className="text-slate-700">{cmdb.direccion ?? '—'}</dd>
                  <dt className="text-slate-500">Piso / Sede</dt>
                  <dd className="text-slate-700">
                    {[cmdb.piso, cmdb.sede].filter(Boolean).join(' · ') || '—'}
                  </dd>
                  <dt className="text-slate-500">Contrato</dt>
                  <dd className="font-mono text-slate-800">{cmdb.contrato ?? '—'}</dd>
                  <dt className="text-slate-500">Últ. mod. CMDB</dt>
                  <dd className="text-slate-700">
                    {cmdb.ultima_modificacion
                      ? new Date(cmdb.ultima_modificacion).toLocaleString('es-CO')
                      : '—'}
                  </dd>
                </dl>
              </section>
            </div>

            {/* Hardware specs */}
            <section className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <Cpu className="w-3.5 h-3.5 text-sky-600" aria-hidden="true" />
                Especificaciones Técnicas y Red
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <div className="text-slate-500">Monitor CMDB</div>
                  <div className="font-mono font-semibold text-slate-900 mt-0.5">
                    {cmdb.monitor ?? 'Sin monitor'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">MAC</div>
                  <div className="font-mono text-slate-800 mt-0.5">{cmdb.mac ?? '—'}</div>
                </div>
                <div>
                  <div className="text-slate-500">Sistema Operativo</div>
                  <div className="text-slate-800 mt-0.5">
                    {[cmdb.version_so, cmdb.arquitectura].filter(Boolean).join(' ') || '—'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Office</div>
                  <div className="text-slate-800 mt-0.5">{cmdb.version_office ?? '—'}</div>
                </div>
                <div>
                  <div className="text-slate-500">Procesador</div>
                  <div className="text-slate-800 mt-0.5">{cmdb.procesador ?? '—'}</div>
                </div>
                <div>
                  <div className="text-slate-500">RAM</div>
                  <div className="font-semibold text-slate-800 mt-0.5">{cmdb.ram ?? '—'}</div>
                </div>
                <div>
                  <div className="text-slate-500">Disco Duro</div>
                  <div className="font-semibold text-slate-800 mt-0.5">{cmdb.disco_duro ?? '—'}</div>
                </div>
                <div>
                  <div className="text-slate-500">Estado General</div>
                  <div className="text-slate-800 mt-0.5">{cmdb.estado_general ?? '—'}</div>
                </div>
              </div>
            </section>
          </div>

          <div className="flex justify-end border-t border-slate-200 bg-slate-50 px-6 py-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 bg-white hover:bg-slate-100 px-4 py-2 text-sm font-medium text-slate-700 cursor-pointer"
            >
              Cerrar
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}

export function CmdbView({
  stats,
  equipos,
  queryCmdbPage,
  uploadCmdbRows,
  onOpenLocalEquipo,
  onCreateFromCmdb,
  selectedExternalCmdb,
  onClearExternalCmdb,
}: CmdbViewProps) {
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [regional, setRegional] = useState('all');
  const [estado, setEstado] = useState('all');
  const [categoria, setCategoria] = useState('all');
  const [page, setPage] = useState(1);
  const pageSize = 50;

  const [rows, setRows] = useState<CmdbActivo[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedCmdb, setSelectedCmdb] = useState<CmdbActivo | null>(null);

  // Upload state
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ done: number; total: number } | null>(null);

  // Map local equipos by normalized serial_cpu and serial_monitor for O(1) cross-link
  const localBySerial = useMemo(() => {
    const map = new Map<string, Equipo>();
    for (const eq of equipos) {
      const s = normalizeSerial(eq.serial_cpu);
      if (s && !map.has(s)) map.set(s, eq);
    }
    return map;
  }, [equipos]);

  const localByMonitor = useMemo(() => {
    const map = new Map<string, Equipo>();
    for (const eq of equipos) {
      const m = normalizeSerial(eq.serial_monitor);
      if (m && m !== 'SOLO ESCRITORIO' && !map.has(m)) map.set(m, eq);
    }
    return map;
  }, [equipos]);

  // Debounce search input
  useEffect(() => {
    const id = window.setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 220);
    return () => window.clearTimeout(id);
  }, [search]);

  // If user searches by specific serial/name while restricted to REGIONAL NORTE, allow switching easily
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setErrorMsg(null);
    queryCmdbPage({
      search: debouncedSearch,
      regional,
      estado,
      categoria,
      page,
      pageSize,
    })
      .then((res) => {
        if (cancelled) return;
        setRows(res.rows);
        setTotal(res.total);
      })
      .catch((err) => {
        if (cancelled) return;
        setErrorMsg((err as Error).message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [queryCmdbPage, debouncedSearch, regional, estado, categoria, page]);

  async function handleFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    setErrorMsg(null);
    setUploadProgress({ done: 0, total: 1 });
    try {
      const buffer = await file.arrayBuffer();
      const parsed = await parseCmdbWorkbook(buffer);
      if (parsed.rows.length === 0) {
        setErrorMsg('La hoja CMDB no contiene filas con serial válido.');
        return;
      }
      setUploadProgress({ done: 0, total: parsed.rows.length });
      await uploadCmdbRows(parsed.rows, (done, tot) => {
        setUploadProgress({ done, total: tot });
      });
      setPage(1);
      // Re-query current page
      const res = await queryCmdbPage({
        search: debouncedSearch,
        regional,
        estado,
        categoria,
        page: 1,
        pageSize,
      });
      setRows(res.rows);
      setTotal(res.total);
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setUploading(false);
      setUploadProgress(null);
    }
  }

  const activeModalCmdb = selectedCmdb ?? selectedExternalCmdb;
  const activeModalLinkedEquipo = activeModalCmdb
    ? localBySerial.get(activeModalCmdb.serial.toUpperCase()) ??
      (activeModalCmdb.monitor ? localByMonitor.get(activeModalCmdb.monitor.toUpperCase()) : undefined) ??
      null
    : null;

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-4">
      {/* Header & Summary Strip */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Database className="w-5 h-5 text-sky-600" aria-hidden="true" />
              CMDB Oficial (Reporte SQL)
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Base oficial de consulta y validación automática. Busca cualquier PC, monitor, nombre de equipo, cédula o funcionario.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx"
              onChange={handleFileUpload}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              {uploading ? 'Actualizando CMDB...' : 'Actualizar Excel CMDB (.xlsx)'}
            </button>
          </div>
        </div>

        {uploadProgress && (
          <div className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-semibold text-sky-900">
              <span>Subiendo registros a Supabase...</span>
              <span className="tabular-nums">
                {uploadProgress.done.toLocaleString('es-CO')} /{' '}
                {uploadProgress.total.toLocaleString('es-CO')}
              </span>
            </div>
            <div className="h-2 rounded-full bg-sky-200 overflow-hidden">
              <div
                className="h-full bg-sky-600 transition-all"
                style={{
                  width: `${Math.min(
                    100,
                    Math.round((uploadProgress.done / Math.max(1, uploadProgress.total)) * 100)
                  )}%`,
                }}
              />
            </div>
          </div>
        )}

        {/* CMDB KPI Mini-Cards */}
        {stats && (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            <button
              type="button"
              onClick={() => {
                setRegional('all');
                setEstado('all');
                setPage(1);
              }}
              className={`rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                regional === 'all' && estado === 'all'
                  ? 'border-sky-400 bg-sky-50/70'
                  : 'border-slate-200 hover:bg-slate-50'
              }`}
            >
              <div className="text-[11px] font-medium text-slate-500">Total Nacional</div>
              <div className="text-lg font-bold text-slate-900 tabular-nums">
                {stats.total.toLocaleString('es-CO')}
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setRegional('REGIONAL NORTE');
                setEstado('all');
                setPage(1);
              }}
              className={`rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                regional === 'REGIONAL NORTE' && estado === 'all'
                  ? 'border-sky-400 bg-sky-50/70'
                  : 'border-slate-200 hover:bg-slate-50'
              }`}
            >
              <div className="text-[11px] font-medium text-slate-500">Regional Norte</div>
              <div className="text-lg font-bold text-sky-700 tabular-nums">
                {stats.regional_norte.toLocaleString('es-CO')}
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setEstado('PRODUCCION');
                setPage(1);
              }}
              className={`rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                estado === 'PRODUCCION'
                  ? 'border-emerald-400 bg-emerald-50/70'
                  : 'border-slate-200 hover:bg-slate-50'
              }`}
            >
              <div className="text-[11px] font-medium text-slate-500">Producción</div>
              <div className="text-lg font-bold text-emerald-700 tabular-nums">
                {stats.produccion.toLocaleString('es-CO')}
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setEstado('BODEGA - AVERIA');
                setPage(1);
              }}
              className={`rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                estado === 'BODEGA - AVERIA'
                  ? 'border-rose-400 bg-rose-50/70'
                  : 'border-slate-200 hover:bg-slate-50'
              }`}
            >
              <div className="text-[11px] font-medium text-slate-500">Bodega - Avería</div>
              <div className="text-lg font-bold text-rose-700 tabular-nums">
                {stats.bodega_averia.toLocaleString('es-CO')}
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setRegional('all');
                setEstado('SINIESTRO DE HURTO');
                setPage(1);
              }}
              className={`rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                estado === 'SINIESTRO DE HURTO'
                  ? 'border-rose-500 bg-rose-100/70'
                  : 'border-slate-200 hover:bg-slate-50'
              }`}
            >
              <div className="text-[11px] font-medium text-slate-500 flex items-center gap-1">
                <ShieldAlert className="w-3 h-3 text-rose-600" aria-hidden="true" />
                Siniestro Hurto
              </div>
              <div className="text-lg font-bold text-rose-800 tabular-nums">
                {stats.hurto.toLocaleString('es-CO')}
              </div>
            </button>
          </div>
        )}
      </div>

      {/* Main Search + Table Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        {/* Toolbar */}
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[240px]">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar serial PC, monitor, Nombre_PC, cédula, responsable, correo o ciudad..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <select
            aria-label="Filtrar por regional"
            value={regional}
            onChange={(e) => {
              setRegional(e.target.value);
              setPage(1);
            }}
            className="text-xs font-medium rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-slate-700"
          >
            <option value="all">Todas las regionales ({stats?.total.toLocaleString('es-CO') ?? '—'})</option>
            {(stats?.regionales ?? ['REGIONAL NORTE']).map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>

          <select
            aria-label="Filtrar por estado CMDB"
            value={estado}
            onChange={(e) => {
              setEstado(e.target.value);
              setPage(1);
            }}
            className="text-xs font-medium rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-slate-700"
          >
            <option value="all">Todos los estados CMDB</option>
            {(stats?.estados ?? []).map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <select
            aria-label="Filtrar por categoría"
            value={categoria}
            onChange={(e) => {
              setCategoria(e.target.value);
              setPage(1);
            }}
            className="text-xs font-medium rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-slate-700"
          >
            <option value="all">Laptop + Escritorio</option>
            <option value="PC Escritorio">PC Escritorio</option>
            <option value="Laptop">Laptop</option>
          </select>

          {regional !== 'all' && search.trim().length > 0 && (
            <button
              type="button"
              onClick={() => {
                setRegional('all');
                setPage(1);
              }}
              className="rounded-lg border border-sky-300 bg-sky-50 hover:bg-sky-100 px-2.5 py-2 text-xs font-semibold text-sky-800 cursor-pointer"
            >
              Buscar en todo el país
            </button>
          )}
        </div>

        {errorMsg && (
          <div className="px-4 py-3 bg-rose-50 border-b border-rose-200 text-xs text-rose-800 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            {errorMsg}
          </div>
        )}

        {/* Table */}
        <div className="table-wrapper max-h-[68vh]">
          <table className="w-full min-w-[960px] border-separate border-spacing-0 text-left text-sm">
            <thead className="sticky top-0 z-10 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th scope="col" className="border-b border-slate-200 px-3 py-3">
                  Serial / Monitor / Nombre PC
                </th>
                <th scope="col" className="border-b border-slate-200 px-3 py-3">
                  Equipo y Hardware
                </th>
                <th scope="col" className="border-b border-slate-200 px-3 py-3">
                  Responsable Oficial
                </th>
                <th scope="col" className="border-b border-slate-200 px-3 py-3">
                  Ubicación
                </th>
                <th scope="col" className="border-b border-slate-200 px-3 py-3">
                  Estado CMDB
                </th>
                <th scope="col" className="border-b border-slate-200 px-3 py-3 text-right">
                  Inventario Local
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && rows.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-sm text-slate-500">
                    Consultando CMDB Oficial...
                  </td>
                </tr>
              )}
              {!loading && rows.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-sm text-slate-500">
                    No se encontraron equipos en CMDB con esos filtros.
                    {regional !== 'all' && (
                      <button
                        type="button"
                        onClick={() => {
                          setRegional('all');
                          setPage(1);
                        }}
                        className="ml-2 text-sky-600 hover:underline font-semibold cursor-pointer"
                      >
                        Buscar en todas las regionales
                      </button>
                    )}
                  </td>
                </tr>
              )}

              {rows.map((row) => {
                const linked =
                  localBySerial.get(row.serial.toUpperCase()) ??
                  (row.monitor ? localByMonitor.get(row.monitor.toUpperCase()) : undefined) ??
                  null;
                const Icon = row.categoria?.toLowerCase().includes('laptop') ? Laptop : Monitor;

                return (
                  <tr
                    key={row.id}
                    onClick={() => setSelectedCmdb(row)}
                    className="hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <td className="px-3 py-3 align-top">
                      <div className="font-mono text-[13px] font-semibold text-slate-900">
                        {row.serial}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                        {row.monitor && (
                          <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-slate-700">
                            <Monitor className="w-3 h-3 text-slate-400" aria-hidden="true" />
                            {row.monitor}
                          </span>
                        )}
                        {row.nombre_pc && (
                          <span className="rounded bg-sky-50 px-1.5 py-0.5 font-mono text-sky-700">
                            {row.nombre_pc}
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="px-3 py-3 align-top max-w-[240px]">
                      <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-800">
                        <Icon className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                        <span className="truncate">
                          {[row.marca, row.modelo].filter(Boolean).join(' ') || 'Sin modelo'}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                        {[row.ram, row.disco_duro, row.version_so].filter(Boolean).join(' · ') ||
                          row.categoria ||
                          '—'}
                      </div>
                    </td>

                    <td className="px-3 py-3 align-top max-w-[260px]">
                      <div
                        className="text-sm font-medium text-slate-900 truncate"
                        title={row.responsable ?? ''}
                      >
                        {row.responsable ?? <span className="text-slate-400 italic">Sin responsable</span>}
                      </div>
                      <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-2 mt-0.5">
                        {row.cedula && <span className="font-mono">CC {row.cedula}</span>}
                        {row.correo && (
                          <span className="inline-flex items-center gap-1 truncate max-w-[170px]" title={row.correo}>
                            <Mail className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span className="truncate">{row.correo}</span>
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="px-3 py-3 align-top max-w-[210px]">
                      <div className="text-xs font-semibold text-slate-800 truncate">
                        {row.agrupacion ?? row.ciudad ?? '—'}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate mt-0.5">
                        {[row.regional, row.piso].filter(Boolean).join(' · ')}
                      </div>
                    </td>

                    <td className="px-3 py-3 align-top whitespace-nowrap">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getCmdbEstadoTone(
                          row.estado
                        )}`}
                      >
                        {row.estado ?? 'Sin estado'}
                      </span>
                    </td>

                    <td
                      className="px-3 py-3 align-top text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {linked ? (
                        <button
                          type="button"
                          onClick={() => onOpenLocalEquipo(linked)}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-800 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          En inventario
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onCreateFromCmdb(row)}
                          title="Crear este equipo en tu inventario local con datos de CMDB"
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white hover:bg-sky-50 hover:border-sky-300 px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-sky-700 cursor-pointer"
                        >
                          <PlusCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          Agregar
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-600">
          <span>
            Mostrando{' '}
            <strong className="text-slate-900">
              {total === 0 ? 0 : (page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)}
            </strong>{' '}
            de <strong className="text-slate-900">{total.toLocaleString('es-CO')}</strong> registros
            {loading && <span className="ml-2 text-sky-600">Cargando...</span>}
          </span>

          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 px-2.5 py-1 text-xs font-medium cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Anterior
            </button>
            <span className="px-2 font-medium tabular-nums">
              Pág. {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages || loading}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 px-2.5 py-1 text-xs font-medium cursor-pointer"
            >
              Siguiente
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      <CmdbDetailDialog
        cmdb={activeModalCmdb}
        linkedEquipo={activeModalLinkedEquipo}
        onClose={() => {
          setSelectedCmdb(null);
          onClearExternalCmdb();
        }}
        onOpenLocalEquipo={onOpenLocalEquipo}
        onCreateFromCmdb={onCreateFromCmdb}
      />
    </div>
  );
}
