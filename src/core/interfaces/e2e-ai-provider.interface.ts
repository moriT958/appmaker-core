import { IAIProvider } from "./ai-provider.interface.js";
import { ParsedFeature, Scenario } from "../../types.js";
import {
  SelectorHint,
  E2EGenerationContext,
} from "../../e2e-generator/types.js";

/**
 * E2E テスト生成に特化した AI プロバイダーインターフェース
 */
export interface IE2EAIProvider extends IAIProvider {
  /**
   * フィーチャー全体からE2Eテストファイルを生成
   * @param feature - Gherkin フィーチャー
   * @param context - E2E 生成コンテキスト
   * @returns Promise<string> - 生成された Playwright テストコード
   */
  generateE2ETestFile(
    feature: ParsedFeature,
    context: E2EGenerationContext
  ): Promise<string>;

  /**
   * シナリオから使用されるセレクタを抽出
   * (generate-app との連携用)
   * @param scenarios - Gherkin シナリオ配列
   * @returns Promise<SelectorHint[]> - 抽出されたセレクタヒント
   */
  extractSelectors(scenarios: Scenario[]): Promise<SelectorHint[]>;
}
