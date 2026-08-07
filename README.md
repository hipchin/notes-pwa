# Notes PWA

オフラインで使えるアウトライナー型メモアプリ。ログインすると複数端末で同期もできる(任意)。

## 使い方(利用者向け)

1. アプリを開く(スマホ・PCのブラウザで動く。iPhone/iPadなら「ホーム画面に追加」でアプリのように使える)
2. ログイン画面が出た場合、以下のどちらかを選ぶ
   - **メールアドレスとパスワードでログイン/新規登録** → 他の端末とメモが同期される
   - **「ログインせずこの端末だけで使う」** → この端末だけで動く(あとからいつでもログインできる)
3. 右下の「+」で新しいノートを作成し、Enterで行を追加、Tabキーまたは行の右にあるボタン(⇤⇥)でインデント・アウトデントできる
4. 文字の大きさは右上の⚙(設定)から変更できる

書いた内容は自動で保存される。ネットにつながっていなくても使える。

## 開発者向けドキュメント

このリポジトリの詳しい情報は用途別に分けてある。作業前に該当するものを読むこと。

| ファイル | 内容 |
|---|---|
| [`PROJECT_CONTEXT.md`](./PROJECT_CONTEXT.md) | アプリの目的・現在のフェーズ・全体像(最初に読む) |
| [`ARCHITECTURE.md`](./ARCHITECTURE.md) | 技術スタック・データフロー・デプロイ構成 |
| [`DATA_SCHEMA.md`](./DATA_SCHEMA.md) | IndexedDB / Supabaseのデータ構造、同期の仕様 |
| [`DECISIONS.md`](./DECISIONS.md) | 過去の設計判断とその理由(ADR) |
| [`TODO.md`](./TODO.md) | 未決定・未確認の事項(推測で実装しないこと) |
| [`DEVELOPMENT_RULES.md`](./DEVELOPMENT_RULES.md) | 開発時に守るルール(特にデータ保護) |
| [`AI_GUIDELINES.md`](./AI_GUIDELINES.md) | AIが作業する際に守るべきルール |
| [`CHANGELOG.md`](./CHANGELOG.md) | 変更履歴(Added/Changed/Fixed/Removed) |

## 開発コマンド

```bash
npm install
npm run dev       # 開発サーバー
npm run build     # 本番ビルド(型チェック含む)
npm run preview   # ビルド済みアプリのプレビュー(Service Worker の動作確認はこちら)
npm run lint       # oxlint
npm run icons      # public/icon.svg からアプリアイコン(PNG)を再生成
```

## Supabaseのセットアップ(オンライン同期を使う場合、初回のみ)

1. Supabaseダッシュボードの **SQL Editor** で `supabase/schema.sql` の内容を実行する(テーブル作成・RLS設定・Realtime有効化)
2. **Authentication → Sign In / Up → Confirm email** をオフにしておくと、登録後すぐログインできる(個人利用アプリのため省略推奨)
3. プロジェクトの **URL** と **anon / publishable key**(Settings → API Keys)を `.env` に設定する

```
VITE_SUPABASE_URL=...
VITE_SUPABASE_ANON_KEY=...
```

`.env` が無い(または空の)状態でビルド・起動した場合、ログイン画面自体が表示されず、常にこの端末だけで動くモードになる。

同期の仕組み・制約の詳細は [`DATA_SCHEMA.md`](./DATA_SCHEMA.md) と [`ARCHITECTURE.md`](./ARCHITECTURE.md) を参照。
