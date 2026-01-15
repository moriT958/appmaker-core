/**
 * E2E テスト生成用型定義
 */

/**
 * セレクタヒント (E2E テストとアプリ生成の連携用)
 */
export interface SelectorHint {
  type: "role" | "label" | "text" | "testid";
  value: string;
  purpose: string; // 何のための要素か
}

/**
 * E2E シナリオ仕様
 */
export interface E2EScenarioSpec {
  name: string; // シナリオ名
  testCode: string; // 生成されたテストコード
  gherkinSteps: string[]; // 元のGherkinステップ
  selectors: SelectorHint[]; // 使用されるセレクタ
}

/**
 * E2E テストファイル仕様
 */
export interface E2ETestSpec {
  featureName: string; // フィーチャー名
  fileName: string; // 出力ファイル名 (e.g., "add-task.spec.ts")
  scenarios: E2EScenarioSpec[]; // シナリオ配列
  background?: string; // beforeEach コード
  imports: string[]; // 必要なインポート
}

/**
 * 生成されたE2Eファイル
 */
export interface GeneratedE2EFile {
  path: string;
  content: string;
  featureName: string;
  scenarioCount: number;
}

/**
 * E2E 生成結果
 */
export interface E2EGenerationResult {
  outputDir: string;
  files: GeneratedE2EFile[];
  scenarios: number;
  selectors: SelectorHint[]; // 抽出されたセレクタ (generate-app 連携用)
  errors?: string[];
}

/**
 * E2E 生成コンテキスト
 */
export interface E2EGenerationContext {
  baseUrl: string;
  outputFormat: "playwright"; // 将来の拡張性のため
  includePageObjects: boolean;
  testIdPrefix?: string;
}

/**
 * E2E ジェネレーター設定
 */
export interface E2EGeneratorConfig {
  outputDir: string;
  baseUrl: string;
  extractSelectors: boolean;
  includePageObjects: boolean;
}

/**
 * セレクタマニフェスト (JSON出力用)
 */
export interface SelectorManifest {
  version: string;
  generatedAt: string;
  selectors: SelectorHint[];
}
