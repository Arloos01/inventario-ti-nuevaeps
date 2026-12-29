import { describe, expect, it } from 'vitest';
import type { Equipo } from '../types/inventory';
import {
  buildAveriaPatch,
  buildResolveAveriaPatch,
  buildResolveCmdbPatch,
  canUseQuickCmdb,
  computeKpis,
  detectAnomalies,
  inferTipoEquipo,
  normalizeSerial,
  normalizeText,
  sanitizeDrawerSavePayload,
} from './inventoryLogic';

function makeEquipo(overrides: Partial<Equipo> = {}): Equipo {
  return {
    id: overrides.id ?? 'eq-1',
    sede: overrides.sede ?? 'edificio_administrativo',
    agrupacion: overrides.agrupacion ?? 'BARRANQUILLA REGIONAL',
    piso: overrides.piso ?? '1',
    tipo: overrides.tipo ?? 'Escritorio',
    modelo: overrides.modelo ?? 'ELITEDESK 705 G4',
    serial_cpu: overrides.serial_cpu ?? 'MXL00126JZ',
    serial_monitor: overrides.serial_monitor ?? '3CQ9362T4G',
    serial_cargador: overrides.serial_cargador ?? null,
    estado: overrides.estado ?? 'ok',
    responsable_actual: overrides.responsable_actual ?? 'Usuario Prueba',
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
    origen_excel: overrides.origen_excel ?? null,
    created_at: '2026-12-28T00:00:00Z',
    updated_at: '2026-12-28T00:00:00Z',
    updated_by: null,
    updated_by_email: null,
  };
}

describe('normalizeText & normalizeSerial', () => {
  it('trims whitespace, strips embedded newlines, uppercases serials and converts N/A or dash to null', () => {
    expect(normalizeSerial('  mxl00126lm  ')).toBe('MXL00126LM');
    expect(normalizeSerial('\n5cd0442vwj\r\n')).toBe('5CD0442VWJ');
    expect(normalizeSerial('N/A')).toBeNull();
    expect(normalizeSerial(' - ')).toBeNull();
    expect(normalizeSerial('')).toBeNull();
    expect(normalizeText('\nHP  ')).toBe('HP');
    expect(normalizeText('  N/A ')).toBeNull();
  });
});

describe('inferTipoEquipo', () => {
  it('infers Portatil, Escritorio and Pantalla accurately from model and serials', () => {
    expect(inferTipoEquipo('PROBOOK 445 G7', '5CD0442W7N', null)).toBe('Portatil');
    expect(inferTipoEquipo('Lenovo V14 G4 IRU', 'PF5J9GQC', null)).toBe('Portatil');
    expect(inferTipoEquipo('ELITEDESK 705 G4', 'MXL00126LD', null)).toBe('Escritorio');
    expect(inferTipoEquipo('HP ProDesk 400 G6 DM', '8CC1474SQR', null)).toBe('Escritorio');
    expect(inferTipoEquipo('PRO SFF 400 G9', '4CE327BK59', 'CNK3010Y9Z')).toBe('Escritorio');
    expect(inferTipoEquipo(null, null, '1CR8120XYJ')).toBe('Pantalla');
    expect(inferTipoEquipo(null, 'ABC123', null)).toBe('Portatil');
    expect(inferTipoEquipo(null, 'ABC123', 'MON123')).toBe('Escritorio');
  });
});

describe('detectAnomalies', () => {
  it('detects duplicate CPU serials (case-insensitive), duplicate monitors, CPU===Monitor, and serial in model', () => {
    const items = [
      makeEquipo({ id: '1', serial_cpu: 'mxl00126lm', serial_monitor: '3CQ9362TDZ' }),
      makeEquipo({ id: '2', serial_cpu: 'MXL00126LM', serial_monitor: '3CQ9362TDZ' }),
      makeEquipo({ id: '3', serial_cpu: 'MXL00126QF', serial_monitor: 'MXL00126QF' }),
      makeEquipo({ id: '4', modelo: 'MXL00129L5', serial_cpu: 'MXL00129L5', serial_monitor: '3CQ9370RBY' }),
      makeEquipo({ id: '5', serial_cpu: 'UNIQUE1', serial_monitor: 'MONUNIQUE1' }),
    ];

    const anomalies = detectAnomalies(items);

    expect(anomalies.get('1')?.map((a) => a.kind)).toContain('duplicate_cpu');
    expect(anomalies.get('1')?.map((a) => a.kind)).toContain('duplicate_monitor');
    expect(anomalies.get('2')?.map((a) => a.kind)).toContain('duplicate_cpu');
    expect(anomalies.get('3')?.map((a) => a.kind)).toContain('cpu_equals_monitor');
    expect(anomalies.get('4')?.map((a) => a.kind)).toContain('serial_in_model');
    expect(anomalies.has('5')).toBe(false);
  });
});

describe('computeKpis', () => {
  it('excludes baja from activos while counting baja separately and counting active averias', () => {
    const items = [
      makeEquipo({ id: '1', estado: 'ok' }),
      makeEquipo({ id: '2', estado: 'cambio_responsable' }),
      makeEquipo({ id: '3', estado: 'pendiente_cmdb' }),
      makeEquipo({ id: '4', estado: 'averiado', es_averia: true, estado_averia: 'en_bodega' }),
      makeEquipo({ id: '5', estado: 'sin_equipo', sede: 'municipios_atlantico', serial_cpu: null, serial_monitor: null }),
      makeEquipo({ id: '6', estado: 'baja', es_averia: true, estado_averia: 'baja', serial_cpu: 'BAJA01' }),
    ];

    const anomalies = detectAnomalies(items);
    const kpis = computeKpis(items, anomalies);

    expect(kpis.activos).toBe(5);
    expect(kpis.ok).toBe(1);
    expect(kpis.pendienteCmdb).toBe(2);
    expect(kpis.averiasActivas).toBe(1);
    expect(kpis.sinEquipo).toBe(1);
    expect(kpis.bajas).toBe(1);
  });
});

describe('quick action patch builders', () => {
  it('buildResolveCmdbPatch marks ok, clears otro_responsable, and optionally copies responsable_actual to CMDB', () => {
    const eq = makeEquipo({
      estado: 'cambio_responsable',
      responsable_actual: 'Marielis Orozco',
      responsable_cmdb: 'Estrella Retirada',
      otro_responsable: 'Tercero',
    });

    const patchCopy = buildResolveCmdbPatch(eq, true);
    expect(patchCopy.estado).toBe('ok');
    expect(patchCopy.responsable_cmdb).toBe('Marielis Orozco');
    expect(patchCopy.otro_responsable).toBeNull();

    const patchKeep = buildResolveCmdbPatch(eq, false);
    expect(patchKeep.estado).toBe('ok');
    expect(patchKeep.responsable_cmdb).toBe('Estrella Retirada');
    expect(patchKeep.otro_responsable).toBeNull();
  });

  it('buildAveriaPatch supports full equipment failure vs accessory-only failure', () => {
    const eq = makeEquipo({ estado: 'ok' });

    const fullPatch = buildAveriaPatch(eq, 'equipo', {
      estado_averia: 'en_bodega',
      inconsistencia_cargador: 'No Aparece',
    });
    expect(fullPatch.estado).toBe('averiado');
    expect(fullPatch.es_averia).toBe(true);
    expect(fullPatch.estado_averia).toBe('en_bodega');
    expect(fullPatch.inconsistencia_cargador).toBe('No Aparece');

    const accPatch = buildAveriaPatch(eq, 'accesorio', {
      serial_mouse: 'fcmhh0cqweade1',
      inconsistencia_mouse: 'Otro serial',
      bolso: '\nHP',
    });
    expect(accPatch.estado).toBe('ok');
    expect(accPatch.es_averia).toBe(true);
    expect(accPatch.estado_averia).toBe('reportado');
    expect(accPatch.serial_mouse).toBe('FCMHH0CQWEADE1');
    expect(accPatch.bolso).toBe('HP');
  });

  it('buildResolveAveriaPatch prevents solo_averia orphans by moving to edificio/municipio or archiving', () => {
    const solo = makeEquipo({
      sede: 'solo_averia',
      estado: 'averiado',
      es_averia: true,
      estado_averia: 'en_bodega',
    });

    const moved = buildResolveAveriaPatch(solo, { action: 'move_edificio', piso: '3' });
    expect(moved.sede).toBe('edificio_administrativo');
    expect(moved.agrupacion).toBe('BARRANQUILLA REGIONAL');
    expect(moved.piso).toBe('3');
    expect(moved.estado).toBe('ok');
    expect(moved.es_averia).toBe(false);
    expect(moved.estado_averia).toBe('resuelto');

    const movedMuni = buildResolveAveriaPatch(solo, { action: 'move_municipio', agrupacion: 'SOLEDAD' });
    expect(movedMuni.sede).toBe('municipios_atlantico');
    expect(movedMuni.agrupacion).toBe('SOLEDAD');
    expect(movedMuni.piso).toBeNull();
    expect(movedMuni.estado_averia).toBe('resuelto');

    const archived = buildResolveAveriaPatch(solo, { action: 'archive_resuelta' });
    expect(archived.sede).toBe('solo_averia');
    expect(archived.es_averia).toBe(false);
    expect(archived.estado_averia).toBe('resuelto');
    expect(archived.estado).toBe('ok');
  });

  it('prevents solo_averia orphan on drawer save and allows clean reversion from baja', () => {
    // 1. Unchecking es_averia on a solo_averia row must set estado_averia='resuelto' so it remains visible in Resueltas/Bajas
    const soloPayload = sanitizeDrawerSavePayload({
      sede: 'solo_averia',
      estado: 'ok',
      es_averia: false,
      estado_averia: 'en_bodega',
    });
    expect(soloPayload.estado_averia).toBe('resuelto');

    // 2. Reverting estado from 'baja' to 'ok' must clear estado_averia='baja' so DB trigger does not revert it back to baja
    const revertBaja = sanitizeDrawerSavePayload({
      sede: 'edificio_administrativo',
      estado: 'ok',
      es_averia: false,
      estado_averia: 'baja',
    });
    expect(revertBaja.estado).toBe('ok');
    expect(revertBaja.estado_averia).toBe('resuelto');
    expect(revertBaja.es_averia).toBe(false);

    // 3. Changing estado_averia away from 'baja' in SendAveriaModal must also leave estado !== 'baja'
    const bajaEq = makeEquipo({ estado: 'baja', es_averia: true, estado_averia: 'baja' });
    const unBaja = buildAveriaPatch(bajaEq, 'equipo', { estado_averia: 'en_bodega' });
    expect(unBaja.estado).toBe('averiado');
    expect(unBaja.estado_averia).toBe('en_bodega');

    // 4. Quick CMDB button must NOT show for baja or solo_averia rows
    expect(canUseQuickCmdb(makeEquipo({ estado: 'baja', responsable_cmdb: 'Alguien' }))).toBe(false);
    expect(
      canUseQuickCmdb(
        makeEquipo({ sede: 'solo_averia', estado: 'averiado', responsable_cmdb: 'Titular' })
      )
    ).toBe(false);
    expect(
      canUseQuickCmdb(
        makeEquipo({ sede: 'edificio_administrativo', estado: 'cambio_responsable', responsable_cmdb: 'Titular' })
      )
    ).toBe(true);
  });
});
