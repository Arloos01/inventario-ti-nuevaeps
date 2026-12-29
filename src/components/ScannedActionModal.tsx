import { useEffect, useRef } from 'react';
import {
  BatteryCharging,
  CheckCircle2,
  Monitor,
  Mouse,
  Pencil,
  Plus,
  Printer,
  ScanBarcode,
  Wrench,
  X,
} from 'lucide-react';
import type { ActiveTab } from '../types/inventory';

export type ScanTargetTab = 'monitores' | 'pc_averia' | 'perifericos' | 'cargadores' | 'impresoras';

export interface ExistingScanMatch {
  tab: ScanTargetTab;
  tabLabel: string;
  id: string;
  serial: string;
  detalle: string;
}

interface ScannedActionModalProps {
  serial: string | null;
  existingMatch: ExistingScanMatch | null;
  currentTab: ActiveTab;
  onOpenExisting: (match: ExistingScanMatch) => void;
  onCreateInTab: (tab: ScanTargetTab, serial: string) => void;
  onClose: () => void;
}

const TARGET_OPTIONS: Array<{
  tab: ScanTargetTab;
  label: string;
  icon: typeof Wrench;
  colorClass: string;
}> = [
  {
    tab: 'pc_averia',
    label: 'PC en Avería',
    icon: Wrench,
    colorClass: 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100',
  },
  {
    tab: 'monitores',
    label: 'Monitores en Avería',
    icon: Monitor,
    colorClass: 'bg-sky-50 text-sky-700 border-sky-200 hover:bg-sky-100',
  },
  {
    tab: 'perifericos',
    label: 'Mouse y Teclado',
    icon: Mouse,
    colorClass: 'bg-violet-50 text-violet-700 border-violet-200 hover:bg-violet-100',
  },
  {
    tab: 'cargadores',
    label: 'Cargadores',
    icon: BatteryCharging,
    colorClass: 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100',
  },
  {
    tab: 'impresoras',
    label: 'Impresoras',
    icon: Printer,
    colorClass: 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100',
  },
];

export function isScanTargetTab(tab: ActiveTab): tab is ScanTargetTab {
  return (
    tab === 'monitores' ||
    tab === 'pc_averia' ||
    tab === 'perifericos' ||
    tab === 'cargadores' ||
    tab === 'impresoras'
  );
}

export function ScannedActionModal({
  serial,
  existingMatch,
  currentTab,
  onOpenExisting,
  onCreateInTab,
  onClose,
}: ScannedActionModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const open = serial !== null;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      className="m-auto w-[min(440px,calc(100vw-2rem))] rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl overflow-hidden"
    >
      {serial && (
        <div>
          <div className="flex items-center justify-between bg-slate-900 text-white px-5 py-4">
            <div className="flex items-center gap-2 min-w-0">
              <ScanBarcode className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
              <h2 className="text-sm font-bold truncate">Serial escaneado</h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-lg text-slate-300 hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-5 space-y-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-center">
              <div className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">
                Código detectado
              </div>
              <div className="mt-0.5 font-mono text-base font-bold text-slate-900 break-all">
                {serial}
              </div>
            </div>

            {existingMatch ? (
              <div className="space-y-3">
                <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-xs text-emerald-900">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold">Este serial ya está registrado en {existingMatch.tabLabel}</div>
                    {existingMatch.detalle && (
                      <div className="text-emerald-800 mt-0.5">{existingMatch.detalle}</div>
                    )}
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenExisting(existingMatch)}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-sky-600 hover:bg-sky-700 px-4 py-2.5 text-xs font-semibold text-white cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    Abrir registro existente para editar / relacionar
                  </button>
                  {isScanTargetTab(currentTab) && existingMatch.tab !== currentTab && (
                    <button
                      type="button"
                      onClick={() => onCreateInTab(currentTab, serial)}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      Registrar también en la sección actual
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                <p className="text-xs font-semibold text-slate-700">
                  ¿En qué sección quieres registrar este equipo?
                </p>
                <div className="grid grid-cols-1 gap-2">
                  {TARGET_OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    return (
                      <button
                        key={opt.tab}
                        type="button"
                        onClick={() => onCreateInTab(opt.tab, serial)}
                        className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${opt.colorClass}`}
                      >
                        <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </dialog>
  );
}
