import { ParsedFeature, Step } from "../types.js";
import {
  ComponentSpec,
  PageSpec,
  IAppAIProvider,
} from "../core/interfaces/app-ai-provider.interface.js";
import { AppStructure, APIRouteSpec } from "./types.js";
import { logInfo } from "../utils.js";

/**
 * Gherkinフィーチャーを解析してアプリケーション構造を抽出
 */
export class GherkinAnalyzer {
  private entityName: string = "Item"; // デフォルト

  constructor(
    private features: ParsedFeature[],
    private aiProvider?: IAppAIProvider,
  ) {}

  /**
   * フィーチャーを解析してAppStructureを返す
   */
  async analyze(): Promise<AppStructure> {
    logInfo("Analyzing Gherkin features...");

    let components: ComponentSpec[] = [];
    let pages: PageSpec[] = [];
    let apiRoutes: APIRouteSpec[] = [];

    // AIプロバイダーがあれば、エンティティ名、コンポーネント、ページ構造を抽出
    if (this.aiProvider) {
      this.entityName = await this.aiProvider.extractEntityName(this.features);
      components = await this.aiProvider.analyzeComponents(this.features);
      pages = await this.aiProvider.analyzePages(this.features);
      apiRoutes = await this.aiProvider.analyzeAPIRoutes(this.features);

      // デバッグ: ページ構造を確認
      logInfo(`  Pages to generate:`);
      for (const page of pages) {
        logInfo(`    - ${page.name} at ${page.route}`);
      }

      // デバッグ: API Routes を確認
      logInfo(`  API Routes to generate:`);
      for (const route of apiRoutes) {
        logInfo(`    - ${route.method} ${route.path}`);
      }
    } else {
      // AIプロバイダーがない場合はパターンマッチングにフォールバック
      components = this.extractComponents();
      pages = this.extractPages();
      // No AI = no API routes
    }

    const appName = this.extractAppName();

    logInfo(`Found ${components.length} components, ${pages.length} pages, ${apiRoutes.length} API routes`);

    return {
      appName,
      components,
      pages,
      apiRoutes,
      sharedTypes: [], // 型定義はAIが生成するため空
    };
  }

  /**
   * アプリケーション名を推論
   */
  private extractAppName(): string {
    if (this.features.length > 0) {
      // すべてのフィーチャー名から共通のキーワードを抽出
      const allNames = this.features.map((f) => f.name.toLowerCase());

      // 最初のフィーチャー名から基本名を取得（フォールバック）
      const featureName = this.features[0].name;
      // "タスク管理" -> "task-management"
      return featureName
        .toLowerCase()
        .replace(/\s+/g, "-")
        .replace(/[^\w-]/g, "");
    }
    return "my-app";
  }

  /**
   * コンポーネントを抽出
   */
  private extractComponents(): ComponentSpec[] {
    const components: ComponentSpec[] = [];
    const allSteps: Step[] = [];

    // すべてのステップを収集
    for (const feature of this.features) {
      for (const scenario of feature.scenarios) {
        allSteps.push(...scenario.steps);
      }
    }

    // フォームコンポーネント検出
    const formSteps = allSteps.filter((step) =>
      /入力|押す|submit|click|enter|add|create/i.test(step.text),
    );
    if (formSteps.length > 0) {
      components.push({
        name: this.inferComponentName(formSteps, "Form"),
        purpose: "Handle user input and form submission",
        gherkinSteps: formSteps.map((s) => `${s.keyword} ${s.text}`),
        suggestedProps: ["onSubmit"],
      });
    }

    // リストコンポーネント検出
    const listSteps = allSteps.filter((step) =>
      /一覧|list|表示|display|show/i.test(step.text),
    );
    if (listSteps.length > 0) {
      components.push({
        name: this.inferComponentName(listSteps, "List"),
        purpose: "Display list of items",
        gherkinSteps: listSteps.map((s) => `${s.keyword} ${s.text}`),
        suggestedProps: ["items"],
      });
    }

    // アイテムコンポーネント検出
    const itemSteps = allSteps.filter((step) =>
      /チェック|edit|delete|remove|complete|check/i.test(step.text),
    );
    if (itemSteps.length > 0) {
      components.push({
        name: this.inferComponentName(itemSteps, "Item"),
        purpose: "Display and interact with individual item",
        gherkinSteps: itemSteps.map((s) => `${s.keyword} ${s.text}`),
        suggestedProps: ["item", "onUpdate", "onDelete"],
      });
    }

    // フィルターコンポーネント検出
    const filterSteps = allSteps.filter((step) =>
      /絞り込み|filter|search|検索/i.test(step.text),
    );
    if (filterSteps.length > 0) {
      components.push({
        name: this.inferComponentName(filterSteps, "Filter"),
        purpose: "Filter and search items",
        gherkinSteps: filterSteps.map((s) => `${s.keyword} ${s.text}`),
        suggestedProps: ["onFilterChange"],
      });
    }

    return components;
  }

  /**
   * コンポーネント名を推論
   */
  private inferComponentName(steps: Step[], suffix: string): string {
    // AIから抽出されたエンティティ名を使用
    return `${this.entityName}${suffix}`;
  }

  /**
   * 文字列をキャメルケースに変換
   */
  private toCamelCase(str: string): string {
    return str
      .replace(/[-_\s]+(.)?/g, (_, c) => (c ? c.toUpperCase() : ""))
      .replace(/^(.)/, (c) => c.toUpperCase());
  }

  /**
   * ページを抽出
   */
  private extractPages(): PageSpec[] {
    const pages: PageSpec[] = [];

    // すべてのフィーチャーのすべてのシナリオを統合
    const allScenarios: Array<{ name: string; steps: string[] }> = [];

    for (const feature of this.features) {
      for (const scenario of feature.scenarios) {
        allScenarios.push({
          name: `${feature.name} - ${scenario.name}`,
          steps: scenario.steps.map((s) => `${s.keyword} ${s.text}`),
        });
      }
    }

    // メインページに全機能を統合
    if (allScenarios.length > 0) {
      pages.push({
        name: "Home",
        route: "/",
        scenarios: allScenarios,
      });
    }

    return pages;
  }
}
