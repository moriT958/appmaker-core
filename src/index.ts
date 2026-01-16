// Parser exports
export {
  parseFeatureFile,
  parseFeatureContent,
  parseFeatureFiles,
} from "./core/parser.js";

// AI Provider exports
export { OpenAIProvider } from "./core/providers/openai-provider.js";
export { MockAIProvider } from "./core/providers/mock-provider.js";
export { BedrockProvider } from "./core/providers/bedrock-provider.js";
export { AIProviderFactory } from "./core/providers/ai-provider-factory.js";
export type { IAIProvider } from "./core/interfaces/ai-provider.interface.js";
export type { IAppAIProvider } from "./core/interfaces/app-ai-provider.interface.js";

// Test Generator exports
export { CodeGenerator } from "./core/generator.js";
export { TestFileWriter as FileWriter } from "./core/writer.js";

// App Generator exports
export { AppGenerator } from "./app-generator/generator.js";
export { GherkinAnalyzer } from "./app-generator/analyzer.js";
export { AppFileWriter } from "./app-generator/writer.js";
export * from "./app-generator/types.js";

// Types and utils
export * from "./types.js";
export * from "./utils.js";

// Backwards compatibility alias
export { OpenAIProvider as AIProvider } from "./core/providers/openai-provider.js";

import { CodeGenerator } from "./core/generator.js";
import { TestFileWriter } from "./core/writer.js";
import { parseFeatureFiles } from "./core/parser.js";
import { AIProviderFactory } from "./core/providers/ai-provider-factory.js";
import {
  GeneratorConfig,
  FeatureFile,
  GenerationResult,
  GenerationContext,
  AIProviderType,
} from "./types.js";
import { logSuccess, logError, logInfo } from "./utils.js";

export class GherkinToPlaywright {
  private config: GeneratorConfig;
  private generator: CodeGenerator;
  private writer: TestFileWriter;

  constructor(config: GeneratorConfig) {
    this.config = config;

    // Determine provider type
    const providerType = this.determineProviderType(config);

    // Create AI provider using factory
    const aiProvider = AIProviderFactory.create(providerType, config.apiKey);

    // Initialize generator with provider
    this.generator = new CodeGenerator(aiProvider);
    this.writer = new TestFileWriter(config.outputDir);

    logInfo(`Using ${providerType} AI provider`);
  }

  private determineProviderType(config: GeneratorConfig): AIProviderType {
    // 1. Explicit config parameter
    if (config.providerType) {
      return config.providerType;
    }

    // 2. Environment variable
    const envProvider = process.env.AI_PROVIDER as AIProviderType;
    if (envProvider === "openai" || envProvider === "mock") {
      return envProvider;
    }

    // 3. API key presence
    if (config.apiKey || process.env.OPENAI_API_KEY) {
      return "openai";
    }

    // 4. Default to mock
    return "mock";
  }

  async generate(features: FeatureFile[]): Promise<GenerationResult> {
    try {
      await this.generator.initialize();

      const parsedFeatures = await parseFeatureFiles(features);
      const generatedFiles: string[] = [];
      let totalScenarios = 0;

      for (const feature of parsedFeatures) {
        const context: GenerationContext = {
          featureName: feature.name,
          baseUrl: this.config.baseUrl,
          applicationInfo: undefined,
        };

        const code = await this.generator.generateTestCode(feature, context);
        const filePath = await this.writer.writeTestFile(feature.name, code);

        generatedFiles.push(filePath);
        totalScenarios += feature.scenarios.length;
      }

      logSuccess(
        `Generated ${generatedFiles.length} test file(s) with ${totalScenarios} scenario(s)`,
      );

      return {
        files: generatedFiles,
        scenarios: totalScenarios,
      };
    } catch (error) {
      logError(error instanceof Error ? error.message : "Unknown error");
      throw error;
    }
  }
}
