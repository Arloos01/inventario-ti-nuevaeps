import { describe, expect, it } from 'vitest';
import { parseScannedSerial } from './barcodeParser';

describe('parseScannedSerial', () => {
  it('normalizes plain 1D serial barcodes to trimmed uppercase', () => {
    expect(parseScannedSerial('  5cd0442wcp \r\n')).toBe('5CD0442WCP');
    expect(parseScannedSerial('3CQ20701HY')).toBe('3CQ20701HY');
    expect(parseScannedSerial('WHGRE0BNJE6EOA')).toBe('WHGRE0BNJE6EOA');
  });

  it('extracts serial from multiline HP/Lenovo QR labels', () => {
    expect(parseScannedSerial('P/N: 9VJ95LT\nS/N: 5cg8218j3c\nMODEL: HP PROBOOK 445 G7')).toBe(
      '5CG8218J3C'
    );
    expect(parseScannedSerial('Serial Number: mxl00129bw; Model: EliteDesk')).toBe('MXL00129BW');
    expect(parseScannedSerial('SN:FCMHH0CQWEADE1')).toBe('FCMHH0CQWEADE1');
  });

  it('extracts serial from support QR URLs', () => {
    expect(
      parseScannedSerial('https://support.hp.com/us-en/checkwarranty?sn=8cc1474v57&cc=co')
    ).toBe('8CC1474V57');
    expect(
      parseScannedSerial('https://pcsupport.lenovo.com/us/en/products/pf4abc12')
    ).toBe('PF4ABC12');
  });

  it('strips GS1/control characters and returns empty string for blank input', () => {
    expect(parseScannedSerial('\u001d5CD0442VWJ\u001d')).toBe('5CD0442VWJ');
    expect(parseScannedSerial('   ')).toBe('');
  });
});
