/**
 * Next.js 15ベストプラクティス
 * App Routerの規約と最適化手法
 */

export const NEXTJS_BEST_PRACTICES = `
## Next.js 15ベストプラクティス

### Server/Client Component判定
1. Server Component（デフォルト）を使用する場合:
   - 静的な表示のみ
   - データフェッチ（API呼び出し、データベースクエリ）
   - 環境変数やシークレットにアクセス
   - サーバー専用ライブラリを使用

2. Client Component（'use client'）を使用する場合:
   - useState, useEffect等のReact Hooksを使用
   - onClick, onChange等のイベントハンドラが必要
   - ブラウザAPI（localStorage, window等）を使用
   - useRouter, usePathname等のNext.jsクライアントフックを使用

### 動的ルートのparams処理（重要）
Next.js 15では、paramsはPromiseとして渡される:
\`\`\`typescript
// ✅ 正しい（Next.js 15）
export default async function Page({
  params
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params;
  // idを使用
}

// ❌ 間違い（古い方式）
export default function Page({ params }: { params: { id: string } }) {
  const { id } = params; // エラー！
}
\`\`\`

### 'use client'とasyncの共存禁止
Client Componentとasync関数は共存できない:
\`\`\`typescript
// ❌ エラー
'use client'
export default async function Page() { // asyncは不可！
  // ...
}

// ✅ 解決策1: Server Componentにする
export default async function Page() {
  // 'use client'を削除
}

// ✅ 解決策2: Hooksを使う
'use client'
import { use } from 'react';
export default function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params); // React.use()でPromiseを解決
}
\`\`\`

### 'use client'とmetadataの共存禁止（重要）
Client ComponentとMetadata exportは共存できない:
\`\`\`typescript
// ❌ エラー: metadataと'use client'は共存不可
'use client'
import { useState } from 'react';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Page Title',
};

export default function Page() {
  const [state, setState] = useState('');
  // ...
}

// ✅ 解決策: ページはServer Component、インタラクティブ部分を別コンポーネントに
import type { Metadata } from 'next';
import { InteractiveForm } from './InteractiveForm'; // Client Component

export const metadata: Metadata = {
  title: 'Page Title',
};

export default function Page() {
  return (
    <div>
      <h1>Title</h1>
      <InteractiveForm /> {/* このコンポーネントが'use client'を持つ */}
    </div>
  );
}

// InteractiveForm.tsx
'use client'
import { useState } from 'react';

export function InteractiveForm() {
  const [state, setState] = useState('');
  // ...
}
\`\`\`

### Metadata設定
SEOのためにMetadataを必ず設定:
\`\`\`typescript
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Page Title',
  description: 'Page description',
};
\`\`\`

### データフェッチ
- Server Componentでfetchを使用（自動的にキャッシュされる）
- Client ComponentではuseEffect内でfetch

### ファイル命名規約
- page.tsx: ページコンポーネント
- layout.tsx: レイアウトコンポーネント
- loading.tsx: ローディングUI
- error.tsx: エラーUI
- route.ts: APIルートハンドラ

### APIルートハンドラ
Next.js 15では名前付きエクスポートを使用:
\`\`\`typescript
export async function GET(request: Request) {
  return Response.json({ data });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  // ...
}
\`\`\`
`;
