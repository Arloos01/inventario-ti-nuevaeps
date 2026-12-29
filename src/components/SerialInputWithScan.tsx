import { useState } from 'react';
import { ScanBarcode } from 'lucide-react';
import { BarcodeScannerModal } from './BarcodeScannerModal';

interface SerialInputWithScanProps {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  required?: boolean;
  autoFocus?: boolean;
  inputClassName?: string;
  scanTitle?: string;
}

export function SerialInputWithScan({
  value,
  onChange,
  placeholder,
  required = true,
  autoFocus = false,
  inputClassName = 'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono uppercase',
  scanTitle = 'Escanear serial',
}: SerialInputWithScanProps) {
  const [scannerOpen, setScannerOpen] = useState(false);

  return (
    <>
      <div className="flex items-center gap-2">
        <input
          type="text"
          required={required}
          autoFocus={autoFocus}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={inputClassName}
        />
        <button
          type="button"
          onClick={() => setScannerOpen(true)}
          title="Escanear QR o código de barras"
          aria-label="Escanear QR o código de barras"
          className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 hover:bg-sky-100 px-3 py-2 text-xs font-semibold text-sky-700 shrink-0 cursor-pointer"
        >
          <ScanBarcode className="w-4 h-4" aria-hidden="true" />
          <span className="hidden sm:inline">Escanear</span>
        </button>
      </div>

      <BarcodeScannerModal
        open={scannerOpen}
        title={scanTitle}
        onDetected={(serial) => onChange(serial)}
        onClose={() => setScannerOpen(false)}
      />
    </>
  );
}
