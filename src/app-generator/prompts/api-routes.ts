/**
 * APIルート生成プロンプト
 * Next.js App Router APIルートハンドラ生成のための詳細なプロンプト
 */

import { SYSTEM_PROMPT } from './system.js';
import { TYPESCRIPT_RULES } from './guidelines/typescript.js';
import { APIRouteSpec, TypeDefinition } from '../types.js';

export function buildAPIRoutePrompt(
  spec: APIRouteSpec,
  context: { entityName: string; sharedTypes: TypeDefinition[] }
): string {
  const params = spec.params || [];
  const hasDynamicParams = params.length > 0;
  const paramsType = params.map((p: string) => `${p}: string`).join(', ');
  const firstParam = params[0] || 'id';

  const typesInfo = context.sharedTypes.length > 0
    ? `\n## 利用可能な型定義\n\`\`\`typescript\n${JSON.stringify(context.sharedTypes, null, 2)}\n\`\`\``
    : '';

  const dynamicRouteInstructions = hasDynamicParams ? `

## 動的パラメータの処理（重要）
このAPIルートは動的パラメータ（${params.join(', ')}）を含みます。Next.js 15では以下のルールに従ってください:

\`\`\`typescript
export async function ${spec.method}(
  request: Request,
  { params }: { params: Promise<{ ${paramsType} }> }
) {
  // paramsをawaitして値を取得
  const { ${firstParam} } = await params;

  // ${firstParam}を使用してデータを処理
  // ...

  return Response.json({ data });
}
\`\`\`
` : '';

  return `${SYSTEM_PROMPT}

${TYPESCRIPT_RULES}

## あなたのタスク
以下の仕様に基づいて、Next.js App Router APIルートハンドラを生成してください。

### APIルート仕様
- HTTPメソッド: ${spec.method}
- パス: ${spec.path}
- 目的: ${spec.purpose}
${hasDynamicParams ? `- 動的パラメータ: ${params.join(', ')}` : ''}
${spec.requestType ? `- リクエスト型: ${spec.requestType}` : ''}
- レスポンス型: ${spec.responseType}

### 関連するGherkinステップ
${spec.gherkinSteps.map(step => `- ${step}`).join('\n')}

${typesInfo}

${dynamicRouteInstructions}

## 実装の要点

### 1. 名前付きエクスポート
- 関数名はHTTPメソッド名（GET, POST, PUT, DELETE等）
- default exportは使用しない

### 2. Response.json()を使用
- レスポンスはResponse.json()で返す
- 適切なステータスコードを設定

### 3. エラーハンドリング
- try-catchで例外をキャッチ
- エラー時は適切なステータスコード（400, 404, 500等）を返す

### 4. モックデータ
- デモ用にin-memory mockデータを使用
- Record<string, T>パターンでデータを保持
- 例:
  \`\`\`typescript
  const mockData: Record<string, Todo> = {
    '1': { id: '1', title: 'Sample', completed: false },
  };
  \`\`\`

### 5. 型定義
- リクエストボディの型を定義
- レスポンスの型を定義
- paramsがある場合はPromise型を使用

## 出力
\`\`\`typescript
// ここにAPIルートハンドラのコードのみ
// route.tsファイルの完全な内容
// 説明文は不要
\`\`\`
`;
}
