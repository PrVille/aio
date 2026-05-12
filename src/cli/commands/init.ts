import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import chalk from 'chalk';
import { AIO_SCHEMA } from '../../schema';

const MANIFEST = `version: 1

targets:
  - claude
  - copilot

imports:
  - ./instructions/global.yml
  - ./agents/code-reviewer.yml
  - ./skills/git-commit.yml
`;

const GLOBAL_INSTRUCTION = `kind: instruction
id: global-conventions
scope: global
content:
  - Always run tests before committing.
  - Write clear, descriptive commit messages.
  - Prefer explicit over implicit code.
  - Keep functions small and focused.
`;

const AGENT = `kind: agent
id: code-reviewer
name: Code Reviewer
description: Reviews code for quality, security, and maintainability.
tools:
  - Read
  - Grep
  - Glob
model: sonnet
content: |
  You are a senior code review agent. Analyze the provided code and give feedback on:
  - Logic errors and potential bugs
  - Security vulnerabilities
  - Code style and readability
  - Test coverage gaps

  Be specific, actionable, and constructive.
`;

const SKILL = `kind: skill
id: git-commit
name: git-commit
description: Generates concise, semantic git commit messages.
targets:
  claude:
    allowedTools:
      - shell
  copilot:
    license: MIT
    allowedTools:
      - shell
content: |
  When asked to create a commit message:
  1. Review the staged diff carefully.
  2. Identify the primary purpose of the change.
  3. Write a concise subject line (50 chars max).
  4. Add a body paragraph if the change is complex.
  5. Use conventional commit format: feat/fix/chore/docs/refactor.
`;

const safeWrite = async (path: string, content: string): Promise<void> => {
  try {
    await access(path);
    console.log(chalk.dim(`  skip   ${path} (already exists)`));
  } catch {
    await writeFile(path, content, 'utf-8');
    console.log(chalk.green(`  create ${path}`));
  }
};

const writeVSCodeSettings = async (cwd: string, schemaRelPath: string): Promise<void> => {
  const vscodeDir = resolve(cwd, '.vscode');
  const settingsPath = resolve(vscodeDir, 'settings.json');

  await mkdir(vscodeDir, { recursive: true });

  let existing: Record<string, unknown> = {};
  try {
    const raw = await readFile(settingsPath, 'utf-8');
    existing = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    // file doesn't exist or isn't valid JSON — start fresh
  }

  const yamlSchemas = (existing['yaml.schemas'] as Record<string, unknown> | undefined) ?? {};
  yamlSchemas[schemaRelPath] = '.ai/**/*.yml';
  existing['yaml.schemas'] = yamlSchemas;

  await writeFile(settingsPath, JSON.stringify(existing, null, 2) + '\n', 'utf-8');
  console.log(chalk.green(`  update ${settingsPath}`));
};

export const initCommand = async (): Promise<void> => {
  const cwd = process.cwd();
  const aiDir = resolve(cwd, '.ai');

  console.log(chalk.bold('Initializing AI Orchestrator config...\n'));

  const dirs = [
    aiDir,
    resolve(aiDir, 'instructions'),
    resolve(aiDir, 'agents'),
    resolve(aiDir, 'skills'),
  ];

  for (const dir of dirs) {
    await mkdir(dir, { recursive: true });
  }

  await safeWrite(resolve(aiDir, 'manifest.yml'), MANIFEST);
  await safeWrite(resolve(aiDir, 'instructions', 'global.yml'), GLOBAL_INSTRUCTION);
  await safeWrite(resolve(aiDir, 'agents', 'code-reviewer.yml'), AGENT);
  await safeWrite(resolve(aiDir, 'skills', 'git-commit.yml'), SKILL);

  const schemaPath = resolve(aiDir, 'schema.json');
  await writeFile(schemaPath, JSON.stringify(AIO_SCHEMA, null, 2) + '\n', 'utf-8');
  console.log(chalk.green(`  create ${schemaPath}`));

  await writeVSCodeSettings(cwd, './.ai/schema.json');

  console.log(
    chalk.bold('\nDone! Edit .ai/ then run:') +
      chalk.cyan('\n  aio validate') +
      chalk.cyan('\n  aio generate')
  );
};
