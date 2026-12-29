import ExcelJS from 'exceljs';
import type {
  Equipo,
  EquipoInput,
  EstadoAveria,
  EstadoEquipo,
  EstadoImpresora,
  Impresora,
  ImpresoraInput,
  SedeEquipo,
  TelefonoFijo,
  TelefonoFijoInput,
  TipoEquipo,
} from '../types/inventory';
import {
  ESTADO_AVERIA_LABELS,
  ESTADO_LABELS,
  inferTipoEquipo,
  normalizeSerial,
  normalizeText,
} from './inventoryLogic';

export interface ExportPayload {
  mode: 'full' | 'filtered';
  filteredTitle?: string;
  equipos: Equipo[];
  impresoras: Impresora[];
  telefonos: TelefonoFijo[];
}

export interface ExistingData {
  equipos: Equipo[];
  impresoras: Impresora[];
  telefonos: TelefonoFijo[];
}

export type ImportRowAction = 'create' | 'update' | 'ambiguous' | 'skip';

export interface ImportEquipoRow {
  rowNumber: number;
  sheetName: string;
  action: ImportRowAction;
  matchedId?: string;
  ambiguousIds?: string[];
  defaultSede: SedeEquipo;
  inferredTipo: TipoEquipo;
  summary: string;
  payload: Partial<EquipoInput>;
}

export interface ImportImpresoraRow {
  rowNumber: number;
  sheetName: string;
  action: ImportRowAction;
  matchedId?: string;
  summary: string;
  payload: Partial<ImpresoraInput>;
}

export interface ImportTelefonoRow {
  rowNumber: number;
  sheetName: string;
  action: ImportRowAction;
  matchedId?: string;
  summary: string;
  payload: Partial<TelefonoFijoInput>;
}

export interface ImportPreview {
  equipos: ImportEquipoRow[];
  impresoras: ImportImpresoraRow[];
  telefonos: ImportTelefonoRow[];
}

const STATUS_FILL_ARGB: Record<EstadoEquipo, string> = {
  ok: 'FFDCFCE7',
  pendiente_cmdb: 'FFFEF9C3',
  cambio_responsable: 'FFFEF9C3',
  bodega: 'FFDBEAFE',
  prestamo: 'FFDBEAFE',
  averiado: 'FFFEE2E2',
  baja: 'FFFEE2E2',
  sin_equipo: 'FFF1F5F9',
  pendiente: 'FFF8FAFC',
};

function styleHeaderRow(row: ExcelJS.Row): void {
  row.height = 24;
  row.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF0F172A' },
    };
    cell.alignment = { vertical: 'middle', horizontal: 'left' };
  });
}

function applyEstadoFill(cell: ExcelJS.Cell, estado: EstadoEquipo): void {
  cell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: STATUS_FILL_ARGB[estado] ?? 'FFF8FAFC' },
  };
  cell.font = { bold: true, size: 10 };
}

function addEdificioSheet(wb: ExcelJS.Workbook, rows: Equipo[], title = 'Edificio Administrativo'): void {
  const ws = wb.addWorksheet(title);
  ws.columns = [
    { header: 'Tipo', key: 'tipo', width: 13 },
    { header: 'Modelo', key: 'modelo', width: 22 },
    { header: 'Serial Cpu', key: 'serial_cpu', width: 16 },
    { header: 'Serial monitor', key: 'serial_monitor', width: 16 },
    { header: 'Cargador', key: 'serial_cargador', width: 18 },
    { header: 'Nombre', key: 'responsable_actual', width: 32 },
    { header: 'Agrupacion', key: 'agrupacion', width: 24 },
    { header: 'Piso', key: 'piso', width: 10 },
    { header: 'Estado', key: 'estado', width: 20 },
    { header: 'Observacion', key: 'observacion', width: 38 },
    { header: 'CMDB', key: 'responsable_cmdb', width: 32 },
    { header: 'ID', key: 'id', width: 38 },
  ];
  styleHeaderRow(ws.getRow(1));

  for (const eq of rows) {
    const r = ws.addRow({
      tipo: eq.tipo,
      modelo: eq.modelo ?? '',
      serial_cpu: eq.serial_cpu ?? 'N/A',
      serial_monitor: eq.serial_monitor ?? 'N/A',
      serial_cargador: eq.serial_cargador ?? 'N/A',
      responsable_actual: eq.responsable_actual ?? '',
      agrupacion: eq.agrupacion,
      piso: eq.piso ?? '',
      estado: ESTADO_LABELS[eq.estado] ?? eq.estado,
      observacion: eq.observacion ?? '',
      responsable_cmdb: eq.responsable_cmdb ?? '',
      id: eq.id,
    });
    applyEstadoFill(r.getCell(9), eq.estado);
  }
  ws.autoFilter = { from: 'A1', to: 'L1' };
}

function addMunicipiosSheet(wb: ExcelJS.Workbook, rows: Equipo[]): void {
  const ws = wb.addWorksheet('Municipios Atlantico');
  ws.columns = [
    { header: 'Tipo', key: 'tipo', width: 13 },
    { header: 'Modelo', key: 'modelo', width: 22 },
    { header: 'Serial Cpu', key: 'serial_cpu', width: 16 },
    { header: 'Serial monitor', key: 'serial_monitor', width: 16 },
    { header: 'Nombre', key: 'responsable_actual', width: 34 },
    { header: 'Agrupacion', key: 'agrupacion', width: 20 },
    { header: 'Estado', key: 'estado', width: 20 },
    { header: 'Observacion', key: 'observacion', width: 34 },
    { header: 'CMDB', key: 'responsable_cmdb', width: 36 },
    { header: 'OTRO RESPONSABLE', key: 'otro_responsable', width: 28 },
    { header: 'ID', key: 'id', width: 38 },
  ];
  styleHeaderRow(ws.getRow(1));

  for (const eq of rows) {
    const r = ws.addRow({
      tipo: eq.tipo,
      modelo: eq.modelo ?? '',
      serial_cpu: eq.serial_cpu ?? '',
      serial_monitor: eq.serial_monitor ?? '',
      responsable_actual: eq.responsable_actual ?? '',
      agrupacion: eq.agrupacion,
      estado: ESTADO_LABELS[eq.estado] ?? eq.estado,
      observacion: eq.observacion ?? '',
      responsable_cmdb: eq.responsable_cmdb ?? '',
      otro_responsable: eq.otro_responsable ?? '',
      id: eq.id,
    });
    applyEstadoFill(r.getCell(7), eq.estado);
  }
  ws.autoFilter = { from: 'A1', to: 'K1' };
}

function addAveriasSheet(wb: ExcelJS.Workbook, rows: Equipo[]): void {
  const ws = wb.addWorksheet('inventario de aberia dañado');
  ws.columns = [
    { header: '#', key: 'idx', width: 6 },
    { header: 'Nombre En CMDB', key: 'responsable_cmdb', width: 32 },
    { header: 'SERIAL PC', key: 'serial_cpu', width: 16 },
    { header: 'MODELO', key: 'modelo', width: 22 },
    { header: 'MONITOR', key: 'serial_monitor', width: 16 },
    { header: 'CARGADOR', key: 'serial_cargador', width: 18 },
    { header: 'INCONSISTENCIA CARGADOR', key: 'inconsistencia_cargador', width: 22 },
    { header: 'MOUSE', key: 'serial_mouse', width: 18 },
    { header: 'INCONSISTENCIA MOUSE', key: 'inconsistencia_mouse', width: 22 },
    { header: 'BOLSO', key: 'bolso', width: 12 },
    { header: 'ESTADO AVERIA', key: 'estado_averia', width: 18 },
    { header: 'ID', key: 'id', width: 38 },
  ];
  styleHeaderRow(ws.getRow(1));

  rows.forEach((eq, i) => {
    const r = ws.addRow({
      idx: i + 1,
      responsable_cmdb: eq.responsable_cmdb ?? eq.responsable_actual ?? '',
      serial_cpu: eq.serial_cpu ?? 'N/A',
      modelo: eq.modelo ?? 'N/A',
      serial_monitor: eq.serial_monitor ?? 'N/A',
      serial_cargador: eq.serial_cargador ?? 'N/A',
      inconsistencia_cargador: eq.inconsistencia_cargador ?? 'N/A',
      serial_mouse: eq.serial_mouse ?? 'N/A',
      inconsistencia_mouse: eq.inconsistencia_mouse ?? 'N/A',
      bolso: eq.bolso ?? 'N/A',
      estado_averia: eq.estado_averia ? ESTADO_AVERIA_LABELS[eq.estado_averia] : 'Reportado',
      id: eq.id,
    });
    applyEstadoFill(r.getCell(11), eq.estado);
  });
  ws.autoFilter = { from: 'A1', to: 'L1' };
}

function addImpresorasSheet(wb: ExcelJS.Workbook, rows: Impresora[]): void {
  const ws = wb.addWorksheet('Impresoras');
  ws.columns = [
    { header: 'Serial', key: 'serial', width: 18 },
    { header: 'Marca / Modelo', key: 'marca_modelo', width: 28 },
    { header: 'Referencia', key: 'codigo_referencia', width: 14 },
    { header: 'IP', key: 'ip', width: 16 },
    { header: 'Piso', key: 'piso', width: 10 },
    { header: 'Ubicacion / Nota', key: 'ubicacion_nota', width: 20 },
    { header: 'Estado', key: 'estado', width: 16 },
    { header: 'ID', key: 'id', width: 38 },
  ];
  styleHeaderRow(ws.getRow(1));

  for (const imp of rows) {
    ws.addRow({
      serial: imp.serial,
      marca_modelo: imp.marca_modelo,
      codigo_referencia: imp.codigo_referencia ?? '',
      ip: imp.ip ?? '',
      piso: imp.piso ?? '',
      ubicacion_nota: imp.ubicacion_nota ?? '',
      estado: imp.estado,
      id: imp.id,
    });
  }
  ws.autoFilter = { from: 'A1', to: 'H1' };
}

function addTelefonosSheet(wb: ExcelJS.Workbook, rows: TelefonoFijo[]): void {
  const ws = wb.addWorksheet('TELEFONO FIJOS');
  ws.columns = [
    { header: 'Modelo', key: 'modelo', width: 16 },
    { header: 'Cantidad', key: 'cantidad', width: 12 },
    { header: 'Ubicacion', key: 'ubicacion', width: 26 },
    { header: 'Observacion', key: 'observacion', width: 32 },
    { header: 'ID', key: 'id', width: 38 },
  ];
  styleHeaderRow(ws.getRow(1));

  for (const tel of rows) {
    ws.addRow({
      modelo: tel.modelo,
      cantidad: tel.cantidad,
      ubicacion: tel.ubicacion ?? '',
      observacion: tel.observacion ?? '',
      id: tel.id,
    });
  }
}

export async function buildExportWorkbookBuffer(payload: ExportPayload): Promise<ArrayBuffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Inventario TI NUEVA EPS';
  wb.created = new Date();

  if (payload.mode === 'filtered') {
    addEdificioSheet(wb, payload.equipos, payload.filteredTitle ?? 'Vista Filtrada');
  } else {
    const edificioRows = payload.equipos.filter((e) => e.sede === 'edificio_administrativo');
    const muniRows = payload.equipos.filter((e) => e.sede === 'municipios_atlantico');
    const averiaRows = payload.equipos.filter((e) => e.es_averia || e.estado_averia != null);

    addEdificioSheet(wb, edificioRows, 'Edificio Administrativo');
    addMunicipiosSheet(wb, muniRows);
    addAveriasSheet(wb, averiaRows);
    addImpresorasSheet(wb, payload.impresoras);
    addTelefonosSheet(wb, payload.telefonos);
  }

  const out = await wb.xlsx.writeBuffer();
  return out instanceof ArrayBuffer ? out : (out as Uint8Array).slice().buffer;
}

export async function triggerExcelDownload(buffer: ArrayBuffer, filename: string): Promise<void> {
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function cellToString(value: ExcelJS.CellValue): string {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (typeof value === 'object') {
    if ('result' in value && value.result != null) return String(value.result);
    if ('text' in value && typeof value.text === 'string') return value.text;
    if ('richText' in value && Array.isArray(value.richText)) {
      return value.richText.map((r) => r.text).join('');
    }
  }
  return '';
}

function normHeader(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function parseEstadoFromText(raw: string | null): EstadoEquipo | undefined {
  if (!raw) return undefined;
  const v = normHeader(raw);
  if (v === 'ok') return 'ok';
  if (v.includes('baja')) return 'baja';
  if (v.includes('averia') || v.includes('aberia') || v.includes('danad')) return 'averiado';
  if (v.includes('cambio') || v.includes('responsable') || v.includes('propietario')) return 'cambio_responsable';
  if (v.includes('cmdb') || v.includes('monitor') || v.includes('piso') || v.includes('concuerda')) return 'pendiente_cmdb';
  if (v.includes('prestamo')) return 'prestamo';
  if (v.includes('bodega')) return 'bodega';
  if (v.includes('sin equipo')) return 'sin_equipo';
  if (v.includes('pendiente')) return 'pendiente';
  return undefined;
}

function parseTipoFromText(raw: string | null): TipoEquipo | undefined {
  if (!raw) return undefined;
  const v = normHeader(raw);
  if (v.includes('portatil')) return 'Portatil';
  if (v.includes('pantalla') || v.includes('monitor')) return 'Pantalla';
  if (v.includes('escritorio')) return 'Escritorio';
  return undefined;
}

function parseEstadoAveria(raw: string | null): EstadoAveria | undefined {
  if (!raw) return undefined;
  const v = normHeader(raw);
  if (v.includes('baja')) return 'baja';
  if (v.includes('resuelto')) return 'resuelto';
  if (v.includes('garantia')) return 'en_garantia';
  if (v.includes('bodega')) return 'en_bodega';
  if (v.includes('reportado')) return 'reportado';
  return undefined;
}

export async function parseImportWorkbook(
  buffer: ArrayBuffer,
  existing: ExistingData
): Promise<ImportPreview> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer);

  const equiposById = new Map(existing.equipos.map((e) => [e.id, e]));
  const equiposByCpu = new Map<string, Equipo[]>();
  for (const eq of existing.equipos) {
    const cpu = normalizeSerial(eq.serial_cpu);
    if (!cpu) continue;
    const arr = equiposByCpu.get(cpu) ?? [];
    arr.push(eq);
    equiposByCpu.set(cpu, arr);
  }

  const impresorasById = new Map(existing.impresoras.map((i) => [i.id, i]));
  const impresorasBySerial = new Map(
    existing.impresoras.map((i) => [normalizeSerial(i.serial) ?? i.serial, i])
  );

  const telefonosById = new Map(existing.telefonos.map((t) => [t.id, t]));
  const telefonosByModelo = new Map(
    existing.telefonos.map((t) => [(normalizeText(t.modelo) ?? t.modelo).toUpperCase(), t])
  );

  const preview: ImportPreview = {
    equipos: [],
    impresoras: [],
    telefonos: [],
  };

  for (const ws of wb.worksheets) {
    const sheetKey = normHeader(ws.name);
    const headerRow = ws.getRow(1);
    const colMap = new Map<string, number>();
    let inconsistenciaCount = 0;

    headerRow.eachCell((cell, colNumber) => {
      const h = normHeader(cellToString(cell.value));
      if (h === 'inconsistencia') {
        inconsistenciaCount += 1;
        colMap.set(inconsistenciaCount === 1 ? 'inconsistencia cargador' : 'inconsistencia mouse', colNumber);
      } else if (h) {
        colMap.set(h, colNumber);
      }
    });

    const getVal = (row: ExcelJS.Row, ...aliases: string[]): string => {
      for (const alias of aliases) {
        const idx = colMap.get(alias);
        if (idx != null) {
          return cellToString(row.getCell(idx).value);
        }
      }
      return '';
    };

    if (sheetKey.includes('impresora')) {
      for (let r = 2; r <= ws.rowCount; r += 1) {
        const row = ws.getRow(r);
        const serial = normalizeSerial(getVal(row, 'serial'));
        const col2Header = normHeader(cellToString(headerRow.getCell(2).value));
        const marca =
          normalizeText(getVal(row, 'marca modelo', 'marca', 'descripcion')) ??
          (!col2Header ? normalizeText(cellToString(row.getCell(2).value)) : null);
        const ref = normalizeSerial(getVal(row, 'referencia', 'modelo', 'codigo referencia'));
        const ip = normalizeText(getVal(row, 'ip'));
        const piso = normalizeText(getVal(row, 'piso'));
        const nota = normalizeText(getVal(row, 'ubicacion nota', 'nota', 'ubicacion'));
        const estadoRaw = normHeader(getVal(row, 'estado'));
        const idRaw = normalizeText(getVal(row, 'id'));

        if (!serial) continue;
        const match = (idRaw && impresorasById.get(idRaw)) || (serial ? impresorasBySerial.get(serial) : undefined);

        const payload: Partial<ImpresoraInput> = {};
        if (serial) payload.serial = serial;
        if (marca) payload.marca_modelo = marca;
        if (ref) payload.codigo_referencia = ref;
        if (ip) payload.ip = ip;
        if (piso) payload.piso = piso;
        if (nota) payload.ubicacion_nota = nota;
        if (['activa', 'mantenimiento', 'averiada', 'bodega'].includes(estadoRaw)) {
          payload.estado = estadoRaw as EstadoImpresora;
        } else if (!match) {
          payload.estado = 'activa';
        }

        preview.impresoras.push({
          rowNumber: r,
          sheetName: ws.name,
          action: match ? 'update' : 'create',
          matchedId: match?.id,
          summary: `${serial ?? 'Sin serial'} · ${marca ?? ''}`,
          payload,
        });
      }
      continue;
    }

    if (sheetKey.includes('telefono')) {
      for (let r = 2; r <= ws.rowCount; r += 1) {
        const row = ws.getRow(r);
        const modelo = normalizeText(getVal(row, 'modelo'));
        const cantRaw = getVal(row, 'cantidad').trim();
        const ubicacion = normalizeText(getVal(row, 'ubicacion'));
        const observacion = normalizeText(getVal(row, 'observacion'));
        const idRaw = normalizeText(getVal(row, 'id'));

        if (!modelo) continue;
        const match =
          (idRaw && telefonosById.get(idRaw)) || telefonosByModelo.get(modelo.toUpperCase());

        const payload: Partial<TelefonoFijoInput> = { modelo };
        if (cantRaw !== '' && !Number.isNaN(Number(cantRaw))) {
          payload.cantidad = Math.max(0, Math.round(Number(cantRaw)));
        } else if (!match) {
          payload.cantidad = 0;
        }
        if (ubicacion) payload.ubicacion = ubicacion;
        if (observacion) payload.observacion = observacion;

        preview.telefonos.push({
          rowNumber: r,
          sheetName: ws.name,
          action: match ? 'update' : 'create',
          matchedId: match?.id,
          summary: `Modelo ${modelo} (${payload.cantidad ?? match?.cantidad ?? 0})`,
          payload,
        });
      }
      continue;
    }

    // Equipos sheet (Edificio / Municipios / Averias / Vista Filtrada)
    const isAveriaSheet = sheetKey.includes('averia') || sheetKey.includes('aberia') || sheetKey.includes('danad');
    const isMunicipioSheet = sheetKey.includes('municipio');
    const defaultSede: SedeEquipo = isAveriaSheet
      ? 'solo_averia'
      : isMunicipioSheet
        ? 'municipios_atlantico'
        : 'edificio_administrativo';

    for (let r = 2; r <= ws.rowCount; r += 1) {
      const row = ws.getRow(r);
      const idRaw = normalizeText(getVal(row, 'id'));
      const tipoRaw = normalizeText(getVal(row, 'tipo'));
      const modelo = normalizeText(getVal(row, 'modelo'));
      const serialCpu = normalizeSerial(getVal(row, 'serial cpu', 'serial pc'));
      const serialMonitor = normalizeSerial(getVal(row, 'serial monitor', 'monitor'));
      const serialCargador = normalizeSerial(getVal(row, 'cargador', 'serial cargador'));
      const nombre = normalizeText(getVal(row, 'nombre', 'responsable actual'));
      const cmdb = normalizeText(getVal(row, 'cmdb', 'nombre en cmdb', 'responsable cmdb'));
      const otroResp = normalizeText(getVal(row, 'otro responsable'));
      const agrupacion = normalizeText(getVal(row, 'agrupacion'));
      const piso = normalizeText(getVal(row, 'piso'));
      const estadoRaw = normalizeText(getVal(row, 'estado'));
      const observacion = normalizeText(getVal(row, 'observacion'));
      const inconsCarg = normalizeText(getVal(row, 'inconsistencia cargador'));
      const serialMouse = normalizeSerial(getVal(row, 'mouse', 'serial mouse'));
      const inconsMouse = normalizeText(getVal(row, 'inconsistencia mouse'));
      const bolso = normalizeText(getVal(row, 'bolso'));
      const estadoAveriaRaw = normalizeText(getVal(row, 'estado averia'));

      // Skip completely empty rows
      if (!serialCpu && !serialMonitor && !nombre && !cmdb && !modelo) {
        continue;
      }

      let action: ImportRowAction = 'create';
      let matchedId: string | undefined;
      let ambiguousIds: string[] | undefined;

      if (idRaw && equiposById.has(idRaw)) {
        action = 'update';
        matchedId = idRaw;
      } else if (serialCpu) {
        const matches = equiposByCpu.get(serialCpu) ?? [];
        if (matches.length === 1) {
          action = 'update';
          matchedId = matches[0].id;
        } else if (matches.length > 1) {
          action = 'ambiguous';
          ambiguousIds = matches.map((m) => m.id);
        }
      }

      const inferredTipo = parseTipoFromText(tipoRaw) ?? inferTipoEquipo(modelo, serialCpu, serialMonitor);

      // Partial merge: only include non-empty fields on update; include sensible defaults on create
      const payload: Partial<EquipoInput> = {};
      const parsedTipo = parseTipoFromText(tipoRaw);
      if (parsedTipo) {
        payload.tipo = parsedTipo;
      } else if (action === 'create') {
        payload.tipo = inferredTipo;
      }

      if (modelo) payload.modelo = modelo;
      if (serialCpu) payload.serial_cpu = serialCpu;
      if (serialMonitor) payload.serial_monitor = serialMonitor;
      if (serialCargador) payload.serial_cargador = serialCargador;
      if (nombre) payload.responsable_actual = nombre;
      if (cmdb) payload.responsable_cmdb = cmdb;
      if (otroResp) payload.otro_responsable = otroResp;
      if (agrupacion) payload.agrupacion = agrupacion.toUpperCase();
      if (piso) payload.piso = piso;
      if (observacion) payload.observacion = observacion;
      if (inconsCarg) payload.inconsistencia_cargador = inconsCarg;
      if (serialMouse) payload.serial_mouse = serialMouse;
      if (inconsMouse) payload.inconsistencia_mouse = inconsMouse;
      if (bolso) payload.bolso = bolso;

      // Only parse estado from explicit Estado column (or exact 'OK' when legacy sheet has no Estado column)
      const parsedEstado =
        parseEstadoFromText(estadoRaw) ??
        (action === 'create' && observacion && normHeader(observacion) === 'ok' ? 'ok' : undefined);
      if (parsedEstado) {
        payload.estado = parsedEstado;
      } else if (action === 'create') {
        payload.estado = isAveriaSheet
          ? 'averiado'
          : !serialCpu && !serialMonitor && isMunicipioSheet
            ? 'sin_equipo'
            : 'pendiente';
      }

      const parsedEstAveria = parseEstadoAveria(estadoAveriaRaw);
      if (parsedEstAveria) {
        payload.estado_averia = parsedEstAveria;
      } else if (isAveriaSheet && action === 'create') {
        payload.estado_averia = 'reportado';
      }

      if (isAveriaSheet) {
        payload.es_averia = true;
      }

      if (action === 'create') {
        payload.sede = defaultSede;
        payload.agrupacion = payload.agrupacion ?? 'BARRANQUILLA REGIONAL';
        payload.es_averia = payload.es_averia ?? payload.estado === 'averiado';
      }

      preview.equipos.push({
        rowNumber: r,
        sheetName: ws.name,
        action,
        matchedId,
        ambiguousIds,
        defaultSede,
        inferredTipo,
        summary: `${serialCpu ?? serialMonitor ?? 'Sin serial'} · ${nombre ?? cmdb ?? 'Sin responsable'}`,
        payload,
      });
    }
  }

  return preview;
}
