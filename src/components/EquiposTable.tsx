import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Package,
  Pencil,
  Search,
  Trash2,
  Wrench,
} from 'lucide-react';
import type { Equipo, TipoEquipo } from '../types/inventory';

export type EquiposViewMode = 'todos' | 'edificio' | 'municipios' | 'averias';

type SortKey =
  | 'tipo'
  | 'modelo'
  | 'serial_cpu'
  | 'serial_monitor'
  | 'responsable_actual'
  | 'responsable_cmdb'
  | 'agrupacion'
  | 'piso'
  | 'en_bodega';

interface EquiposTableProps {
  mode: EquiposViewMode;
  equipos: Equipo[];
  averiaScope: 'activas' | 'resueltas_bajas';
  onAveriaScopeChange: (value: 'activas' | 'resueltas_bajas') => void;
  onEdit: (eq: Equipo) => void;
  onToggleBodega: (eq: Equipo) => void;
  onQuickAveria: (eq: Equipo) => void;
  onDelete: (eq: Equipo) => void;
}

const collator = new Intl.Collator('es', { numeric: true, sensitivity: 'base' });

function normalizeSearchText(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function EquiposTable({
  mode,
  equipos,
  averiaScope,
  onAveriaScopeChange,
  onEdit,
  onToggleBodega,
  onQuickAveria,
  onDelete,
}: EquiposTableProps) {
  const [search, setSearch] = useState('');
  const [pisoOrMuniFilter, setPisoOrMuniFilter] = useState('all');
  const [tipoFilter, setTipoFilter] = useState<TipoEquipo | 'all'>('all');
  const [bodegaFilter, setBodegaFilter] = useState<'all' | 'si' | 'no'>('all');
  const [sortKey, setSortKey] = useState<SortKey>(
    mode === 'municipios'
      ? 'agrupacion'
      : mode === 'averias'
        ? 'responsable_cmdb'
        : 'piso'
  );
  const [sortDir, setSortDir] = useState<'ascending' | 'descending'>('ascending');

  const baseList = useMemo(() => {
    if (mode === 'todos') {
      return equipos.filter((e) => e.estado !== 'baja');
    }
    if (mode === 'edificio') {
      return equipos.filter((e) => e.sede === 'edificio_administrativo' && e.estado !== 'baja');
    }
    if (mode === 'municipios') {
      return equipos.filter((e) => e.sede === 'municipios_atlantico' && e.estado !== 'baja');
    }
    // mode === 'averias'
    return equipos.filter((e) => {
      const isAveriaRecord = e.es_averia || e.estado_averia !== null;
      if (!isAveriaRecord) return false;
      if (averiaScope === 'activas') {
        return e.es_averia && e.estado_averia !== 'resuelto' && e.estado_averia !== 'baja';
      }
      return e.estado_averia === 'resuelto' || e.estado_averia === 'baja' || e.estado === 'baja';
    });
  }, [equipos, mode, averiaScope]);

  const locationOptions = useMemo(() => {
    const set = new Set<string>();
    for (const eq of baseList) {
      const val = mode === 'municipios' || mode === 'todos' ? eq.agrupacion : eq.piso;
      if (val) set.add(val);
    }
    return [...set].sort((a, b) => collator.compare(a, b));
  }, [baseList, mode]);

  const filtered = useMemo(() => {
    const tokens = normalizeSearchText(search)
      .split(/\s+/)
      .filter(Boolean);

    const list = baseList.filter((eq) => {
      if (pisoOrMuniFilter !== 'all') {
        const val = mode === 'municipios' || mode === 'todos' ? eq.agrupacion : eq.piso ?? '';
        if (val !== pisoOrMuniFilter) return false;
      }
      if (tipoFilter !== 'all' && eq.tipo !== tipoFilter) return false;
      if (bodegaFilter === 'si' && !eq.en_bodega) return false;
      if (bodegaFilter === 'no' && eq.en_bodega) return false;

      if (tokens.length > 0) {
        const text = normalizeSearchText(
          [
            eq.tipo,
            eq.modelo,
            eq.serial_cpu,
            eq.serial_monitor,
            eq.serial_cargador,
            eq.serial_mouse,
            eq.inconsistencia_cargador,
            eq.inconsistencia_mouse,
            eq.bolso,
            eq.responsable_actual,
            eq.responsable_cmdb,
            eq.otro_responsable,
            eq.agrupacion,
            eq.piso ? `piso ${eq.piso}` : null,
            eq.observacion,
          ]
            .filter(Boolean)
            .join(' ')
        );
        if (!tokens.every((tok) => text.includes(tok))) return false;
      }

      return true;
    });

    const factor = sortDir === 'ascending' ? 1 : -1;
    return [...list].sort((a, b) => {
      if (sortKey === 'en_bodega') {
        return factor * (Number(b.en_bodega) - Number(a.en_bodega));
      }
      const av = (a[sortKey] ?? '').toString();
      const bv = (b[sortKey] ?? '').toString();
      return factor * collator.compare(av, bv);
    });
  }, [baseList, pisoOrMuniFilter, tipoFilter, bodegaFilter, search, sortKey, sortDir, mode]);

  function handleSort(key: SortKey) {
    const nextDir = sortKey === key && sortDir === 'ascending' ? 'descending' : 'ascending';
    setSortKey(key);
    setSortDir(nextDir);
  }

  const SortIcon = ({ col }: { col: SortKey }) => {
    if (sortKey !== col) {
      return <ArrowUpDown className="w-3 h-3 text-slate-400 shrink-0" aria-hidden="true" />;
    }
    return sortDir === 'ascending' ? (
      <ArrowUp className="w-3 h-3 text-sky-600 shrink-0" aria-hidden="true" />
    ) : (
      <ArrowDown className="w-3 h-3 text-sky-600 shrink-0" aria-hidden="true" />
    );
  };

  const captionText =
    mode === 'todos'
      ? 'Todos los equipos del inventario'
      : mode === 'edificio'
        ? 'Edificio Administrativo'
        : mode === 'municipios'
          ? 'Municipios Atlántico'
          : 'Inventario de Averías / Dañados';

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
      {/* Toolbar */}
      <div className="p-4 border-b border-slate-200 flex flex-wrap items-center gap-2.5">
        {mode === 'averias' && (
          <div className="inline-flex rounded-lg bg-slate-100 p-0.5 border border-slate-200">
            <button
              type="button"
              onClick={() => onAveriaScopeChange('activas')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                averiaScope === 'activas'
                  ? 'bg-white text-rose-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Activas
            </button>
            <button
              type="button"
              onClick={() => onAveriaScopeChange('resueltas_bajas')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                averiaScope === 'resueltas_bajas'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Resueltas / Bajas
            </button>
          </div>
        )}

        <div className="relative flex-1 min-w-[240px]">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nombre, serial CPU, monitor, cargador, mouse, modelo, piso u observación..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {mode !== 'averias' && (
            <select
              aria-label={
                mode === 'municipios'
                  ? 'Filtrar por municipio'
                  : mode === 'todos'
                    ? 'Filtrar por agrupación'
                    : 'Filtrar por piso'
              }
              value={pisoOrMuniFilter}
              onChange={(e) => setPisoOrMuniFilter(e.target.value)}
              className="text-xs font-medium rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-slate-700"
            >
              <option value="all">
                {mode === 'municipios'
                  ? 'Todos los municipios'
                  : mode === 'todos'
                    ? 'Todas las agrupaciones'
                    : 'Todos los pisos'}
              </option>
              {locationOptions.map((loc) => (
                <option key={loc} value={loc}>
                  {mode === 'municipios' || mode === 'todos' ? loc : `Piso ${loc}`}
                </option>
              ))}
            </select>
          )}

          {mode !== 'averias' && (
            <select
              aria-label="Filtrar por tipo"
              value={tipoFilter}
              onChange={(e) => setTipoFilter(e.target.value as TipoEquipo | 'all')}
              className="text-xs font-medium rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-slate-700"
            >
              <option value="all">Todos los tipos</option>
              <option value="Escritorio">Escritorio</option>
              <option value="Portatil">Portátil</option>
              <option value="Pantalla">Pantalla</option>
            </select>
          )}

          <select
            aria-label="Filtrar por bodega"
            value={bodegaFilter}
            onChange={(e) => setBodegaFilter(e.target.value as 'all' | 'si' | 'no')}
            className="text-xs font-medium rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-slate-700"
          >
            <option value="all">Bodega: Todos</option>
            <option value="si">En bodega (Sí)</option>
            <option value="no">Fuera de bodega (No)</option>
          </select>
        </div>
      </div>

      {/* Excel-faithful Table */}
      <div
        tabIndex={0}
        role="region"
        aria-labelledby="equipos-table-caption"
        className="table-wrapper max-h-[75vh]"
      >
        {mode === 'averias' ? (
          /* EXACT EXCEL SHEET: inventario de aberia dañado */
          <table className="w-full min-w-[1060px] border-separate border-spacing-0 text-left text-xs">
            <caption id="equipos-table-caption" className="sr-only">
              {captionText}
            </caption>
            <thead className="sticky top-0 z-10 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
              <tr>
                <th scope="col" className="border-b border-slate-200 px-3 py-3 w-10">#</th>
                <th scope="col" className="border-b border-slate-200 p-0">
                  <button
                    type="button"
                    onClick={() => handleSort('responsable_cmdb')}
                    className="w-full flex items-center gap-1 px-3 py-3 text-left uppercase hover:bg-slate-100 cursor-pointer"
                  >
                    Nombre en CMDB <SortIcon col="responsable_cmdb" />
                  </button>
                </th>
                <th scope="col" className="border-b border-slate-200 p-0">
                  <button
                    type="button"
                    onClick={() => handleSort('serial_cpu')}
                    className="w-full flex items-center gap-1 px-3 py-3 text-left uppercase hover:bg-slate-100 cursor-pointer"
                  >
                    Serial PC <SortIcon col="serial_cpu" />
                  </button>
                </th>
                <th scope="col" className="border-b border-slate-200 px-3 py-3">Modelo</th>
                <th scope="col" className="border-b border-slate-200 px-3 py-3">Monitor</th>
                <th scope="col" className="border-b border-slate-200 px-3 py-3">Cargador</th>
                <th scope="col" className="border-b border-slate-200 px-3 py-3">Incons. Cargador</th>
                <th scope="col" className="border-b border-slate-200 px-3 py-3">Mouse</th>
                <th scope="col" className="border-b border-slate-200 px-3 py-3">Incons. Mouse</th>
                <th scope="col" className="border-b border-slate-200 px-3 py-3">Bolso</th>
                <th scope="col" className="border-b border-slate-200 p-0">
                  <button
                    type="button"
                    onClick={() => handleSort('en_bodega')}
                    className="w-full flex items-center gap-1 px-3 py-3 text-left uppercase hover:bg-slate-100 cursor-pointer"
                  >
                    En bodega <SortIcon col="en_bodega" />
                  </button>
                </th>
                <th scope="col" className="border-b border-slate-200 px-3 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={12} className="px-6 py-12 text-center text-sm text-slate-500">
                    No hay registros de averías que coincidan con tu búsqueda.
                  </td>
                </tr>
              )}
              {filtered.map((eq, idx) => (
                <tr
                  key={eq.id}
                  onClick={() => onEdit(eq)}
                  className="hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <td className="px-3 py-2.5 text-slate-400 tabular-nums">{idx + 1}</td>
                  <td className="px-3 py-2.5 font-medium text-slate-900">
                    <div>{eq.responsable_cmdb ?? eq.responsable_actual ?? '—'}</div>
                    {eq.responsable_actual &&
                      eq.responsable_cmdb &&
                      eq.responsable_actual.toLowerCase() !== eq.responsable_cmdb.toLowerCase() && (
                        <div className="text-[11px] text-slate-500">
                          Físico: {eq.responsable_actual}
                        </div>
                      )}
                  </td>
                  <td className="px-3 py-2.5 font-mono font-semibold text-slate-900 whitespace-nowrap">
                    {eq.serial_cpu ?? 'N/A'}
                  </td>
                  <td className="px-3 py-2.5 text-slate-700">{eq.modelo ?? 'N/A'}</td>
                  <td className="px-3 py-2.5 font-mono text-slate-800 whitespace-nowrap">
                    {eq.serial_monitor ?? 'N/A'}
                  </td>
                  <td className="px-3 py-2.5 font-mono text-slate-700 whitespace-nowrap">
                    {eq.serial_cargador ?? 'N/A'}
                  </td>
                  <td className="px-3 py-2.5 text-rose-700">{eq.inconsistencia_cargador ?? '—'}</td>
                  <td className="px-3 py-2.5 font-mono text-slate-700 whitespace-nowrap">
                    {eq.serial_mouse ?? 'N/A'}
                  </td>
                  <td className="px-3 py-2.5 text-rose-700">{eq.inconsistencia_mouse ?? '—'}</td>
                  <td className="px-3 py-2.5 text-slate-700">{eq.bolso ?? '—'}</td>
                  <td
                    className="px-3 py-2.5 whitespace-nowrap"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => onToggleBodega(eq)}
                      title="Haz clic para cambiar si está en bodega o no"
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                        eq.en_bodega
                          ? 'bg-amber-100 border-amber-300 text-amber-900 hover:bg-amber-200'
                          : 'bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      <Package className="w-3 h-3" aria-hidden="true" />
                      {eq.en_bodega ? 'Sí · En bodega' : 'No'}
                    </button>
                  </td>
                  <td
                    className="px-3 py-2.5 text-right whitespace-nowrap"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => onEdit(eq)}
                      title="Editar"
                      className="p-1.5 rounded-lg text-slate-500 hover:text-sky-700 hover:bg-sky-50 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(eq)}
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
        ) : (
          /* EXACT EXCEL SHEETS: Edificio Administrativo / Municipios Atlantico / Todos */
          <table className="w-full min-w-[1100px] border-separate border-spacing-0 text-left text-xs">
            <caption id="equipos-table-caption" className="sr-only">
              {captionText}
            </caption>
            <thead className="sticky top-0 z-10 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
              <tr>
                <th scope="col" className="border-b border-slate-200 p-0">
                  <button
                    type="button"
                    onClick={() => handleSort('tipo')}
                    className="w-full flex items-center gap-1 px-3 py-3 text-left uppercase hover:bg-slate-100 cursor-pointer"
                  >
                    Tipo <SortIcon col="tipo" />
                  </button>
                </th>
                <th scope="col" className="border-b border-slate-200 p-0">
                  <button
                    type="button"
                    onClick={() => handleSort('modelo')}
                    className="w-full flex items-center gap-1 px-3 py-3 text-left uppercase hover:bg-slate-100 cursor-pointer"
                  >
                    Modelo <SortIcon col="modelo" />
                  </button>
                </th>
                <th scope="col" className="border-b border-slate-200 p-0">
                  <button
                    type="button"
                    onClick={() => handleSort('serial_cpu')}
                    className="w-full flex items-center gap-1 px-3 py-3 text-left uppercase hover:bg-slate-100 cursor-pointer"
                  >
                    Serial CPU <SortIcon col="serial_cpu" />
                  </button>
                </th>
                <th scope="col" className="border-b border-slate-200 p-0">
                  <button
                    type="button"
                    onClick={() => handleSort('serial_monitor')}
                    className="w-full flex items-center gap-1 px-3 py-3 text-left uppercase hover:bg-slate-100 cursor-pointer"
                  >
                    Serial Monitor <SortIcon col="serial_monitor" />
                  </button>
                </th>
                {mode !== 'municipios' && (
                  <th scope="col" className="border-b border-slate-200 px-3 py-3">Cargador</th>
                )}
                <th scope="col" className="border-b border-slate-200 p-0">
                  <button
                    type="button"
                    onClick={() => handleSort('responsable_actual')}
                    className="w-full flex items-center gap-1 px-3 py-3 text-left uppercase hover:bg-slate-100 cursor-pointer"
                  >
                    Nombre <SortIcon col="responsable_actual" />
                  </button>
                </th>
                <th scope="col" className="border-b border-slate-200 p-0">
                  <button
                    type="button"
                    onClick={() => handleSort('agrupacion')}
                    className="w-full flex items-center gap-1 px-3 py-3 text-left uppercase hover:bg-slate-100 cursor-pointer"
                  >
                    Agrupación <SortIcon col="agrupacion" />
                  </button>
                </th>
                {mode !== 'municipios' && (
                  <th scope="col" className="border-b border-slate-200 p-0">
                    <button
                      type="button"
                      onClick={() => handleSort('piso')}
                      className="w-full flex items-center gap-1 px-3 py-3 text-left uppercase hover:bg-slate-100 cursor-pointer"
                    >
                      Piso <SortIcon col="piso" />
                    </button>
                  </th>
                )}
                <th scope="col" className="border-b border-slate-200 p-0">
                  <button
                    type="button"
                    onClick={() => handleSort('en_bodega')}
                    className="w-full flex items-center gap-1 px-3 py-3 text-left uppercase hover:bg-slate-100 cursor-pointer"
                  >
                    En bodega <SortIcon col="en_bodega" />
                  </button>
                </th>
                <th scope="col" className="border-b border-slate-200 px-3 py-3">Observación</th>
                <th scope="col" className="border-b border-slate-200 px-3 py-3">CMDB (hoja)</th>
                {mode === 'municipios' && (
                  <th scope="col" className="border-b border-slate-200 px-3 py-3">
                    Otro Responsable
                  </th>
                )}
                <th scope="col" className="border-b border-slate-200 px-3 py-3 text-right">
                  Acciones
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={12} className="px-6 py-12 text-center text-sm text-slate-500">
                    No hay registros que coincidan con tu búsqueda.
                  </td>
                </tr>
              )}
              {filtered.map((eq) => (
                <tr
                  key={eq.id}
                  onClick={() => onEdit(eq)}
                  className="hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <td className="px-3 py-2.5 text-slate-700 whitespace-nowrap">{eq.tipo}</td>
                  <td className="px-3 py-2.5 text-slate-800 font-medium whitespace-nowrap">
                    {eq.modelo ?? '—'}
                  </td>
                  <td className="px-3 py-2.5 font-mono font-semibold text-slate-900 whitespace-nowrap">
                    {eq.serial_cpu ?? '—'}
                  </td>
                  <td className="px-3 py-2.5 font-mono text-slate-800 whitespace-nowrap">
                    {eq.serial_monitor ?? '—'}
                  </td>
                  {mode !== 'municipios' && (
                    <td className="px-3 py-2.5 font-mono text-slate-700 whitespace-nowrap">
                      {eq.serial_cargador ?? '—'}
                    </td>
                  )}
                  <td className="px-3 py-2.5 font-medium text-slate-900 max-w-[220px]">
                    <div className="truncate" title={eq.responsable_actual ?? ''}>
                      {eq.responsable_actual ?? '—'}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-slate-700 whitespace-nowrap">{eq.agrupacion}</td>
                  {mode !== 'municipios' && (
                    <td className="px-3 py-2.5 text-slate-700 whitespace-nowrap">
                      {eq.piso ? (
                        <span className="inline-flex rounded bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
                          {eq.piso}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                  )}
                  <td
                    className="px-3 py-2.5 whitespace-nowrap"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => onToggleBodega(eq)}
                      title="Haz clic para cambiar si está en bodega o no"
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                        eq.en_bodega
                          ? 'bg-amber-100 border-amber-300 text-amber-900 hover:bg-amber-200'
                          : 'bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      <Package className="w-3 h-3" aria-hidden="true" />
                      {eq.en_bodega ? 'Sí · En bodega' : 'No'}
                    </button>
                  </td>
                  <td className="px-3 py-2.5 max-w-[240px]">
                    <div
                      className={`truncate ${
                        eq.observacion === 'OK'
                          ? 'text-emerald-700 font-semibold'
                          : 'text-slate-700'
                      }`}
                      title={eq.observacion ?? ''}
                    >
                      {eq.observacion ?? '—'}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-slate-700 max-w-[200px]">
                    <div className="truncate" title={eq.responsable_cmdb ?? ''}>
                      {eq.responsable_cmdb ?? '—'}
                    </div>
                  </td>
                  {mode === 'municipios' && (
                    <td className="px-3 py-2.5 text-slate-700 max-w-[180px]">
                      <div className="truncate" title={eq.otro_responsable ?? ''}>
                        {eq.otro_responsable ?? '—'}
                      </div>
                    </td>
                  )}
                  <td
                    className="px-3 py-2.5 text-right whitespace-nowrap"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="inline-flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => onEdit(eq)}
                        title="Editar"
                        className="p-1.5 rounded-lg text-slate-500 hover:text-sky-700 hover:bg-sky-50 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onQuickAveria(eq)}
                        title={eq.es_averia ? 'En Averías (editar)' : 'Enviar a Averías'}
                        className={`p-1.5 rounded-lg cursor-pointer ${
                          eq.es_averia
                            ? 'text-rose-700 bg-rose-50 hover:bg-rose-100'
                            : 'text-slate-400 hover:text-rose-700 hover:bg-rose-50'
                        }`}
                      >
                        <Wrench className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(eq)}
                        title="Eliminar"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-700 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-500">
        <span>
          Mostrando <strong className="text-slate-800">{filtered.length}</strong> de{' '}
          <strong className="text-slate-800">{baseList.length}</strong> registros
        </span>
        <span>Haz clic en cualquier fila para editar</span>
      </div>
    </div>
  );
}
