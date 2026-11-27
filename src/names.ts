// Palabras reservadas de PostgreSQL (no se pueden usar como identificador sin comillas).
const RESERVED = new Set(
  (
    'all analyse analyze and any array as asc asymmetric authorization binary both case cast check collate ' +
    'collation column concurrently constraint create cross current_catalog current_date current_role ' +
    'current_schema current_time current_timestamp current_user default deferrable desc distinct do else end ' +
    'except false fetch for foreign freeze from full grant group having ilike in initially inner intersect into ' +
    'is isnull join lateral leading left like limit localtime localtimestamp natural not notnull null offset on ' +
    'only or order outer overlaps placing primary references returning right select session_user similar some ' +
    'symmetric system_user table tablesample then to trailing true union unique user using variadic verbose ' +
    'when where window with'
  ).split(' '),
);

const MAX = 63;

/** Convierte un texto libre en un identificador SQL seguro (nunca necesita comillas). */
export function toIdentifier(raw: string, fallback: string): string {
  let s = raw
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (!s) s = fallback;
  if (/^[0-9]/.test(s)) s = `c_${s}`;
  if (s.length > MAX) s = s.slice(0, MAX).replace(/_+$/, '');
  if (RESERVED.has(s)) s = `${s}_`;
  return s;
}

/** Identificadores únicos en orden; `taken` se actualiza con los nombres asignados. */
export function uniqueNames(raws: string[], fallback: (i: number) => string, taken = new Set<string>()): string[] {
  return raws.map((raw, i) => {
    const base = toIdentifier(raw, fallback(i));
    let name = base;
    for (let k = 2; taken.has(name); k++) {
      const suffix = `_${k}`;
      name = base.slice(0, MAX - suffix.length) + suffix;
    }
    taken.add(name);
    return name;
  });
}
