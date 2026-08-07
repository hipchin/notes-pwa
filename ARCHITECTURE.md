# ARCHITECTURE.md

開発者向け。このアプリの技術的な構成をまとめる。「なぜ」その構成にしたかは `DECISIONS.md` を参照し、ここでは「何が」どう動いているかを記述する。

## 技術スタック

| 項目 | 選定 |
|---|---|
| フロントエンド | React 19 + TypeScript + Vite |
| ローカル永続化 | IndexedDB(`idb` ライブラリ経由) |
| バックエンド/同期 | Supabase(Postgres + Auth + Realtime)、任意・ログイン時のみ |
| PWA化 | `vite-plugin-pwa`(Service Worker + Web App Manifest自動生成) |
| デプロイ/検証環境 | GitHub Pages(GitHub Actionsでビルド・デプロイ) |
| Lint | oxlint |
| アイコン生成 | `sharp`(`public/icon.svg` から `icon-192.png` / `icon-512.png` を生成) |

## ディレクトリ構成(抜粋)

```
src/
  types.ts            型定義(Note, Block, FontSize など)
  db.ts               IndexedDBへの読み書き(ローカルの唯一の実装)
  outline.ts           アウトライナーのツリー操作(純粋関数)
  sync.ts              Supabase連携(認証・push・pull・realtime購読)
  App.tsx              画面切り替え・認証状態・同期の配線
  components/
    NotesList.tsx       ノート一覧画面
    NoteEditor.tsx       ノート編集画面(アウトライナー本体)
    OutlineRow.tsx       アウトライナーの1行
    SettingsMenu.tsx     フォントサイズ・同期状態の設定パネル
    AuthScreen.tsx       ログイン/新規登録画面
supabase/
  schema.sql            Supabase側のテーブル定義・RLS・Realtime設定(手動でSQL Editorから実行するもの)
.github/workflows/
  deploy-pages.yml      GitHub Pagesへの自動デプロイ
public/
  icon.svg              アプリアイコンの元データ
scripts/
  generate-icons.mjs     icon.svgからPNGアイコンを生成するスクリプト(`npm run icons`)
```

## データフロー

### ローカル書き込み(すべての操作の起点)

1. `NoteEditor` / `NotesList` などのUIコンポーネントが `outline.ts` の純粋関数(例: `indent`, `insertAfter`)を呼び、新しいブロック配列を計算する
2. 計算結果を `db.ts` の `putBlocks` / `saveNote` などで IndexedDB に保存する
3. `db.ts` は書き込みのたびに、登録されている `WriteHook`(`setWriteHook` で登録)を呼ぶ。これが Phase 2 の同期の起点になる

### 同期(ログイン時のみ)

- `sync.ts` が起動時に `setWriteHook(...)` を呼び、ローカル書き込みが起きるたびに対応するSupabaseへのpush(`upsert` / `delete`)をバックグラウンドで実行するようにしている
- ログイン直後に `pullAndMerge(userId)` を1回実行する。ローカルとリモートの両方に存在するデータは `updatedAt` が新しい方を採用し、ローカルにしかないデータはリモートへpushする。**リモートにしかないデータの「不在」を削除とはみなさない**(誤って消さないための安全策。詳細と制約は `DATA_SCHEMA.md` の「同期の意味論」を参照)
- `subscribeRealtime(userId, onChange)` でSupabase Realtimeを購読し、他端末での変更(INSERT/UPDATE/DELETE)を受信したらローカルのIndexedDBに反映し、`onChange` コールバックでUI側に再読み込みを促す(`App.tsx` の `syncTick` カウンタ経由)
- リモートから来た書き込みは `{ silent: true }` オプション付きで `db.ts` の関数を呼ぶことで `WriteHook` を発火させない(そうしないと受信した変更を再度pushし返してしまう無限ループになるため)

### 画面側での同期反映

- `App.tsx` が `syncTick` を state として持ち、Realtimeイベントのたびにインクリメントする
- `NotesList` は `App.tsx` から新しい `notes` 配列を受け取るだけ(App側で `refreshNotes()` を呼んで再取得する)
- `NoteEditor` は `syncTick` の変化を検知して開いているノートのブロックを再読み込みする。ただし **入力中のテキストを上書きしないよう、未保存(デバウンス待ち)のタイマーが残っている間は再読み込みをスキップする**(`saveTimers.current.size > 0` のガード)

## 認証フロー(Phase 2)

- `.env` の `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` が両方設定されている場合のみ `sync.ts` の `isSyncConfigured()` が `true` を返す
- 未設定の場合、`App.tsx` は常に `guest` 状態で起動し、ログイン画面自体を出さない(Phase 1と完全に同じ挙動を保つため)
- 設定済みの場合、起動時にSupabaseのセッションを確認し、セッションが無ければ `AuthScreen` を表示する。`AuthScreen` には「ログインせずこの端末だけで使う」ボタンがあり、これを押すと `guest` 状態になる(その場のセッションのみ有効。次回起動時は再度ログイン画面が出る)
- ログイン方式はメール+パスワードのみ(`supabase.auth.signUp` / `signInWithPassword`)。理由は `DECISIONS.md` を参照

## 表示設定(フォント・文字色)とアニメーション

- フォントサイズ・フォントの種類(`FontFamily`)・文字色は `settings` ストアに保存され、`App.tsx` が起動時に読み込んで `document.documentElement.style` にCSSカスタムプロパティ(`--font-size` / `--font-family` / `--fg`)として反映する。コンポーネント側は素の `var(--fg)` 等を参照するだけで、この上書きの有無を意識しなくてよい
- 文字色が「既定のまま」(`textColor === null`)の場合は `--fg` を上書きせず、`index.css` のライト/ダークテーマの値がそのまま使われる。カラーピッカーで指定すると `--fg` がテーマに関係なく固定される(ダークモードでのコントラストは保証されない。利用者が明示的に選んだ色を優先する設計)
- `SettingsMenu` に渡す設定関連のprops(フォント・同期状態・更新確認など)は数が多いため、`SettingsMenuProps` 型としてまとめ、`App.tsx` で1つのオブジェクトを組み立てて `NotesList` / `NoteEditor` に渡している。両コンポーネントはそれをそのまま `<SettingsMenu {...settingsMenuProps} />` に展開するだけで、個々のpropsを中継しない

### 画面遷移アニメーション

- ノート一覧⇔ノート編集の切り替えは、対応ブラウザ(Safari 18+ / Chromiumベース)では [View Transitions API](https://developer.mozilla.org/ja/docs/Web/API/View_Transitions_API) を使ってスライドアニメーションを行う(`App.tsx` の `navigate()` ヘルパー)
- `document.startViewTransition` が存在しない場合は即座に状態更新するだけの従来通りの挙動にフォールバックする(機能検知のみで、ブラウザ判定はしていない)
- 遷移方向は `<html data-nav="forward|back">` 属性で表し、`index.css` の `::view-transition-old(root)` / `::view-transition-new(root)` でアニメーションを出し分けている。back方向は `z-index` を入れ替えて「手前の画面がスライドして退場し、奥の画面が現れる」ように見せている

## PWA構成

- `vite-plugin-pwa` の `registerType: 'autoUpdate'` を使用。新しいバージョンがデプロイされると `App.tsx` が `needRefresh` を検知し、画面下部にトーストで更新を促す
- `vite.config.ts` の `base` は、開発サーバー(`npm run dev`)では `/`、本番ビルド(`npm run build`)では `/notes-pwa/` になる(GitHub Pagesがプロジェクトサイトとしてサブパスで配信するため)。これに合わせてPWAマニフェストの `start_url` / `scope` は絶対パスではなく相対パス(`.`)にしてあり、どのサブパスにデプロイしても動くようになっている
- アイコンは `public/icon.svg` が元データ。`npm run icons` で `icon-192.png` / `icon-512.png` を再生成する(変更した場合は必ず両方コミットすること)

## デプロイ構成(GitHub Pages)

- `.github/workflows/deploy-pages.yml` が `main` および `claude/notes-pwa-supabase-sync` ブランチへのpush、または手動実行(`workflow_dispatch`)でビルド・デプロイを行う
- 前提として、リポジトリ側で以下の設定が**手動で**必要(コードだけでは完結しない):
  1. Settings → Pages → Build and deployment → Source を「GitHub Actions」にする
  2. Settings → Environments → `github-pages` → Deployment branches and tags を「No restriction」にする(デフォルトでは特定の1ブランチしか許可されないことがあり、上記ブランチ以外からのデプロイが失敗する原因になった実績あり)
- 公開URL: `https://hipchin.github.io/notes-pwa/`

## テスト・検証の現状

- 自動テスト(unit / integration)のフレームワークは導入されていない
- 開発中は `npm run build`(型チェック含む)と `npm run lint` を必須の確認手段としている
- UIの動作確認はPlaywright + Chromiumを使ったその場限りのスクリプトで目視確認する形で行われてきた(常設のテストコードとしては残っていない)
- 実際のSupabaseへのログイン・同期の動作確認は、開発環境からSupabaseへの外部通信がネットワークポリシーでブロックされていたため、GitHub Pages経由の実機確認で行った

TODO: 自動テストの導入要否は未検討。導入する場合の方針(何をどこまでテストするか)も未検討。
