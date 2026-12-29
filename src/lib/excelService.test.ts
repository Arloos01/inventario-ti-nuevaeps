import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import type { Equipo, Impresora, TelefonoFijo } from '../types/inventory';
import { buildExportWorkbookBuffer, parseImportWorkbook } from './excelService';

function makeEquipo(overrides: Partial<Equipo> = {}): Equipo {
  return {
    id: overrides.id ?? '11111111-1111-1111-1111-111111111111',
    sede: overrides.sede ?? 'edificio_administrativo',
    agrupacion: overrides.agrupacion ?? 'BARRANQUILLA REGIONAL',
    piso: overrides.piso ?? '1',
    tipo: overrides.tipo ?? 'Escritorio',
    modelo: overrides.modelo ?? 'ELITEDESK 705 G4',
    serial_cpu: overrides.serial_cpu ?? 'MXL00126JZ',
    serial_monitor: overrides.serial_monitor ?? '3CQ9362T4G',
    serial_cargador: overrides.serial_cargador ?? null,
    estado: overrides.estado ?? 'ok',
    responsable_actual: overrides.responsable_actual ?? 'Shirley Sandoval',
    responsable_cmdb: overrides.responsable_cmdb ?? null,
    otro_responsable: overrides.otro_responsable ?? null,
    observacion: overrides.observacion ?? 'OK',
    en_bodega: overrides.en_bodega ?? false,
    es_averia: overrides.es_averia ?? false,
    inconsistencia_cargador: overrides.inconsistencia_cargador ?? null,
    serial_mouse: overrides.serial_mouse ?? null,
    inconsistencia_mouse: overrides.inconsistencia_mouse ?? null,
    bolso: overrides.bolso ?? null,
    estado_averia: overrides.estado_averia ?? null,
    origen_excel: null,
    created_at: '2026-12-28T00:00:00Z',
    updated_at: '2026-12-28T00:00:00Z',
    updated_by: null,
    updated_by_email: null,
  };
}

const sampleImpresora: Impresora = {
  id: '22222222-2222-2222-2222-222222222222',
  serial: 'BRCST4T040',
  marca_modelo: 'HP LaserJet E50145',
  codigo_referencia: '1PU51A',
  ip: '172.16.30.88',
  piso: '5',
  ubicacion_nota: null,
  estado: 'activa',
  created_at: '2026-12-28T00:00:00Z',
  updated_at: '2026-12-28T00:00:00Z',
  updated_by: null,
  updated_by_email: null,
};

const sampleTelefono: TelefonoFijo = {
  id: '33333333-3333-3333-3333-333333333333',
  modelo: '2905',
  cantidad: 23,
  ubicacion: 'BARRANQUILLA REGIONAL',
  observacion: null,
  created_at: '2026-12-28T00:00:00Z',
  updated_at: '2026-12-28T00:00:00Z',
  updated_by: null,
  updated_by_email: null,
};

describe('excelService export & import', () => {
  it('exports a 5-sheet styled workbook with status fills and includes building averias in both Edificio and Averias sheets', async () => {
    const eqOk = makeEquipo({ id: 'eq-ok', serial_cpu: 'MXL111', estado: 'ok' });
    const eqAveriaEdificio = makeEquipo({
      id: 'eq-av',
      sede: 'edificio_administrativo',
      serial_cpu: 'MXL8232Q70',
      estado: 'averiado',
      es_averia: true,
      estado_averia: 'en_bodega',
      responsable_cmdb: 'Luis Escorcia',
    });
    const eqMuni = makeEquipo({
      id: 'eq-muni',
      sede: 'municipios_atlantico',
      agrupacion: 'SOLEDAD',
      piso: null,
      serial_cpu: '8CC1474SZW',
      estado: 'cambio_responsable',
    });

    const buffer = await buildExportWorkbookBuffer({
      mode: 'full',
      equipos: [eqOk, eqAveriaEdificio, eqMuni],
      impresoras: [sampleImpresora],
      telefonos: [sampleTelefono],
    });

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer);

    expect(wb.worksheets.map((w) => w.name)).toEqual([
      'Edificio Administrativo',
      'Municipios Atlantico',
      'inventario de aberia dañado',
      'Impresoras',
      'TELEFONO FIJOS',
    ]);

    const edificioSheet = wb.getWorksheet('Edificio Administrativo')!;
    // Header + 2 edificio rows
    expect(edificioSheet.rowCount).toBe(3);

    // Status cell in row 2 (OK) has green fill
    const okFill = edificioSheet.getRow(2).getCell(9).fill as ExcelJS.FillPattern;
    expect(okFill?.fgColor?.argb).toBe('FFDCFCE7');

    // Averia sheet includes eqAveriaEdificio even though its sede is edificio_administrativo
    const averiaSheet = wb.getWorksheet('inventario de aberia dañado')!;
    expect(averiaSheet.rowCount).toBe(2);
    expect(averiaSheet.getRow(2).getCell(3).value).toBe('MXL8232Q70');
  });

  it('parses uploaded workbook with partial merge (blank cells never overwrite), ID matching, unique serial matching, and ambiguous duplicate detection', async () => {
    const existingEquipos: Equipo[] = [
      makeEquipo({
        id: 'id-existing-1',
        serial_cpu: 'MXLUNIQUE1',
        serial_monitor: 'MONKEEP1',
        observacion: 'Conservar esto',
        piso: '2',
      }),
      makeEquipo({
        id: 'id-dup-1',
        serial_cpu: 'MXL00126LM',
        responsable_actual: 'Luis Joaquin Galvis',
      }),
      makeEquipo({
        id: 'id-dup-2',
        serial_cpu: 'MXL00126LM',
        responsable_actual: 'Luis Galvis',
      }),
    ];

    const wb = new ExcelJS.Workbook();
    const sheet = wb.addWorksheet('Edificio Administrativo');
    sheet.addRow([
      'Tipo',
      'Modelo',
      'Serial Cpu',
      'Serial monitor',
      'Cargador',
      'Nombre',
      'Agrupacion',
      'Piso',
      'Estado',
      'Observacion',
      'CMDB',
      'ID',
    ]);
    // 1. Update by unique serial with blank Observacion & blank Serial monitor -> partial merge must omit blanks!
    sheet.addRow([
      'Escritorio',
      'ELITEDESK 705 G4',
      'mxlunique1',
      '',
      '',
      'Nuevo Responsable',
      'BARRANQUILLA REGIONAL',
      '4',
      'ok',
      '',
      '',
      '',
    ]);
    // 2. Ambiguous duplicate serial in DB -> must be flagged ambiguous!
    sheet.addRow([
      'Escritorio',
      'ELITEDESK 705 G4',
      'MXL00126LM',
      '3CQ9362TDZ',
      '',
      'Luis Actualizado',
      'BARRANQUILLA REGIONAL',
      '3',
      'ok',
      'OK',
      '',
      '',
    ]);
    // 3. Brand new equipment -> create
    sheet.addRow([
      'Portatil',
      'PROBOOK 445 G10',
      '5CDNEW9999',
      'N/A',
      'WHHNEW01',
      'Ana Nueva',
      'BARRANQUILLA REGIONAL',
      '1',
      'ok',
      'Equipo nuevo',
      '',
      '',
    ]);

    const buffer = (await wb.xlsx.writeBuffer()) as ArrayBuffer;
    const preview = await parseImportWorkbook(buffer, {
      equipos: existingEquipos,
      impresoras: [sampleImpresora],
      telefonos: [sampleTelefono],
    });

    expect(preview.equipos).toHaveLength(3);

    const updateRow = preview.equipos[0];
    expect(updateRow.action).toBe('update');
    expect(updateRow.matchedId).toBe('id-existing-1');
    expect(updateRow.payload.responsable_actual).toBe('Nuevo Responsable');
    expect(updateRow.payload.piso).toBe('4');
    // Partial merge: blank cells in Excel must NOT appear in update payload
    expect('observacion' in updateRow.payload).toBe(false);
    expect('serial_monitor' in updateRow.payload).toBe(false);

    const ambiguousRow = preview.equipos[1];
    expect(ambiguousRow.action).toBe('ambiguous');
    expect(ambiguousRow.ambiguousIds).toEqual(['id-dup-1', 'id-dup-2']);

    const createRow = preview.equipos[2];
    expect(createRow.action).toBe('create');
    expect(createRow.payload.serial_cpu).toBe('5CDNEW9999');
    expect(createRow.payload.tipo).toBe('Portatil');
  });

  it('does not infer destructive baja state from free-text observacion, preserves sede/tipo for ambiguous create, and preserves partial merge on Averias sheet', async () => {
    const existingEquipos: Equipo[] = [
      makeEquipo({
        id: 'av-1',
        sede: 'edificio_administrativo',
        serial_cpu: 'MXLAV1',
        estado: 'averiado',
        es_averia: true,
        estado_averia: 'en_bodega',
      }),
      makeEquipo({ id: 'muni-dup-1', sede: 'municipios_atlantico', serial_cpu: 'DUPMUNI1' }),
      makeEquipo({ id: 'muni-dup-2', sede: 'municipios_atlantico', serial_cpu: 'DUPMUNI1' }),
    ];

    const wb = new ExcelJS.Workbook();
    // 1. Edificio row with blank Estado and observacion mentioning "baja" -> must NOT become 'baja'
    const ed = wb.addWorksheet('Edificio Administrativo');
    ed.addRow(['Tipo', 'Modelo', 'Serial Cpu', 'Nombre', 'Estado', 'Observacion']);
    ed.addRow(['Portatil', 'PROBOOK 445 G7', '5CDSAFE01', 'Ana', '', 'Se dio de baja el mouse']);

    // 2. Municipios ambiguous row must retain defaultSede & inferred tipo for "create" fallback
    const mu = wb.addWorksheet('Municipios Atlantico');
    mu.addRow(['Modelo', 'Serial Cpu', 'Nombre', 'Agrupacion']);
    mu.addRow(['PROBOOK 445 G7', 'DUPMUNI1', 'Pedro', 'SOLEDAD']);

    // 3. Averias sheet partial update with blank ESTADO AVERIA must NOT overwrite 'en_bodega' with 'reportado'
    const av = wb.addWorksheet('inventario de aberia dañado');
    av.addRow(['#', 'Nombre En CMDB', 'SERIAL PC', 'MODELO', 'BOLSO', 'ESTADO AVERIA']);
    av.addRow([1, 'Luis', 'MXLAV1', 'ELITEDESK 705 G3', 'HP', '']);

    // 4. Impresora row without serial must be skipped
    const imp = wb.addWorksheet('Impresoras');
    imp.addRow(['Serial', 'Marca / Modelo', 'IP']);
    imp.addRow(['', 'HP Sin Serial', '172.16.30.99']);

    const buf = (await wb.xlsx.writeBuffer()) as ArrayBuffer;
    const preview = await parseImportWorkbook(buf, {
      equipos: existingEquipos,
      impresoras: [sampleImpresora],
      telefonos: [sampleTelefono],
    });

    const safeRow = preview.equipos.find((r) => r.payload.serial_cpu === '5CDSAFE01')!;
    expect(safeRow.payload.estado).toBe('pendiente');

    const ambMuni = preview.equipos.find((r) => r.payload.serial_cpu === 'DUPMUNI1')!;
    expect(ambMuni.action).toBe('ambiguous');
    expect(ambMuni.defaultSede).toBe('municipios_atlantico');
    expect(ambMuni.inferredTipo).toBe('Portatil');

    const avUpdate = preview.equipos.find((r) => r.payload.serial_cpu === 'MXLAV1')!;
    expect(avUpdate.action).toBe('update');
    expect('estado_averia' in avUpdate.payload).toBe(false);
    expect(avUpdate.payload.bolso).toBe('HP');

    expect(preview.impresoras).toHaveLength(0);
  });
});
