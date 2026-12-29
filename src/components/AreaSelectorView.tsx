import { ArrowRight, Building2, Warehouse } from 'lucide-react';

interface AreaSelectorViewProps {
  adminTotal: number;
  bodegaTotal: number;
  onSelectAdministrativo: () => void;
  onSelectBodega: () => void;
}

export function AreaSelectorView({
  adminTotal,
  bodegaTotal,
  onSelectAdministrativo,
  onSelectBodega,
}: AreaSelectorViewProps) {
  return (
    <div className="min-h-[calc(100vh-11rem)] flex flex-col items-center justify-center py-4 sm:py-8">
      <div className="w-full max-w-4xl space-y-6">
        <div className="text-center space-y-1.5">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            Selecciona una sección
          </h1>
          <p className="text-sm text-slate-500">
            Elige el área que deseas consultar o gestionar
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Edificio Administrativo */}
          <button
            type="button"
            onClick={onSelectAdministrativo}
            className="group text-left rounded-3xl border border-slate-200/90 bg-white shadow-sm hover:shadow-xl hover:border-sky-300/80 transition-all duration-300 overflow-hidden cursor-pointer flex flex-col focus:outline-none focus:ring-2 focus:ring-sky-500"
          >
            <div className="relative aspect-video w-full overflow-hidden bg-slate-100">
              <img
                src="./img/edificio-administrativo.jpg"
                alt="Edificio Administrativo"
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-slate-900/15 to-transparent" />
              <div className="absolute top-3.5 left-3.5 inline-flex items-center gap-1.5 rounded-full bg-white/90 backdrop-blur px-3 py-1 text-xs font-bold text-slate-800 shadow-xs">
                <Building2 className="w-3.5 h-3.5 text-sky-600" aria-hidden="true" />
                Edificio
              </div>
              <div className="absolute bottom-3.5 left-4 right-4 flex items-end justify-between">
                <span className="text-xl font-extrabold text-white drop-shadow-sm">
                  Edificio Administrativo
                </span>
              </div>
            </div>

            <div className="p-5 flex items-center justify-between gap-3 flex-1">
              <div>
                <p className="text-xs font-medium text-slate-500">
                  Edificio Administrativo (por pisos) y Municipios del Atlántico
                </p>
                <span className="mt-2 inline-flex rounded-full bg-sky-50 border border-sky-200 px-2.5 py-0.5 text-[11px] font-bold text-sky-700 tabular-nums">
                  {adminTotal.toLocaleString('es-CO')} registros
                </span>
              </div>
              <span className="w-10 h-10 rounded-2xl bg-sky-50 text-sky-600 group-hover:bg-sky-600 group-hover:text-white flex items-center justify-center transition-colors shrink-0">
                <ArrowRight className="w-5 h-5 transition-transform group-hover:translate-x-0.5" />
              </span>
            </div>
          </button>

          {/* Bodega */}
          <button
            type="button"
            onClick={onSelectBodega}
            className="group text-left rounded-3xl border border-slate-200/90 bg-white shadow-sm hover:shadow-xl hover:border-sky-300/80 transition-all duration-300 overflow-hidden cursor-pointer flex flex-col focus:outline-none focus:ring-2 focus:ring-sky-500"
          >
            <div className="relative aspect-video w-full overflow-hidden bg-slate-100">
              <img
                src="./img/bodega-inventario.jpg"
                alt="Bodega de Inventario TI"
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-slate-900/15 to-transparent" />
              <div className="absolute top-3.5 left-3.5 inline-flex items-center gap-1.5 rounded-full bg-white/90 backdrop-blur px-3 py-1 text-xs font-bold text-slate-800 shadow-xs">
                <Warehouse className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                Inventario
              </div>
              <div className="absolute bottom-3.5 left-4 right-4 flex items-end justify-between">
                <span className="text-xl font-extrabold text-white drop-shadow-sm">Bodega</span>
              </div>
            </div>

            <div className="p-5 flex items-center justify-between gap-3 flex-1">
              <div>
                <p className="text-xs font-medium text-slate-500">
                  Monitores, PC, Mouse/Teclado, Cargadores, Impresoras, Teléfonos y Soporte Ext.
                </p>
                <span className="mt-2 inline-flex rounded-full bg-sky-50 border border-sky-200 px-2.5 py-0.5 text-[11px] font-bold text-sky-700 tabular-nums">
                  {bodegaTotal.toLocaleString('es-CO')} registros
                </span>
              </div>
              <span className="w-10 h-10 rounded-2xl bg-sky-50 text-sky-600 group-hover:bg-sky-600 group-hover:text-white flex items-center justify-center transition-colors shrink-0">
                <ArrowRight className="w-5 h-5 transition-transform group-hover:translate-x-0.5" />
              </span>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}
