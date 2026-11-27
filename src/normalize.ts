import type { Analysis, Suggestion, Table } from './model.js';
import { toIdentifier } from './names.js';
import { orderTables } from './relations.js';

export const plural = (s: string) => (/[aeiou]$/.test(s) ? `${s}s` : `${s}es`);

export function suggestNormalizations(tables: Table[]): Suggestion[] {
  const taken = new Set(tables.map((t) => t.name));
  const out: Suggestion[] = [];
  for (const t of tables) {
    t.columns.forEach((c, i) => {
      if (c.type !== 'text' || c.unique || c.references) return;
      const values = t.rows.map((r) => r[i]).filter((v): v is string => typeof v === 'string');
      const distinct = new Set(values).size;
      if (values.some((v) => v.length > 255)) return;
      if (values.length < 10 || distinct < 2 || distinct > values.length / 2) return;
      const base = toIdentifier(plural(c.name), c.name);
      let newTable = base;
      for (let k = 2; taken.has(newTable); k++) newTable = `${base}_${k}`;
      taken.add(newTable);
      out.push({ id: `${t.name}.${c.name}`, table: t.name, column: c.name, source: c.source, newTable, distinct, rows: values.length });
    });
  }
  return out;
}

/** Devuelve un análisis nuevo con las sugerencias indicadas aplicadas. */
export function applySuggestions(analysis: Analysis, ids: string[]): Analysis {
  const tables: Table[] = structuredClone(analysis.tables);
  const warnings = [...analysis.warnings];
  for (const s of analysis.suggestions.filter((x) => ids.includes(x.id))) {
    const table = tables.find((t) => t.name === s.table)!;
    const i = table.columns.findIndex((c) => c.name === s.column);
    const col = table.columns[i];
    const values = [...new Set(table.rows.map((r) => r[i]).filter((v): v is string => typeof v === 'string'))];
    tables.push({
      source: col.source,
      name: s.newTable,
      columns: [{ source: col.source, name: 'nombre', type: 'text', notNull: true, unique: true }],
      rows: values.map((v) => [v]),
    });
    const taken = new Set(['id', ...table.columns.map((c) => c.name)]);
    let name = `${col.name}_id`;
    for (let k = 2; taken.has(name); k++) name = `${col.name}_id_${k}`;
    table.columns[i] = {
      ...col,
      name,
      type: 'bigint',
      unique: false,
      references: { table: s.newTable, column: 'id' },
      lookup: { table: s.newTable, column: 'nombre' },
    };
  }
  return {
    tables: orderTables(tables, warnings),
    suggestions: analysis.suggestions.filter((s) => !ids.includes(s.id)),
    warnings,
  };
}
