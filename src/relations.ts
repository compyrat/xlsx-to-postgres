import type { Column, Table, Warning } from './model.js';

/** Raíz aproximada para comparar singular/plural en castellano: clientes ~ cliente, proveedores ~ proveedor. */
const stem = (s: string) => s.replace(/s$/, '').replace(/e$/, '');

function similar(column: string, table: string, key: string): boolean {
  return stem(column) === stem(table) || column === key;
}

interface Candidate {
  table: Table;
  column: Column;
  score: number;
  overlap: number;
}

export function detectRelations(tables: Table[], warnings: Warning[]): Table[] {
  for (const table of tables) {
    table.columns.forEach((col, i) => {
      if (col.references || (col.type !== 'text' && col.type !== 'bigint')) return;
      const filled = table.rows.map((r) => r[i]).filter((v) => v !== null);
      if (filled.length < 2) return;
      const values = new Set(filled.map(String));

      let best: Candidate | undefined;
      for (const target of tables) {
        if (target === table) continue;
        target.columns.forEach((key, j) => {
          if (!key.unique || !key.notNull || key.type !== col.type) return;
          const keys = new Set(target.rows.map((r) => String(r[j])));
          if (![...values].every((v) => keys.has(v))) return;
          const score = similar(col.name, target.name, key.name) ? 1 : 0;
          // Los enteros encajan por casualidad con demasiada facilidad: exigimos nombre parecido.
          if (col.type === 'bigint' && score === 0) return;
          const overlap = values.size / keys.size;
          if (!best || score > best.score || (score === best.score && overlap > best.overlap)) {
            best = { table: target, column: key, score, overlap };
          }
        });
      }
      if (best) col.references = { table: best.table.name, column: best.column.name };
    });
  }
  return orderTables(tables, warnings);
}

/** Orden topológico (referenciadas primero). Las claves de un ciclo se eliminan con aviso. */
export function orderTables(tables: Table[], warnings: Warning[]): Table[] {
  const exists = new Set(tables.map((t) => t.name));
  const deps = (t: Table) =>
    t.columns.map((c) => c.references?.table).filter((n): n is string => !!n && n !== t.name && exists.has(n));

  const result: Table[] = [];
  const placed = new Set<string>();
  let pending = [...tables];
  while (pending.length) {
    const ready = pending.filter((t) => deps(t).every((d) => placed.has(d)));
    if (!ready.length) {
      const cycle = new Set(pending.map((t) => t.name));
      for (const t of pending) {
        for (const c of t.columns) {
          if (!c.references || c.lookup || !cycle.has(c.references.table)) continue;
          warnings.push({
            table: t.name,
            column: c.name,
            message: `Relación circular: se omite la clave foránea ${t.name}.${c.name} → ${c.references.table}.`,
          });
          delete c.references;
        }
      }
      continue;
    }
    for (const t of ready) {
      result.push(t);
      placed.add(t.name);
    }
    pending = pending.filter((t) => !placed.has(t.name));
  }
  return result;
}
