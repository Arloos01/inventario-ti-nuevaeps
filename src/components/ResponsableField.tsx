export const RESPONSABLE_DESCONOCIDO = 'NO SE SABE';

export function isResponsableDesconocido(value: string | null | undefined): boolean {
  return (value ?? '').trim().toUpperCase() === RESPONSABLE_DESCONOCIDO;
}

interface ResponsableFieldProps {
  value: string;
  onChange: (next: string) => void;
}

export function ResponsableField({ value, onChange }: ResponsableFieldProps) {
  const desconocido = isResponsableDesconocido(value);

  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <label className="font-medium text-slate-700">Responsable</label>
        <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={desconocido}
            onChange={(e) => {
              if (e.target.checked) onChange(RESPONSABLE_DESCONOCIDO);
              else onChange('');
            }}
            className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
          />
          No se sabe
        </label>
      </div>
      <input
        type="text"
        disabled={desconocido}
        value={desconocido ? RESPONSABLE_DESCONOCIDO : value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Nombre del responsable"
        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100 disabled:text-slate-500"
      />
    </div>
  );
}

export function ResponsableCell({ value }: { value: string | null | undefined }) {
  if (isResponsableDesconocido(value)) {
    return (
      <span className="inline-flex rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 whitespace-nowrap">
        {RESPONSABLE_DESCONOCIDO}
      </span>
    );
  }
  return <>{value ?? '—'}</>;
}
