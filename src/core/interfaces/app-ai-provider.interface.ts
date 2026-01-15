import { IAIProvider } from "./ai-provider.interface.js";
import { ParsedFeature } from "../../types.js";
import { APIRouteSpec, TypeDefinition } from "../../app-generator/types.js";

/**
 * コンポーネント仕様
 */
export interface ComponentSpec {
  name: string; // コンポーネント名（例: "TodoForm"）
  purpose: string; // コンポーネントの目的
  gherkinSteps: string[]; // 関連するGherkinステップ
  suggestedProps?: string[]; // 推奨されるprops
}

/**
 * ページ仕様
 */
export interface PageSpec {
  name: string; // ページ名
  route: string; // ルート（例: "/"）
  scenarios: Array<{
    name: string; // シナリオ名
    steps: string[]; // ステップ配列
  }>;
}

/**
 * アプリ生成に対応したAIプロバイダーインターフェース
 * 既存のIAIProviderを拡張して、コンポーネント、ページ、型定義の生成をサポート
 */
export interface IAppAIProvider extends IAIProvider {
  /**
   * React コンポーネントを生成する
   * @param spec - コンポーネント仕様
   * @param context - 生成コンテキスト（アプリ名、ベースURL等）
   * @returns Promise<string> - 生成されたコンポーネントコード
   */
  generateComponent(spec: ComponentSpec, context: any): Promise<string>;

  /**
   * Next.js ページを生成する
   * @param spec - ページ仕様
   * @param context - 生成コンテキスト
   * @returns Promise<string> - 生成されたページコード
   */
  generatePage(spec: PageSpec, context: any): Promise<string>;

  /**
   * TypeScript 型定義を生成する
   * @param features - Gherkinフィーチャー配列
   * @returns Promise<string> - 生成された型定義コード
   */
  generateTypeDefinitions(features: ParsedFeature[]): Promise<string>;

  /**
   * フィーチャーから主要なエンティティ名を抽出する
   * @param features - Gherkinフィーチャー配列
   * @returns Promise<string> - エンティティ名（例: "Todo", "User", "Product"）
   */
  extractEntityName(features: ParsedFeature[]): Promise<string>;

  /**
   * フィーチャーを分析して必要なコンポーネント仕様を抽出する
   * @param features - Gherkinフィーチャー配列
   * @returns Promise<ComponentSpec[]> - 必要なコンポーネント仕様の配列
   */
  analyzeComponents(features: ParsedFeature[]): Promise<ComponentSpec[]>;

  /**
   * フィーチャーを分析して必要なページ構造を抽出する
   * @param features - Gherkinフィーチャー配列
   * @returns Promise<PageSpec[]> - 必要なページ仕様の配列（動的ルートを含む）
   */
  analyzePages(features: ParsedFeature[]): Promise<PageSpec[]>;

  /**
   * フィーチャーを分析して必要な API Routes を抽出する
   * @param features - Gherkinフィーチャー配列
   * @returns Promise<APIRouteSpec[]> - 必要な API エンドポイント仕様の配列
   */
  analyzeAPIRoutes(features: ParsedFeature[]): Promise<APIRouteSpec[]>;

  /**
   * API Route handler コードを生成する
   * @param spec - API Route 仕様
   * @param context - 生成コンテキスト（エンティティ名、型定義等）
   * @returns Promise<string> - 生成された route.ts ファイルコード
   */
  generateAPIRoute(
    spec: APIRouteSpec,
    context: {
      entityName: string;
      sharedTypes: TypeDefinition[];
    }
  ): Promise<string>;

  /**
   * TypeScript エラーを修正する
   * @param request - エラー情報と現在のコード
   * @returns Promise<string> - 修正されたコード
   */
  fixTypeScriptErrors(request: CodeFixRequest): Promise<string>;
}

/**
 * コード修正リクエスト
 */
export interface CodeFixRequest {
  filePath: string;
  currentCode: string;
  errors: Array<{
    line: number;
    column: number;
    code: string;
    message: string;
  }>;
}
