export interface ChangelogEntry {
  version: string
  date: string
  changes: string[]
}

// 新しいバージョンをリリースしたら配列の先頭に追加してください。
export const CHANGELOG: ChangelogEntry[] = [
  {
    version: '0.2.0',
    date: '2026-08-09',
    changes: ['ブロックタイプ(見出し/サブタイトル/本文)を追加'],
  },
  {
    version: '0.1.0',
    date: '2026-08-07',
    changes: ['オフライン対応のアウトライナー型メモアプリを公開'],
  },
]
