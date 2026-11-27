import type { Cell, ColumnType, Value } from './model.js';
import { fitsBigint, isEmpty, numberFormatFor, parseBoolean, parseNumberText, parseTemporal } from './values.js';

export interface Inferred {
  type: ColumnType;
  values: Value[];
  notNull: boolean;
  unique: boolean;
  /** Si la columna es texto pero la mayoría de valores tenían tipo, un valor que lo impidió. */
  mixedExample?: string;
}

function textOf(c: Cell): string {
  if (typeof c === 'string') return c.trim();
  if (typeof c === 'boolean') return c ? 'true' : 'false';
  if (c instanceof Date) return parseTemporal(c)?.value ?? c.toISOString();
  return String(c);
}

/** Devuelve un conversor a decimal canónico si todos los valores son números en un mismo formato. */
function numberParser(present: Cell[]): ((c: Cell) => string | undefined) | undefined {
  if (present.some((c) => typeof c !== 'string' && typeof c !== 'number')) return undefined;
  const texts = present.filter((c): c is string => typeof c === 'string');
  const format = texts.length ? numberFormatFor(texts) : 'es';
  if (!format) return undefined;
  const parse = (c: Cell) =>
    typeof c === 'number' ? (Number.isFinite(c) ? String(c) : undefined) : parseNumberText(c as string, format);
  return present.every((c) => parse(c) !== undefined) ? parse : undefined;
}

function looksTyped(c: Cell): boolean {
  if (typeof c !== 'string') return true;
  return (
    parseTemporal(c) !== undefined ||
    parseNumberText(c, 'es') !== undefined ||
    parseNumberText(c, 'en') !== undefined
  );
}

export function inferColumn(cells: Cell[]): Inferred {
  const present = cells.filter((c) => !isEmpty(c));

  const done = (type: ColumnType, convert: (c: Cell) => Value): Inferred => {
    const values = cells.map((c) => (isEmpty(c) ? null : convert(c)));
    const filled = values.filter((v) => v !== null);
    return {
      type,
      values,
      notNull: cells.length > 0 && filled.length === cells.length,
      // Solo texto y enteros pueden ser claves; un importe o una fecha sin repetir es casualidad.
      unique:
        (type === 'text' || type === 'bigint') &&
        filled.length >= 2 &&
        // Un índice btree no admite valores enormes: más de 255 caracteres no se propone como clave.
        (type !== 'text' || filled.every((v) => String(v).length <= 255)) &&
        new Set(filled.map(String)).size === filled.length,
    };
  };

  if (present.length === 0) return done('text', textOf);

  const bools = present.map(parseBoolean);
  if (
    bools.every((b) => b !== undefined) &&
    (present.some((c) => typeof c === 'boolean') || (bools.includes(true) && bools.includes(false)))
  ) {
    return done('boolean', (c) => parseBoolean(c)!);
  }

  const num = numberParser(present);
  if (num) {
    const integers = present.every((c) => {
      const n = num(c)!;
      return /^-?\d+$/.test(n) && fitsBigint(n);
    });
    return done(integers ? 'bigint' : 'numeric', (c) => num(c)!);
  }

  const temporals = present.map(parseTemporal);
  if (temporals.every((t) => t !== undefined)) {
    if (temporals.some((t) => t!.kind === 'timestamp')) {
      return done('timestamp', (c) => {
        const t = parseTemporal(c)!;
        return t.kind === 'date' ? `${t.value} 00:00:00` : t.value;
      });
    }
    return done('date', (c) => parseTemporal(c)!.value);
  }

  const result = done('text', textOf);
  const typed = present.filter(looksTyped).length;
  if (typed >= present.length / 2) {
    const odd = present.find((c) => !looksTyped(c));
    if (odd !== undefined) result.mixedExample = textOf(odd);
  }
  return result;
}
