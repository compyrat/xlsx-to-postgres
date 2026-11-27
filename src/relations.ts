import type { Column, Table, Warning } from './model.js';

/** Raíz aproximada para comparar singular/plural en castellano: clientes ~ cliente, proveedores ~ proveedor. */
const stem = (s: string) => s.replace(/s$/, '').replace(/e$/, '');

const KEY_PREFIXES = ['id_', 'cod_', 'codigo_', 'num_', 'numero_', 'ref_'];
const KEY_SUFFIXES = ['_id', '_cod', '_codigo', '_num', '_numero', '_ref'];

/** Quita como máximo un prefijo y un sufijo de clave (id_, _codigo…). */
function stripKeyAffixes(name: string): string {
  let s = name;
  const prefix = KEY_PREFIXES.find((p) => s.startsWith(p) && s.length > p.length);
  if (prefix) s = s.slice(prefix.length);
  const suffix = KEY_SUFFIXES.find((x) => s.endsWith(x) && s.length > x.length);
  if (suffix) s = s.slice(0, -suffix.length);
  return s;
}

function similar(column: string, table: string): boolean {
  return stem(stripKeyAffixes(column)) === stem(table);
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
          // Los valores encajan por casualidad con facilidad: siempre exigimos nombre parecido.
          if (!similar(col.name, target.name)) return;
          const score = 1;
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
      const component = cycleComponents(pending, deps);
      for (const t of pending) {
        for (const c of t.columns) {
          const target = c.references?.table;
          if (!c.references || c.lookup || !target || component.get(target) === undefined) continue;
          if (component.get(target) !== component.get(t.name)) continue;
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

/** Componentes fuertemente conexos (Tarjan) entre las tablas pendientes: nombre de tabla → id de componente. */
function cycleComponents(pending: Table[], deps: (t: Table) => string[]): Map<string, number> {
  const names = new Set(pending.map((t) => t.name));
  const edges = new Map(pending.map((t) => [t.name, deps(t).filter((d) => names.has(d))]));
  const index = new Map<string, number>();
  const low = new Map<string, number>();
  const onStack = new Set<string>();
  const stack: string[] = [];
  const component = new Map<string, number>();
  let counter = 0;
  let components = 0;

  const visit = (v: string) => {
    index.set(v, counter);
    low.set(v, counter++);
    stack.push(v);
    onStack.add(v);
    for (const w of edges.get(v)!) {
      if (!index.has(w)) {
        visit(w);
        low.set(v, Math.min(low.get(v)!, low.get(w)!));
      } else if (onStack.has(w)) {
        low.set(v, Math.min(low.get(v)!, index.get(w)!));
      }
    }
    if (low.get(v) === index.get(v)) {
      let w: string;
      do {
        w = stack.pop()!;
        onStack.delete(w);
        component.set(w, components);
      } while (w !== v);
      components++;
    }
  };
  for (const t of pending) if (!index.has(t.name)) visit(t.name);
  return component;
}
