import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { validateCommand } from '../../cli/commands/validate';
import { useTmpDir } from '../helpers';

const VALID_MANIFEST = `version: 1\nimports:\n  - ./instructions/global.yml\n`;

const VALID_INSTRUCTION = `kind: instruction\nid: global\nscope: global\ncontent: Keep it simple.\n`;

// Missing required 'id' field — Zod rejects it
const INVALID_INSTRUCTION = `kind: instruction\nscope: global\ncontent: Keep it simple.\n`;

const setupAiDir = async (dir: string, instruction: string): Promise<void> => {
  await mkdir(join(dir, '.ai', 'instructions'), { recursive: true });
  await writeFile(join(dir, '.ai', 'manifest.yml'), VALID_MANIFEST, 'utf-8');
  await writeFile(join(dir, '.ai', 'instructions', 'global.yml'), instruction, 'utf-8');
};

describe('validateCommand', () => {
  const tmp = useTmpDir('aio-validate');

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('does not call process.exit on a valid config', async () => {
    await setupAiDir(tmp.dir, VALID_INSTRUCTION);
    vi.spyOn(process, 'cwd').mockReturnValue(tmp.dir);
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const exitSpy = vi.spyOn(process, 'exit').mockImplementation(() => undefined as never);

    await validateCommand();

    expect(exitSpy).not.toHaveBeenCalled();
  });

  it('calls process.exit(1) when .ai/ directory is missing', async () => {
    vi.spyOn(process, 'cwd').mockReturnValue(tmp.dir);
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const exitSpy = vi.spyOn(process, 'exit').mockImplementation(() => undefined as never);

    await validateCommand();

    expect(exitSpy).toHaveBeenCalledWith(1);
  });

  it('calls process.exit(1) when config fails schema validation', async () => {
    await setupAiDir(tmp.dir, INVALID_INSTRUCTION);
    vi.spyOn(process, 'cwd').mockReturnValue(tmp.dir);
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const exitSpy = vi.spyOn(process, 'exit').mockImplementation(() => undefined as never);

    await validateCommand();

    expect(exitSpy).toHaveBeenCalledWith(1);
  });
});
