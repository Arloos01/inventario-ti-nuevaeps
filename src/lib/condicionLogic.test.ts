import { describe, expect, it } from 'vitest';
import {
  buildEstadoCondicionPayload,
  countByEstadoCondicion,
  ESTADO_CONDICION_LABELS,
  matchesEstadoFilter,
  normalizeEstadoCondicion,
  validateEstadoCondicion,
} from './condicionLogic';

describe('condicionLogic', () => {
  it('normalizes legacy and new operational condition values safely', () => {
    expect(normalizeEstadoCondicion('FUNCIONAL')).toBe('FUNCIONAL');
    expect(normalizeEstadoCondicion('bueno')).toBe('FUNCIONAL');
    expect(normalizeEstadoCondicion('OK')).toBe('FUNCIONAL');
    expect(normalizeEstadoCondicion('FUNCIONAL_CON_DETALLE')).toBe('FUNCIONAL_CON_DETALLE');
    expect(normalizeEstadoCondicion('con_detalle')).toBe('FUNCIONAL_CON_DETALLE');
    expect(normalizeEstadoCondicion('DANADO')).toBe('DANADO');
    expect(normalizeEstadoCondicion('AVERIADO')).toBe('DANADO');
    expect(normalizeEstadoCondicion(null)).toBe('DANADO');
    expect(normalizeEstadoCondicion(undefined)).toBe('DANADO');
  });

  it('exposes Spanish labels for all three states', () => {
    expect(ESTADO_CONDICION_LABELS.FUNCIONAL).toBe('Funcional');
    expect(ESTADO_CONDICION_LABELS.FUNCIONAL_CON_DETALLE).toBe('Funcional con detalle');
    expect(ESTADO_CONDICION_LABELS.DANADO).toBe('Dañado');
  });

  it('requires a detail description when state is FUNCIONAL_CON_DETALLE', () => {
    expect(validateEstadoCondicion('FUNCIONAL_CON_DETALLE', '')).toBeTruthy();
    expect(validateEstadoCondicion('FUNCIONAL_CON_DETALLE', '   ')).toBeTruthy();
    expect(validateEstadoCondicion('FUNCIONAL_CON_DETALLE', 'Rayón en esquina')).toBeNull();
    expect(validateEstadoCondicion('FUNCIONAL', '')).toBeNull();
    expect(validateEstadoCondicion('DANADO', '')).toBeNull();
  });

  it('clears detalle_estado when state is FUNCIONAL and trims otherwise', () => {
    expect(buildEstadoCondicionPayload('FUNCIONAL', 'Rayón anterior')).toEqual({
      estado: 'FUNCIONAL',
      detalle_estado: null,
    });
    expect(buildEstadoCondicionPayload('FUNCIONAL_CON_DETALLE', '  Tecla Enter floja  ')).toEqual({
      estado: 'FUNCIONAL_CON_DETALLE',
      detalle_estado: 'Tecla Enter floja',
    });
    expect(buildEstadoCondicionPayload('DANADO', '   ')).toEqual({
      estado: 'DANADO',
      detalle_estado: null,
    });
    expect(buildEstadoCondicionPayload('DANADO', 'No enciende')).toEqual({
      estado: 'DANADO',
      detalle_estado: 'No enciende',
    });
  });

  it('counts and filters items accurately by normalized estado', () => {
    const rows = [
      { estado: 'FUNCIONAL' },
      { estado: 'BUENO' },
      { estado: 'FUNCIONAL_CON_DETALLE' },
      { estado: 'DANADO' },
      { estado: 'AVERIADO' },
      { estado: null },
    ];
    expect(countByEstadoCondicion(rows)).toEqual({
      total: 6,
      FUNCIONAL: 2,
      FUNCIONAL_CON_DETALLE: 1,
      DANADO: 3,
    });
    expect(matchesEstadoFilter('BUENO', 'FUNCIONAL')).toBe(true);
    expect(matchesEstadoFilter('AVERIADO', 'DANADO')).toBe(true);
    expect(matchesEstadoFilter('DANADO', 'all')).toBe(true);
    expect(matchesEstadoFilter('FUNCIONAL', 'DANADO')).toBe(false);
  });
});
