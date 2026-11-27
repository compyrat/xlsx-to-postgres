import writeXlsxFile from 'write-excel-file/node';

export const CLIENTES = ['Ana', 'Bob', 'Cid', 'Dani'];

/** Excel de ejemplo: Pedidos (primero, para probar el orden) y Clientes, con formatos españoles. */
export function sampleSheets() {
  const estados = ['Pendiente', 'Enviado', 'Entregado'];
  const pedidos: unknown[][] = [['Número', 'Cliente', 'Fecha', 'Importe', 'Estado']];
  for (let i = 1; i <= 12; i++) {
    pedidos.push([
      1000 + i,
      CLIENTES[i % 4],
      { value: new Date(Date.UTC(2026, 10, i)), format: 'dd/mm/yyyy' },
      `${i}.${String(i * 37).padStart(3, '0')},${String(i).padStart(2, '0')}`,
      estados[i % 3],
    ]);
  }
  const clientes: unknown[][] = [
    ['Nombre', 'Ciudad', 'Alta', 'Activo'],
    ...CLIENTES.map((n, i) => [n, i % 2 ? 'Madrid' : 'Barcelona', `0${i + 1}/03/2025`, i % 2 ? 'No' : 'Sí']),
  ];
  return [
    { sheet: 'Pedidos', data: pedidos },
    { sheet: 'Clientes', data: clientes },
  ];
}

export async function sampleXlsx(): Promise<Buffer> {
  return writeXlsxFile(sampleSheets() as never).toBuffer();
}
