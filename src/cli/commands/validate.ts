import chalk from 'chalk';
import { findConfigDir, printDiagnostics } from './utils';
import { loadConfig } from '../../load';
import { validateSchema } from '../../validate';
export const validateCommand = async (): Promise<void> => {
  try {
    const configDir = await findConfigDir();
    const config = await loadConfig(configDir);

    const schemaResult = validateSchema(config);
    printDiagnostics(schemaResult.diagnostics);

    if (!schemaResult.isValid) {
      console.error(chalk.red('\nSchema validation failed.'));
      process.exit(1);
    }

    console.log(chalk.green('\nValidation passed.'));
  } catch (err) {
    console.error(chalk.red((err as Error).message));
    process.exit(1);
  }
};
