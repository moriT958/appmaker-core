import { Scenario, Step, GenerationContext } from "../../types.js";

/**
 * AI プロバイダを切り替え可能にするためのインターフェース
 * OpenAI API やモック実装に置き換え可能にする
 */
export interface IAIProvider {
  /**
   * Senario から Playwight のテストコードを生成する
   * @param scenario - テストに変換する元となる Gherkin シナリオ
   * @param context  - URLや、アプリなどの情報
   * @returns Promise<string> - 生成されたテストコード
   */
  generateScenarioImplementation(
    scenario: Scenario,
    context: GenerationContext,
  ): Promise<string>;

  /**
   * Background ステップから Playwright のテストコードを生成する
   * @param steps   - Background ステップ一覧
   * @param context - URLや、アプリなどの情報
   * @returns Promise<string> - beforeEach として生成されるテストコード
   */
  generateBackgroundImplementation(
    steps: Step[],
    context: GenerationContext,
  ): Promise<string>;
}
