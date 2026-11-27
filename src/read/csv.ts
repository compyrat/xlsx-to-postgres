import type { Cell, Workbook } from '../model.js';

function detectSeparator(src: string): ';' | ',' {
  const first = (src.split(/\r?\n/, 1)[0] ?? '').replace(/"[^"]*"/g, '');
  const count = (ch: string) => first.split(ch).length - 1;
  return count(';') > count(',') ? ';' : ',';
}

/** CSV (RFC 4180) a un Workbook de una hoja. Detecta `;` (Excel en castellano) o `,`. */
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
    } else if (ch === sep) {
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
