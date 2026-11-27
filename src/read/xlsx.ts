import readXlsxFile from 'read-excel-file/universal';
import { XlsxToPostgresError } from '../errors.js';
import type { Cell, Workbook } from '../model.js';

/** Lee un .xlsx (en el navegador o en Node). Las fórmulas llegan con su valor calculado. */
export async function readXlsx(input: ArrayBuffer | Blob | Uint8Array): Promise<Workbook> {
  const data =
    input instanceof Uint8Array
      ? (input.buffer.slice(input.byteOffset, input.byteOffset + input.byteLength) as ArrayBuffer)
      : input;
  try {
    const sheets = await readXlsxFile(data);
    return { sheets: sheets.map((s) => ({ name: s.sheet, rows: s.data as Cell[][] })) };
  } catch {
    throw new XlsxToPostgresError('No se ha podido leer el archivo. ¿Es un Excel (.xlsx) válido?');
  }
}
