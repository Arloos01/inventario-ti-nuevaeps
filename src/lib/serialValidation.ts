export function normalizeSerial(value: string): string {
  return value.trim().toUpperCase();
}

export function findDuplicateSerial<T extends { id: string }>(
  items: T[],
  getSerial: (item: T) => string,
  candidate: string,
  excludeId?: string | null
): T | null {
  const norm = normalizeSerial(candidate);
  if (!norm) return null;
  return (
    items.find((item) => item.id !== excludeId && normalizeSerial(getSerial(item)) === norm) ??
    null
  );
}

export function isUniqueViolationError(
  error: { code?: string; message?: string } | null | undefined
): boolean {
  if (!error) return false;
  return error.code === '23505' || /duplicate key|unique constraint/i.test(error.message ?? '');
}
