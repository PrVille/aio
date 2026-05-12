import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { updateSchemaCommand } from '../../cli/commands/update-schema';
import { AIO_SCHEMA } from '../../schema';
import { useTmpDir } from '../helpers';

describe('updateSchemaCommand', () => {
  const tmp = useTmpDir('aio-update-schema');

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('writes schema.json matching AIO_SCHEMA to .ai/', async () => {
    await mkdir(join(tmp.dir, '.ai'), { recursive: true });
    vi.spyOn(process, 'cwd').mockReturnValue(tmp.dir);
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const exitSpy = vi.spyOn(process, 'exit').mockImplementation(() => undefined as never);

    await updateSchemaCommand();

    expect(exitSpy).not.toHaveBeenCalled();
    const raw = await readFile(join(tmp.dir, '.ai', 'schema.json'), 'utf-8');
    expect(JSON.parse(raw)).toEqual(AIO_SCHEMA);
  });

  it('overwrites an existing schema.json', async () => {
    await mkdir(join(tmp.dir, '.ai'), { recursive: true });
    await writeFile(join(tmp.dir, '.ai', 'schema.json'), '{}', 'utf-8');
    vi.spyOn(process, 'cwd').mockReturnValue(tmp.dir);
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(process, 'exit').mockImplementation(() => undefined as never);

    await updateSchemaCommand();

    const raw = await readFile(join(tmp.dir, '.ai', 'schema.json'), 'utf-8');
    expect(JSON.parse(raw)).toEqual(AIO_SCHEMA);
  });

  it('schema.json is newline-terminated', async () => {
    await mkdir(join(tmp.dir, '.ai'), { recursive: true });
    vi.spyOn(process, 'cwd').mockReturnValue(tmp.dir);
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(process, 'exit').mockImplementation(() => undefined as never);

    await updateSchemaCommand();

    const raw = await readFile(join(tmp.dir, '.ai', 'schema.json'), 'utf-8');
    expect(raw.endsWith('\n')).toBe(true);
  });

  it('calls process.exit(1) when .ai/ directory is missing', async () => {
    vi.spyOn(process, 'cwd').mockReturnValue(tmp.dir);
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const exitSpy = vi.spyOn(process, 'exit').mockImplementation(() => undefined as never);

    await updateSchemaCommand();

    expect(exitSpy).toHaveBeenCalledWith(1);
  });
});
