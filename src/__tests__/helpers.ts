import { mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { afterEach, beforeEach } from 'vitest';
import type { File, LoadedConfig } from '../types';

export const makeConfig = (
  nodes: LoadedConfig['nodes'],
  targets?: LoadedConfig['manifest']['targets']
): LoadedConfig => ({
  manifest: targets !== undefined ? { version: 1, targets } : { version: 1 },
  nodes,
  sourceMap: new Map(nodes.map((n) => [n.id, 'test.yml'])),
});

export const useTmpDir = (prefix = 'aio-test') => {
  const tmp = { dir: '' };
  beforeEach(async () => {
    tmp.dir = join(tmpdir(), `${prefix}-${Date.now()}`);
    await mkdir(tmp.dir, { recursive: true });
  });
  afterEach(async () => {
    await rm(tmp.dir, { recursive: true, force: true });
  });
  return tmp;
};

export const writeGeneratedFiles = async (files: File[], outDir: string): Promise<void> => {
  for (const file of files) {
    const fullPath = join(outDir, ...file.path.split('/'));
    await mkdir(dirname(fullPath), { recursive: true });
    await writeFile(fullPath, file.content, 'utf-8');
  }
};
