import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadConfig, parseYamlFile } from '../load';
import { useTmpDir } from './helpers';

const MANIFEST_BASE = 'version: 1\ntargets:\n  - claude\n  - copilot\n';

describe('parseYamlFile', () => {
  const tmp = useTmpDir('aio-test');

  it('parses a manifest file', async () => {
    const path = join(tmp.dir, 'manifest.yml');
    await writeFile(path, 'version: 1\nimports: []\n');
    const result = await parseYamlFile(path);
    expect(result.manifest).toBeDefined();
    expect(result.manifest?.version).toBe(1);
    expect(result.objects).toHaveLength(0);
  });

  it('parses a canonical object file', async () => {
    const path = join(tmp.dir, 'instruction.yml');
    await writeFile(path, 'kind: instruction\nid: test\nscope: global\ncontent: Hello\n');
    const result = await parseYamlFile(path);
    expect(result.manifest).toBeUndefined();
    expect(result.objects).toHaveLength(1);
    expect(result.objects[0].kind).toBe('instruction');
  });

  it('throws on malformed YAML', async () => {
    const path = join(tmp.dir, 'bad.yml');
    await writeFile(path, 'invalid: [unclosed');
    await expect(parseYamlFile(path)).rejects.toThrow(/Malformed YAML/);
  });

  it('throws on missing file', async () => {
    await expect(parseYamlFile(join(tmp.dir, 'nonexistent.yml'))).rejects.toThrow(
      /Cannot read file/
    );
  });

  it('throws on unknown YAML structure', async () => {
    const path = join(tmp.dir, 'unknown.yml');
    await writeFile(path, 'foo: bar\n');
    await expect(parseYamlFile(path)).rejects.toThrow(/Unknown structure/);
  });
});

describe('loadConfig', () => {
  const tmp = useTmpDir('aio-resolver');

  it('loads manifest with no imports', async () => {
    await writeFile(join(tmp.dir, 'manifest.yml'), MANIFEST_BASE);
    const config = await loadConfig(tmp.dir);
    expect(config.manifest.version).toBe(1);
    expect(config.nodes).toHaveLength(0);
  });

  it('loads objects from explicit imports', async () => {
    const instrFile = join(tmp.dir, 'global.yml');
    await writeFile(
      instrFile,
      'kind: instruction\nid: global\nscope: global\ncontent: Be helpful.\n'
    );
    await writeFile(join(tmp.dir, 'manifest.yml'), `${MANIFEST_BASE}imports:\n  - ./global.yml\n`);

    const config = await loadConfig(tmp.dir);
    expect(config.nodes).toHaveLength(1);
    expect(config.nodes[0].id).toBe('global');
    expect(config.sourceMap.get('global')).toBe(instrFile);
  });

  it('loads multiple objects across multiple files', async () => {
    await writeFile(
      join(tmp.dir, 'instr.yml'),
      'kind: instruction\nid: instr-1\nscope: global\ncontent: Hello\n'
    );
    await writeFile(
      join(tmp.dir, 'agent.yml'),
      'kind: agent\nid: agent-1\ndescription: A test agent\ncontent: Do things.\n'
    );
    await writeFile(
      join(tmp.dir, 'manifest.yml'),
      `${MANIFEST_BASE}imports:\n  - ./instr.yml\n  - ./agent.yml\n`
    );

    const config = await loadConfig(tmp.dir);
    expect(config.nodes).toHaveLength(2);
    expect(config.nodes.map((o) => o.id)).toEqual(['instr-1', 'agent-1']);
  });

  it('throws on duplicate imports', async () => {
    await writeFile(
      join(tmp.dir, 'global.yml'),
      'kind: instruction\nid: global\nscope: global\ncontent: x\n'
    );
    await writeFile(
      join(tmp.dir, 'manifest.yml'),
      `${MANIFEST_BASE}imports:\n  - ./global.yml\n  - ./global.yml\n`
    );

    await expect(loadConfig(tmp.dir)).rejects.toThrow(/Duplicate import/);
  });

  it('throws when manifest imports itself', async () => {
    await writeFile(
      join(tmp.dir, 'manifest.yml'),
      `${MANIFEST_BASE}imports:\n  - ./manifest.yml\n`
    );

    await expect(loadConfig(tmp.dir)).rejects.toThrow(/Circular import/);
  });

  it('throws when importing another manifest file', async () => {
    await writeFile(join(tmp.dir, 'other.yml'), 'version: 1\ntargets:\n  - claude\n');
    await writeFile(join(tmp.dir, 'manifest.yml'), `${MANIFEST_BASE}imports:\n  - ./other.yml\n`);

    await expect(loadConfig(tmp.dir)).rejects.toThrow(/Circular import/);
  });

  it('throws on missing import file', async () => {
    await writeFile(
      join(tmp.dir, 'manifest.yml'),
      `${MANIFEST_BASE}imports:\n  - ./nonexistent.yml\n`
    );

    await expect(loadConfig(tmp.dir)).rejects.toThrow(/Cannot read file/);
  });

  it('discovers files automatically with discover option', async () => {
    const instrDir = join(tmp.dir, 'instructions');
    await mkdir(instrDir, { recursive: true });
    await writeFile(
      join(instrDir, 'global.yml'),
      'kind: instruction\nid: discovered\nscope: global\ncontent: Found.\n'
    );
    await writeFile(join(tmp.dir, 'manifest.yml'), MANIFEST_BASE);

    const config = await loadConfig(tmp.dir, { discover: true });
    expect(config.nodes.some((o) => o.id === 'discovered')).toBe(true);
  });

  it('populates sourceMap with correct file paths', async () => {
    const agentFile = join(tmp.dir, 'agent.yml');
    await writeFile(agentFile, 'kind: agent\nid: my-agent\ndescription: Test\ncontent: Go.\n');
    await writeFile(join(tmp.dir, 'manifest.yml'), `${MANIFEST_BASE}imports:\n  - ./agent.yml\n`);

    const config = await loadConfig(tmp.dir);
    expect(config.sourceMap.get('my-agent')).toBe(agentFile);
  });
});
