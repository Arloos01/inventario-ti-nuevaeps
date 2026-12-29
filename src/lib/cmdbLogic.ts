import ExcelJS from 'exceljs';
import type {
  CmdbActivo,
  CmdbActivoInput,
  CmdbDiffItem,
  CmdbValidationResult,
  Equipo,
  EquipoInput,
} from '../types/inventory';
import { normalizeSerial } from './inventoryLogic';

const CRITICAL_CMDB_ESTADOS = new Set([
  'SINIESTRO DE HURTO',
  'BODEGA - AVERIA',
  'BODEGA - OBSOLETO',
]);

export function normalizeComparableName(value: string | null | undefined): string {
  if (!value) return '';
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isBlankOrPlaceholder(value: string | null | undefined): boolean {
  if (!value) return true;
  const norm = value.trim().toUpperCase();
  return norm === '' || norm === 'N/A' || norm === 'NA' || norm === '-' || norm === 'SOLO ESCRITORIO';
}

export function findCmdbForEquipo(
  equipo: Pick<Equipo, 'serial_cpu' | 'serial_monitor'>,
  bySerial: Map<string, CmdbActivo>,
  byMonitor: Map<string, CmdbActivo>
): { cmdb: CmdbActivo | null; matchedBy: 'serial_cpu' | 'serial_monitor' | null } {
  const normCpu = normalizeSerial(equipo.serial_cpu);
  if (normCpu) {
    const match = bySerial.get(normCpu);
    if (match) return { cmdb: match, matchedBy: 'serial_cpu' };
  }
  const normMon = normalizeSerial(equipo.serial_monitor);
  if (normMon && !isBlankOrPlaceholder(normMon)) {
    const match = byMonitor.get(normMon);
    if (match) return { cmdb: match, matchedBy: 'serial_monitor' };
  }
  return { cmdb: null, matchedBy: null };
}

export function validateEquipoAgainstCmdb(
  equipo: Pick<
    Equipo,
    'serial_cpu' | 'serial_monitor' | 'responsable_actual' | 'estado' | 'es_averia' | 'agrupacion'
  >,
  cmdb: CmdbActivo | null,
  matchedBy: 'serial_cpu' | 'serial_monitor' | null
): CmdbValidationResult {
  const normCpu = normalizeSerial(equipo.serial_cpu);
  const normMon = normalizeSerial(equipo.serial_monitor);

  if (!normCpu && (!normMon || isBlankOrPlaceholder(normMon))) {
    return { status: 'no_serial', matchedBy: null, cmdb: null, diffs: [] };
  }

  if (!cmdb) {
    return { status: 'not_found', matchedBy: null, cmdb: null, diffs: [] };
  }

  const diffs: CmdbDiffItem[] = [];

  // 1. Critical CMDB status alerts (e.g., SINIESTRO DE HURTO or BODEGA - AVERIA on an active non-averia PC)
  const cmdbEstado = (cmdb.estado ?? '').trim().toUpperCase();
  if (cmdbEstado === 'SINIESTRO DE HURTO') {
    diffs.push({
      field: 'estado_cmdb',
      label: 'Estado en CMDB',
      localValue: equipo.estado,
      cmdbValue: cmdb.estado,
      severity: 'critical',
    });
  } else if (
    CRITICAL_CMDB_ESTADOS.has(cmdbEstado) &&
    !equipo.es_averia &&
    equipo.estado !== 'averiado' &&
    equipo.estado !== 'bodega' &&
    equipo.estado !== 'baja'
  ) {
    diffs.push({
      field: 'estado_cmdb',
      label: 'Estado en CMDB',
      localValue: equipo.estado,
      cmdbValue: cmdb.estado,
      severity: 'critical',
    });
  }

  // 2. Compare Responsable (case & accent insensitive)
  const localResp = normalizeComparableName(equipo.responsable_actual);
  const cmdbResp = normalizeComparableName(cmdb.responsable);
  if (localResp && cmdbResp && localResp !== cmdbResp) {
    diffs.push({
      field: 'responsable',
      label: 'Responsable',
      localValue: equipo.responsable_actual,
      cmdbValue: cmdb.responsable,
      severity: 'warning',
    });
  } else if (!localResp && cmdbResp && equipo.estado !== 'bodega' && equipo.estado !== 'baja') {
    diffs.push({
      field: 'responsable',
      label: 'Responsable',
      localValue: 'Sin asignar',
      cmdbValue: cmdb.responsable,
      severity: 'warning',
    });
  }

  // 3. Compare Monitor serial when both have real monitor serials (or CMDB has one and local has a different one)
  const localMonClean = !isBlankOrPlaceholder(normMon) ? normMon : null;
  const cmdbMonClean = !isBlankOrPlaceholder(normalizeSerial(cmdb.monitor))
    ? normalizeSerial(cmdb.monitor)
    : null;
  if (localMonClean && cmdbMonClean && localMonClean !== cmdbMonClean) {
    diffs.push({
      field: 'monitor',
      label: 'Monitor',
      localValue: localMonClean,
      cmdbValue: cmdbMonClean,
      severity: 'warning',
    });
  }

  const hasCritical = diffs.some((d) => d.severity === 'critical');
  const status = hasCritical ? 'alert' : diffs.length > 0 ? 'mismatch' : 'match';

  return { status, matchedBy, cmdb, diffs };
}

export function buildCmdbSyncPatch(
  equipo: Pick<Equipo, 'modelo' | 'serial_monitor' | 'responsable_cmdb'>,
  cmdb: CmdbActivo
): Partial<EquipoInput> {
  const patch: Partial<EquipoInput> = {};

  if (cmdb.responsable) {
    patch.responsable_cmdb = cmdb.responsable;
  }

  if (cmdb.monitor && !isBlankOrPlaceholder(cmdb.monitor)) {
    patch.serial_monitor = normalizeSerial(cmdb.monitor);
  }

  if (!equipo.modelo && (cmdb.marca || cmdb.modelo)) {
    const fullModel = [cmdb.marca, cmdb.modelo].filter(Boolean).join(' ').trim();
    if (fullModel) patch.modelo = fullModel;
  }

  return patch;
}

function cleanExcelCell(raw: unknown): string | null {
  if (raw === null || raw === undefined) return null;
  let val: unknown = raw;
  if (typeof val === 'object' && val !== null) {
    const obj = val as Record<string, unknown>;
    if ('result' in obj && obj.result !== undefined) {
      val = obj.result;
    } else if ('text' in obj && typeof obj.text === 'string') {
      val = obj.text;
    } else if ('richText' in obj && Array.isArray(obj.richText)) {
      val = (obj.richText as Array<{ text?: string }>).map((r) => r.text ?? '').join('');
    } else if (val instanceof Date) {
      return Number.isNaN(val.getTime()) ? null : val.toISOString();
    } else {
      val = String(val);
    }
  }
  if (val === null || val === undefined) return null;
  const s = String(val).trim();
  if (!s || s === 'N/A' || s === 'NA' || s === '-') return null;
  return s;
}

function parseExcelDateValue(raw: unknown): string | null {
  if (raw === null || raw === undefined) return null;
  let val: unknown = raw;
  if (typeof val === 'object' && val !== null && !(val instanceof Date)) {
    const obj = val as Record<string, unknown>;
    if ('result' in obj) val = obj.result;
    else if ('text' in obj) val = obj.text;
  }
  if (val instanceof Date) {
    return Number.isNaN(val.getTime()) ? null : val.toISOString();
  }
  if (typeof val === 'number' && val > 20000 && val < 80000) {
    return new Date(Math.round((val - 25569) * 86400 * 1000)).toISOString();
  }
  const s = cleanExcelCell(val);
  if (!s) return null;
  const num = Number(s);
  if (!Number.isNaN(num) && num > 20000 && num < 80000) {
    return new Date(Math.round((num - 25569) * 86400 * 1000)).toISOString();
  }
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function normalizeHeaderKey(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

export interface ParsedCmdbWorkbook {
  sheetName: string;
  rows: CmdbActivoInput[];
  duplicatesSkipped: number;
}

export async function parseCmdbWorkbook(buffer: ArrayBuffer): Promise<ParsedCmdbWorkbook> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer);

  // Pick worksheet matching "cmdb" or with Serial + Responsable + Nombre_PC headers
  let ws = wb.worksheets.find((s) => s.name.toLowerCase().includes('cmdb'));
  if (!ws) {
    ws = wb.worksheets.find((s) => {
      const h = new Set<string>();
      s.getRow(1).eachCell((cell) => {
        const text = cleanExcelCell(cell.value);
        if (text) h.add(normalizeHeaderKey(text));
      });
      return h.has('serial') && (h.has('nombre_pc') || h.has('contrato') || h.has('cedula'));
    });
  }

  if (!ws) {
    throw new Error(
      'No se encontró una hoja CMDB válida (se esperaba una hoja con nombre CMDB o columnas Serial, Nombre_PC, Contrato, Responsable).'
    );
  }

  // Build header -> FIRST column index map (preserves first "Serial" when duplicated at col I)
  const colMap = new Map<string, number>();
  ws.getRow(1).eachCell((cell, colNumber) => {
    const raw = cleanExcelCell(cell.value);
    if (!raw) return;
    const key = normalizeHeaderKey(raw);
    if (!colMap.has(key)) {
      colMap.set(key, colNumber);
    }
  });

  const getCol = (row: ExcelJS.Row, ...keys: string[]): unknown => {
    for (const key of keys) {
      const idx = colMap.get(key);
      if (idx !== undefined) return row.getCell(idx).value;
    }
    return null;
  };

  const rows: CmdbActivoInput[] = [];
  const seen = new Set<string>();
  let duplicatesSkipped = 0;

  ws.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    const rawSerial = cleanExcelCell(getCol(row, 'serial', 'serial_cpu'));
    if (!rawSerial) return;
    const serial = rawSerial.toUpperCase();
    if (seen.has(serial)) {
      duplicatesSkipped += 1;
      return;
    }
    seen.add(serial);

    const monitorRaw = cleanExcelCell(getCol(row, 'monitor', 'serial_monitor'));

    rows.push({
      serial,
      cmdb_id: cleanExcelCell(getCol(row, 'id', 'cmdb_id')),
      categoria: cleanExcelCell(getCol(row, 'categoria')),
      marca: cleanExcelCell(getCol(row, 'marca')),
      modelo: cleanExcelCell(getCol(row, 'modelo')),
      nombre_ci: normalizeSerial(cleanExcelCell(getCol(row, 'nombre_de_ci', 'nombre_ci'))),
      monitor: monitorRaw ? normalizeSerial(monitorRaw) : null,
      nombre_pc: normalizeSerial(cleanExcelCell(getCol(row, 'nombre_pc'))),
      contrato: cleanExcelCell(getCol(row, 'contrato')),
      estado: cleanExcelCell(getCol(row, 'estado')),
      cedula: cleanExcelCell(getCol(row, 'cedula')),
      responsable: cleanExcelCell(getCol(row, 'responsable')),
      cargo: cleanExcelCell(getCol(row, 'cargo')),
      ciudad: cleanExcelCell(getCol(row, 'ciudad')),
      agrupacion: cleanExcelCell(getCol(row, 'agrupacion')),
      direccion: cleanExcelCell(getCol(row, 'direccion')),
      piso: cleanExcelCell(getCol(row, 'piso')),
      perfil_ci: cleanExcelCell(getCol(row, 'perfil_ci')),
      mac: normalizeSerial(cleanExcelCell(getCol(row, 'mac'))),
      version_so: cleanExcelCell(getCol(row, 'version_so')),
      arquitectura: cleanExcelCell(getCol(row, 'arquitectura')),
      procesador: cleanExcelCell(getCol(row, 'procesador')),
      ram: cleanExcelCell(getCol(row, 'ram')),
      disco_duro: cleanExcelCell(getCol(row, 'disco_duro')),
      version_office: cleanExcelCell(getCol(row, 'version_office')),
      departamento: cleanExcelCell(getCol(row, 'departamento')),
      regional: cleanExcelCell(getCol(row, 'regional')),
      sede: cleanExcelCell(getCol(row, 'sede')),
      vicepresidencia: cleanExcelCell(getCol(row, 'vicepresidencia')),
      gerencia: cleanExcelCell(getCol(row, 'gerencia')),
      correo: cleanExcelCell(getCol(row, 'correo')),
      regimen: cleanExcelCell(getCol(row, 'regimen')),
      ultima_modificacion: parseExcelDateValue(getCol(row, 'ultima_modificacion')),
      estado_general: cleanExcelCell(getCol(row, 'estado_general')),
    });
  });

  return { sheetName: ws.name, rows, duplicatesSkipped };
}
