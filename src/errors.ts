/** Error con un mensaje pensado para mostrarse tal cual al usuario. */
export class XlsxToPostgresError extends Error {
  override name = 'XlsxToPostgresError';
}
