import { ParsedFeature, Step } from "../types.js";
import { ComponentSpec, PageSpec } from "../core/interfaces/app-ai-provider.interface.js";
import { AppStructure } from "./types.js";
import { logInfo } from "../utils.js";

/**
 * Gherkinフィーチャーを解析してアプリケーション構造を抽出
 */
export class GherkinAnalyzer {
  constructor(private features: ParsedFeature[]) {}

  /**
   * フィーチャーを解析してAppStructureを返す
   */
  analyze(): AppStructure {
    logInfo("Analyzing Gherkin features...");

    const appName = this.extractAppName();
    const components = this.extractComponents();
    const pages = this.extractPages();

    logInfo(`Found ${components.length} components and ${pages.length} pages`);

    return {
      appName,
      components,
      pages,
      sharedTypes: [], // 型定義はAIが生成するため空
    };
  }

  /**
   * アプリケーション名を推論
   */
  private extractAppName(): string {
    if (this.features.length > 0) {
      // 最初のフィーチャー名から推論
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
      /入力|押す|submit|click|enter|add|create/i.test(step.text)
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
      /一覧|list|表示|display|show/i.test(step.text)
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
      /チェック|edit|delete|remove|complete|check/i.test(step.text)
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
      /絞り込み|filter|search|検索/i.test(step.text)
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
    // フィーチャー名から推論
    if (this.features.length > 0) {
      const featureName = this.features[0].name;
      // "タスク管理" や "Task Management" から "Task" を抽出
      const baseName = featureName.split(/\s+/)[0];
      // キャメルケースに変換
      const camelBase = this.toCamelCase(baseName);
      return `${camelBase}${suffix}`;
    }
    return `App${suffix}`;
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

    // メインページ（最初のフィーチャーから）
    if (this.features.length > 0) {
      const mainFeature = this.features[0];
      pages.push({
        name: "Home",
        route: "/",
        scenarios: mainFeature.scenarios.map((scenario) => ({
          name: scenario.name,
          steps: scenario.steps.map((s) => `${s.keyword} ${s.text}`),
        })),
      });
    }

    // 追加のフィーチャーがあれば、それぞれページを生成
    // （今回はシンプルに1ページのみ）

    return pages;
  }
}
