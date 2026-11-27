import { describe, expect, it } from 'vitest';
import { analyze } from '../src/analyze';
import { quote, summarize, toSql } from '../src/sql';

const a = analyze({
  sheets: [
    { name: 'Clientes', rows: [['Nombre', 'Saldo', 'Activo'], ["O'Brien", '1.234,5', 'Sí'], ['Ana', '1.234,5', 'No'], ['Bob', null, 'Sí']] },
  ],
});

describe('toSql', () => {
  it('escapa comillas y elimina caracteres nulos', () => {
    expect(quote("O'Brien")).toBe("'O''Brien'");
    expect(quote('a\u0000b')).toBe("'ab'");
  });

  it('crea la tabla con id, tipos y restricciones', () => {
    const sql = toSql(a);
    expect(sql).toContain('begin;');
    expect(sql).toContain('commit;');
    expect(sql).toContain(
      'create table clientes (\n  id bigint generated always as identity primary key,\n  nombre text not null unique,\n  saldo numeric,\n  activo boolean not null\n);',
    );
    expect(sql).toContain("('O''Brien', 1234.5, true)");
    expect(sql).toContain("('Bob', null, true)");
  });

  it('inserta por lotes', () => {
    expect(toSql(a, { batchSize: 2 }).match(/insert into clientes/g)).toHaveLength(2);
  });

  it('sin inserts', () => {
    expect(toSql(a, { inserts: false })).not.toContain('insert into');
  });

  it('con esquema', () => {
    const sql = toSql(a, { schema: 'Mi Esquema' });
    expect(sql).toContain('create schema if not exists mi_esquema;');
    expect(sql).toContain('create table mi_esquema.clientes (');
    expect(sql).toContain('insert into mi_esquema.clientes');
  });

  it('resumen legible', () => {
    expect(summarize(a)).toContain('clientes (3 filas)');
    expect(summarize(a)).toContain('nombre: text not null unique');
  });
});

describe('toSql: opciones', () => {
  it.each([0, -1, NaN, Infinity, 'x' as unknown as number])('batchSize inválido (%s) produce SQL válido', (batchSize) => {
    const sql = toSql(a, { batchSize });
    expect(sql).toContain('insert into clientes');
    expect(sql.match(/insert into/g)).toHaveLength(1);
  });

  it('batchSize decimal se redondea hacia abajo', () => {
    expect(toSql(a, { batchSize: 1.9 }).match(/insert into/g)).toHaveLength(3);
  });

  it('un esquema que empieza por pg_ recibe el prefijo s_', () => {
    const sql = toSql(a, { schema: 'pg_datos' });
    expect(sql).toContain('create schema if not exists s_pg_datos;');
    expect(sql).toContain('create table s_pg_datos.clientes');
  });
});
