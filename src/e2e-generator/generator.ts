import { ParsedFeature } from "../types.js";
import { IE2EAIProvider } from "../core/interfaces/e2e-ai-provider.interface.js";
import {
  E2EGenerationResult,
  E2EGeneratorConfig,
  E2EGenerationContext,
  GeneratedE2EFile,
  SelectorHint,
} from "./types.js";
import { logInfo, logError } from "../utils.js";

/**
 * E2E テストジェネレーター
 * Gherkin フィーチャーから Playwright E2E テストを生成
 */
export class E2ETestGenerator {
  private aiProvider: IE2EAIProvider;
  private config: E2EGeneratorConfig;

  constructor(aiProvider: IE2EAIProvider, config: E2EGeneratorConfig) {
    this.aiProvider = aiProvider;
    this.config = config;
  }

  /**
   * フィーチャーファイルからE2Eテストを生成
   */
  async generate(features: ParsedFeature[]): Promise<E2EGenerationResult> {
    logInfo(`Generating E2E tests for ${features.length} features...`);

    const files: GeneratedE2EFile[] = [];
    const allSelectors: SelectorHint[] = [];
    let totalScenarios = 0;
    const errors: string[] = [];

    for (const feature of features) {
      try {
        logInfo(`Processing feature: ${feature.name}`);

        // 1. E2Eテストコードを生成
        const testCode = await this.aiProvider.generateE2ETestFile(
          feature,
          this.buildContext()
        );

        // 2. セレクタを抽出 (generate-app 連携用)
        if (this.config.extractSelectors) {
          const selectors = await this.aiProvider.extractSelectors(
            feature.scenarios
          );
          allSelectors.push(...selectors);
        }

        // 3. ファイル情報を構築
        const fileName = this.featureToFileName(feature.name);
        files.push({
          path: fileName,
          content: testCode,
          featureName: feature.name,
          scenarioCount: feature.scenarios.length,
        });

        totalScenarios += feature.scenarios.length;
        logInfo(`  Generated ${feature.scenarios.length} scenarios`);
      } catch (error) {
        const errorMsg = `Failed to generate E2E for ${feature.name}: ${error instanceof Error ? error.message : "Unknown error"}`;
        logError(errorMsg);
        errors.push(errorMsg);
      }
    }

    return {
      outputDir: this.config.outputDir,
      files,
      scenarios: totalScenarios,
      selectors: this.deduplicateSelectors(allSelectors),
      errors: errors.length > 0 ? errors : undefined,
    };
  }

  /**
   * E2E 生成コンテキストを構築
   */
  private buildContext(): E2EGenerationContext {
    return {
      baseUrl: this.config.baseUrl,
      outputFormat: "playwright",
      includePageObjects: this.config.includePageObjects,
    };
  }

  /**
   * フィーチャー名からファイル名を生成
   */
  private featureToFileName(featureName: string): string {
    // 日本語やスペースをハイフンに変換
    const kebabCase = featureName
      .toLowerCase()
      .replace(/[ぁ-んァ-ン一-龥]/g, (match) => {
        // 日本語文字はそのまま保持（一部の環境用）
        return match;
      })
      .replace(/\s+/g, "-")
      .replace(/[^a-z0-9ぁ-んァ-ン一-龥-]/g, "")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "");

    return `${kebabCase || "test"}.spec.ts`;
  }

  /**
   * セレクタの重複を除去
   */
  private deduplicateSelectors(selectors: SelectorHint[]): SelectorHint[] {
    const seen = new Set<string>();
    return selectors.filter((s) => {
      const key = `${s.type}:${s.value}`;
      if (seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    });
  }
}
