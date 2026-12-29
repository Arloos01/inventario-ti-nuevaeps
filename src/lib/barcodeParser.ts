/**
 * Extracts and normalizes an equipment serial number from raw QR or barcode payloads.
 * Handles plain 1D barcodes (e.g. "5CD0442WCP"), key-value QR labels
 * (e.g. "P/N: 123\nS/N: 5CG8218J3C"), and support URLs with ?sn= / ?serial= params.
 */
export function parseScannedSerial(raw: string): string {
  const cleaned = raw
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ')
    .trim();

  if (!cleaned) return '';

  // 1. Check URLs with serial/sn query parameters (e.g. HP/Lenovo QR stickers)
  if (/^https?:\/\//i.test(cleaned)) {
    try {
      const url = new URL(cleaned);
      for (const key of ['sn', 's/n', 'serial', 'serialnumber', 'serial_number', 'serialno']) {
        for (const [paramKey, paramVal] of url.searchParams.entries()) {
          if (paramKey.toLowerCase() === key && paramVal.trim()) {
            return paramVal.trim().toUpperCase();
          }
        }
      }
      // Fallback: last non-empty path segment if it looks like an alphanumeric serial (6-24 chars)
      const segments = url.pathname.split('/').filter(Boolean);
      const last = segments[segments.length - 1];
      if (last && /^[A-Z0-9-]{6,24}$/i.test(last) && /\d/.test(last)) {
        return last.toUpperCase();
      }
    } catch {
      // Not a valid URL; continue to text rules
    }
  }

  // 2. Check structured labels like "S/N: 5CG8218J3C", "SN=3CQ20701HY", "SERIAL NUMBER: MXL00129BW"
  const labeledMatch = cleaned.match(
    /(?:^|[\n\r;,|\s])(?:S\/N|SN|SERIAL(?:\s*(?:NO\.?|NUM(?:BER|ERO)?))?)\s*[:=#-]\s*([A-Z0-9][A-Z0-9_-]{3,31})/i
  );
  if (labeledMatch?.[1]) {
    return labeledMatch[1].trim().toUpperCase();
  }

  // 3. Plain single-line or first non-empty line barcode
  const firstLine =
    cleaned
      .split(/[\r\n]+/)
      .map((l) => l.trim())
      .find(Boolean) ?? cleaned;

  return firstLine.replace(/\s+/g, ' ').toUpperCase();
}
