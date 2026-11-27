import { readFile, writeFile } from 'node:fs/promises';
import { basename, extname } from 'node:path';
import { parseArgs } from 'node:util';
import { analyze, applySuggestions, decodeText, readCsv, readXlsx, summarize, toSql, XlsxToPostgresError } from './index.js';

const USAGE = `Uso: xlsx-to-postgres <archivo.xlsx|archivo.csv> [opciones]

  --no-inserts            solo las tablas, sin los datos
  --normalize <ids|all>   aplica sugerencias de normalización (ids separados por comas)
  --schema <nombre>       crea las tablas en ese esquema
  -o, --output <fichero>  escribe el SQL en un fichero en vez de en la salida estándar
  -h, --help              muestra esta ayuda`;

export interface CliResult {
  code: number;
  stdout: string;
  stderr: string;
}

const parse = (args: string[]) =>
  parseArgs({
    args,
    allowPositionals: true,
    options: {
      'no-inserts': { type: 'boolean' },
      normalize: { type: 'string' },
      schema: { type: 'string' },
      output: { type: 'string', short: 'o' },
      help: { type: 'boolean', short: 'h' },
    },
  });

const fail = (message: string): CliResult => ({ code: 1, stdout: '', stderr: `${message}\n` });

export async function run(args: string[]): Promise<CliResult> {
  let parsed: ReturnType<typeof parse>;
  try {
    parsed = parse(args);
  } catch (e) {
    return fail(`${(e as Error).message}\n\n${USAGE}`);
  }
  const { values, positionals } = parsed;
  if (values.help) return { code: 0, stdout: `${USAGE}\n`, stderr: '' };
  if (positionals.length !== 1) return fail(USAGE);
  const file = positionals[0];

  try {
    const data = await readFile(file);
    const workbook = /\.csv$/i.test(file)
      ? readCsv(decodeText(data), basename(file, extname(file)))
      : await readXlsx(data);
    let analysis = analyze(workbook);

    if (values.normalize) {
      const ids =
        values.normalize === 'all' ? analysis.suggestions.map((s) => s.id) : values.normalize.split(',').map((s) => s.trim());
      const unknown = ids.filter((id) => !analysis.suggestions.some((s) => s.id === id));
      if (unknown.length) return fail(`Sugerencia desconocida: ${unknown.join(', ')}`);
      analysis = applySuggestions(analysis, ids);
    }

    const sql = toSql(analysis, { inserts: !values['no-inserts'], schema: values.schema });
    const report = `${summarize(analysis)}\n`;
    if (values.output) {
      await writeFile(values.output, sql);
      return { code: 0, stdout: '', stderr: report };
    }
    return { code: 0, stdout: sql, stderr: report };
  } catch (e) {
    if (e instanceof XlsxToPostgresError) return fail(e.message);
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return fail(`No existe el archivo ${file}`);
    return fail(`Error: ${(e as Error).message}`);
  }
}
