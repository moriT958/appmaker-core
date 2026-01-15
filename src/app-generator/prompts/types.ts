/**
 * 型定義生成プロンプト
 * TypeScript型定義生成のための詳細なプロンプト
 */

import { SYSTEM_PROMPT } from './system.js';
import { TYPESCRIPT_RULES } from './guidelines/typescript.js';
import { ParsedFeature } from '../../types.js';

export function buildTypeDefinitionsPrompt(features: ParsedFeature[]): string {
  const featuresText = features
    .map(f => {
      const scenarios = f.scenarios
        .map(s => {
          const steps = s.steps.map(st => `    ${st.keyword} ${st.text}`).join('\n');
          return `  Scenario: ${s.name}\n${steps}`;
        })
        .join('\n\n');
      return `Feature: ${f.name}\n${scenarios}`;
    })
    .join('\n\n');

  return `${SYSTEM_PROMPT}

${TYPESCRIPT_RULES}

## あなたのタスク
以下のGherkin featureファイルを分析し、必要なTypeScript型定義を生成してください。

### Gherkin Features
\`\`\`gherkin
${featuresText}
\`\`\`

## 分析のポイント

### 1. エンティティの特定
Gherkinステップから主要なデータエンティティを特定:
- Given句: 初期データの構造
- When句: アクションに必要なデータ
- Then句: 期待される結果のデータ

例:
\`\`\`gherkin
Given タスク "買い物" が存在する
→ Task型が必要（id, title等のプロパティ）
\`\`\`

### 2. プロパティの推測
ステップの内容からプロパティを推測:
- "完了状態": completed: boolean
- "タイトル": title: string
- "作成日時": createdAt: Date
- "優先度": priority: 'low' | 'medium' | 'high'

### 3. 型の命名
- PascalCaseを使用
- 単数形で命名（Todo, User, Product等）
- 目的が明確な名前を付ける

## 実装の要点

### 1. interface定義
- classではなくinterfaceを使用
- exportを付ける

### 2. JSDocコメント
- 各型とプロパティに説明を追加
- 例:
  \`\`\`typescript
  /**
   * Todoタスクを表す型
   */
  export interface Todo {
    /** 一意識別子 */
    id: string;
    /** タスクのタイトル */
    title: string;
    /** 完了状態 */
    completed: boolean;
  }
  \`\`\`

### 3. オプショナルプロパティ
- 必須でないプロパティには?を付ける
- 例: description?: string

### 4. ユニオン型
- 固定値がある場合はリテラル型を使用
- 例: status: 'pending' | 'in-progress' | 'completed'

## 出力
\`\`\`typescript
// ここに型定義のコードのみ
// 説明文は不要
\`\`\`
`;
}
