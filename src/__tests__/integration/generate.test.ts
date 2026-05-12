import { cp, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { glob } from 'glob';
import { generateCommand } from '../../cli/commands/generate';
import { loadConfig } from '../../load';
import { normalizeConfig } from '../../utils';
import { validateSchema } from '../../validate';
import { renderClaude } from '../../targets/claude';
import { useTmpDir } from '../helpers';

const FIXTURES = join(fileURLToPath(import.meta.url), '..', 'fixtures');
const MINIMAL = join(FIXTURES, 'minimal');
const FULL = join(FIXTURES, 'full');
const AGENTS_AND_SKILLS = join(FIXTURES, 'agents-and-skills');

const readOutputFiles = async (
  outDir: string,
  targetDir: string
): Promise<Record<string, string>> => {
  const found = await glob('**/*', { cwd: join(outDir, targetDir), nodir: true }).catch(
    () => [] as string[]
  );
  const result: Record<string, string> = {};
  for (const f of found) {
    result[`${targetDir}/${f.replace(/\\/g, '/')}`] = await readFile(
      join(outDir, targetDir, f),
      'utf-8'
    );
  }
  return result;
};

// ---------------------------------------------------------------------------
// minimal — single global instruction, Claude-only target
// ---------------------------------------------------------------------------

describe('minimal fixture', () => {
  const tmp = useTmpDir('aio-gen-minimal');

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('loads and validates cleanly', async () => {
    const config = await loadConfig(MINIMAL);
    const result = validateSchema(config);
    expect(result.isValid).toBe(true);
    expect(result.diagnostics.filter((d) => d.level === 'error')).toHaveLength(0);
  });

  it('manifest declares only claude as a target', async () => {
    const config = await loadConfig(MINIMAL);
    expect(config.manifest.targets).toEqual(['claude']);
  });

  it('claude output', async () => {
    await cp(MINIMAL, join(tmp.dir, '.ai'), { recursive: true });
    vi.spyOn(process, 'cwd').mockReturnValue(tmp.dir);
    vi.spyOn(console, 'log').mockImplementation(() => {});

    await generateCommand({ target: 'claude', dryRun: false });

    expect(await readOutputFiles(tmp.dir, '.claude')).toMatchSnapshot();
  });
});

// ---------------------------------------------------------------------------
// full — all three object kinds, both targets, Claude-only agent fields
// ---------------------------------------------------------------------------

describe('full fixture', () => {
  const tmp = useTmpDir('aio-gen-full');

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('loads and validates cleanly', async () => {
    const config = await loadConfig(FULL);
    const result = validateSchema(config);
    expect(result.isValid).toBe(true);
    expect(result.diagnostics.filter((d) => d.level === 'error')).toHaveLength(0);
  });

  it('output is deterministic across repeated calls', async () => {
    let config = await loadConfig(FULL);
    config = normalizeConfig(config);
    const first = renderClaude(config).map((f) => f.path + ':' + f.content);
    const second = renderClaude(config).map((f) => f.path + ':' + f.content);
    expect(first).toEqual(second);
  });

  it('discover mode loads the same object IDs as explicit imports', async () => {
    const explicit = await loadConfig(FULL);
    const discovered = await loadConfig(FULL, { discover: true });
    expect(discovered.nodes.map((o) => o.id).sort()).toEqual(
      explicit.nodes.map((o) => o.id).sort()
    );
  });

  it('claude output', async () => {
    await cp(FULL, join(tmp.dir, '.ai'), { recursive: true });
    vi.spyOn(process, 'cwd').mockReturnValue(tmp.dir);
    vi.spyOn(console, 'log').mockImplementation(() => {});

    await generateCommand({ target: 'claude', dryRun: false });

    expect(await readOutputFiles(tmp.dir, '.claude')).toMatchSnapshot();
  });

  it('copilot output', async () => {
    await cp(FULL, join(tmp.dir, '.ai'), { recursive: true });
    vi.spyOn(process, 'cwd').mockReturnValue(tmp.dir);
    vi.spyOn(console, 'log').mockImplementation(() => {});

    await generateCommand({ target: 'copilot', dryRun: false });

    expect(await readOutputFiles(tmp.dir, '.github')).toMatchSnapshot();
  });
});

// ---------------------------------------------------------------------------
// agents-and-skills — no instructions, agents and skills only
// ---------------------------------------------------------------------------

describe('agents-and-skills fixture', () => {
  const tmp = useTmpDir('aio-gen-agents');

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('loads and validates cleanly', async () => {
    const config = await loadConfig(AGENTS_AND_SKILLS);
    const result = validateSchema(config);
    expect(result.isValid).toBe(true);
    expect(result.diagnostics.filter((d) => d.level === 'error')).toHaveLength(0);
  });

  it('claude output', async () => {
    await cp(AGENTS_AND_SKILLS, join(tmp.dir, '.ai'), { recursive: true });
    vi.spyOn(process, 'cwd').mockReturnValue(tmp.dir);
    vi.spyOn(console, 'log').mockImplementation(() => {});

    await generateCommand({ target: 'claude', dryRun: false });

    expect(await readOutputFiles(tmp.dir, '.claude')).toMatchSnapshot();
  });

  it('copilot output', async () => {
    await cp(AGENTS_AND_SKILLS, join(tmp.dir, '.ai'), { recursive: true });
    vi.spyOn(process, 'cwd').mockReturnValue(tmp.dir);
    vi.spyOn(console, 'log').mockImplementation(() => {});

    await generateCommand({ target: 'copilot', dryRun: false });

    expect(await readOutputFiles(tmp.dir, '.github')).toMatchSnapshot();
  });
});
