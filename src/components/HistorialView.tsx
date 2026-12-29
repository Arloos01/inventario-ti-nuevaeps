import { useMemo, useState } from 'react';
import { History, Search } from 'lucide-react';
import type { HistorialCambio } from '../types/inventory';

interface HistorialViewProps {
  historial: HistorialCambio[];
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

const TABLA_LABELS: Record<HistorialCambio['tabla'], string> = {
  equipos: 'Equipos',
  impresoras: 'Impresoras',
  telefonos_fijos: 'Teléfonos',
};

export function HistorialView({ historial }: HistorialViewProps) {
  const [search, setSearch] = useState('');
  const [tablaFilter, setTablaFilter] = useState<'all' | HistorialCambio['tabla']>('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return historial.filter((h) => {
      if (tablaFilter !== 'all' && h.tabla !== tablaFilter) return false;
      if (!q) return true;
      return [
        h.resumen,
        h.usuario_email,
        h.accion,
        ...(h.campos_modificados ?? []),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [historial, search, tablaFilter]);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
      <div className="p-4 border-b border-slate-200 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por serial, correo o campo modificado..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
        </div>
        <select
          aria-label="Filtrar historial por sección"
          value={tablaFilter}
          onChange={(e) => setTablaFilter(e.target.value as 'all' | HistorialCambio['tabla'])}
          className="text-xs font-medium rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-slate-700"
        >
          <option value="all">Todas las secciones</option>
          <option value="equipos">Equipos</option>
          <option value="impresoras">Impresoras</option>
          <option value="telefonos_fijos">Teléfonos fijos</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="p-12 text-center space-y-2">
          <History className="w-8 h-8 text-slate-300 mx-auto" aria-hidden="true" />
          <p className="text-sm font-medium text-slate-600">
            Aún no hay cambios registrados en el historial.
          </p>
          <p className="text-xs text-slate-400">
            Cada creación, modificación o eliminación quedará auditada aquí automáticamente con fecha, usuario y valores anteriores/nuevos.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-100 max-h-[68vh] overflow-y-auto">
          {filtered.map((item) => (
            <div key={item.id} className="p-4 hover:bg-slate-50/60 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${ACCION_STYLES[item.accion]}`}
                  >
                    {ACCION_LABELS[item.accion]}
                  </span>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                    {TABLA_LABELS[item.tabla]}
                  </span>
                  <span className="font-mono text-xs font-bold text-slate-900">
                    {item.resumen ?? item.registro_id}
                  </span>
                </div>
                <div className="text-xs text-slate-500">
                  <strong className="text-slate-700">{item.usuario_email ?? 'Sistema'}</strong> ·{' '}
                  {new Date(item.created_at).toLocaleString('es-CO')}
                </div>
              </div>

              {item.accion === 'UPDATE' && item.campos_modificados && item.campos_modificados.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5 pt-1">
                  {item.campos_modificados.map((field) => {
                    const before = item.datos_anteriores?.[field];
                    const after = item.datos_nuevos?.[field];
                    return (
                      <div
                        key={field}
                        className="rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-1.5 text-xs flex flex-wrap items-center gap-1.5"
                      >
                        <span className="font-mono font-semibold text-slate-600">{field}:</span>
                        <span className="text-rose-700 line-through">
                          {before == null || before === '' ? 'vacío' : String(before)}
                        </span>
                        <span className="text-slate-400">→</span>
                        <span className="text-emerald-700 font-medium">
                          {after == null || after === '' ? 'vacío' : String(after)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
