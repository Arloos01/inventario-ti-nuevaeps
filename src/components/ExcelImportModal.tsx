import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { AlertTriangle, FileSpreadsheet, Upload, X } from 'lucide-react';
import type { Equipo, Impresora, TelefonoFijo } from '../types/inventory';
import { parseImportWorkbook, type ImportPreview } from '../lib/excelService';

interface ExcelImportModalProps {
  open: boolean;
  equipos: Equipo[];
  impresoras: Impresora[];
  telefonos: TelefonoFijo[];
  onClose: () => void;
  onApply: (
    preview: ImportPreview,
    resolutions: Record<string, string>
  ) => Promise<{ created: number; updated: number; errors: number }>;
}

export function ExcelImportModal({
  open,
  equipos,
  impresoras,
  telefonos,
  onClose,
  onApply,
}: ExcelImportModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [resolutions, setResolutions] = useState<Record<string, string>>({});
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setPreview(null);
      setFileName('');
      setError(null);
      setResolutions({});
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setFileName(file.name);
    try {
      const buf = await file.arrayBuffer();
      const parsed = await parseImportWorkbook(buf, { equipos, impresoras, telefonos });
      setPreview(parsed);
      const initialRes: Record<string, string> = {};
      for (const row of parsed.equipos) {
        if (row.action === 'ambiguous') {
          initialRes[`${row.sheetName}:${row.rowNumber}`] = 'skip';
        }
      }
      setResolutions(initialRes);
    } catch (err) {
      setError(`No se pudo leer el archivo .xlsx: ${(err as Error).message}`);
      setPreview(null);
    }
  }

  async function handleConfirm() {
    if (!preview) return;
    setApplying(true);
    await onApply(preview, resolutions);
    setApplying(false);
    onClose();
  }

  const equiposMap = new Map(equipos.map((e) => [e.id, e]));
  const createCount =
    (preview?.equipos.filter((r) => r.action === 'create').length ?? 0) +
    (preview?.impresoras.filter((r) => r.action === 'create').length ?? 0) +
    (preview?.telefonos.filter((r) => r.action === 'create').length ?? 0);
  const updateCount =
    (preview?.equipos.filter((r) => r.action === 'update').length ?? 0) +
    (preview?.impresoras.filter((r) => r.action === 'update').length ?? 0) +
    (preview?.telefonos.filter((r) => r.action === 'update').length ?? 0);
  const ambiguousRows = preview?.equipos.filter((r) => r.action === 'ambiguous') ?? [];

  return (
    <dialog
      ref={ref}
      aria-labelledby="import-modal-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className="m-auto w-[min(680px,calc(100vw-2rem))] rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl"
    >
      <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
        <h1 id="import-modal-title" className="text-base font-bold text-slate-900 flex items-center gap-2">
          <FileSpreadsheet className="w-5 h-5 text-emerald-600" aria-hidden="true" />
          Importar desde Excel (.xlsx)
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

      <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto text-sm">
        <label className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 hover:bg-sky-50/50 hover:border-sky-400 p-6 cursor-pointer transition-colors">
          <Upload className="w-6 h-6 text-sky-600" aria-hidden="true" />
          <span className="text-sm font-semibold text-slate-800">
            {fileName || 'Selecciona un archivo .xlsx (Edificio, Municipios, Averías, Impresoras o Teléfonos)'}
          </span>
          <span className="text-xs text-slate-500">
            Las celdas vacías en tu Excel nunca sobrescriben ni borran datos existentes en la base de datos.
          </span>
          <input type="file" accept=".xlsx" onChange={handleFileChange} className="sr-only" />
        </label>

        {error && (
          <div role="alert" className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700">
            {error}
          </div>
        )}

        {preview && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3">
                <div className="text-xl font-bold text-emerald-700">{createCount}</div>
                <div className="text-xs text-emerald-800 font-medium">Nuevos registros</div>
              </div>
              <div className="rounded-xl bg-sky-50 border border-sky-200 p-3">
                <div className="text-xl font-bold text-sky-700">{updateCount}</div>
                <div className="text-xs text-sky-800 font-medium">Actualizaciones parciales</div>
              </div>
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3">
                <div className="text-xl font-bold text-amber-700">{ambiguousRows.length}</div>
                <div className="text-xs text-amber-800 font-medium">Seriales ambiguos</div>
              </div>
            </div>

            {ambiguousRows.length > 0 && (
              <div className="rounded-xl border border-amber-300 bg-amber-50/60 p-4 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
                  <AlertTriangle className="w-4 h-4 text-amber-600" aria-hidden="true" />
                  Resuelve filas con seriales duplicados en BD
                </div>
                {ambiguousRows.map((row) => {
                  const key = `${row.sheetName}:${row.rowNumber}`;
                  return (
                    <div
                      key={key}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white border border-amber-200 p-2.5 text-xs"
                    >
                      <div>
                        <div className="font-semibold text-slate-900">{row.summary}</div>
                        <div className="text-slate-500">
                          {row.sheetName} · Fila {row.rowNumber}
                        </div>
                      </div>
                      <select
                        value={resolutions[key] ?? 'skip'}
                        onChange={(e) =>
                          setResolutions((prev) => ({ ...prev, [key]: e.target.value }))
                        }
                        className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
                      >
                        <option value="skip">Omitir esta fila</option>
                        <option value="create">Crear como nuevo registro</option>
                        {(row.ambiguousIds ?? []).map((id) => {
                          const target = equiposMap.get(id);
                          return (
                            <option key={id} value={id}>
                              Actualizar: {target?.responsable_actual ?? id} (Piso {target?.piso ?? '-'})
                            </option>
                          );
                        })}
                      </select>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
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
          type="button"
          disabled={!preview || applying || (createCount === 0 && updateCount === 0 && ambiguousRows.length === 0)}
          onClick={handleConfirm}
          className="rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
        >
          {applying ? 'Importando...' : 'Aplicar importación'}
        </button>
      </div>
    </dialog>
  );
}
