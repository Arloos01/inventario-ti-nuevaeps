import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, History, RefreshCw, Search, User, X } from 'lucide-react';
import type { HistorialCambio, HistorialTabla } from '../types/inventory';

interface HistorialViewProps {
  historial: HistorialCambio[];
  embedded?: boolean;
}

const ACCION_STYLES: Record<HistorialCambio['accion'], string> = {
  INSERT: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  UPDATE: 'bg-sky-50 text-sky-700 border-sky-200',
  DELETE: 'bg-rose-50 text-rose-700 border-rose-200',
};

const ACCION_LABELS: Record<HistorialCambio['accion'], string> = {
  INSERT: 'Creado',
  UPDATE: 'Modificado',
  DELETE: 'Eliminado',
};

export const HISTORIAL_TABLA_LABELS: Record<HistorialTabla, string> = {
  admin_equipos: 'PC (Administrativo)',
  admin_monitores: 'Monitores (Administrativo)',
  admin_cargadores: 'Cargadores (Administrativo)',
  pc_averia: 'PC en Avería',
  monitores: 'Monitores en Avería',
  perifericos_averia: 'Mouse y Teclado',
  cargadores_averia: 'Cargadores (Bodega)',
  impresoras: 'Impresoras',
  telefonos_fijos: 'Teléfonos Fijos',
  casos_externos: 'Soporte Externo',
  componente_grupos: 'Relaciones (Bodega)',
  equipos: 'Inventario anterior',
};

const FIELD_LABELS: Record<string, string> = {
  serial: 'Serial',
  serial_pc: 'Serial PC',
  serial_cpu: 'Serial CPU',
  serial_monitor: 'Serial Monitor',
  serial_cargador: 'Cargador',
  marca_modelo: 'Modelo',
  modelo: 'Modelo',
  tipo: 'Tipo',
  responsable: 'Responsable',
  responsable_actual: 'Responsable',
  identificacion: '#',
  estado: 'Estado',
  detalle_estado: 'Detalle estado',
  observacion: 'Observación',
  observaciones: 'Observaciones',
  piso: 'Piso',
  agrupacion: 'Sede / Municipio',
  cmdb: 'CMDB',
  pc_id: 'PC vinculado',
  ip: 'IP',
  ubicacion: 'Ubicación',
  ubicacion_nota: 'Ubicación',
  cantidad: 'Cantidad',
  caso: 'Caso',
  cliente: 'Cliente',
  asignado_a: 'Asignado a',
};

function formatFieldLabel(field: string): string {
  return FIELD_LABELS[field] ?? field.replace(/_/g, ' ');
}

function formatFieldValue(val: unknown): string {
  if (val === null || val === undefined || val === '') return 'vacío';
  if (typeof val === 'boolean') return val ? 'Sí' : 'No';
  return String(val);
}

function extractSnapshotHighlights(data: Record<string, unknown> | null): Array<{ label: string; value: string }> {
  if (!data) return [];
  const keys = [
    'modelo',
    'marca_modelo',
    'responsable',
    'responsable_actual',
    'estado',
    'detalle_estado',
    'piso',
    'agrupacion',
    'observacion',
    'observaciones',
    'ip',
    'cantidad',
    'cliente',
  ];
  const out: Array<{ label: string; value: string }> = [];
  for (const k of keys) {
    const v = data[k];
    if (v === null || v === undefined || String(v).trim() === '') continue;
    out.push({ label: formatFieldLabel(k), value: String(v) });
    if (out.length >= 4) break;
  }
  return out;
}

export function HistorialView({ historial, embedded = false }: HistorialViewProps) {
  const [search, setSearch] = useState('');
  const [tablaFilter, setTablaFilter] = useState<'all' | HistorialTabla>('all');
  const [accionFilter, setAccionFilter] = useState<'all' | HistorialCambio['accion']>('all');
  const [userFilter, setUserFilter] = useState<string>('all');

  const users = useMemo(() => {
    const set = new Set<string>();
    for (const h of historial) {
      if (h.usuario_email) set.add(h.usuario_email);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [historial]);

  const availableTables = useMemo(() => {
    const present = new Set<HistorialTabla>(historial.map((h) => h.tabla));
    return (Object.keys(HISTORIAL_TABLA_LABELS) as HistorialTabla[]).filter((t) => present.has(t));
  }, [historial]);

  const actionCounts = useMemo(() => {
    let insert = 0;
    let update = 0;
    let del = 0;
    for (const h of historial) {
      if (h.accion === 'INSERT') insert += 1;
      else if (h.accion === 'UPDATE') update += 1;
      else del += 1;
    }
    return { total: historial.length, insert, update, del };
  }, [historial]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return historial.filter((h) => {
      if (tablaFilter !== 'all' && h.tabla !== tablaFilter) return false;
      if (accionFilter !== 'all' && h.accion !== accionFilter) return false;
      if (userFilter !== 'all' && (h.usuario_email ?? 'Sistema') !== userFilter) return false;
      if (!q) return true;
      const snap = h.datos_nuevos ?? h.datos_anteriores;
      return [
        h.resumen,
        HISTORIAL_TABLA_LABELS[h.tabla] ?? h.tabla,
        h.usuario_email,
        ACCION_LABELS[h.accion],
        ...(h.campos_modificados ?? []),
        snap ? String(snap.responsable ?? snap.responsable_actual ?? '') : '',
        snap ? String(snap.modelo ?? snap.marca_modelo ?? '') : '',
        snap ? String(snap.observacion ?? snap.detalle_estado ?? '') : '',
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [historial, search, tablaFilter, accionFilter, userFilter]);

  return (
    <div
      className={
        embedded
          ? 'flex flex-col min-h-0 flex-1'
          : 'bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden'
      }
    >
      {/* Quick Action KPI Filters */}
      <div className="px-4 pt-3 pb-2 border-b border-slate-200 flex flex-wrap items-center gap-2 bg-slate-50/50">
        {(
          [
            {
              id: 'all',
              label: `Todos (${actionCounts.total})`,
              activeCls: 'bg-slate-900 text-white border-slate-900',
              idleCls: 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100',
            },
            {
              id: 'INSERT',
              label: `Creados (${actionCounts.insert})`,
              activeCls: 'bg-emerald-600 text-white border-emerald-600',
              idleCls: 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100',
            },
            {
              id: 'UPDATE',
              label: `Modificados (${actionCounts.update})`,
              activeCls: 'bg-sky-600 text-white border-sky-600',
              idleCls: 'bg-sky-50 text-sky-700 border-sky-200 hover:bg-sky-100',
            },
            {
              id: 'DELETE',
              label: `Eliminados (${actionCounts.del})`,
              activeCls: 'bg-rose-600 text-white border-rose-600',
              idleCls: 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100',
            },
          ] as Array<{
            id: 'all' | HistorialCambio['accion'];
            label: string;
            activeCls: string;
            idleCls: string;
          }>
        ).map((pill) => (
          <button
            key={pill.id}
            type="button"
            onClick={() => setAccionFilter(pill.id)}
            className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
              accionFilter === pill.id ? pill.activeCls : pill.idleCls
            }`}
          >
            {pill.label}
          </button>
        ))}
      </div>

      {/* Search & Filter Row */}
      <div className="p-3.5 border-b border-slate-200 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar serial, responsable, usuario o campo..."
            className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
        </div>

        <select
          aria-label="Filtrar historial por sección"
          value={tablaFilter}
          onChange={(e) => setTablaFilter(e.target.value as 'all' | HistorialTabla)}
          className="text-xs font-medium rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-slate-700"
        >
          <option value="all">Todas las secciones</option>
          {availableTables.map((t) => (
            <option key={t} value={t}>
              {HISTORIAL_TABLA_LABELS[t]}
            </option>
          ))}
        </select>

        {users.length > 0 && (
          <select
            aria-label="Filtrar historial por usuario"
            value={userFilter}
            onChange={(e) => setUserFilter(e.target.value)}
            className="text-xs font-medium rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-slate-700 max-w-[210px]"
          >
            <option value="all">Todos los usuarios</option>
            {users.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="p-12 text-center space-y-2">
          <History className="w-8 h-8 text-slate-300 mx-auto" aria-hidden="true" />
          <p className="text-sm font-medium text-slate-600">
            No se encontraron cambios con esos filtros.
          </p>
          <p className="text-xs text-slate-400">
            Cada creación, modificación, traslado o eliminación queda auditada aquí con fecha y usuario.
          </p>
        </div>
      ) : (
        <div
          className={`divide-y divide-slate-100 overflow-y-auto ${
            embedded ? 'flex-1 min-h-0' : 'max-h-[68vh]'
          }`}
        >
          {filtered.map((item) => {
            const hasFieldDiffs =
              item.accion === 'UPDATE' &&
              item.campos_modificados &&
              item.campos_modificados.length > 0 &&
              !(item.campos_modificados.length === 1 && item.campos_modificados[0] === '*');

            const highlights = !hasFieldDiffs
              ? extractSnapshotHighlights(item.datos_nuevos ?? item.datos_anteriores)
              : [];

            return (
              <div key={item.id} className="p-3.5 sm:p-4 hover:bg-slate-50/60 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold shrink-0 ${ACCION_STYLES[item.accion]}`}
                    >
                      {ACCION_LABELS[item.accion]}
                    </span>
                    <span className="rounded-md bg-slate-100 border border-slate-200/80 px-2 py-0.5 text-[11px] font-semibold text-slate-700 shrink-0">
                      {HISTORIAL_TABLA_LABELS[item.tabla] ?? item.tabla}
                    </span>
                    <span className="font-mono text-xs font-bold text-slate-900 break-all">
                      {item.resumen ?? item.registro_id}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-500 shrink-0">
                    <User className="w-3 h-3 text-slate-400" aria-hidden="true" />
                    <strong className="text-slate-700">{item.usuario_email ?? 'Sistema'}</strong>
                    <span>·</span>
                    <span>{new Date(item.created_at).toLocaleString('es-CO')}</span>
                  </div>
                </div>

                {hasFieldDiffs && item.campos_modificados && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5 pt-1">
                    {item.campos_modificados.map((field) => {
                      const before = item.datos_anteriores?.[field];
                      const after = item.datos_nuevos?.[field];
                      return (
                        <div
                          key={field}
                          className="rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-1.5 text-xs flex flex-wrap items-center gap-1.5"
                        >
                          <span className="font-semibold text-slate-600">
                            {formatFieldLabel(field)}:
                          </span>
                          <span className="text-rose-700 line-through break-all">
                            {formatFieldValue(before)}
                          </span>
                          <span className="text-slate-400">→</span>
                          <span className="text-emerald-700 font-semibold break-all">
                            {formatFieldValue(after)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {highlights.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {highlights.map((h) => (
                      <span
                        key={h.label}
                        className="inline-flex items-center gap-1 rounded-md bg-slate-50 border border-slate-200 px-2 py-0.5 text-[11px] text-slate-700"
                      >
                        <span className="text-slate-500">{h.label}:</span>
                        <span className="font-semibold">{h.value}</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="px-4 py-2 border-t border-slate-200 bg-slate-50 text-[11px] text-slate-500 flex items-center justify-between">
        <span>
          Mostrando <strong>{filtered.length}</strong> de <strong>{historial.length}</strong>{' '}
          cambios registrados
        </span>
        <span>Sincronizado en vivo</span>
      </div>
    </div>
  );
}

interface HistorialModalProps {
  open: boolean;
  historial: HistorialCambio[];
  onRefresh: () => Promise<void>;
  onExport: () => Promise<void>;
  onClose: () => void;
}

export function HistorialModal({
  open,
  historial,
  onRefresh,
  onExport,
  onClose,
}: HistorialModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  async function handleRefresh() {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      className="m-auto w-[min(940px,calc(100vw-1.5rem))] h-[min(86dvh,780px)] rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl overflow-hidden"
    >
      {open && (
        <div className="flex flex-col h-full">
          <div className="flex items-center justify-between gap-3 bg-slate-900 text-white px-5 py-3.5 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-sky-500/20 border border-sky-400/30 flex items-center justify-center shrink-0">
                <History className="w-4 h-4 text-sky-300" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm font-bold truncate">Historial de cambios</h2>
                <p className="text-[11px] text-slate-400 truncate">
                  Todo lo creado, modificado, trasladado o eliminado en Bodega y Administrativo
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => void handleRefresh()}
                disabled={refreshing}
                title="Actualizar historial"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 px-2.5 py-1.5 text-xs font-semibold text-slate-200 cursor-pointer disabled:opacity-60"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span className="hidden sm:inline">Actualizar</span>
              </button>
              <button
                type="button"
                onClick={() => void onExport()}
                title="Exportar historial a Excel"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 px-2.5 py-1.5 text-xs font-semibold text-slate-200 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Excel</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Cerrar historial"
                className="p-1.5 rounded-xl text-slate-300 hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <HistorialView historial={historial} embedded />
        </div>
      )}
    </dialog>
  );
}
