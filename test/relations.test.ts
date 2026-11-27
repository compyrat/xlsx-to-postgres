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

  it('relaciones circulares: se omiten y se avisa, pero una FK externa al ciclo se conserva', () => {
    const a = analyze({
      sheets: [
        { name: 'Equipos', rows: [['Nombre', 'Persona'], ['e1', 'p1'], ['e2', 'p2']] },
        { name: 'Personas', rows: [['Nombre', 'Equipo'], ['p1', 'e1'], ['p2', 'e2']] },
        { name: 'Tareas', rows: [['Nombre', 'Equipo'], ['t1', 'e1'], ['t2', 'e2']] },
      ],
    });
    expect(ref(a, 'equipos', 'persona')).toBeUndefined();
    expect(ref(a, 'personas', 'equipo')).toBeUndefined();
    expect(a.warnings.some((w) => w.message.includes('circular'))).toBe(true);
    expect(ref(a, 'tareas', 'equipo')).toEqual({ table: 'equipos', column: 'nombre' });
  });

  it('una columna ID no se relaciona con otra ID; Cliente_ID sí con el ID de Clientes', () => {
    const ids = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
    const a = analyze({
      sheets: [
        { name: 'Clientes', rows: [['ID', 'Nombre'], ...ids(10).map((i) => [i, `c${i}`])] },
        { name: 'Pedidos', rows: [['ID', 'Cliente_ID'], ...ids(30).map((i) => [i, ((i - 1) % 10) + 1])] },
      ],
    });
    expect(ref(a, 'pedidos', 'cliente_id')).toEqual({ table: 'clientes', column: 'id_original' });
    expect(ref(a, 'pedidos', 'id_original')).toBeUndefined();
    expect(ref(a, 'clientes', 'id_original')).toBeUndefined();
  });

  it('prefijos y sufijos de clave: cliente, id_cliente, cod_cliente', () => {
    for (const col of ['Cliente', 'id_cliente', 'cod_cliente', 'Cliente_Ref']) {
      const a = analyze({
        sheets: [
          { name: 'Clientes', rows: [['Nombre'], ['Ana'], ['Bob']] },
          { name: 'Pedidos', rows: [[col], ['Ana'], ['Bob']] },
        ],
      });
      expect(ref(a, 'pedidos', a.tables[1].columns[0].name)).toEqual({ table: 'clientes', column: 'nombre' });
    }
  });

  it('dos columnas Código no se relacionan', () => {
    const codes = (n: number) => Array.from({ length: n }, (_, i) => [i + 1, `n${i}`]);
    const a = analyze({
      sheets: [
        { name: 'Productos', rows: [['Código', 'Nombre'], ...codes(20)] },
        { name: 'Proveedores', rows: [['Código', 'Nombre'], ...codes(5)] },
      ],
    });
    expect(a.tables.flatMap((t) => t.columns).every((c) => !c.references)).toBe(true);
  });

  it('texto coincidente con otro nombre no se relaciona', () => {
    const a = analyze({
      sheets: [
        { name: 'Clientes', rows: [['Ciudad'], ['Madrid'], ['Barcelona'], ['Valencia']] },
        { name: 'Pedidos', rows: [['Ciudad de entrega'], ['Madrid'], ['Barcelona']] },
      ],
    });
    expect(a.tables.flatMap((t) => t.columns).every((c) => !c.references)).toBe(true);
  });
});
