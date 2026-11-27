import { describe, expect, it } from 'vitest';
import { readCsv } from '../src/read/csv';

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
});
