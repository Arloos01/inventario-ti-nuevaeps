import { describe, expect, it } from 'vitest';
import {
  findDuplicateSerial,
  isUniqueViolationError,
  normalizeSerial,
} from './serialValidation';

describe('serialValidation', () => {
  const rows = [
    { id: '1', serial: '5CD0442WCP' },
    { id: '2', serial: '3CQ20701HY' },
  ];

  it('normalizes whitespace and casing', () => {
    expect(normalizeSerial('  5cd0442wcp  ')).toBe('5CD0442WCP');
  });

  it('detects duplicate serial case-insensitively and ignores current record on edit', () => {
    expect(findDuplicateSerial(rows, (r) => r.serial, ' 5cd0442wcp ')?.id).toBe('1');
    expect(findDuplicateSerial(rows, (r) => r.serial, '5CD0442WCP', '1')).toBeNull();
    expect(findDuplicateSerial(rows, (r) => r.serial, '5CD0442WCP', '2')?.id).toBe('1');
    expect(findDuplicateSerial(rows, (r) => r.serial, 'NEW-SERIAL')).toBeNull();
    expect(findDuplicateSerial(rows, (r) => r.serial, '   ')).toBeNull();
  });

  it('identifies Postgres unique constraint violations (23505)', () => {
    expect(isUniqueViolationError({ code: '23505', message: 'duplicate key' })).toBe(true);
    expect(
      isUniqueViolationError({ message: 'duplicate key value violates unique constraint' })
    ).toBe(true);
    expect(isUniqueViolationError({ code: '42501', message: 'permission denied' })).toBe(false);
  });
});
