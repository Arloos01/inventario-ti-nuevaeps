import { ArrowLeft, Building2 } from 'lucide-react';

interface EdificioAdminEmptyViewProps {
  onGoHome: () => void;
}

export function EdificioAdminEmptyView({ onGoHome }: EdificioAdminEmptyViewProps) {
  return (
    <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs overflow-hidden">
      <div className="p-8 sm:p-14 flex flex-col items-center justify-center text-center max-w-lg mx-auto space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-sky-50 border border-sky-100 flex items-center justify-center text-sky-600 shadow-xs">
          <Building2 className="w-8 h-8" aria-hidden="true" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-xl font-extrabold text-slate-900">Edificio Administrativo</h1>
          <p className="text-sm text-slate-500">
            Esta sección está vacía por ahora. Cuando quieras agregar módulos o equipos del
            Edificio Administrativo, aparecerán aquí.
          </p>
        </div>
        <button
          type="button"
          onClick={onGoHome}
          className="mt-2 inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700 shadow-xs transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Volver al inicio
        </button>
      </div>
    </div>
  );
}
