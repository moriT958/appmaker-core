import { readFile, readdir } from 'fs/promises';
import { resolve, extname } from 'path';
import ora from 'ora';
import chalk from 'chalk';
import { GherkinToPlaywright } from '../index.js';
import { FeatureFile, AIProviderType } from '../types.js';
import { logError, logSuccess, logInfo, logWarning } from '../utils.js';

interface GenerateOptions {
  output?: string;
  baseUrl?: string;
  json?: string;
  provider?: 'openai' | 'mock';
}

export async function generateCommand(
  input: string,
  options: GenerateOptions
): Promise<void> {
  // Determine provider type
  const providerType: AIProviderType =
    options.provider || (process.env.AI_PROVIDER as AIProviderType) || 'openai';

  // Get API key (only required for OpenAI)
  const apiKey = process.env.OPENAI_API_KEY;

  if (providerType === 'openai' && !apiKey) {
    logError('OPENAI_API_KEY environment variable is not set');
    logInfo('Tip: Use --provider=mock to generate tests without API calls');
    process.exit(1);
  }

  if (providerType === 'mock') {
    logWarning('Using mock AI provider - generated tests will contain TODO comments');
    logInfo('This is useful for development, testing, and demos without API costs');
  }

  let featureFiles: FeatureFile[];

  try {
    if (options.json) {
      // Read from JSON file
      featureFiles = await readJsonInput(options.json);
    } else {
      // Read from .feature file(s)
      featureFiles = await readFeatureInput(input);
    }

    if (featureFiles.length === 0) {
      logError('No feature files found');
      process.exit(1);
    }

    logInfo(`Found ${featureFiles.length} feature file(s)`);

    const spinner = ora('Generating Playwright tests...').start();

    const generator = new GherkinToPlaywright({
      apiKey,
      outputDir: options.output || './tests',
      baseUrl: options.baseUrl,
      providerType,
    });

    const result = await generator.generate(featureFiles);

    spinner.succeed('Tests generated successfully!');

    console.log('\n' + chalk.bold('Summary:'));
    console.log(`  ${chalk.green('✓')} ${result.files.length} test file(s) created`);
    console.log(`  ${chalk.green('✓')} ${result.scenarios} scenario(s) converted`);
    console.log(`  ${chalk.blue('ℹ')} Provider: ${providerType}`);

    console.log('\n' + chalk.bold('Generated files:'));
    result.files.forEach((file) => {
      console.log(`  ${chalk.cyan(file)}`);
    });

    console.log('\n' + chalk.bold('Next steps:'));
    console.log(`  1. Review the generated test files`);
    if (providerType === 'mock') {
      console.log(
        `  2. ${chalk.yellow('Implement the TODO comments with actual test code')}`
      );
      console.log(
        `  3. Install Playwright if not already: ${chalk.cyan('npm install -D @playwright/test')}`
      );
      console.log(`  4. Run tests: ${chalk.cyan('npx playwright test')}`);
    } else {
      console.log(
        `  2. Install Playwright if not already: ${chalk.cyan('npm install -D @playwright/test')}`
      );
      console.log(`  3. Run tests: ${chalk.cyan('npx playwright test')}`);
    }
  } catch (error) {
    logError(error instanceof Error ? error.message : 'Unknown error occurred');
    process.exit(1);
  }
}

async function readFeatureInput(input: string): Promise<FeatureFile[]> {
  const resolvedPath = resolve(input);
  const features: FeatureFile[] = [];

  try {
    const stats = await readFile(resolvedPath, 'utf-8').then(
      () => ({ isFile: true }),
      async () => {
        // Try as directory
        const files = await readdir(resolvedPath);
        return { isFile: false, files };
      }
    );

    if (stats.isFile) {
      // Single file
      const content = await readFile(resolvedPath, 'utf-8');
      const name = resolvedPath.split('/').pop() || 'feature.feature';
      features.push({ name, content });
    } else {
      // Directory
      const files = (stats as any).files as string[];
      const featureFiles = files.filter((file) => extname(file) === '.feature');

      for (const file of featureFiles) {
        const filePath = resolve(resolvedPath, file);
        const content = await readFile(filePath, 'utf-8');
        features.push({ name: file, content });
      }
    }
  } catch (error) {
    throw new Error(
      `Failed to read feature files: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }

  return features;
}

async function readJsonInput(jsonPath: string): Promise<FeatureFile[]> {
  try {
    const content = await readFile(resolve(jsonPath), 'utf-8');
    const data = JSON.parse(content);

    if (!Array.isArray(data)) {
      throw new Error('JSON input must be an array of feature files');
    }

    return data.map((item: any) => {
      if (!item.name || !item.content) {
        throw new Error('Each feature file must have "name" and "content" properties');
      }
      return {
        name: item.name,
        content: item.content,
      };
    });
  } catch (error) {
    throw new Error(
      `Failed to read JSON input: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}
