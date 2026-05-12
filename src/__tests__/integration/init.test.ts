import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { initCommand } from '../../cli/commands/init';
import { loadConfig } from '../../load';
import { AIO_SCHEMA } from '../../schema';
import { validateSchema } from '../../validate';
import { useTmpDir } from '../helpers';

describe('initCommand', () => {
  const tmp = useTmpDir('aio-init');

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('creates .ai/ directory and subdirectories', async () => {
    vi.spyOn(process, 'cwd').mockReturnValue(tmp.dir);
    vi.spyOn(console, 'log').mockImplementation(() => {});

    await initCommand();

    for (const dir of ['.ai', '.ai/instructions', '.ai/agents', '.ai/skills']) {
      await expect(access(join(tmp.dir, ...dir.split('/')))).resolves.toBeUndefined();
    }
  });

  it('creates manifest.yml with targets and imports', async () => {
    vi.spyOn(process, 'cwd').mockReturnValue(tmp.dir);
    vi.spyOn(console, 'log').mockImplementation(() => {});

    await initCommand();

    const content = await readFile(join(tmp.dir, '.ai', 'manifest.yml'), 'utf-8');
    expect(content).toContain('version: 1');
    expect(content).toContain('claude');
    expect(content).toContain('copilot');
    expect(content).toContain('imports:');
  });

  it('creates instructions/global.yml as a global instruction', async () => {
    vi.spyOn(process, 'cwd').mockReturnValue(tmp.dir);
    vi.spyOn(console, 'log').mockImplementation(() => {});

    await initCommand();

    const content = await readFile(join(tmp.dir, '.ai', 'instructions', 'global.yml'), 'utf-8');
    expect(content).toContain('kind: instruction');
    expect(content).toContain('scope: global');
  });

  it('creates agents/code-reviewer.yml as an agent', async () => {
    vi.spyOn(process, 'cwd').mockReturnValue(tmp.dir);
    vi.spyOn(console, 'log').mockImplementation(() => {});

    await initCommand();

    const content = await readFile(join(tmp.dir, '.ai', 'agents', 'code-reviewer.yml'), 'utf-8');
    expect(content).toContain('kind: agent');
    expect(content).toContain('id: code-reviewer');
  });

  it('creates skills/git-commit.yml as a skill', async () => {
    vi.spyOn(process, 'cwd').mockReturnValue(tmp.dir);
    vi.spyOn(console, 'log').mockImplementation(() => {});

    await initCommand();

    const content = await readFile(join(tmp.dir, '.ai', 'skills', 'git-commit.yml'), 'utf-8');
    expect(content).toContain('kind: skill');
    expect(content).toContain('id: git-commit');
  });

  it('creates schema.json matching AIO_SCHEMA', async () => {
    vi.spyOn(process, 'cwd').mockReturnValue(tmp.dir);
    vi.spyOn(console, 'log').mockImplementation(() => {});

    await initCommand();

    const raw = await readFile(join(tmp.dir, '.ai', 'schema.json'), 'utf-8');
    expect(JSON.parse(raw)).toEqual(AIO_SCHEMA);
  });

  it('creates .vscode/settings.json with yaml.schemas mapping', async () => {
    vi.spyOn(process, 'cwd').mockReturnValue(tmp.dir);
    vi.spyOn(console, 'log').mockImplementation(() => {});

    await initCommand();

    const raw = await readFile(join(tmp.dir, '.vscode', 'settings.json'), 'utf-8');
    const settings = JSON.parse(raw) as Record<string, unknown>;
    const schemas = settings['yaml.schemas'] as Record<string, unknown>;
    expect(schemas['./.ai/schema.json']).toBe('.ai/**/*.yml');
  });

  it('merges schema mapping into existing .vscode/settings.json', async () => {
    vi.spyOn(process, 'cwd').mockReturnValue(tmp.dir);
    vi.spyOn(console, 'log').mockImplementation(() => {});
    await mkdir(join(tmp.dir, '.vscode'), { recursive: true });
    await writeFile(
      join(tmp.dir, '.vscode', 'settings.json'),
      JSON.stringify({ 'editor.tabSize': 2 }, null, 2) + '\n',
      'utf-8'
    );

    await initCommand();

    const raw = await readFile(join(tmp.dir, '.vscode', 'settings.json'), 'utf-8');
    const settings = JSON.parse(raw) as Record<string, unknown>;
    expect(settings['editor.tabSize']).toBe(2);
    expect((settings['yaml.schemas'] as Record<string, unknown>)['./.ai/schema.json']).toBe(
      '.ai/**/*.yml'
    );
  });

  it('does not overwrite existing template files on second run', async () => {
    vi.spyOn(process, 'cwd').mockReturnValue(tmp.dir);
    vi.spyOn(console, 'log').mockImplementation(() => {});
    await initCommand();

    const manifestPath = join(tmp.dir, '.ai', 'manifest.yml');
    await writeFile(manifestPath, 'modified content\n', 'utf-8');

    await initCommand();

    expect(await readFile(manifestPath, 'utf-8')).toBe('modified content\n');
  });

  it('always overwrites schema.json on second run', async () => {
    vi.spyOn(process, 'cwd').mockReturnValue(tmp.dir);
    vi.spyOn(console, 'log').mockImplementation(() => {});
    await initCommand();

    const schemaPath = join(tmp.dir, '.ai', 'schema.json');
    await writeFile(schemaPath, '{}', 'utf-8');

    await initCommand();

    const raw = await readFile(schemaPath, 'utf-8');
    expect(JSON.parse(raw)).toEqual(AIO_SCHEMA);
  });

  it('generated config passes schema validation', async () => {
    vi.spyOn(process, 'cwd').mockReturnValue(tmp.dir);
    vi.spyOn(console, 'log').mockImplementation(() => {});

    await initCommand();

    const config = await loadConfig(join(tmp.dir, '.ai'));
    const result = validateSchema(config);
    expect(result.isValid).toBe(true);
    expect(result.diagnostics.filter((d) => d.level === 'error')).toHaveLength(0);
  });
});
