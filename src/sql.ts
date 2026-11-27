import type { Analysis, Column, Table, Value } from './model.js';
import { toIdentifier } from './names.js';

export interface SqlOptions {
  /** Incluir los datos como INSERT (por defecto, sí). */
  inserts?: boolean;
  /** Filas por INSERT (por defecto, 500). */
  batchSize?: number;
  /** Crear las tablas en este esquema. */
  schema?: string;
}

export const HEADER = [
  '-- Generado con xlsx-to-postgres: https://github.com/compyrat/xlsx-to-postgres',
  '-- Herramienta online: https://albertmarlet.com/herramientas/excel-a-sql/',
];

type Qualify = (name: string) => string;

export function quote(s: string): string {
  return `'${s.replace(/\u0000/g, '').replace(/'/g, "''")}'`;
}

const NUMERIC = /^-?\d+(\.\d+)?(e[+-]?\d+)?$/i;

function literal(v: Value, c: Column, q: Qualify): string {
  if (v === null) return 'null';
  if (c.lookup) return `(select id from ${q(c.lookup.table)} where ${c.lookup.column} = ${quote(String(v))})`;
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  if ((c.type === 'bigint' || c.type === 'numeric') && NUMERIC.test(v)) return v;
  return quote(v);
}

function createTable(t: Table, q: Qualify): string {
  const defs = [
    '  id bigint generated always as identity primary key',
    ...t.columns.map((c) => {
      const parts = [c.name, c.type];
      if (c.notNull) parts.push('not null');
      if (c.unique) parts.push('unique');
      if (c.references) parts.push(`references ${q(c.references.table)} (${c.references.column})`);
      return `  ${parts.join(' ')}`;
    }),
  ];
  return `create table ${q(t.name)} (\n${defs.join(',\n')}\n);`;
}

function insertRows(t: Table, q: Qualify, size: number): string[] {
  const out: string[] = [];
  const cols = t.columns.map((c) => c.name).join(', ');
  for (let i = 0; i < t.rows.length; i += size) {
    const rows = t.rows
      .slice(i, i + size)
      .map((r) => `  (${r.map((v, j) => literal(v, t.columns[j], q)).join(', ')})`);
    out.push(`insert into ${q(t.name)} (${cols}) values\n${rows.join(',\n')};`, '');
  }
  return out;
}

export function toSql(analysis: Analysis, opts: SqlOptions = {}): string {
  const { inserts = true } = opts;
  const batchSize = Number.isFinite(opts.batchSize) && opts.batchSize! >= 1 ? Math.floor(opts.batchSize!) : 500;
  let schema = opts.schema ? toIdentifier(opts.schema, 'datos') : undefined;
  // El prefijo pg_ está reservado para los esquemas del sistema.
  if (schema?.startsWith('pg_')) schema = `s_${schema}`;
  const q: Qualify = (name) => (schema ? `${schema}.${name}` : name);

  const out = [...HEADER, '', 'begin;', ''];
  if (schema) out.push(`create schema if not exists ${schema};`, '');
  for (const t of analysis.tables) out.push(createTable(t, q), '');
  if (inserts) for (const t of analysis.tables) out.push(...insertRows(t, q, batchSize));
  out.push('commit;', '');
  return out.join('\n');
}

/** Resumen en texto plano (para la CLI). */
export function summarize(a: Analysis): string {
  const lines: string[] = [];
  for (const t of a.tables) {
    lines.push(`${t.name} (${t.rows.length} filas)`);
    for (const c of t.columns) {
      const flags = [c.notNull && 'not null', c.unique && 'unique'].filter(Boolean).join(' ');
      const ref = c.references ? ` → ${c.references.table}.${c.references.column}` : '';
      lines.push(`  ${c.name}: ${c.type}${flags ? ` ${flags}` : ''}${ref}`);
    }
  }
  if (a.suggestions.length) {
    lines.push('', 'Sugerencias de normalización (usa --normalize <id> o --normalize all):');
    for (const s of a.suggestions) lines.push(`  ${s.id}: ${s.distinct} valores distintos en ${s.rows} filas → tabla ${s.newTable}`);
  }
  if (a.warnings.length) {
    lines.push('', 'Avisos:');
    for (const w of a.warnings) lines.push(`  - ${w.message}`);
  }
  return lines.join('\n');
}
