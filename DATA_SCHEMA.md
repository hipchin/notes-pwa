# DATA_SCHEMA.md

開発者・AI向け。データ構造を変更する前に必ず読むこと。ここに書かれた形と実際のコード(`src/types.ts`, `src/db.ts`, `supabase/schema.sql`)が食い違っている場合はコードが正であり、その場合はこのドキュメントを直すこと。

## ローカル(IndexedDB)

データベース名: `notes-pwa`、現在のバージョン: `1`(`src/db.ts` の `DB_VERSION`)。

### `notes` ストア(keyPath: `id`)

| フィールド | 型 | 説明 |
|---|---|---|
| `id` | `string`(UUID) | 主キー |
| `title` | `string` | ノートのタイトル。空文字可(表示時は「無題のノート」にフォールバック) |
| `createdAt` | `number`(epoch ms) | 作成日時 |
| `updatedAt` | `number`(epoch ms) | 更新日時。ノート一覧の並び順、および同期時の競合解決に使う |

インデックス: `by-updatedAt`(`updatedAt` 昇順。一覧表示時は逆順にして新しい順にしている)

### `blocks` ストア(keyPath: `id`)

ノート内の1行(アウトラインの1ノード)を表す。

| フィールド | 型 | 説明 |
|---|---|---|
| `id` | `string`(UUID) | 主キー |
| `noteId` | `string` | 所属するノートの `id` |
| `parentId` | `string \| null` | 親ブロックの `id`。ルート直下なら `null` |
| `text` | `string` | 本文 |
| `order` | `number` | 同じ親を持つ兄弟の中での並び順(0始まりの整数。構造変更のたびに振り直される) |
| `collapsed` | `boolean` | 折りたたみ状態 |
| `updatedAt` | `number`(epoch ms) | 更新日時。同期の競合解決に使う |

インデックス: `by-noteId`(ノート内の全ブロックを取得するために使用)

木構造は `parentId` + `order` だけで表現しており、別途「子の配列」のようなフィールドは持たない。可視のツリー(折りたたみを考慮した表示順)は `src/outline.ts` の `getVisibleBlocks` が毎回計算する。

### `settings` ストア(keyPath: `key`)

汎用のkey-valueストア。現在使われているキー: `fontSize`(値は `FontSize` 型: `'small' | 'medium' | 'large' | 'xlarge'`)。

### スキーマを変更する場合の注意

- フィールドを追加する場合、既存データには新フィールドが存在しない(`undefined`)状態で読み込まれることを前提にコードを書くこと(IndexedDBはスキーマレスなので、古いレコードは自動的にマイグレーションされない)
- ストアやインデックスの構成を変える場合は `DB_VERSION` を上げて `upgrade` コールバックに移行処理を書くこと。**利用者の既存データを消してはいけない**
- `Block` に `updatedAt` を追加した際(Phase 2)は、型定義に追加しただけで既存データの移行処理は書いていない。既存ブロックは同期処理の中で `undefined` を実質的に「非常に古い」として扱われる想定(明示的なフォールバック処理は未実装)。TODO: 本当に問題なく動くか要確認

## リモート(Supabase Postgres)

定義の実体は `supabase/schema.sql`(手動でSupabaseのSQL Editorから実行する。マイグレーションツールは使っていない)。

### `notes` テーブル

| カラム | 型 | 備考 |
|---|---|---|
| `id` | `uuid` | 主キー。ローカルの `Note.id` と同じ値 |
| `user_id` | `uuid` | `auth.users.id` への参照。デフォルト `auth.uid()` |
| `title` | `text` | |
| `created_at` | `bigint` | ローカルと同じepoch ms表現(Postgresの `timestamptz` は使っていない) |
| `updated_at` | `bigint` | 同上 |

### `blocks` テーブル

| カラム | 型 | 備考 |
|---|---|---|
| `id` | `uuid` | 主キー |
| `note_id` | `uuid` | `notes.id` への参照、`on delete cascade` |
| `user_id` | `uuid` | `auth.users.id` への参照 |
| `parent_id` | `uuid` | `blocks.id` への自己参照、`on delete cascade`、NULL可 |
| `text` | `text` | |
| `"order"` | `integer` | 予約語のためダブルクォート必須 |
| `collapsed` | `boolean` | |
| `updated_at` | `bigint` | |

### Row Level Security

両テーブルとも `auth.uid() = user_id` の行のみ `select/insert/update/delete` 可能(`for all using (...) with check (...)`)。これがログインユーザー以外からデータを守る唯一の仕組み(anon keyはクライアントに公開される前提のため)。

### Realtime

`notes` / `blocks` 両テーブルを `supabase_realtime` publication に追加済み。これによりクライアント側の `subscribeRealtime` が `postgres_changes` イベントを受信できる。

## ローカル ⇔ リモートのフィールド対応

`src/sync.ts` の `noteToRow` / `rowToNote` / `blockToRow` / `rowToBlock` が変換を担う。camelCase(ローカル)⇔ snake_case(リモート)の単純なマッピングで、値の変換(型変換や単位変換)は無い。

| ローカル(`Block`) | リモート(`blocks`) |
|---|---|
| `noteId` | `note_id` |
| `parentId` | `parent_id` |
| `order` | `order` |
| `updatedAt` | `updated_at` |
| (その他は同名) | |

## 同期の意味論と制約

- **競合解決は last-write-wins**: ノート・ブロックそれぞれの `updatedAt` を比較し、新しい方を採用する。同時編集時にどちらかの変更が失われる可能性がある(個人・少数端末利用を前提にした割り切り)
- **削除の同期はリアルタイム接続時のみ確実**: `pullAndMerge` は「リモートに無い = 削除された」とは解釈しない(オフライン中に他端末がまだpushできていないだけの可能性があるため)。そのため、端末Aでオフライン中にノートを削除し、端末Bがその間ずっとオフラインのまま後で起動した場合、削除は伝わらない。両端末がオンラインでRealtime接続が確立している間の削除は即座に伝わる
- 上記の制約により、**「消したはずのノートが復活する」ことは起こり得る**が、「勝手にノートが消える」方向のバグは起きない設計にしてある(データ保護を優先した非対称な割り切り)

TODO: この削除同期の制約を改善する(tombstoneを持たせる等)かどうかは未検討。`TODO.md` を参照。
