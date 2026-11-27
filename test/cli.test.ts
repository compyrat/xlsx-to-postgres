import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { run } from '../src/cli';
import { sampleXlsx } from './fixtures';

let dir: string;
let file: string;

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'x2p-'));
  file = join(dir, 'pedidos.xlsx');
  await writeFile(file, await sampleXlsx());
});

describe('cli', () => {
  it('escribe el SQL en stdout y el resumen en stderr', async () => {
    const r = await run([file]);
    expect(r.code).toBe(0);
    expect(r.stdout).toContain('create table pedidos (');
    expect(r.stdout).toContain('insert into pedidos');
    expect(r.stderr).toContain('pedidos.estado');
  });

  it('normaliza y omite datos', async () => {
    const r = await run([file, '--normalize', 'all', '--no-inserts']);
    expect(r.stdout).toContain('create table estados (');
    expect(r.stdout).not.toContain('insert into');
  });

  it('escribe en fichero con -o', async () => {
    const out = join(dir, 'out.sql');
    const r = await run([file, '-o', out]);
    expect(r.stdout).toBe('');
    expect(await readFile(out, 'utf8')).toContain('create table clientes (');
  });

  it('lee CSV', async () => {
    const csv = join(dir, 'gastos.csv');
    await writeFile(csv, 'Concepto;Importe\nLuz;45,10\nAgua;20\n');
    const r = await run([csv]);
    expect(r.stdout).toContain('create table gastos (');
    expect(r.stdout).toContain('importe numeric');
  });

  it('lee CSV en windows-1252', async () => {
    const csv = join(dir, 'latin.csv');
    const text = 'Año;Dirección\n1;Calle Peña\n2;Plaza Mayor\n';
    const bytes = Uint8Array.from([...text].map((c) => ({ ñ: 0xf1, ó: 0xf3 })[c as 'ñ' | 'ó'] ?? c.charCodeAt(0)));
    await writeFile(csv, bytes);
    const r = await run([csv]);
    expect(r.stdout).toContain('  ano ');
    expect(r.stdout).toContain('  direccion ');
    expect(r.stdout).toContain("'Calle Peña'");
  });

  it('errores', async () => {
    expect((await run([])).code).toBe(1);
    expect((await run([join(dir, 'no.xlsx')])).stderr).toContain('No existe');
    expect((await run([file, '--normalize', 'x.y'])).stderr).toContain('x.y');
    expect((await run([file, '--nope'])).code).toBe(1);
    expect((await run(['--help'])).stdout).toContain('Uso:');
  });
});
