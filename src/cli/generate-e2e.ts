import { readFile, readdir } from "fs/promises";
import { resolve, extname, dirname } from "path";
import ora from "ora";
import chalk from "chalk";
import { parseFeatureFiles } from "../core/parser.js";
import { E2ETestGenerator } from "../e2e-generator/generator.js";
import { E2EFileWriter } from "../e2e-generator/writer.js";
import { BedrockProvider } from "../core/providers/bedrock-provider.js";
import { BedrockConfig, FeatureFile } from "../types.js";
import { E2EGeneratorConfig } from "../e2e-generator/types.js";
import { GeneratorError, logInfo, logError } from "../utils.js";

export interface GenerateE2EOptions {
  output?: string;
  baseUrl?: string;
  bedrockRegion?: string;
  bedrockModel?: string;
  awsProfile?: string;
  extractSelectors?: boolean;
  pageObjects?: boolean;
}

/**
 * generate-e2e コマンドの実装
 */
export async function generateE2ECommand(
  input: string,
  options: GenerateE2EOptions
): Promise<void> {
  const spinner = ora();

  try {
    // 1. オプションの検証とBedrockConfig構築
    const bedrockConfig: BedrockConfig = {
      region: options.bedrockRegion || process.env.AWS_REGION || "us-east-1",
      model: options.bedrockModel || process.env.BEDROCK_MODEL,
      profile: options.awsProfile || process.env.AWS_PROFILE,
    };

    const outputDir = options.output || "./e2e";
    const baseUrl = options.baseUrl || "http://localhost:3000";

    logInfo(chalk.bold("\n🎭 Generating Playwright E2E tests from Gherkin features\n"));
    logInfo(`Input: ${input}`);
    logInfo(`Output: ${outputDir}`);
    logInfo(`Base URL: ${baseUrl}`);
    logInfo(
      `AWS Region: ${bedrockConfig.region} ${bedrockConfig.profile ? `(Profile: ${bedrockConfig.profile})` : ""}\n`
    );

    // 2. フィーチャーファイルを読み込み
    spinner.start("Reading feature files...");
    const featureFiles = await readFeatureInput(input);
    spinner.succeed(
      `Found ${featureFiles.length} feature file${featureFiles.length > 1 ? "s" : ""}`
    );

    if (featureFiles.length === 0) {
      throw new GeneratorError(
        "No feature files found. Please provide a valid .feature file or directory."
      );
    }

    // 3. Gherkinフィーチャーをパース
    spinner.start("Parsing Gherkin features...");
    const features = await parseFeatureFiles(featureFiles);
    spinner.succeed(
      `Parsed ${features.length} feature${features.length > 1 ? "s" : ""}`
    );

    // 4. Bedrock Providerを初期化
    spinner.start("Initializing AWS Bedrock provider...");
    const bedrockProvider = new BedrockProvider(bedrockConfig);
    spinner.succeed("AWS Bedrock provider initialized");

    // 5. E2E Generatorを作成
    const e2eConfig: E2EGeneratorConfig = {
      outputDir,
      baseUrl,
      extractSelectors: options.extractSelectors !== false,
      includePageObjects: options.pageObjects || false,
    };

    const generator = new E2ETestGenerator(bedrockProvider, e2eConfig);

    // 6. E2Eテストを生成
    spinner.stop();
    logInfo(chalk.bold("\n🎭 Starting E2E test generation...\n"));
    logInfo("This may take a few minutes. Each feature is processed individually.\n");

    const result = await generator.generate(features);

    // 7. ファイルを書き込み
    const writer = new E2EFileWriter(outputDir);
    await writer.writeFiles(result);

    // セレクタマニフェストを書き込み
    if (e2eConfig.extractSelectors && result.selectors.length > 0) {
      await writer.writeSelectorManifest(result.selectors);
    }

    // Playwright設定ファイルを書き込み
    await writer.writePlaywrightConfig(baseUrl);

    // アプリケーションの package.json を更新（Playwright 依存関係追加）
    const appDir = dirname(resolve(outputDir));
    logInfo(`\n📦 Updating package.json in ${appDir}...`);
    await writer.updatePackageJson(appDir);

    // 8. 成功メッセージ
    logInfo(chalk.green.bold("\n✓ E2E test generation complete!"));
    logInfo(
      `Generated ${result.files.length} test file${result.files.length > 1 ? "s" : ""} with ${result.scenarios} scenario${result.scenarios > 1 ? "s" : ""}`
    );

    if (result.selectors.length > 0) {
      logInfo(`Extracted ${result.selectors.length} selectors for app generation`);
    }

    if (result.errors && result.errors.length > 0) {
      logError("\nWarnings:");
      result.errors.forEach((err) => logError(`  - ${err}`));
    }

    console.log(
      chalk.green.bold(
        `\n✓ Successfully generated E2E tests at ${outputDir}\n`
      )
    );
    console.log(chalk.bold("Next steps:"));
    console.log(`  1. Install dependencies: cd ${appDir} && npm install`);
    console.log(`  2. Install Playwright browsers: npx playwright install`);
    console.log(`  3. Start your application: npm run dev`);
    console.log(`  4. Run E2E tests: npm run test:e2e`);
    console.log("");
    console.log(chalk.dim("To generate app code that matches these tests:"));
    console.log(chalk.dim(`  gherkin-to-playwright generate-app ${input} --use-e2e-selectors --selector-manifest ${outputDir}/.e2e-selectors.json`));
    console.log("");
  } catch (error) {
    spinner.fail("Generation failed");

    if (error instanceof GeneratorError) {
      logError(error.message);
    } else if (error instanceof Error) {
      logError(`Unexpected error: ${error.message}`);
    } else {
      logError("Unknown error occurred");
    }

    process.exit(1);
  }
}

/**
 * フィーチャーファイルを読み込み
 */
async function readFeatureInput(input: string): Promise<FeatureFile[]> {
  const resolvedPath = resolve(input);
  const features: FeatureFile[] = [];

  try {
    const stats = await readFile(resolvedPath, "utf-8").then(
      () => ({ isFile: true }),
      async () => {
        // Try as directory
        const files = await readdir(resolvedPath);
        return { isFile: false, files };
      }
    );

    if (stats.isFile) {
      // Single file
      const content = await readFile(resolvedPath, "utf-8");
      const name = resolvedPath.split("/").pop() || "feature.feature";
      features.push({ name, content });
    } else {
      // Directory
      const files = (stats as any).files as string[];
      const featureFiles = files.filter((file) => extname(file) === ".feature");

      for (const file of featureFiles) {
        const filePath = resolve(resolvedPath, file);
        const content = await readFile(filePath, "utf-8");
        features.push({ name: file, content });
      }
    }
  } catch (error) {
    throw new GeneratorError(
      `Failed to read feature files: ${error instanceof Error ? error.message : "Unknown error"}`
    );
  }

  return features;
}
