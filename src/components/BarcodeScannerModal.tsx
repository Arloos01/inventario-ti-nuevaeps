import { useEffect, useId, useRef, useState, type ChangeEvent } from 'react';
import {
  Camera,
  Flashlight,
  FlashlightOff,
  ImagePlus,
  RefreshCw,
  ScanBarcode,
  X,
} from 'lucide-react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { parseScannedSerial } from '../lib/barcodeParser';

interface BarcodeScannerModalProps {
  open: boolean;
  title?: string;
  subtitle?: string;
  onDetected: (serial: string, raw: string) => void;
  onClose: () => void;
}

const SUPPORTED_FORMATS: Html5QrcodeSupportedFormats[] = [
  Html5QrcodeSupportedFormats.QR_CODE,
  Html5QrcodeSupportedFormats.CODE_128,
  Html5QrcodeSupportedFormats.CODE_39,
  Html5QrcodeSupportedFormats.CODE_93,
  Html5QrcodeSupportedFormats.DATA_MATRIX,
  Html5QrcodeSupportedFormats.EAN_13,
  Html5QrcodeSupportedFormats.EAN_8,
  Html5QrcodeSupportedFormats.UPC_A,
  Html5QrcodeSupportedFormats.UPC_E,
  Html5QrcodeSupportedFormats.ITF,
  Html5QrcodeSupportedFormats.CODABAR,
  Html5QrcodeSupportedFormats.PDF_417,
  Html5QrcodeSupportedFormats.AZTEC,
];

function formatCameraError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  const lower = msg.toLowerCase();
  if (lower.includes('notallowed') || lower.includes('permission')) {
    return 'Permiso de cámara denegado. Habilita el acceso a la cámara en el navegador o usa el botón "Foto".';
  }
  if (lower.includes('notfound') || lower.includes('no camera') || lower.includes('requested device')) {
    return 'No se detectó cámara disponible en este dispositivo. Puedes subir o tomar una foto del código.';
  }
  if (lower.includes('notreadable') || lower.includes('in use')) {
    return 'La cámara está siendo usada por otra aplicación. Ciérrala e intenta de nuevo.';
  }
  if (lower.includes('secure') || lower.includes('https')) {
    return 'La cámara requiere conexión segura (HTTPS).';
  }
  return 'No se pudo iniciar la cámara. Intenta recargar o usa el botón "Foto".';
}

export function BarcodeScannerModal({
  open,
  title = 'Escanear QR o código de barras',
  subtitle = 'Apunta la cámara al código de barras o QR del equipo',
  onDetected,
  onClose,
}: BarcodeScannerModalProps) {
  const rawId = useId();
  const readerId = `barcode-reader-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const handledRef = useRef(false);
  const onDetectedRef = useRef(onDetected);
  const onCloseRef = useRef(onClose);

  onDetectedRef.current = onDetected;
  onCloseRef.current = onClose;

  const [status, setStatus] = useState<'starting' | 'scanning' | 'error'>('starting');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [photoBusy, setPhotoBusy] = useState(false);
  const [restartKey, setRestartKey] = useState(0);

  async function stopScannerSafely() {
    const instance = scannerRef.current;
    if (!instance) return;
    scannerRef.current = null;
    try {
      if (instance.isScanning) {
        await instance.stop();
      }
    } catch {
      // Ignore stop errors if already stopped
    }
    try {
      instance.clear();
    } catch {
      // Ignore clear errors
    }
  }

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    if (!open) {
      void stopScannerSafely();
      setTorchSupported(false);
      setTorchOn(false);
      setErrorMsg(null);
      return;
    }

    let cancelled = false;
    handledRef.current = false;
    setStatus('starting');
    setErrorMsg(null);
    setTorchSupported(false);
    setTorchOn(false);

    async function startCamera() {
      await stopScannerSafely();
      if (cancelled) return;

      const scanner = new Html5Qrcode(readerId, {
        formatsToSupport: SUPPORTED_FORMATS,
        useBarCodeDetectorIfSupported: true,
        verbose: false,
      });
      scannerRef.current = scanner;

      const scanConfig = {
        fps: 12,
        qrbox: (viewfinderWidth: number, viewfinderHeight: number) => ({
          width: Math.max(180, Math.min(340, Math.floor(viewfinderWidth * 0.85))),
          height: Math.max(110, Math.min(200, Math.floor(viewfinderHeight * 0.5))),
        }),
      };

      const handleDecoded = (decodedText: string) => {
        if (handledRef.current || cancelled) return;
        const parsed = parseScannedSerial(decodedText);
        if (!parsed) return;
        handledRef.current = true;
        try {
          if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
            navigator.vibrate(70);
          }
        } catch {
          // Ignore vibration errors
        }
        void stopScannerSafely().finally(() => {
          onDetectedRef.current(parsed, decodedText);
          onCloseRef.current();
        });
      };

      try {
        await scanner.start({ facingMode }, scanConfig, handleDecoded, () => {});
      } catch (firstErr) {
        if (cancelled) return;
        // Fallback: enumerate cameras (useful on desktop webcams or devices that reject facingMode)
        try {
          const cameras = await Html5Qrcode.getCameras();
          if (cancelled) return;
          if (!cameras || cameras.length === 0) {
            throw firstErr;
          }
          const preferred =
            facingMode === 'environment'
              ? cameras.find((c) => /back|rear|trasera|environment/i.test(c.label)) ??
                cameras[cameras.length - 1]
              : cameras.find((c) => /front|frontal|user/i.test(c.label)) ?? cameras[0];
          await scanner.start(preferred.id, scanConfig, handleDecoded, () => {});
        } catch (secondErr) {
          if (cancelled) return;
          setStatus('error');
          setErrorMsg(formatCameraError(secondErr));
          return;
        }
      }

      if (cancelled) {
        await stopScannerSafely();
        return;
      }

      setStatus('scanning');

      try {
        const caps = scanner.getRunningTrackCameraCapabilities();
        const torch = caps.torchFeature();
        if (torch.isSupported()) {
          setTorchSupported(true);
        }
      } catch {
        // Torch capability unavailable on this browser/device
      }
    }

    // Wait a tick so dialog layout has measurable dimensions before mounting video
    const timer = window.setTimeout(() => {
      void startCamera();
    }, 60);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      void stopScannerSafely();
    };
  }, [open, facingMode, restartKey, readerId]);

  async function toggleTorch() {
    const scanner = scannerRef.current;
    if (!scanner) return;
    try {
      const torch = scanner.getRunningTrackCameraCapabilities().torchFeature();
      if (!torch.isSupported()) return;
      const next = !torchOn;
      await torch.apply(next);
      setTorchOn(next);
    } catch {
      setTorchSupported(false);
    }
  }

  async function handlePhotoFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setPhotoBusy(true);
    setErrorMsg(null);
    try {
      await stopScannerSafely();
      const scanner = new Html5Qrcode(readerId, {
        formatsToSupport: SUPPORTED_FORMATS,
        useBarCodeDetectorIfSupported: true,
        verbose: false,
      });
      scannerRef.current = scanner;
      const decodedText = await scanner.scanFile(file, false);
      const parsed = parseScannedSerial(decodedText);
      await stopScannerSafely();
      if (!parsed) {
        setErrorMsg('No se pudo leer un serial válido en la foto. Intenta acercar más el código.');
        setRestartKey((k) => k + 1);
        return;
      }
      onDetectedRef.current(parsed, decodedText);
      onCloseRef.current();
    } catch {
      await stopScannerSafely();
      setErrorMsg(
        'No se detectó ningún código QR ni de barras en la foto. Asegúrate de que esté enfocado y bien iluminado.'
      );
      setRestartKey((k) => k + 1);
    } finally {
      setPhotoBusy(false);
    }
  }

  function handleClose() {
    void stopScannerSafely();
    onClose();
  }

  return (
    <dialog
      ref={dialogRef}
      aria-label={title}
      onClose={handleClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) handleClose();
      }}
      className="m-auto w-[min(460px,calc(100vw-1.5rem))] max-h-[92dvh] rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl overflow-hidden"
    >
      <div className="flex flex-col max-h-[92dvh]">
        <div className="flex items-center justify-between bg-slate-900 text-white px-4 py-3.5">
          <div className="flex items-center gap-2 min-w-0">
            <ScanBarcode className="w-5 h-5 text-sky-400 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h2 className="text-sm font-bold truncate">{title}</h2>
              <p className="text-[11px] text-slate-300 truncate">{subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Cerrar escáner"
            className="p-1.5 rounded-lg text-slate-300 hover:bg-slate-800 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3 overflow-y-auto">
          <div className="relative rounded-xl overflow-hidden bg-slate-950 min-h-[260px] flex items-center justify-center">
            <div id={readerId} className="w-full" />

            {status === 'starting' && !errorMsg && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-950/85 text-slate-200 text-xs">
                <Camera className="w-6 h-6 text-sky-400 animate-pulse" aria-hidden="true" />
                <span>Iniciando cámara...</span>
              </div>
            )}

            {photoBusy && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-950/85 text-slate-200 text-xs">
                <ScanBarcode className="w-6 h-6 text-sky-400 animate-pulse" aria-hidden="true" />
                <span>Leyendo código en la foto...</span>
              </div>
            )}
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-900"
            >
              {errorMsg}
            </div>
          )}

          <p className="text-[11px] text-slate-500 text-center">
            Compatible con códigos de barras (Code 128, Code 39, EAN) y QR. Si la etiqueta es muy
            pequeña, usa <strong>Foto</strong>.
          </p>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-2">
              {torchSupported && (
                <button
                  type="button"
                  onClick={() => void toggleTorch()}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer ${
                    torchOn
                      ? 'bg-amber-100 border-amber-300 text-amber-900'
                      : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {torchOn ? (
                    <FlashlightOff className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Flashlight className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  {torchOn ? 'Apagar luz' : 'Linterna'}
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'))
                }
                title="Cambiar cámara"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                Cámara
              </button>
            </div>

            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={(e) => void handlePhotoFile(e)}
                className="hidden"
              />
              <button
                type="button"
                disabled={photoBusy}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 hover:bg-sky-100 px-3 py-2 text-xs font-semibold text-sky-700 cursor-pointer disabled:opacity-60"
              >
                <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                Foto
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="rounded-xl border border-slate-300 bg-white hover:bg-slate-100 px-3.5 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      </div>
    </dialog>
  );
}
