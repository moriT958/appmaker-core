/**
 * TypeScript規約
 * 型安全なReactコンポーネント作成のルール
 */

export const TYPESCRIPT_RULES = `
## TypeScript規約

### Props型定義
- Props interfaceを必ず定義
- React.FCは使わず、関数型定義を使用
- 例:
  \`\`\`typescript
  interface TodoFormProps {
    onSubmit: (text: string) => void;
    initialValue?: string;
  }

  export default function TodoForm({ onSubmit, initialValue }: TodoFormProps) {
    // ...
  }
  \`\`\`

### イベントハンドラの型
- onClick: () => void
- onChange: (e: React.ChangeEvent<HTMLInputElement>) => void
- onSubmit: (e: React.FormEvent<HTMLFormElement>) => void
- onKeyDown: (e: React.KeyboardEvent) => void

### State型定義
- useState<string>(''): 型を明示
- useState<Todo[]>([])： 配列型を明示
- useState<User | null>(null): ユニオン型を使用

### 子要素の型
- children?: React.ReactNode: 子要素を受け取る場合
- children: React.ReactElement: 単一の要素のみ受け取る場合

### 型インポート
- import type { ... } from 'react': 型のみをインポート
- プロップス型は同じファイルで定義

### anyの禁止
- anyは使用しない
- 不明な型の場合はunknownを使用
- 可能な限り具体的な型を定義

### nullチェック
- Optional chaining: user?.name
- Nullish coalescing: value ?? 'default'
- 型ガード: if (user) { ... }
`;
