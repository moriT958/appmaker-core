import { Command } from 'commander';
import { generateCommand } from './generate.js';

const program = new Command();

program
  .name('gherkin-to-playwright')
  .description('Generate Playwright test code from Gherkin feature files using AI')
  .version('1.0.0');

program
  .command('generate')
  .description('Generate Playwright tests from feature files')
  .argument('<input>', 'Path to .feature file or directory containing feature files')
  .option('-o, --output <dir>', 'Output directory for test files', './tests')
  .option('-b, --base-url <url>', 'Base URL for the application under test')
  .option('-j, --json <file>', 'Read feature files from JSON file')
  .option('-p, --provider <type>', 'AI provider to use (openai | mock)', 'openai')
  .action(generateCommand);

program.parse();
