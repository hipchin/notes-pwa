# CHANGELOG.md

このプロジェクトの変更履歴。`Added` / `Changed` / `Fixed` / `Removed` の形式で記録する。日付は実際にコミットされた日(UTC)。

今後、機能追加・変更を行った際はこのファイルの先頭に新しいエントリを追加すること(過去のエントリは書き換えない)。

## [Phase 2] - 2026-08-07

### Added

- Supabaseによるオンライン同期(メール+パスワード認証、`AuthScreen` コンポーネント)
- ログインせずこの端末だけで使う「ゲストモード」(Phase 1と同じ挙動を維持する経路)
- `supabase/schema.sql`: `notes` / `blocks` テーブル、Row Level Security、Realtime publicationの定義
- `src/sync.ts`: 認証、ローカル→リモートへのpush、ログイン時のpull&マージ、Realtime購読
- 同期状態・ログイン状態を表示する `SettingsMenu` の拡張(ログイン中のメールアドレス表示、ログアウトボタン)
- GitHub Pagesへの自動デプロイ(`.github/workflows/deploy-pages.yml`)。実機での動作確認用
- アプリアイコンをアウトライナーのデザインに合わせて刷新(`public/icon.svg`、`icon-192.png` / `icon-512.png`)
- 設定パネルに「更新を確認」ボタンを追加。Service Workerの更新チェックを手動でも起動できるようにした(自動検知に加え、iOSのPWAなど自動チェックが働きにくい環境向けの保険)
- フォントの種類(ゴシック/明朝/等幅)と文字色を設定パネルから選べるようにした。文字色は端末のカラーピッカーで自由に選択でき、リセットでテーマ既定色に戻せる
- View Transitions APIを使い、ノート一覧⇔ノート編集の画面切り替えにスライドアニメーションを追加(対応ブラウザのみ。非対応ブラウザは従来通り瞬時に切り替わる)

### Changed

- `Block` 型に `updatedAt` フィールドを追加(同期の競合解決に使用)
- `vite.config.ts` の `base` を本番ビルド時のみ `/notes-pwa/` に変更(GitHub Pagesのサブパス配信に対応)。PWAマニフェストの `start_url` / `scope` を相対パスに変更
- `db.ts` の書き込み関数(`saveNote` / `deleteNote` / `putBlocks` / `deleteBlocks`)に `WriteHook` の仕組みを追加し、同期処理をローカルDBの実装から疎結合にした
- `SettingsMenu` に渡すpropsが増えたため、各画面コンポーネントで個別に受け渡す代わりに `SettingsMenuProps` としてひとまとめにして渡す形に整理した

## [Phase 1] - 2026-08-06

### Added

- React + TypeScript + Viteによるアプリの初期実装
- アウトライナー編集機能: 行の追加(Enter)、インデント・アウトデント(Tab/Shift+Tab、またはボタン)、折りたたみ、Backspaceでの結合・削除
- IndexedDBによるローカル永続化(`notes` / `blocks` / `settings` ストア)
- フォントサイズ変更機能(小・中・大・特大)
- PWA化(`vite-plugin-pwa` によるManifest + Service Worker生成、オフライン起動、ホーム画面追加への対応)
- ノート一覧画面、ノート編集画面、設定パネルのUI一式
