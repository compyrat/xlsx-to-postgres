import { describe, expect, it } from 'vitest';
import { analyze } from '../src/analyze';
import { applySuggestions } from '../src/normalize';

const estados = ['Pendiente', 'Enviado', 'Entregado'];
const pedidos = (n: number) => ({
  sheets: [{ name: 'Pedidos', rows: [['Pedido', 'Estado'], ...Array.from({ length: n }, (_, k) => [k + 1, estados[(k + 1) % 3]])] }],
});

describe('normalización', () => {
  it('sugiere sacar columnas con muchos valores repetidos', () => {
    expect(analyze(pedidos(12)).suggestions).toEqual([
      { id: 'pedidos.estado', table: 'pedidos', column: 'estado', source: 'Estado', newTable: 'estados', distinct: 3, rows: 12 },
    ]);
  });

  it('no sugiere nada con pocas filas', () => {
    expect(analyze(pedidos(5)).suggestions).toEqual([]);
  });

  it('aplica la sugerencia sin modificar el análisis original', () => {
    const a = analyze(pedidos(12));
    const b = applySuggestions(a, ['pedidos.estado']);
    expect(b.tables.map((t) => t.name)).toEqual(['estados', 'pedidos']);
    expect(b.tables[0].rows).toEqual([['Enviado'], ['Entregado'], ['Pendiente']]);
    expect(b.tables[0].columns).toEqual([{ source: 'Estado', name: 'nombre', type: 'text', notNull: true, unique: true }]);
    expect(b.tables[1].columns[1]).toMatchObject({
      name: 'estado_id',
      type: 'bigint',
      references: { table: 'estados', column: 'id' },
      lookup: { table: 'estados', column: 'nombre' },
    });
    expect(b.suggestions).toEqual([]);
    expect(a.tables).toHaveLength(1);
  });
});
