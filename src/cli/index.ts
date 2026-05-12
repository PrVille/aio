#!/usr/bin/env node
import { Command } from 'commander';
import { initCommand } from './commands/init';
import { validateCommand } from './commands/validate';
import { generateCommand } from './commands/generate';
import { checkCommand } from './commands/check';
import { updateSchemaCommand } from './commands/update-schema';

const program = new Command();

program
  .name('aio')
  .description('Generate Claude and Copilot AI configs from a single canonical YAML source')
  .version('0.1.0');

program
  .command('init')
  .description('Scaffold a new .ai/ configuration directory')
  .action(initCommand);

program
  .command('validate')
  .description('Validate canonical YAML configuration')
  .action(validateCommand);

program
  .command('update-schema')
  .description('Refresh .ai/schema.json from the built-in schema definition')
  .action(updateSchemaCommand);

program
  .command('generate')
  .description('Generate platform-specific files from canonical config')
  .option('--target <target>', 'target to generate for (claude|copilot|both)', 'both')
  .option('--dry-run', 'show what would be written without writing')
  .option('--watch', 'watch for changes and regenerate automatically')
  .option('--discover', 'auto-discover YAML files instead of using manifest imports')
  .action(generateCommand);

program
  .command('check')
  .description('Verify generated files are up to date with canonical config')
  .option('--verbose', 'show per-file status')
  .action(checkCommand);

program.parse();
