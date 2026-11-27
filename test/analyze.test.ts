import { describe, expect, it } from 'vitest';
import { analyze } from '../src/analyze';
import { XlsxToPostgresError } from '../src/errors';

describe('analyze', () => {
  it('una tabla por hoja, cabecera en la primera fila no vacía', () => {
    const a = analyze({
      sheets: [
        { name: 'Mis Clientes', rows: [[null, null], ['Nombre', 'Alta'], ['Ana', '01/02/2026'], [null, null], ['Bob', '03/02/2026']] },
      ],
    });
    expect(a.tables).toHaveLength(1);
    const t = a.tables[0];
    expect(t.name).toBe('mis_clientes');
    expect(t.source).toBe('Mis Clientes');
    expect(t.columns.map((c) => [c.name, c.type, c.source])).toEqual([
      ['nombre', 'text', 'Nombre'],
      ['alta', 'date', 'Alta'],
    ]);
    expect(t.rows).toEqual([
      ['Ana', '2026-02-01'],
      ['Bob', '2026-02-03'],
    ]);
  });

  it('omite hojas sin datos con un aviso', () => {
    const a = analyze({
      sheets: [
        { name: 'Vacía', rows: [['Solo cabecera']] },
        { name: 'Datos', rows: [['a'], ['1']] },
      ],
    });
    expect(a.tables.map((t) => t.name)).toEqual(['datos']);
    expect(a.warnings[0].message).toContain('Vacía');
  });

  it('renombra una columna id existente', () => {
    const a = analyze({ sheets: [{ name: 'T', rows: [['ID', 'Nombre'], [1, 'a'], [2, 'b']] }] });
    expect(a.tables[0].columns.map((c) => c.name)).toEqual(['id_original', 'nombre']);
    expect(a.warnings.some((w) => w.message.includes('id_original'))).toBe(true);
  });

  it('crea columnas para celdas sin cabecera y avisa', () => {
    const a = analyze({ sheets: [{ name: 'T', rows: [['A'], ['x', 'extra']] }] });
    expect(a.tables[0].columns.map((c) => c.name)).toEqual(['a', 'columna_2']);
    expect(a.warnings.some((w) => w.message.includes('sin cabecera'))).toBe(true);
  });

  it('ignora columnas sin cabecera ni datos', () => {
    const a = analyze({ sheets: [{ name: 'T', rows: [['A', null, 'C'], ['x', null, 'y']] }] });
    expect(a.tables[0].columns.map((c) => c.name)).toEqual(['a', 'c']);
  });

  it('avisa de columnas con valores mixtos', () => {
    const a = analyze({ sheets: [{ name: 'T', rows: [['Precio'], [1], [2], ['n/d']] }] });
    expect(a.warnings.some((w) => w.message.includes('n/d'))).toBe(true);
  });

  it('falla si no hay ninguna hoja con datos', () => {
    expect(() => analyze({ sheets: [{ name: 'x', rows: [] }] })).toThrow(XlsxToPostgresError);
  });
});

describe('hojas grandes', () => {
  it('200.000 filas no desbordan la pila', () => {
    const rows = Array.from({ length: 200_000 }, (_, i) => [i, 'x']);
    const a = analyze({ sheets: [{ name: 'Grande', rows: [['n', 't'], ...rows] }] });
    expect(a.tables[0].rows).toHaveLength(200_000);
  });
});
