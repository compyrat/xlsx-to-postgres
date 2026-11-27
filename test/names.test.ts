import { describe, expect, it } from 'vitest';
import { toIdentifier, uniqueNames } from '../src/names';

describe('toIdentifier', () => {
  it('limpia acentos, espacios, símbolos y mayúsculas', () => {
    expect(toIdentifier('Fecha de entrega', 'x')).toBe('fecha_de_entrega');
    expect(toIdentifier('Año / Ñandú', 'x')).toBe('ano_nandu');
    expect(toIdentifier('  Col·lecció  ', 'x')).toBe('col_leccio');
  });
  it('usa el nombre de reserva si queda vacío', () => {
    expect(toIdentifier('¿?', 'columna_3')).toBe('columna_3');
  });
  it('prefija los que empiezan por dígito', () => {
    expect(toIdentifier('2026 ventas', 'x')).toBe('c_2026_ventas');
  });
  it('evita palabras reservadas de Postgres', () => {
    expect(toIdentifier('Order', 'x')).toBe('order_');
    expect(toIdentifier('user', 'x')).toBe('user_');
  });
  it('recorta a 63 caracteres', () => {
    expect(toIdentifier('a'.repeat(80), 'x')).toHaveLength(63);
  });
});

describe('uniqueNames', () => {
  it('numera duplicados y respeta los nombres ocupados', () => {
    expect(uniqueNames(['Nombre', 'nombre', 'NOMBRE', 'id'], (i) => `c${i}`, new Set(['id']))).toEqual([
      'nombre',
      'nombre_2',
      'nombre_3',
      'id_2',
    ]);
  });
});
