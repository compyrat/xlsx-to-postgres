import { XlsxToPostgresError } from './errors.js';
import { inferColumn } from './infer.js';
import type { Analysis, Cell, Column, Table, Warning, Workbook } from './model.js';
import { toIdentifier, uniqueNames } from './names.js';
import { suggestNormalizations } from './normalize.js';
import { detectRelations } from './relations.js';
import { isEmpty } from './values.js';

export function analyze(workbook: Workbook): Analysis {
  const warnings: Warning[] = [];
  const usable: { source: string; header: Cell[]; rows: Cell[][] }[] = [];

  for (const sheet of workbook.sheets) {
    const filled = sheet.rows.filter((r) => r.some((c) => !isEmpty(c)));
    if (filled.length < 2) {
      warnings.push({ message: `La hoja «${sheet.name}» no tiene datos y se ha omitido.` });
      continue;
    }
    const [header, ...rows] = filled;
    usable.push({ source: sheet.name, header, rows });
  }
  if (!usable.length) throw new XlsxToPostgresError('El archivo no tiene ninguna hoja con datos.');

  const names = uniqueNames(
    usable.map((u) => u.source),
    (i) => `hoja_${i + 1}`,
  );
  const tables = usable.map((u, i) => buildTable(u.source, names[i], u.header, u.rows, warnings));
  const ordered = detectRelations(tables, warnings);
  return { tables: ordered, suggestions: suggestNormalizations(ordered), warnings };
}

function buildTable(source: string, name: string, header: Cell[], rows: Cell[][], warnings: Warning[]): Table {
  const cell = (r: Cell[], i: number) => r[i] ?? null;
  const width = rows.reduce((w, r) => Math.max(w, r.length), header.length);
  const headerWidth = header.reduce<number>((last, c, i) => (isEmpty(c) ? last : i + 1), 0);

  const keep: number[] = [];
  for (let i = 0; i < width; i++) {
    if (!isEmpty(cell(header, i)) || rows.some((r) => !isEmpty(cell(r, i)))) keep.push(i);
  }
  if (keep.some((i) => i >= headerWidth)) {
    warnings.push({ table: name, message: `La hoja «${source}» tiene celdas sin cabecera; se han creado columnas genéricas.` });
  }

  const headers = keep.map((i) => (isEmpty(cell(header, i)) ? '' : String(cell(header, i)).trim()));
  const raws = headers.map((h) => {
    if (toIdentifier(h, '') !== 'id') return h;
    warnings.push({
      table: name,
      column: 'id_original',
      message: `La columna «${h}» de «${source}» se ha renombrado a id_original porque «id» es la clave que se genera.`,
    });
    return 'id_original';
  });
  const columnNames = uniqueNames(raws, (j) => `columna_${keep[j] + 1}`, new Set(['id']));

  const inferred = keep.map((i) => inferColumn(rows.map((r) => cell(r, i))));
  const columns: Column[] = keep.map((_, j) => ({
    source: headers[j] || columnNames[j],
    name: columnNames[j],
    type: inferred[j].type,
    notNull: inferred[j].notNull,
    unique: inferred[j].unique,
  }));
  inferred.forEach((inf, j) => {
    if (inf.mixedExample === undefined) return;
    warnings.push({
      table: name,
      column: columnNames[j],
      message: `«${columns[j].source}» (${source}) mezcla tipos, p. ej. «${inf.mixedExample}»: se guarda como texto.`,
    });
  });

  return { source, name, columns, rows: rows.map((_, r) => inferred.map((inf) => inf.values[r])) };
}
