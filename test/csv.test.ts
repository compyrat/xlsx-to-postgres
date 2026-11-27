import { describe, expect, it } from 'vitest';
import { decodeText, readCsv } from '../src/read/csv';

describe('readCsv', () => {
  it('punto y coma, comillas, BOM y CRLF', () => {
    const wb = readCsv('﻿Nombre;Importe\r\n"Pérez; Ana";"1.234,56"\n"Dice ""hola""";\n', 'ventas');
    expect(wb).toEqual({
      sheets: [
        {
          name: 'ventas',
          rows: [
            ['Nombre', 'Importe'],
            ['Pérez; Ana', '1.234,56'],
            ['Dice "hola"', null],
          ],
        },
      ],
    });
  });

  it('coma como separador', () => {
    expect(readCsv('a,b\n1,2').sheets[0].rows).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
  });

  it('una sola columna: no divide por comas decimales', () => {
    expect(readCsv('Importe\n1,5\n2,25').sheets[0].rows).toEqual([['Importe'], ['1,5'], ['2,25']]);
  });

  it('tabuladores (TSV)', () => {
    expect(readCsv('a\tb\n1,5\t2\n').sheets[0].rows).toEqual([
      ['a', 'b'],
      ['1,5', '2'],
    ]);
  });
});

describe('decodeText', () => {
  const latin1 = new Uint8Array([
    ...[...'A'].map((c) => c.charCodeAt(0)), 0xf1, 0x6f, 0x3b, 0x44, 0x69, 0x72, 0x65, 0x63, 0x63, 0x69, 0xf3, 0x6e, 0x0a,
    ...[...'1;Calle Pe'].map((c) => c.charCodeAt(0)), 0xf1, 0x61, 0x0a,
  ]);
  it('windows-1252 cuando no es UTF-8 válido', () => {
    expect(decodeText(latin1)).toBe('Año;Dirección\n1;Calle Peña\n');
    expect(decodeText(latin1.buffer as ArrayBuffer)).toBe('Año;Dirección\n1;Calle Peña\n');
  });
  it('UTF-8 (con o sin BOM)', () => {
    const utf8 = new TextEncoder().encode('Año;Dirección\n');
    expect(decodeText(utf8)).toBe('Año;Dirección\n');
    expect(decodeText(new Uint8Array([0xef, 0xbb, 0xbf, ...utf8]))).toBe('Año;Dirección\n');
  });
});
