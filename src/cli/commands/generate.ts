import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import chalk from 'chalk';
import { watch } from 'chokidar';
import { findConfigDir, printDiagnostics } from './utils';
import { loadConfig } from '../../load';
import { validateSchema } from '../../validate';
import { normalizeConfig } from '../../utils';
import { renderClaude } from '../../targets/claude';
import { renderCopilot } from '../../targets/copilot';
import type { File, TargetName } from '../../types';

interface GenerateOptions {
  target: string;
  dryRun?: boolean;
  watch?: boolean;
  discover?: boolean;
}

const writeFiles = async (files: File[], outDir: string, dryRun: boolean): Promise<void> => {
  for (const file of files) {
    const fullPath = resolve(outDir, file.path);
    if (dryRun) {
      console.log(chalk.cyan(`  [dry-run] ${file.path}`));
    } else {
      await mkdir(dirname(fullPath), { recursive: true });
      await writeFile(fullPath, file.content, 'utf-8');
      console.log(chalk.green(`  write ${file.path}`));
    }
  }
};

const runGenerate = async (options: GenerateOptions): Promise<void> => {
  const configDir = await findConfigDir();
  let config = await loadConfig(configDir, { discover: options.discover });

  const schemaResult = validateSchema(config);
  printDiagnostics(schemaResult.diagnostics);

  if (!schemaResult.isValid) {
    throw new Error('Validation failed. Fix errors before generating.');
  }

  config = normalizeConfig(config);

  const targets: TargetName[] =
    options.target === 'both' ? ['claude', 'copilot'] : [options.target as TargetName];

  const outDir = process.cwd();

  for (const target of targets) {
    console.log(chalk.bold(`\nGenerating ${target} output...`));
    const files = target === 'claude' ? renderClaude(config) : renderCopilot(config);
    await writeFiles(files, outDir, options.dryRun ?? false);
  }

  if (!options.dryRun) {
    console.log(chalk.green('\nGeneration complete.'));
  }
};

export const generateCommand = async (options: GenerateOptions): Promise<void> => {
  if (options.watch) {
    let configDir: string;
    try {
      configDir = await findConfigDir();
    } catch (err) {
      console.error(chalk.red((err as Error).message));
      process.exit(1);
    }

    console.log(chalk.bold('Watching .ai/ for changes...\n'));
    await runGenerate(options).catch((err: Error) => console.error(chalk.red(err.message)));

    const watcher = watch(configDir, { ignoreInitial: true });
    const regenerate = async (changedPath: string) => {
      console.log(chalk.dim(`\nChanged: ${changedPath}`));
      await runGenerate(options).catch((err: Error) => console.error(chalk.red(err.message)));
    };

    watcher.on('change', regenerate);
    watcher.on('add', regenerate);
    return;
  }

  try {
    await runGenerate(options);
  } catch (err) {
    console.error(chalk.red((err as Error).message));
    process.exit(1);
  }
};
