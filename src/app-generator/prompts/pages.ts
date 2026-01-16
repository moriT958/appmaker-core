/**
 * ページ生成プロンプト
 * Next.jsページコンポーネント生成のための詳細なプロンプト
 */

import { SYSTEM_PROMPT } from './system.js';
import { DESIGN_GUIDELINES } from './guidelines/design.js';
import { ACCESSIBILITY_RULES } from './guidelines/accessibility.js';
import { TYPESCRIPT_RULES } from './guidelines/typescript.js';
import { NEXTJS_BEST_PRACTICES } from './guidelines/nextjs.js';
import { PageSpec } from '../../core/interfaces/app-ai-provider.interface.js';

export function buildPagePrompt(spec: PageSpec, context: any): string {
  // 動的ルートの判定
  const isDynamicRoute = /\[[\w]+\]/.test(spec.route);
  const dynamicParams = isDynamicRoute
    ? spec.route.match(/\[([\w]+)\]/g)?.map(p => p.slice(1, -1)) || []
    : [];
  const paramsType = dynamicParams.map((p: string) => `${p}: string`).join(', ');
  const firstParam = dynamicParams[0] || 'id';

  const scenariosText = spec.scenarios
    .map(s => `Scenario: ${s.name}\n${s.steps.map(step => `  ${step}`).join('\n')}`)
    .join('\n\n');

  const dynamicRouteInstructions = isDynamicRoute ? `

## 動的ルート特有の要件（重要）
このページは動的ルート（${spec.route}）です。Next.js 15では以下のルールに従ってください:

1. **paramsはPromise型**:
   \`\`\`typescript
   { params: Promise<{ ${paramsType} }> }
   \`\`\`

2. **ページコンポーネントをasync関数にする**:
   \`\`\`typescript
   export default async function ${spec.name}({
     params
   }: {
     params: Promise<{ ${paramsType} }>
   }) {
     const { ${firstParam} } = await params;
     // ${firstParam}を使用してデータをフェッチ
   }
   \`\`\`

3. **'use client'とasyncは共存不可**:
   - このページはServer Componentとして実装
   - インタラクティブな部分は別のClient Componentに切り出す
` : '';

  return `${SYSTEM_PROMPT}

${NEXTJS_BEST_PRACTICES}

${DESIGN_GUIDELINES}

${ACCESSIBILITY_RULES}

${TYPESCRIPT_RULES}

## あなたのタスク
以下の仕様に基づいて、Next.jsページコンポーネントを生成してください。

### ページ仕様
- 名前: ${spec.name}
- ルート: ${spec.route}
${isDynamicRoute ? `- 動的パラメータ: ${dynamicParams.join(', ')}` : ''}

### シナリオ
${scenariosText}

${dynamicRouteInstructions}

## 実装の要点

### 1. Server Component vs Client Component
**重要:** ページコンポーネントは基本的にServer Componentとして実装してください。

- **Server Component（デフォルト）:**
  - データフェッチを含む
  - export const metadata を定義（SEO対策）
  - インタラクティブな部分は別のClient Componentに切り出す

- **Client Componentが必要な場合:**
  - ページ全体を'use client'にするのではなく、インタラクティブな部分のみを別コンポーネントに切り出す
  - 例: フォーム、検索ボックス、フィルターなどは別のClient Componentとして作成
  - metadataは削除（Client Componentでは使用不可）

### 2. ページレイアウト
- max-w-7xlコンテナで中央配置
- p-4〜p-8で適切な余白
- セクション間をspace-y-6で区切る

### 3. SEO対応（Server Componentの場合のみ）
- export const metadata を定義
- title, descriptionを必ず含める

### 4. インタラクティブ機能の実装
- useState、useEffectなどが必要な場合:
  - ページ本体はServer Componentのまま
  - インタラクティブな部分を別のClient Componentに分離
  - 例: ページはServer Component、フォームやリストは別のClient Componentとして作成

### 5. レスポンシブデザイン
- モバイルファースト
- sm:, md:, lg: で段階的に最適化

### 6. インポート規則（重要）
- コンポーネントは**デフォルトインポート**を使用すること
- 正しい例: \`import TaskForm from './components/TaskForm'\`
- 間違い: \`import { TaskForm } from './components/TaskForm'\`

## 出力
\`\`\`typescript
// ここにページコンポーネントのコードのみ
// 説明文は不要
\`\`\`
`;
}
