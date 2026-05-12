import { readFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { parse } from 'yaml';
import { glob } from 'glob';
import type { Node, LoadedConfig, Manifest } from './types';

export interface ParsedFile {
  manifest?: Manifest;
  objects: Node[];
  filePath: string;
}

export const parseYamlFile = async (filePath: string): Promise<ParsedFile> => {
  let raw: string;
  try {
    raw = await readFile(filePath, 'utf-8');
  } catch {
    throw new Error(`Cannot read file: ${filePath}`);
  }

  let doc: unknown;
  try {
    doc = parse(raw);
  } catch (err) {
    throw new Error(`Malformed YAML in ${filePath}: ${(err as Error).message}`);
  }

  if (!doc || typeof doc !== 'object') {
    throw new Error(`Invalid YAML in ${filePath}: expected an object at the root`);
  }

  const record = doc as Record<string, unknown>;

  if ('version' in record) {
    return { manifest: record as unknown as Manifest, objects: [], filePath };
  }

  if ('kind' in record) {
    return { manifest: undefined, objects: [record as unknown as Node], filePath };
  }

  throw new Error(
    `Unknown structure in ${filePath}: root must have a "kind" field (object) or "version" field (manifest)`
  );
};

const resolveImports = async (
  manifest: Manifest,
  manifestPath: string
): Promise<{ objects: Node[]; sourceMap: Map<string, string> }> => {
  const objects: Node[] = [];
  const sourceMap = new Map<string, string>();
  const baseDir = dirname(manifestPath);
  const visited = new Set<string>([manifestPath]);

  for (const importPath of manifest.imports ?? []) {
    const absolutePath = resolve(baseDir, importPath);

    if (absolutePath === manifestPath) {
      throw new Error(`Circular import detected: manifest.yml imports itself (${importPath})`);
    }

    if (visited.has(absolutePath)) {
      throw new Error(`Duplicate import detected: "${importPath}" is imported more than once`);
    }
    visited.add(absolutePath);

    const parsed = await parseYamlFile(absolutePath);

    if (parsed.manifest) {
      throw new Error(
        `Circular import detected: "${importPath}" is a manifest file and cannot be imported`
      );
    }

    for (const obj of parsed.objects) {
      objects.push(obj);
      sourceMap.set(obj.id, absolutePath);
    }
  }

  return { objects, sourceMap };
};

const discoverObjects = async (
  baseDir: string
): Promise<{ objects: Node[]; sourceMap: Map<string, string> }> => {
  const objects: Node[] = [];
  const sourceMap = new Map<string, string>();

  const patterns = [
    `${baseDir}/instructions/**/*.yml`,
    `${baseDir}/agents/**/*.yml`,
    `${baseDir}/skills/**/*.yml`,
  ];

  const files = await glob(patterns, { absolute: true });

  for (const filePath of files.sort()) {
    const parsed = await parseYamlFile(filePath);
    for (const obj of parsed.objects) {
      objects.push(obj);
      sourceMap.set(obj.id, filePath);
    }
  }

  return { objects, sourceMap };
};

export const loadConfig = async (
  configDir: string,
  options: { discover?: boolean } = {}
): Promise<LoadedConfig> => {
  const manifestPath = resolve(configDir, 'manifest.yml');
  const { manifest } = await parseYamlFile(manifestPath);

  if (!manifest) {
    throw new Error(`${manifestPath} is not a valid manifest file`);
  }

  if (options.discover) {
    const { objects, sourceMap } = await discoverObjects(configDir);
    return { manifest, nodes: objects, sourceMap };
  }

  const { objects, sourceMap } = await resolveImports(manifest, manifestPath);
  return { manifest, nodes: objects, sourceMap };
};
