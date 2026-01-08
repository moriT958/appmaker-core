import { ComponentSpec, PageSpec } from "../core/interfaces/app-ai-provider.interface.js";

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
 * アプリケーション構造
 * Gherkinフィーチャーから解析された全体構造
 */
export interface AppStructure {
  appName: string; // アプリケーション名
  components: ComponentSpec[]; // 生成するコンポーネント
  pages: PageSpec[]; // 生成するページ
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
  errors?: string[]; // エラーメッセージ（あれば）
}
