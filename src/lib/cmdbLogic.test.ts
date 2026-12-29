import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import type { CmdbActivo, Equipo } from '../types/inventory';
import {
  buildCmdbSyncPatch,
  findCmdbForEquipo,
  normalizeComparableName,
  parseCmdbWorkbook,
  validateEquipoAgainstCmdb,
} from './cmdbLogic';

function makeEquipo(overrides: Partial<Equipo> = {}): Equipo {
  return {
    id: 'eq-1',
    sede: 'edificio_administrativo',
    agrupacion: 'BARRANQUILLA REGIONAL',
    piso: '1',
    tipo: 'Escritorio',
    modelo: 'HP ProDesk 400 G6 DM',
    serial_cpu: '8CC1474SQR',
    serial_monitor: '3CQ20701HY',
    serial_cargador: null,
    estado: 'ok',
    responsable_actual: 'Ivan Cristino Pacheco Pertuz',
    responsable_cmdb: null,
    otro_responsable: null,
    observacion: null,
    en_bodega: false,
    es_averia: false,
    inconsistencia_cargador: null,
    serial_mouse: null,
    inconsistencia_mouse: null,
    bolso: null,
    estado_averia: null,
    origen_excel: null,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    updated_by: null,
    updated_by_email: null,
    ...overrides,
  };
}

function makeCmdb(overrides: Partial<CmdbActivo> = {}): CmdbActivo {
  return {
    id: 'cmdb-1',
    serial: '8CC1474SQR',
    cmdb_id: '15000',
    categoria: 'PC Escritorio',
    marca: 'HP',
    modelo: 'ProDesk 400 G6 DM',
    nombre_ci: '8CC1474SQR',
    monitor: '3CQ20701HY',
    nombre_pc: 'WSBAQ001',
    contrato: 'RENTING 2025',
    estado: 'PRODUCCION',
    cedula: '72123456',
    responsable: 'IVÁN CRISTINO PACHECO PERTUZ',
    cargo: 'ANALISTA',
    ciudad: 'BARRANQUILLA',
    agrupacion: 'BARRANQUILLA REGIONAL',
    direccion: 'CL 72',
    piso: 'PISO 1',
    perfil_ci: 'ANALISTA',
    mac: 'AA-BB-CC-DD-EE-FF',
    version_so: 'WINDOWS 11 PRO',
    arquitectura: '64 BITS',
    procesador: 'INTEL CORE I5',
    ram: '16 GB',
    disco_duro: '512 SSD',
    version_office: 'OFFICE 365',
    departamento: 'ATLANTICO',
    regional: 'REGIONAL NORTE',
    sede: 'BARRANQUILLA REGIONAL',
    vicepresidencia: 'OPERACIONES',
    gerencia: 'GERENCIA NORTE',
    correo: 'ivan.pacheco@nuevaeps.com.co',
    regimen: 'CONTRIBUTIVO',
    ultima_modificacion: '2025-06-11T08:53:23.000Z',
    estado_general: 'ACTIVO',
    updated_at: '2026-01-01T00:00:00Z',
    updated_by: null,
    updated_by_email: null,
    ...overrides,
  };
}

describe('cmdbLogic', () => {
  it('normalizes accents, casing, and extra whitespace when comparing names', () => {
    expect(normalizeComparableName('  Iván   Cristino  Pacheco Pertuz ')).toBe(
      normalizeComparableName('IVAN CRISTINO PACHECO PERTUZ')
    );
  });

  it('reports exact match when serial, owner (accent-insensitive), monitor, and PRODUCCION status align', () => {
    const eq = makeEquipo();
    const cmdb = makeCmdb();
    const res = validateEquipoAgainstCmdb(eq, cmdb, 'serial_cpu');
    expect(res.status).toBe('match');
    expect(res.diffs).toHaveLength(0);
  });

  it('detects owner and monitor discrepancies as mismatch', () => {
    const eq = makeEquipo({
      responsable_actual: 'Carlos Barros',
      serial_monitor: '3CQ9999999',
    });
    const cmdb = makeCmdb({
      responsable: 'IVAN CRISTINO PACHECO PERTUZ',
      monitor: '3CQ20701HY',
    });
    const res = validateEquipoAgainstCmdb(eq, cmdb, 'serial_cpu');
    expect(res.status).toBe('mismatch');
    expect(res.diffs.map((d) => d.field)).toEqual(['responsable', 'monitor']);
  });

  it('flags critical alert when CMDB status is SINIESTRO DE HURTO or BODEGA - AVERIA on an active ok PC', () => {
    const eq = makeEquipo({ estado: 'ok' });
    const cmdb = makeCmdb({ estado: 'SINIESTRO DE HURTO' });
    const res = validateEquipoAgainstCmdb(eq, cmdb, 'serial_cpu');
    expect(res.status).toBe('alert');
    expect(res.diffs.some((d) => d.field === 'estado_cmdb' && d.severity === 'critical')).toBe(true);
  });

  it('matches by serial_monitor fallback when serial_cpu is absent or unmatched', () => {
    const eq = makeEquipo({ serial_cpu: null, serial_monitor: '3CQ20701HY' });
    const bySerial = new Map<string, CmdbActivo>();
    const byMonitor = new Map<string, CmdbActivo>([['3CQ20701HY', makeCmdb()]]);
    const found = findCmdbForEquipo(eq, bySerial, byMonitor);
    expect(found.matchedBy).toBe('serial_monitor');
    expect(found.cmdb?.serial).toBe('8CC1474SQR');
  });

  it('builds a non-destructive sync patch from CMDB', () => {
    const eq = makeEquipo({
      modelo: null,
      serial_monitor: null,
      responsable_cmdb: null,
    });
    const cmdb = makeCmdb({
      marca: 'HP',
      modelo: 'ProDesk 400 G6 DM',
      monitor: '3CQ20701HY',
      responsable: 'IVAN PACHECO',
    });
    const patch = buildCmdbSyncPatch(eq, cmdb);
    expect(patch.responsable_cmdb).toBe('IVAN PACHECO');
    expect(patch.serial_monitor).toBe('3CQ20701HY');
    expect(patch.modelo).toBe('HP ProDesk 400 G6 DM');
  });

  it('parses a CMDB Excel sheet handling duplicate Serial columns, Excel dates, and N/A values', async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('CMDB Sql - Reporte de inventari');
    ws.addRow([
      'Serial',
      'ID',
      'Categoria',
      'Marca',
      'Modelo',
      'Nombre_de_CI',
      'MONITOR',
      'Nombre_PC',
      'Serial',
      'CONTRATO',
      'Estado',
      'CEDULA',
      'Responsable',
      'Cargo',
      'CIUDAD',
      'Agrupacion',
      'DIRECCION',
      'PISO',
      'Perfil_CI',
      'MAC',
      'VERSION_SO',
      'ARQUITECTURA',
      'PROCESADOR',
      'RAM',
      'DISCO_DURO',
      'VERSION_OFFICE',
      'DEPARTAMENTO',
      'REGIONAL',
      'SEDE',
      'VICEPRESIDENCIA',
      'GERENCIA',
      'CORREO',
      'REGIMEN',
      'ULTIMA_MODIFICACION',
      'ESTADO_GENERAL',
    ]);
    ws.addRow([
      ' 102sn71736 ',
      11352,
      'Laptop',
      'COMPUMAX',
      '2054-900-0021',
      '102SN71736',
      'N/A',
      'NBBOGS01SAL122A',
      '102SN71736',
      'SELCOMP 23685',
      'PRODUCCION',
      '1136887043',
      'Karina Cordoba Rincon',
      'PROFESIONAL I',
      'BOGOTÁ',
      'SAN CAYETANO',
      'CRA 85K',
      'PISO 4',
      'PROFESIONAL I',
      '84-47-09-4E-04-18',
      'WINDOWS 11 PRO',
      '64 BITS',
      'AMD RYZEN 5 PRO',
      '16 GB',
      '512 SSD',
      'OFFICE 365',
      'SAN CAYETANO',
      'DIRECCIÓN NACIONAL',
      'SAN CAYETANO',
      'VP SALUD',
      'GERENCIA',
      'karina@nuevaeps.com.co',
      'CONTRIBUTIVO',
      45819.3704044329,
      'ACTIVO',
    ]);
    // Duplicate serial row should be deduplicated
    ws.addRow(['102SN71736', 11352, 'Laptop']);

    const buf = (await wb.xlsx.writeBuffer()) as ArrayBuffer;
    const parsed = await parseCmdbWorkbook(buf);
    expect(parsed.sheetName).toBe('CMDB Sql - Reporte de inventari');
    expect(parsed.rows).toHaveLength(1);
    expect(parsed.duplicatesSkipped).toBe(1);
    expect(parsed.rows[0].serial).toBe('102SN71736');
    expect(parsed.rows[0].monitor).toBeNull();
    expect(parsed.rows[0].contrato).toBe('SELCOMP 23685');
    expect(parsed.rows[0].ultima_modificacion).toMatch(/^2025-06-11T/);
  });
});
