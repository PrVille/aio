import { access } from 'node:fs/promises';
import { resolve } from 'node:path';
import chalk from 'chalk';
import { Diagnostic } from '../../types';

export const findConfigDir = async (startDir: string = process.cwd()): Promise<string> => {
  const candidate = resolve(startDir, '.ai');
  try {
    await access(candidate);
    return candidate;
  } catch {
    throw new Error(`No .ai/ directory found in ${startDir}. Run "aio init" to create one.`);
  }
};

const levelColors = {
  error: chalk.red,
  warning: chalk.yellow,
  info: chalk.cyan,
} as const;

export const printDiagnostic = (d: Diagnostic): void => {
  const color = levelColors[d.level];
  const prefix = color(`[${d.level.toUpperCase()}]`);
  const location = [d.file, d.nodeId ? `(${d.nodeId})` : null].filter(Boolean).join(' ');
  const locationStr = location ? chalk.dim(location + ':') : '';
  console.error(`${prefix} ${locationStr} ${d.message}`);
};

export const printDiagnostics = (diagnostics: Diagnostic[]): void => {
  for (const d of diagnostics) {
    printDiagnostic(d);
  }
};
