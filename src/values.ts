import type { Cell } from './model.js';

export function isEmpty(c: Cell | undefined): boolean {
  return c === null || c === undefined || (typeof c === 'string' && c.trim() === '');
}

/** Minúsculas, sin acentos y sin espacios en los extremos. */
export function fold(s: string): string {
  return s.trim().normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

const TRUE_WORDS = new Set(['si', 'true', 'verdadero']);
const FALSE_WORDS = new Set(['no', 'false', 'falso']);

export function parseBoolean(c: Cell): boolean | undefined {
  if (typeof c === 'boolean') return c;
  if (typeof c !== 'string') return undefined;
  const f = fold(c);
  if (TRUE_WORDS.has(f)) return true;
  if (FALSE_WORDS.has(f)) return false;
  return undefined;
}

export type NumberFormat = 'es' | 'en';

const PATTERNS: Record<NumberFormat, RegExp[]> = {
  es: [/^-?\d{1,3}(\.\d{3})+(,\d+)?$/, /^-?\d+(,\d+)?$/],
  en: [/^-?\d{1,3}(,\d{3})+(\.\d+)?$/, /^-?\d+(\.\d+)?$/],
};

/** Número en texto → decimal canónico ("-1234.56"), o undefined si no lo es en ese formato. */
export function parseNumberText(text: string, format: NumberFormat): string | undefined {
  const s = text.trim();
  // Códigos con ceros a la izquierda (00123, códigos postales) se quedan como texto.
  if (/^-?0\d/.test(s)) return undefined;
  if (!PATTERNS[format].some((r) => r.test(s))) return undefined;
  return format === 'es' ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
}

/** Formato que encaja con todos los textos; si encajan los dos, español. */
export function numberFormatFor(texts: string[]): NumberFormat | undefined {
  if (texts.every((t) => parseNumberText(t, 'es') !== undefined)) return 'es';
  if (texts.every((t) => parseNumberText(t, 'en') !== undefined)) return 'en';
  return undefined;
}

const BIGINT_MAX = 9223372036854775807n;

export function fitsBigint(integer: string): boolean {
  const b = BigInt(integer);
  return b <= BIGINT_MAX && b >= -BIGINT_MAX - 1n;
}

export interface Temporal {
  kind: 'date' | 'timestamp';
  value: string;
}

const pad = (n: number, width = 2) => String(n).padStart(width, '0');

function build(y: number, m: number, d: number, time: number[] = []): Temporal | undefined {
  const [hh, mi, ss] = time;
  if (y < 1 || y > 9999) return undefined;
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCFullYear(y); // Date.UTC trata los años 0–99 como 1900–1999
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return undefined;
  const date = `${pad(y, 4)}-${pad(m)}-${pad(d)}`;
  if (hh === undefined) return { kind: 'date', value: date };
  if (hh > 23 || mi > 59 || ss > 59) return undefined;
  return { kind: 'timestamp', value: `${date} ${pad(hh)}:${pad(mi)}:${pad(ss)}` };
}

const TIME = '(?:[ T](\\d{1,2}):(\\d{2})(?::(\\d{2}))?)?';
const DMY = new RegExp(`^(\\d{1,2})[/-](\\d{1,2})[/-](\\d{4}|\\d{2})${TIME}$`);
const YMD = new RegExp(`^(\\d{4})-(\\d{1,2})-(\\d{1,2})${TIME}$`);

function timeParts(m: RegExpExecArray): number[] {
  return m[4] === undefined ? [] : [Number(m[4]), Number(m[5]), m[6] === undefined ? 0 : Number(m[6])];
}

/** Fecha o fecha-hora (siempre día/mes en texto). Las fechas nativas se leen en UTC. */
export function parseTemporal(c: Cell): Temporal | undefined {
  if (c instanceof Date) {
    if (Number.isNaN(c.getTime())) return undefined;
    // Las fechas nativas salen de un número decimal: 00:30 puede llegar como 00:29:59.999.
    const d = new Date(Math.round(c.getTime() / 1000) * 1000);
    const time = [d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds()];
    return build(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), time.some(Boolean) ? time : []);
  }
  if (typeof c !== 'string') return undefined;
  const s = c.trim();
  let m = DMY.exec(s);
  if (m) {
    let y = Number(m[3]);
    if (m[3].length === 2) y += y < 70 ? 2000 : 1900;
    return build(y, Number(m[2]), Number(m[1]), timeParts(m));
  }
  m = YMD.exec(s);
  if (m) return build(Number(m[1]), Number(m[2]), Number(m[3]), timeParts(m));
  return undefined;
}
