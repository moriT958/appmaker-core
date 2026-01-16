import { config } from 'dotenv';
import { Command } from 'commander';
import { generateCommand } from './generate.js';
import { generateAppCommand } from './generate-app.js';
import { generateE2ECommand } from './generate-e2e.js';

// Load .env file
config();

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

program
  .command('generate-app')
  .description('Generate Next.js application from Gherkin features')
  .argument('<input>', 'Path to .feature file or directory')
  .option('-o, --output <dir>', 'Output directory', './generated')
  .option('-b, --base-url <url>', 'Base URL for the application')
  .option('--bedrock-region <region>', 'AWS region', 'us-east-1')
  .option('--bedrock-model <model>', 'Bedrock model ID')
  .option('--aws-profile <profile>', 'AWS profile name')
  .option('--app-name <name>', 'Application name (default: extracted from feature)')
  .option('--use-e2e-selectors', 'Use E2E selector hints for component generation')
  .option('--selector-manifest <file>', 'Path to E2E selector manifest file (.e2e-selectors.json)')
  .action(generateAppCommand);

program
  .command('generate-e2e')
  .description('Generate Playwright E2E tests from Gherkin features')
  .argument('<input>', 'Path to /feature directory or .feature file')
  .option('-o, --output <dir>', 'Output directory for E2E tests', './e2e')
  .option('-b, --base-url <url>', 'Base URL for the application under test', 'http://localhost:3000')
  .option('--bedrock-region <region>', 'AWS region', 'us-east-1')
  .option('--bedrock-model <model>', 'Bedrock model ID')
  .option('--aws-profile <profile>', 'AWS profile name')
  .option('--extract-selectors', 'Output selector manifest for generate-app integration', true)
  .option('--page-objects', 'Generate Page Object classes', false)
  .action(generateE2ECommand);

program.parse(process.argv);
