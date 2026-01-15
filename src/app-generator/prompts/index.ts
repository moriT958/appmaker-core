/**
 * プロンプトビルダー
 * すべてのプロンプト生成機能を統合
 */

import { buildComponentPrompt } from './components.js';
import { buildPagePrompt } from './pages.js';
import { buildAPIRoutePrompt } from './api-routes.js';
import { buildTypeDefinitionsPrompt } from './types.js';
import { ComponentSpec } from '../types.js';
import { PageSpec } from '../../core/interfaces/app-ai-provider.interface.js';
import { APIRouteSpec, TypeDefinition } from '../types.js';
import { ParsedFeature } from '../../types.js';

/**
 * プロンプト生成の統一インターフェース
 */
export class PromptBuilder {
  /**
   * Reactコンポーネント生成プロンプトを構築
   */
  static buildComponentPrompt(spec: ComponentSpec, context: any): string {
    return buildComponentPrompt(spec, context);
  }

  /**
   * Next.jsページコンポーネント生成プロンプトを構築
   */
  static buildPagePrompt(spec: PageSpec, context: any): string {
    return buildPagePrompt(spec, context);
  }

  /**
   * APIルートハンドラ生成プロンプトを構築
   */
  static buildAPIRoutePrompt(
    spec: APIRouteSpec,
    context: { entityName: string; sharedTypes: TypeDefinition[] }
  ): string {
    return buildAPIRoutePrompt(spec, context);
  }

  /**
   * TypeScript型定義生成プロンプトを構築
   */
  static buildTypeDefinitionsPrompt(features: ParsedFeature[]): string {
    return buildTypeDefinitionsPrompt(features);
  }

  /**
   * 動的コンテキスト注入
   * ベースプロンプトに追加のコンテキスト情報を注入
   */
  static injectContext(basePrompt: string, context: any): string {
    let prompt = basePrompt;

    // ロックファイル情報
    if (context.lockedFiles?.length > 0) {
      prompt += `\n\n## ロックされたファイル（変更不可）\n`;
      prompt += context.lockedFiles.map((f: string) => `- ${f}`).join('\n');
    }

    // 既存の型定義
    if (context.typeDefinitions) {
      prompt += `\n\n## 既存の型定義\n\`\`\`typescript\n${context.typeDefinitions}\n\`\`\``;
    }

    // 既存のコンポーネント
    if (context.existingComponents?.length > 0) {
      prompt += `\n\n## 既存のコンポーネント\n`;
      prompt += context.existingComponents.map((c: string) => `- ${c}`).join('\n');
    }

    return prompt;
  }
}

// 個別の関数もエクスポート（後方互換性）
export { buildComponentPrompt, buildPagePrompt, buildAPIRoutePrompt, buildTypeDefinitionsPrompt };
