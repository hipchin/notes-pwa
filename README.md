# Notes PWA

オフラインで使えるアウトライナー型メモアプリ。React + TypeScript + Vite で構築し、データは IndexedDB に保存する。

## 現在の状態: Phase 1（ローカル完結版）

Supabase 抜きの、端末内で完結するバージョン。オンライン同期は次フェーズ。

実装済み:

- **アウトライナー**: Enter で行追加、Tab / Shift+Tab またはタップ式ボタン（⇤ ⇥）でインデント・アウトデント、行頭 Backspace で前の行と結合、▾/▸ ボタンで折りたたみ
- **ブロック種類**: 各行を「見出し」「サブタイトル」「本文」に変更可能。行の種類ボタン、または空行で `/` を入力して開くメニューをキーボードでも操作可能
- **フォント可変**: 設定（⚙）から文字サイズを 小 / 中 / 大 / 特大 の4段階で切り替え（IndexedDB に保存され次回起動時も反映）
- **ローカル永続化**: ノート・行（ブロック）・設定はすべて IndexedDB に保存。オフラインでも読み書き可能
- **PWA化**: Web App Manifest + Service Worker（vite-plugin-pwa）。オフライン起動、ホーム画面への追加に対応。アプリ更新時は画面下部にトーストで通知

未実装（Phase 2 以降）:

- Supabase によるオンライン同期・複数端末間の共有
- 認証
- Markdown 対応、画像添付

## 開発

```bash
npm install
npm run dev       # 開発サーバー
npm run build     # 本番ビルド（型チェック含む）
npm run preview   # ビルド済みアプリのプレビュー（Service Worker の動作確認はこちら）
npm run lint       # oxlint
npm run icons      # public/icon.svg からアプリアイコン（PNG）を再生成
```

## データモデル（IndexedDB, DB名: `notes-pwa`）

- `notes`: `{ id, title, createdAt, updatedAt }`
- `blocks`: `{ id, noteId, parentId, text, order, collapsed, type }` — ノート内の各行。`type` は `heading | subheading | paragraph`（旧データは読み込み時に `paragraph` へ移行）。`parentId` と `order` で木構造・並び順を表現
- `settings`: `{ key, value }` — フォントサイズなどのアプリ設定

## Phase 2 に向けて（Supabase 同期）

Supabase プロジェクトはユーザー自身のアカウントで作成し、URL と anon key を発行してもらう必要がある（Claude 側では作成不可）。それらを受け取り次第、以下を実装する想定:

- `notes` / `blocks` テーブルを Postgres 側に用意し、Realtime で購読
- IndexedDB をオフラインキャッシュとして残しつつ、オンライン時は Supabase と双方向同期
- 認証方式（メールリンク / OAuth など）は未検討。着手時にシンプルな案を提示する
