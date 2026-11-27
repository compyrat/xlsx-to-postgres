import { PGlite } from '@electric-sql/pglite';
import { describe, expect, it } from 'vitest';
import { analyze, applySuggestions, readXlsx, toSql } from '../src/index';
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
