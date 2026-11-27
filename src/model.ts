/** Celda tal como sale del lector. */
export type Cell = string | number | boolean | Date | null;

export interface Sheet {
  name: string;
  rows: Cell[][];
}

export interface Workbook {
  sheets: Sheet[];
}

export type ColumnType = 'bigint' | 'numeric' | 'date' | 'timestamp' | 'boolean' | 'text';

/** Valor ya convertido: números y fechas como texto canónico ("1234.56", "2026-12-31"). */
export type Value = string | boolean | null;

export interface Column {
  /** Cabecera original del Excel. */
  source: string;
  name: string;
  type: ColumnType;
  notNull: boolean;
  unique: boolean;
  references?: { table: string; column: string };
  /** Columna normalizada: los valores son texto y se resuelven a id con una subconsulta. */
  lookup?: { table: string; column: string };
}

export interface Table {
  /** Nombre original de la hoja. */
  source: string;
  name: string;
  columns: Column[];
  rows: Value[][];
}

export interface Suggestion {
  id: string;
  table: string;
  column: string;
  source: string;
  newTable: string;
  distinct: number;
  rows: number;
}

export interface Warning {
  table?: string;
  column?: string;
  message: string;
}

export interface Analysis {
  tables: Table[];
  suggestions: Suggestion[];
  warnings: Warning[];
}
