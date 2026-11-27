import type { Cell, Workbook } from '../model.js';

/** Separador según la primera línea (fuera de comillas); undefined si no hay ninguno: una sola columna. */
function detectSeparator(src: string): ';' | ',' | '\t' | undefined {
  const first = (src.split(/\r?\n/, 1)[0] ?? '').replace(/"[^"]*"/g, '');
  const count = (ch: string) => first.split(ch).length - 1;
  const [semi, comma, tab] = [count(';'), count(','), count('\t')];
  if (tab > semi && tab > comma) return '\t';
  if (semi === 0 && comma === 0) return undefined;
  return semi > comma ? ';' : ',';
}

/** Decodifica los bytes de un texto: UTF-8 (sin BOM) o, si no es válido, windows-1252 (Excel en castellano). */
export function decodeText(bytes: Uint8Array | ArrayBuffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes).replace(/^\uFEFF/, '');
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

/** CSV (RFC 4180) a un Workbook de una hoja. Detecta `;` (Excel en castellano), `,` o tabulador. */
export function readCsv(text: string, name = 'datos'): Workbook {
  const src = text.replace(/^﻿/, '');
  const sep = detectSeparator(src);
  const rows: Cell[][] = [];
  let row: Cell[] = [];
  let field = '';
  let quoted = false;
  const endField = () => {
    row.push(field === '' ? null : field);
    field = '';
  };

  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        quoted = false;
      } else {
        field += ch;
      }
    } else if (ch === '"' && field === '') {
      quoted = true;
    } else if (sep !== undefined && ch === sep) {
      endField();
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      endField();
      rows.push(row);
      row = [];
    } else {
      field += ch;
    }
  }
  if (field !== '' || row.length) {
    endField();
    rows.push(row);
  }
  return { sheets: [{ name, rows }] };
}
