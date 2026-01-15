import { readFile, readdir } from "fs/promises";
import { resolve, extname } from "path";
import ora from "ora";
import chalk from "chalk";
import { parseFeatureFiles } from "../core/parser.js";
import { AppGenerator } from "../app-generator/generator.js";
import { BedrockProvider } from "../core/providers/bedrock-provider.js";
import { BedrockConfig, FeatureFile } from "../types.js";
import { E2EIntegrationContext } from "../app-generator/types.js";
import { SelectorManifest } from "../e2e-generator/types.js";
import { GeneratorError, logInfo, logError } from "../utils.js";

export interface GenerateAppOptions {
  output?: string;
  baseUrl?: string;
  bedrockRegion?: string;
  bedrockModel?: string;
  awsProfile?: string;
  appName?: string;
  // E2E連携オプション
  useE2eSelectors?: boolean;
  selectorManifest?: string;
}

/**
 * generate-app コマンドの実装
 */
export async function generateAppCommand(
  input: string,
  options: GenerateAppOptions
): Promise<void> {
  const spinner = ora();

  try {
    // 1. オプションの検証とBedrockConfig構築
    const bedrockConfig: BedrockConfig = {
      region: options.bedrockRegion || process.env.AWS_REGION || "us-east-1",
      model: options.bedrockModel || process.env.BEDROCK_MODEL,
      profile: options.awsProfile || process.env.AWS_PROFILE,
    };

    logInfo(chalk.bold("\n🚀 Generating Next.js app from Gherkin features\n"));
    logInfo(`Input: ${input}`);
    logInfo(`Output: ${options.output || "./generated"}`);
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

    // 4.5. E2E セレクタマニフェストを読み込み（指定されている場合）
    let e2eContext: E2EIntegrationContext | undefined;
    if (options.useE2eSelectors && options.selectorManifest) {
      spinner.start("Loading E2E selector manifest...");
      try {
        const manifestContent = await readFile(options.selectorManifest, "utf-8");
        const manifest = JSON.parse(manifestContent) as SelectorManifest;
        e2eContext = {
          selectors: manifest.selectors,
          manifestPath: options.selectorManifest,
        };
        spinner.succeed(`Loaded ${manifest.selectors.length} selectors from E2E manifest`);
      } catch (error) {
        spinner.warn(
          `Failed to load E2E manifest: ${error instanceof Error ? error.message : "Unknown error"}`
        );
      }
    }

    // 5. App Generatorを作成
    const generator = new AppGenerator(bedrockProvider, {
      outputDir: options.output || "./generated",
      appName: options.appName,
      e2eContext,
    });

    // 6. アプリケーションを生成
    spinner.stop();
    logInfo(chalk.bold("\n🚀 Starting AI code generation...\n"));
    logInfo("This may take a few minutes. Each component is generated individually.\n");

    const result = await generator.generate(features);

    logInfo(chalk.green.bold("\n✓ Code generation complete!"));
    logInfo(
      `Generated ${result.components} component${result.components > 1 ? "s" : ""} and ${result.pages} page${result.pages > 1 ? "s" : ""}`
    );

    // 7. 成功メッセージ
    console.log(
      chalk.green.bold(
        `\n✓ Successfully generated Next.js app at ${result.outputDir}\n`
      )
    );
    console.log(chalk.bold("Next steps:"));
    console.log(`  cd ${result.outputDir}`);
    console.log(`  npm run dev`);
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
