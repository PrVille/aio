import { cp, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { glob } from 'glob';
import { checkCommand, checkFiles, findExtraFiles } from '../../cli/commands/check';
import { generateCommand } from '../../cli/commands/generate';
import { useTmpDir } from '../helpers';

const FIXTURES = join(fileURLToPath(import.meta.url), '..', 'fixtures');
const FULL = join(FIXTURES, 'full');

// ---------------------------------------------------------------------------
// checkFiles
// ---------------------------------------------------------------------------

describe('checkFiles', () => {
  const tmp = useTmpDir('aio-check');

  it('returns ok when file content matches exactly', async () => {
    await mkdir(join(tmp.dir, '.claude'), { recursive: true });
    await writeFile(join(tmp.dir, '.claude', 'CLAUDE.md'), 'Hello\n', 'utf-8');

    const results = await checkFiles([{ path: '.claude/CLAUDE.md', content: 'Hello\n' }], tmp.dir);

    expect(results).toEqual([{ path: '.claude/CLAUDE.md', status: 'ok' }]);
  });

  it('returns outdated when file exists but content differs', async () => {
    await mkdir(join(tmp.dir, '.claude'), { recursive: true });
    await writeFile(join(tmp.dir, '.claude', 'CLAUDE.md'), 'old\n', 'utf-8');

    const results = await checkFiles([{ path: '.claude/CLAUDE.md', content: 'new\n' }], tmp.dir);

    expect(results).toEqual([{ path: '.claude/CLAUDE.md', status: 'outdated' }]);
  });

  it('returns missing when file does not exist', async () => {
    const results = await checkFiles([{ path: '.claude/CLAUDE.md', content: 'x\n' }], tmp.dir);

    expect(results).toEqual([{ path: '.claude/CLAUDE.md', status: 'missing' }]);
  });

  it('handles multiple files with mixed statuses', async () => {
    await mkdir(join(tmp.dir, '.claude', 'rules'), { recursive: true });
    await writeFile(join(tmp.dir, '.claude', 'CLAUDE.md'), 'match\n', 'utf-8');
    await writeFile(join(tmp.dir, '.claude', 'rules', 'ts.md'), 'stale\n', 'utf-8');
    // .claude/agents/reviewer.md intentionally absent

    const results = await checkFiles(
      [
        { path: '.claude/CLAUDE.md', content: 'match\n' },
        { path: '.claude/rules/ts.md', content: 'updated\n' },
        { path: '.claude/agents/reviewer.md', content: 'content\n' },
      ],
      tmp.dir
    );

    expect(results).toEqual([
      { path: '.claude/CLAUDE.md', status: 'ok' },
      { path: '.claude/rules/ts.md', status: 'outdated' },
      { path: '.claude/agents/reviewer.md', status: 'missing' },
    ]);
  });
});

// ---------------------------------------------------------------------------
// findExtraFiles
// ---------------------------------------------------------------------------

describe('findExtraFiles', () => {
  const tmp = useTmpDir('aio-extras');

  it('returns empty when all disk files are in the generated set', async () => {
    await mkdir(join(tmp.dir, '.claude', 'rules'), { recursive: true });
    await writeFile(join(tmp.dir, '.claude', 'rules', 'ts.md'), 'x', 'utf-8');

    const extras = await findExtraFiles(new Set(['.claude/rules/ts.md']), ['.claude'], tmp.dir);

    expect(extras).toEqual([]);
  });

  it('reports files present on disk but absent from generated set', async () => {
    await mkdir(join(tmp.dir, '.claude', 'rules'), { recursive: true });
    await writeFile(join(tmp.dir, '.claude', 'rules', 'ts.md'), 'generated', 'utf-8');
    await writeFile(join(tmp.dir, '.claude', 'rules', 'old.md'), 'stale', 'utf-8');

    const extras = await findExtraFiles(new Set(['.claude/rules/ts.md']), ['.claude'], tmp.dir);

    expect(extras).toEqual(['.claude/rules/old.md']);
  });

  it('reports flat files in the target root (e.g. settings.local.json)', async () => {
    await mkdir(join(tmp.dir, '.claude'), { recursive: true });
    await writeFile(join(tmp.dir, '.claude', 'CLAUDE.md'), 'x', 'utf-8');
    await writeFile(join(tmp.dir, '.claude', 'settings.local.json'), '{}', 'utf-8');

    const extras = await findExtraFiles(new Set(['.claude/CLAUDE.md']), ['.claude'], tmp.dir);

    expect(extras).toEqual(['.claude/settings.local.json']);
  });

  it('returns empty without errors when target directory does not exist', async () => {
    const extras = await findExtraFiles(new Set(), ['.claude'], tmp.dir);

    expect(extras).toEqual([]);
  });

  it('scans multiple target directories independently', async () => {
    await mkdir(join(tmp.dir, '.claude'), { recursive: true });
    await mkdir(join(tmp.dir, '.github'), { recursive: true });
    await writeFile(join(tmp.dir, '.claude', 'extra-claude.md'), 'x', 'utf-8');
    await writeFile(join(tmp.dir, '.github', 'extra-github.md'), 'x', 'utf-8');

    const extras = await findExtraFiles(new Set(), ['.claude', '.github'], tmp.dir);

    expect(extras).toContain('.claude/extra-claude.md');
    expect(extras).toContain('.github/extra-github.md');
  });
});

// ---------------------------------------------------------------------------
// full-pipeline integration
// ---------------------------------------------------------------------------

describe('check against full fixture', () => {
  const tmp = useTmpDir('aio-check-int');

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('all ok when generated files are written verbatim', async () => {
    await cp(FULL, join(tmp.dir, '.ai'), { recursive: true });
    vi.spyOn(process, 'cwd').mockReturnValue(tmp.dir);
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const exitSpy = vi.spyOn(process, 'exit').mockImplementation(() => undefined as never);

    await generateCommand({ target: 'both', dryRun: false });
    await checkCommand({});

    expect(exitSpy).not.toHaveBeenCalled();
  });

  it('detects a single outdated file', async () => {
    await cp(FULL, join(tmp.dir, '.ai'), { recursive: true });
    vi.spyOn(process, 'cwd').mockReturnValue(tmp.dir);
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const exitSpy = vi.spyOn(process, 'exit').mockImplementation(() => undefined as never);

    await generateCommand({ target: 'both', dryRun: false });
    await writeFile(join(tmp.dir, '.claude', 'CLAUDE.md'), 'stale content\n', 'utf-8');
    await checkCommand({});

    expect(exitSpy).toHaveBeenCalledWith(1);
  });

  it('detects missing files when output directory is empty', async () => {
    await cp(FULL, join(tmp.dir, '.ai'), { recursive: true });
    vi.spyOn(process, 'cwd').mockReturnValue(tmp.dir);
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const exitSpy = vi.spyOn(process, 'exit').mockImplementation(() => undefined as never);

    await checkCommand({});

    expect(exitSpy).toHaveBeenCalledWith(1);
  });

  it('findExtraFiles does not flag generated claude files as extras', async () => {
    await cp(FULL, join(tmp.dir, '.ai'), { recursive: true });
    vi.spyOn(process, 'cwd').mockReturnValue(tmp.dir);
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(process, 'exit').mockImplementation(() => undefined as never);

    await generateCommand({ target: 'claude', dryRun: false });

    const found = await glob('**/*', { cwd: join(tmp.dir, '.claude'), nodir: true });
    const generatedPaths = new Set(found.map((f) => `.claude/${f.replace(/\\/g, '/')}`));
    const extras = await findExtraFiles(generatedPaths, ['.claude'], tmp.dir);

    expect(extras).toEqual([]);
  });

  it('findExtraFiles reports unmanaged file without affecting generated files', async () => {
    await cp(FULL, join(tmp.dir, '.ai'), { recursive: true });
    vi.spyOn(process, 'cwd').mockReturnValue(tmp.dir);
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(process, 'exit').mockImplementation(() => undefined as never);

    await generateCommand({ target: 'claude', dryRun: false });

    const found = await glob('**/*', { cwd: join(tmp.dir, '.claude'), nodir: true });
    const generatedPaths = new Set(found.map((f) => `.claude/${f.replace(/\\/g, '/')}`));

    await writeFile(join(tmp.dir, '.claude', 'settings.local.json'), '{}', 'utf-8');
    const extras = await findExtraFiles(generatedPaths, ['.claude'], tmp.dir);

    expect(extras).toEqual(['.claude/settings.local.json']);
  });
});
