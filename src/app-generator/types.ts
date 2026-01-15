import { ComponentSpec, PageSpec } from "../core/interfaces/app-ai-provider.interface.js";
import { TSError } from "./validator/typescript-validator.js";
import { SelectorHint } from "../e2e-generator/types.js";

/**
 * 型フィールド定義
 */
export interface TypeField {
  name: string; // フィールド名
  type: string; // TypeScript型
  optional?: boolean; // オプショナルかどうか
}

/**
 * 型定義
 */
export interface TypeDefinition {
  name: string; // 型名（例: "Todo"）
  fields: TypeField[]; // フィールド配列
  description?: string; // 型の説明
}

/**
 * API Route 仕様
 */
export interface APIRouteSpec {
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  path: string; // 例: "/api/blog/[id]"
  params?: string[]; // 例: ["id"] - 動的ルート用
  purpose: string; // エンドポイントの目的
  requestType?: string; // リクエストボディの型（POST/PUT用）
  responseType: string; // レスポンスの型
  gherkinSteps: string[]; // 関連する Gherkin ステップ
}

/**
 * アプリケーション構造
 * Gherkinフィーチャーから解析された全体構造
 */
export interface AppStructure {
  appName: string; // アプリケーション名
  components: ComponentSpec[]; // 生成するコンポーネント
  pages: PageSpec[]; // 生成するページ
  apiRoutes: APIRouteSpec[]; // 生成する API Routes
  sharedTypes: TypeDefinition[]; // 共有型定義
}

/**
 * 生成されたファイル情報
 */
export interface GeneratedFile {
  path: string; // ファイルパス
  content: string; // ファイル内容
}

/**
 * アプリ生成結果
 */
export interface AppGenerationResult {
  outputDir: string; // 出力ディレクトリ
  files: GeneratedFile[]; // 生成されたファイル
  components: number; // 生成されたコンポーネント数
  pages: number; // 生成されたページ数
  apiRoutes: number; // 生成された API Routes 数
  errors?: string[]; // エラーメッセージ（あれば）
  validationErrors?: TSError[]; // TypeScript 検証エラー
  fixedFiles?: string[]; // AI が修正したファイル
}

/**
 * E2E テストとの連携情報
 */
export interface E2EIntegrationContext {
  selectors: SelectorHint[]; // E2Eから抽出されたセレクタ
  manifestPath?: string; // セレクタマニフェストファイルパス
}

/**
 * 拡張されたコンポーネント仕様 (E2E連携用)
 */
export interface EnhancedComponentSpec extends ComponentSpec {
  e2eSelectors?: SelectorHint[]; // このコンポーネントに関連するセレクタ
}
