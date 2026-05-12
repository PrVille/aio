import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import chalk from 'chalk';
import { AIO_SCHEMA } from '../../schema';
import { findConfigDir } from './utils';

export const updateSchemaCommand = async (): Promise<void> => {
  try {
    const configDir = await findConfigDir();
    const schemaPath = resolve(configDir, 'schema.json');

    await writeFile(schemaPath, JSON.stringify(AIO_SCHEMA, null, 2) + '\n', 'utf-8');
    console.log(chalk.green(`  update ${schemaPath}`));
  } catch (err) {
    console.error(chalk.red((err as Error).message));
    process.exit(1);
  }
};
