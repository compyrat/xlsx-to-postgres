# xlsx-to-postgres

Turn an Excel (`.xlsx`) or CSV file into PostgreSQL tables, foreign keys and `INSERT`s — and it understands Spanish formats (`1.234,56`, `31/12/2026`, `Sí/No`).

**Try it online, no install, your file never leaves your browser:** https://albertmarlet.com/herramientas/excel-a-sql/

```bash
npx xlsx-to-postgres pedidos.xlsx > schema.sql
```

## What it does

- One table per sheet, with clean `snake_case` names and an `id` identity primary key.
- Infers `bigint`, `numeric`, `date`, `timestamp`, `boolean` or `text`, plus `NOT NULL` and `UNIQUE`.
- Detects relations between sheets (`Pedidos.Cliente` → `clientes.nombre`) and creates the foreign keys.
- Suggests normalisation for repeated text columns (e.g. `Estado` → table `estados`) and applies it on request.
- Columns containing only Sí/No-like values (including SI/NO) are treated as booleans.
- Generates batched `INSERT`s inside a transaction.

## CLI

```
xlsx-to-postgres <file.xlsx|file.csv> [--no-inserts] [--normalize <ids|all>] [--schema <name>] [-o out.sql]
```

The SQL goes to stdout; a summary (tables, types, relations, suggestions, warnings) goes to stderr.

## Library

```ts
import { analyze, applySuggestions, readXlsx, toSql } from 'xlsx-to-postgres';

const analysis = analyze(await readXlsx(file)); // File/Blob/ArrayBuffer/Buffer
const sql = toSql(applySuggestions(analysis, analysis.suggestions.map((s) => s.id)));
```

Works in Node ≥ 20 and in the browser.

## En castellano

Convierte un Excel o CSV en tablas de PostgreSQL con sus relaciones y datos, entendiendo números, fechas y «Sí/No» en formato español. Puedes usarlo sin instalar nada en https://albertmarlet.com/herramientas/excel-a-sql/ (el archivo no sale de tu ordenador).

¿Tu empresa funciona con un Excel que se ha quedado pequeño? Lo convierto en una aplicación a medida: https://albertmarlet.com

## License

MIT © [Albert Marlet](https://albertmarlet.com)
