/**
 * デザインガイドライン
 * Tailwind CSSを使用したUIデザインの原則
 */

export const DESIGN_GUIDELINES = `
## デザイン原則

### レイアウト
- 8ptグリッドシステム（spacing: 0, 1, 2, 3, 4, 6, 8, 12, 16...）
- コンテナ最大幅: max-w-7xl (1280px)
- 適切な余白: p-4, p-6, p-8
- セクション間の余白: space-y-4, space-y-6, space-y-8

### タイポグラフィ
- 見出し: text-2xl, text-3xl, text-4xl
- 本文: text-base
- 小さいテキスト: text-sm
- フォントウェイト: font-medium, font-semibold, font-bold

### カラー
- プライマリ: blue-600 (hover: blue-700, dark: blue-500)
- 成功: green-600 (hover: green-700)
- 警告: yellow-600 (hover: yellow-700)
- エラー: red-600 (hover: red-700)
- グレースケール: gray-50, 100, 200...900

### インタラクション
- ホバーエフェクト: hover:bg-gray-100 hover:shadow-md
- フォーカス: focus:ring-2 focus:ring-blue-500 focus:outline-none
- トランジション: transition duration-150 ease-in-out
- ボタンの視覚的フィードバック: active:scale-95

### レスポンシブ
- モバイルファースト（デフォルトがモバイル）
- sm: 640px 以上
- md: 768px 以上
- lg: 1024px 以上
- xl: 1280px 以上

### ボタンスタイル
- プライマリボタン: bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-md transition
- セカンダリボタン: bg-gray-200 hover:bg-gray-300 text-gray-900 px-4 py-2 rounded-md transition
- 危険なアクション: bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-md transition

### フォームスタイル
- 入力フィールド: border border-gray-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-blue-500
- ラベル: text-sm font-medium text-gray-700
- エラーメッセージ: text-sm text-red-600
`;
