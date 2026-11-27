import { describe, expect, it } from 'vitest';
import { inferColumn } from '../src/infer';

describe('inferColumn', () => {
  it('enteros (nativos y en texto)', () => {
    expect(inferColumn([1, 2, '3', null])).toMatchObject({
      type: 'bigint',
      values: ['1', '2', '3', null],
      notNull: false,
      unique: true,
    });
  });
  it('decimales en formato español', () => {
    expect(inferColumn(['1.234,56', '10', '0,5'])).toMatchObject({ type: 'numeric', values: ['1234.56', '10', '0.5'] });
  });
  it('códigos con ceros a la izquierda son texto', () => {
    expect(inferColumn(['08030', '08001']).type).toBe('text');
  });
  it('booleanos sí/no', () => {
    expect(inferColumn(['Sí', 'no', 'SI'])).toMatchObject({ type: 'boolean', values: [true, false, true] });
  });
  it('una columna solo con «Sí» es texto', () => {
    expect(inferColumn(['Sí', 'Sí']).type).toBe('text');
  });
  it('fechas en texto y nativas', () => {
    expect(inferColumn(['31/12/2026', new Date(Date.UTC(2026, 0, 2))])).toMatchObject({
      type: 'date',
      values: ['2026-12-31', '2026-01-02'],
    });
  });
  it('fechas mezcladas con fecha-hora → timestamp', () => {
    expect(inferColumn(['31/12/2026', '01/01/2027 10:00'])).toMatchObject({
      type: 'timestamp',
      values: ['2026-12-31 00:00:00', '2027-01-01 10:00:00'],
    });
  });
  it('notNull y unique', () => {
    expect(inferColumn(['a', 'b'])).toMatchObject({ notNull: true, unique: true });
    expect(inferColumn(['a', 'a']).unique).toBe(false);
    expect(inferColumn(['a']).unique).toBe(false);
  });
  it('importes, fechas y booleanos nunca son unique', () => {
    expect(inferColumn(['1,5', '2,5']).unique).toBe(false);
    expect(inferColumn(['01/01/2026', '02/01/2026']).unique).toBe(false);
    expect(inferColumn(['Sí', 'No']).unique).toBe(false);
  });
  it('valores mixtos se guardan como texto con ejemplo', () => {
    expect(inferColumn([1, 2, 3, 'n/d'])).toMatchObject({
      type: 'text',
      values: ['1', '2', '3', 'n/d'],
      mixedExample: 'n/d',
    });
  });
  it('texto con valores de más de 255 caracteres no es unique', () => {
    const r = inferColumn(['a'.repeat(3000), 'b'.repeat(3000)]);
    expect(r).toMatchObject({ type: 'text', unique: false });
    expect(inferColumn(['a'.repeat(255), 'b']).unique).toBe(true);
  });
  it('columna vacía: texto que admite nulos', () => {
    expect(inferColumn([null, '  '])).toMatchObject({ type: 'text', values: [null, null], notNull: false });
  });
});
