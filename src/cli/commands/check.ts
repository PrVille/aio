import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import chalk from 'chalk';
import { glob } from 'glob';
import { findConfigDir, printDiagnostics } from './utils';
import { loadConfig } from '../../load';
import { validateSchema } from '../../validate';
import { normalizeConfig } from '../../utils';
import { renderClaude } from '../../targets/claude';
import { renderCopilot } from '../../targets/copilot';
import { TARGET_CONFIGS } from '../../targets/config';
import type { File, TargetName } from '../../types';

interface CheckOptions {
  verbose?: boolean;
}

type FileStatus = { path: string; status: 'ok' | 'outdated' | 'missing' };

export const checkFiles = async (files: File[], outDir: string): Promise<FileStatus[]> => {
  const results: FileStatus[] = [];
  for (const file of files) {
    const fullPath = resolve(outDir, file.path);
    try {
      const actual = await readFile(fullPath, 'utf-8');
      results.push({ path: file.path, status: actual === file.content ? 'ok' : 'outdated' });
    } catch {
      results.push({ path: file.path, status: 'missing' });
    }
  }
  return results;
};

export const findExtraFiles = async (
  generatedPaths: Set<string>,
  targetDirs: string[],
  outDir: string
): Promise<string[]> => {
  const extras: string[] = [];
  for (const dir of targetDirs) {
    let found: string[];
    try {
      found = await glob('**/*', { cwd: resolve(outDir, dir), nodir: true });
    } catch {
      continue;
    }
    for (const f of found) {
      const relPath = `${dir}/${f.replace(/\\/g, '/')}`;
      if (!generatedPaths.has(relPath)) {
        extras.push(relPath);
      }
    }
  }
  return extras.sort();
};

const runCheck = async (options: CheckOptions): Promise<void> => {
  const configDir = await findConfigDir();
  let config = await loadConfig(configDir);

  const schemaResult = validateSchema(config);
  printDiagnostics(schemaResult.diagnostics);

  if (!schemaResult.isValid) {
    throw new Error('Validation failed. Fix errors before checking.');
  }

  config = normalizeConfig(config);

  const manifestTargets = config.manifest.targets;
  const targets: TargetName[] =
    manifestTargets && manifestTargets.length > 0 ? manifestTargets : ['claude', 'copilot'];

  const outDir = process.cwd();
  const allResults: FileStatus[] = [];
  const allFiles: File[] = [];

  for (const target of targets) {
    const files = target === 'claude' ? renderClaude(config) : renderCopilot(config);
    allFiles.push(...files);
    const results = await checkFiles(files, outDir);
    allResults.push(...results);
  }

  const ok = allResults.filter((r) => r.status === 'ok');
  const outdated = allResults.filter((r) => r.status === 'outdated');
  const missing = allResults.filter((r) => r.status === 'missing');
  const outOfSync = outdated.length + missing.length;

  if (options.verbose) {
    const generatedPaths = new Set(allFiles.map((f) => f.path));
    const targetDirs = targets.map((t) => TARGET_CONFIGS[t].getRootDirPath());
    const extras = await findExtraFiles(generatedPaths, targetDirs, outDir);

    for (const r of allResults) {
      if (r.status === 'ok') {
        console.log(chalk.green(`  ok       ${r.path}`));
      } else if (r.status === 'outdated') {
        console.log(chalk.yellow(`  outdated ${r.path}`));
      } else {
        console.log(chalk.red(`  missing  ${r.path}`));
      }
    }
    for (const p of extras) {
      console.log(chalk.dim(`  extra    ${p}`));
    }
    if (allResults.length > 0 || extras.length > 0) console.log();
  }

  if (outOfSync === 0) {
    console.log(chalk.green(`All ${ok.length} file(s) in sync.`));
  } else {
    console.log(
      chalk.red(`${outOfSync} of ${allResults.length} file(s) out of sync`) +
        chalk.dim(` (${outdated.length} outdated, ${missing.length} missing).`) +
        chalk.dim(' Run "aio generate" to update.')
    );
    process.exit(1);
  }
};

export const checkCommand = async (options: CheckOptions): Promise<void> => {
  try {
    await runCheck(options);
  } catch (err) {
    console.error(chalk.red((err as Error).message));
    process.exit(1);
  }
};
