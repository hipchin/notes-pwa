# Notes PWA

オフラインで使えるアウトライナー型メモアプリ。React + TypeScript + Vite で構築し、データは IndexedDB に保存する。Phase 2 として Supabase によるオンライン同期にも対応した。

## 現在の状態: Phase 2(オンライン同期対応)

実装済み:

- **アウトライナー**: Enter で行追加、Tab / Shift+Tab またはタップ式ボタン(⇤ ⇥)でインデント・アウトデント、行頭 Backspace で前の行と結合、▾/▸ ボタンで折りたたみ
- **フォント可変**: 設定(⚙)から文字サイズを 小 / 中 / 大 / 特大 の4段階で切り替え(IndexedDB に保存され次回起動時も反映)
- **ローカル永続化**: ノート・行(ブロック)・設定はすべて IndexedDB に保存。オフラインでも読み書き可能
- **PWA化**: Web App Manifest + Service Worker(vite-plugin-pwa)。オフライン起動、ホーム画面への追加に対応。アプリ更新時は画面下部にトーストで通知
- **オンライン同期(Phase 2)**: メール+パスワードでログインすると、Supabase 上のデータベースに同期される。ログインしない場合はこれまで通りこの端末内だけで動作する(Phase 1 と同じ挙動)

未実装:

- Markdown 対応、画像添付
- 同期の詳細な競合解決(下記「同期の仕組みと制約」を参照)

## Supabase のセットアップ(初回のみ)

1. Supabase ダッシュボードの **SQL Editor** を開き、`supabase/schema.sql` の内容を貼り付けて実行する(`notes` / `blocks` テーブル作成、RLS設定、Realtime有効化を行う)
2. **Authentication → Sign In / Providers → Email** で **「Confirm email」をオフ**にしておくと、登録後すぐにログインできて楽(個人利用アプリのため確認メールは省略推奨)
3. プロジェクトの **URL** と **anon / publishable key**(Settings → API Keys)を `.env` に設定(すでに設定済み)

```
VITE_SUPABASE_URL=...
VITE_SUPABASE_ANON_KEY=...
```

`.env` が無い(または空の)状態でビルド・起動した場合はログイン画面自体が表示されず、常に Phase 1 と同じローカル専用モードで動作する。

## 同期の仕組みと制約

- ログインすると起動時に一度リモートとローカルをマージする(お互いのデータで `updatedAt` が新しい方を採用)。ローカルにしか無いデータはアップロードする
- ログイン中はローカルへの変更をバックグラウンドで Supabase に送信し、Supabase Realtime 経由で他端末の変更もリアルタイムで反映する
- **削除の同期はリアルタイム接続時のみ**: 端末Aでオフライン中にノートを削除し、その後端末Bをオンラインにしても自動では消えない(端末Aが再度オンラインになった時点で削除が同期される)。個人利用・少数端末を前提にした割り切り

## 開発

```bash
npm install
npm run dev       # 開発サーバー
npm run build     # 本番ビルド(型チェック含む)
npm run preview   # ビルド済みアプリのプレビュー(Service Worker の動作確認はこちら)
npm run lint       # oxlint
npm run icons      # public/icon.svg からアプリアイコン(PNG)を再生成
```

## データモデル

### ローカル(IndexedDB, DB名: `notes-pwa`)

- `notes`: `{ id, title, createdAt, updatedAt }`
- `blocks`: `{ id, noteId, parentId, text, order, collapsed, updatedAt }` — ノート内の各行。`parentId` と `order` で木構造・並び順を表現
- `settings`: `{ key, value }` — フォントサイズなどのアプリ設定

### リモート(Supabase Postgres, `supabase/schema.sql`)

`notes` / `blocks` テーブルはローカルと同じ形(`snake_case`)に `user_id` を加えたもの。Row Level Security で `auth.uid() = user_id` の行のみ読み書き可能。
