import { describe, expect, it } from 'vitest';
import { analyze } from '../src/analyze';

const ref = (a: ReturnType<typeof analyze>, table: string, column: string) =>
  a.tables.find((t) => t.name === table)!.columns.find((c) => c.name === column)!.references;

describe('relaciones', () => {
  it('detecta la clave foránea de texto y ordena las tablas', () => {
    const a = analyze({
      sheets: [
        { name: 'Pedidos', rows: [['Número', 'Cliente', 'Importe'], [1, 'Ana', 10], [2, 'Bob', 20], [3, 'Ana', 5]] },
        { name: 'Clientes', rows: [['Nombre', 'Ciudad'], ['Ana', 'BCN'], ['Bob', 'MAD'], ['Cid', 'BCN']] },
      ],
    });
    expect(a.tables.map((t) => t.name)).toEqual(['clientes', 'pedidos']);
    expect(ref(a, 'pedidos', 'cliente')).toEqual({ table: 'clientes', column: 'nombre' });
  });

  it('no relaciona si algún valor no existe en la otra hoja', () => {
    const a = analyze({
      sheets: [
        { name: 'Pedidos', rows: [['Cliente'], ['Ana'], ['Zoe']] },
        { name: 'Clientes', rows: [['Nombre'], ['Ana'], ['Bob']] },
      ],
    });
    expect(ref(a, 'pedidos', 'cliente')).toBeUndefined();
  });

  it('los enteros solo se relacionan si el nombre se parece', () => {
    const a = analyze({
      sheets: [
        { name: 'Productos', rows: [['Código', 'Nombre'], [1, 'a'], [2, 'b'], [3, 'c']] },
        { name: 'Líneas', rows: [['Producto', 'Cantidad'], [1, 2], [2, 3], [3, 1]] },
      ],
    });
    expect(ref(a, 'lineas', 'producto')).toEqual({ table: 'productos', column: 'codigo' });
    expect(ref(a, 'lineas', 'cantidad')).toBeUndefined();
    expect(ref(a, 'productos', 'codigo')).toBeUndefined();
  });

  it('relaciones circulares: se omiten y se avisa', () => {
    const a = analyze({
      sheets: [
        { name: 'A', rows: [['Clave', 'Otra'], ['x', 'p'], ['y', 'q']] },
        { name: 'B', rows: [['Clave', 'Otra'], ['p', 'x'], ['q', 'y']] },
      ],
    });
    expect(a.tables.flatMap((t) => t.columns).every((c) => !c.references)).toBe(true);
    expect(a.warnings.some((w) => w.message.includes('circular'))).toBe(true);
  });
});
