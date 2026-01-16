/**
 * コンポーネント生成プロンプト
 * Reactコンポーネント生成のための詳細なプロンプト
 */

import { SYSTEM_PROMPT } from './system.js';
import { DESIGN_GUIDELINES } from './guidelines/design.js';
import { ACCESSIBILITY_RULES } from './guidelines/accessibility.js';
import { TYPESCRIPT_RULES } from './guidelines/typescript.js';
import { NEXTJS_BEST_PRACTICES } from './guidelines/nextjs.js';
import { ComponentSpec } from '../../core/interfaces/app-ai-provider.interface.js';
import { SelectorHint } from '../../e2e-generator/types.js';

export interface ComponentGenerationContext {
  appName: string;
  e2eSelectors?: SelectorHint[];
}

export function buildComponentPrompt(spec: ComponentSpec, context: ComponentGenerationContext): string {
  const propsHint = spec.suggestedProps
    ? `### 推奨Props\n${spec.suggestedProps.map(p => `- ${p}`).join('\n')}`
    : '';

  // E2E セレクタヒントを構築
  const e2eSelectorHint = context.e2eSelectors && context.e2eSelectors.length > 0
    ? buildE2ESelectorSection(context.e2eSelectors)
    : '';

  return `${SYSTEM_PROMPT}

${NEXTJS_BEST_PRACTICES}

${DESIGN_GUIDELINES}

${ACCESSIBILITY_RULES}

${TYPESCRIPT_RULES}

## あなたのタスク
以下の仕様に基づいて、Reactコンポーネントを生成してください。

### コンポーネント仕様
- 名前: ${spec.name}
- 目的: ${spec.purpose}

### 関連するGherkinステップ
${spec.gherkinSteps.map(step => `- ${step}`).join('\n')}

${propsHint}
${e2eSelectorHint}

## 実装の要点

### 1. Server/Client Component判定
- イベントハンドラやHooksが必要な場合のみ'use client'を追加
- それ以外はServer Componentとして実装

### 2. TypeScript型定義
- Props interfaceを明示的に定義
- イベントハンドラの型を正確に記述

### 3. Tailwind CSSスタイリング
- レスポンシブデザイン（sm:, md:, lg:）
- 8ptグリッドシステム（p-4, p-6, p-8）
- ホバー・フォーカス状態（hover:, focus:）

### 4. アクセシビリティ
- セマンティックHTML
- ARIA属性の適切な使用
- キーボードナビゲーション対応
- フォーカス可視化

### 5. エクスポート規則（重要）
- 必ず**デフォルトエクスポート**を使用すること
- 正しい例: \`export default function ${spec.name}() { ... }\`
- 間違い: \`export const ${spec.name} = () => { ... }\` や \`export function ${spec.name}() { ... }\`

## 出力
\`\`\`typescript
// ここにコンポーネントのコードのみ
// 説明文は不要
\`\`\`
`;
}

/**
 * E2E セレクタヒントセクションを構築
 */
function buildE2ESelectorSection(selectors: SelectorHint[]): string {
  const selectorLines = selectors.map(s => {
    switch (s.type) {
      case 'role':
        return `- role="${s.value}" → 適切なセマンティック要素を使用 (${s.purpose})`;
      case 'label':
        return `- aria-label="${s.value}" または <label> を関連付け (${s.purpose})`;
      case 'testid':
        return `- data-testid="${s.value}" を追加 (${s.purpose})`;
      case 'text':
        return `- テキストコンテンツ "${s.value}" を含める (${s.purpose})`;
      default:
        return `- ${s.type}="${s.value}" (${s.purpose})`;
    }
  });

  return `
### E2E テスト互換性要件
以下のセレクタがE2Eテストで使用されています。これらの要素が存在するようにしてください:
${selectorLines.join('\n')}

**重要**: E2Eテストが正常に動作するよう、上記のセレクタに対応する要素を実装してください。
`;
}
