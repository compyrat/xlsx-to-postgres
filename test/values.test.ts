import { describe, expect, it } from 'vitest';
import { fitsBigint, isEmpty, numberFormatFor, parseBoolean, parseNumberText, parseTemporal } from '../src/values';

describe('isEmpty', () => {
  it('null y textos en blanco', () => {
    expect(isEmpty(null)).toBe(true);
    expect(isEmpty('  ')).toBe(true);
    expect(isEmpty(0)).toBe(false);
    expect(isEmpty(false)).toBe(false);
  });
});

describe('parseBoolean', () => {
  it('sí/no, true/false, verdadero/falso sin distinguir mayúsculas ni acentos', () => {
    expect(['Sí', 'si', 'SI', 'TRUE', 'Verdadero'].map(parseBoolean)).toEqual([true, true, true, true, true]);
    expect(['No', 'false', 'FALSO'].map(parseBoolean)).toEqual([false, false, false]);
  });
  it('booleanos nativos', () => {
    expect(parseBoolean(true)).toBe(true);
  });
  it('x y otros textos no son booleanos', () => {
    expect(parseBoolean('x')).toBeUndefined();
    expect(parseBoolean(1)).toBeUndefined();
  });
});

describe('parseNumberText', () => {
  it('formato español', () => {
    expect(parseNumberText('1.234,56', 'es')).toBe('1234.56');
    expect(parseNumberText('1234,5', 'es')).toBe('1234.5');
    expect(parseNumberText('-3', 'es')).toBe('-3');
    expect(parseNumberText('0,5', 'es')).toBe('0.5');
    expect(parseNumberText('1,234.56', 'es')).toBeUndefined();
  });
  it('formato inglés', () => {
    expect(parseNumberText('1,234.56', 'en')).toBe('1234.56');
    expect(parseNumberText('1234.5', 'en')).toBe('1234.5');
  });
  it('ceros a la izquierda, porcentajes y monedas no son números', () => {
    expect(parseNumberText('00123', 'es')).toBeUndefined();
    expect(parseNumberText('08030', 'en')).toBeUndefined();
    expect(parseNumberText('12 %', 'es')).toBeUndefined();
    expect(parseNumberText('10 €', 'es')).toBeUndefined();
  });
});

describe('numberFormatFor', () => {
  it('elige el formato que encaja con todos; si ambos, español', () => {
    expect(numberFormatFor(['1.234', '2.000'])).toBe('es');
    expect(numberFormatFor(['1.5', '2.25'])).toBe('en');
    expect(numberFormatFor(['1,5', '2'])).toBe('es');
    expect(numberFormatFor(['1,5', '1.5'])).toBeUndefined();
  });
});

describe('fitsBigint', () => {
  it('rango de 64 bits', () => {
    expect(fitsBigint('9223372036854775807')).toBe(true);
    expect(fitsBigint('9223372036854775808')).toBe(false);
    expect(fitsBigint('-9223372036854775808')).toBe(true);
  });
});

describe('parseTemporal', () => {
  it('fechas en texto día/mes', () => {
    expect(parseTemporal('31/12/2026')).toEqual({ kind: 'date', value: '2026-12-31' });
    expect(parseTemporal('1-2-26')).toEqual({ kind: 'date', value: '2026-02-01' });
    expect(parseTemporal('2026-03-04')).toEqual({ kind: 'date', value: '2026-03-04' });
  });
  it('rechaza fechas imposibles y el formato mes/día', () => {
    expect(parseTemporal('31/02/2026')).toBeUndefined();
    expect(parseTemporal('12/31/2026')).toBeUndefined();
    expect(parseTemporal('hola')).toBeUndefined();
  });
  it('fecha y hora', () => {
    expect(parseTemporal('31/12/2026 9:05')).toEqual({ kind: 'timestamp', value: '2026-12-31 09:05:00' });
  });
  it('fechas nativas (UTC, como las devuelve el lector)', () => {
    expect(parseTemporal(new Date(Date.UTC(2026, 0, 2)))).toEqual({ kind: 'date', value: '2026-01-02' });
    expect(parseTemporal(new Date(Date.UTC(2026, 0, 2, 10, 30)))).toEqual({
      kind: 'timestamp',
      value: '2026-01-02 10:30:00',
    });
  });
  it('redondea al segundo las fechas nativas con error de coma flotante', () => {
    expect(parseTemporal(new Date(Date.UTC(2026, 10, 27, 0, 29, 59, 999)))).toEqual({
      kind: 'timestamp',
      value: '2026-11-27 00:30:00',
    });
  });
  it('rechaza años fuera de 1–9999', () => {
    expect(parseTemporal('01/01/0000')).toBeUndefined();
    expect(parseTemporal('0000-01-01')).toBeUndefined();
  });
});
