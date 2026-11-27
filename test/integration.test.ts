import { PGlite } from '@electric-sql/pglite';
import { describe, expect, it } from 'vitest';
import { analyze, applySuggestions, readXlsx, toSql } from '../src/index';
import writeXlsxFile from 'write-excel-file/node';
import { sampleXlsx } from './fixtures';

async function run(sql: string) {
  const db = new PGlite();
  await db.exec(sql);
  return db;
}

describe('de Excel a Postgres', () => {
  it('lee el Excel y deduce tipos, relaciones y sugerencias', async () => {
    const a = analyze(await readXlsx(await sampleXlsx()));
    expect(a.tables.map((t) => t.name)).toEqual(['clientes', 'pedidos']);
    const pedidos = a.tables[1];
    expect(pedidos.columns.map((c) => [c.name, c.type])).toEqual([
      ['numero', 'bigint'],
      ['cliente', 'text'],
      ['fecha', 'date'],
      ['importe', 'numeric'],
      ['estado', 'text'],
    ]);
    expect(pedidos.columns[1].references).toEqual({ table: 'clientes', column: 'nombre' });
    expect(a.tables[0].columns.map((c) => c.type)).toEqual(['text', 'text', 'date', 'boolean']);
    expect(a.suggestions.map((s) => s.id)).toEqual(['pedidos.estado']);
  });

  it('el SQL se ejecuta y la clave foránea funciona', async () => {
    const a = analyze(await readXlsx(await sampleXlsx()));
    const db = await run(toSql(a));
    expect((await db.query<{ n: number }>('select count(*)::int as n from pedidos')).rows[0].n).toBe(12);
    expect((await db.query<{ s: string }>('select sum(importe)::text as s from pedidos where numero = 1001')).rows[0].s).toBe('1037.01');
    await expect(db.exec("insert into pedidos (numero, cliente) values (9999, 'Nadie')")).rejects.toThrow();
  });

  it('con normalización aplicada', async () => {
    const a = analyze(await readXlsx(await sampleXlsx()));
    const db = await run(toSql(applySuggestions(a, ['pedidos.estado'])));
    expect((await db.query<{ n: number }>('select count(*)::int as n from estados')).rows[0].n).toBe(3);
    const joined = await db.query<{ n: number }>(
      "select count(*)::int as n from pedidos p join estados e on e.id = p.estado_id where e.nombre = 'Enviado'",
    );
    expect(joined.rows[0].n).toBe(4);
  });
});

describe('fechas con hora', () => {
  it('ida y vuelta por xlsx conserva los minutos exactos', async () => {
    const rows: unknown[][] = [['Momento']];
    const expected: string[] = [];
    for (let i = 0; i < 3000; i++) {
      const ms = Date.UTC(2026, 10, 27, 0, 0) + i * 7 * 60_000 + i * 86_400_000 * 0.37 - ((i * 86_400_000 * 0.37) % 60_000);
      rows.push([{ value: new Date(ms), format: 'dd/mm/yyyy hh:mm' }]);
      expected.push(new Date(ms).toISOString().slice(0, 16).replace('T', ' ') + ':00');
    }
    const buf = await writeXlsxFile([{ sheet: 'Datos', data: rows }] as never).toBuffer();
    const a = analyze(await readXlsx(buf));
    expect(a.tables[0].columns[0].type).toBe('timestamp');
    expect(a.tables[0].rows.map((r) => r[0])).toEqual(expected);
  });

  it('un texto de 3000 caracteres no rompe el SQL ni la unicidad', async () => {
    const a = analyze({
      sheets: [{ name: 'Notas', rows: [['Texto'], ['a'.repeat(3000)], ['b'.repeat(3000)]] }],
    });
    expect(a.tables[0].columns[0].unique).toBe(false);
    const db = await run(toSql(a));
    const r = await db.query<{ n: number }>('select count(*)::int as n from notas');
    expect(r.rows[0].n).toBe(2);
  });
});
