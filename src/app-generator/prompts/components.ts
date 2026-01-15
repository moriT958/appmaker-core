/**
 * コンポーネント生成プロンプト
 * Reactコンポーネント生成のための詳細なプロンプト
 */

import { SYSTEM_PROMPT } from './system.js';
import { DESIGN_GUIDELINES } from './guidelines/design.js';
import { ACCESSIBILITY_RULES } from './guidelines/accessibility.js';
import { TYPESCRIPT_RULES } from './guidelines/typescript.js';
import { NEXTJS_BEST_PRACTICES } from './guidelines/nextjs.js';
import { ComponentSpec } from '../types.js';

export function buildComponentPrompt(spec: ComponentSpec, context: any): string {
  const propsHint = spec.suggestedProps
    ? `### 推奨Props\n${spec.suggestedProps.map(p => `- ${p}`).join('\n')}`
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

## 出力
\`\`\`typescript
// ここにコンポーネントのコードのみ
// 説明文は不要
\`\`\`
`;
}
