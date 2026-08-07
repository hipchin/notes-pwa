export interface Note {
  id: string
  title: string
  createdAt: number
  updatedAt: number
}

export interface Block {
  id: string
  noteId: string
  parentId: string | null
  text: string
  order: number
  collapsed: boolean
  updatedAt: number
}

export type FontSize = 'small' | 'medium' | 'large' | 'xlarge'

export const FONT_SIZE_PX: Record<FontSize, number> = {
  small: 14,
  medium: 16,
  large: 18,
  xlarge: 22,
}

export type FontFamily = 'sans' | 'serif' | 'mono'

export const FONT_FAMILY_STACK: Record<FontFamily, string> = {
  sans: "system-ui, -apple-system, 'Hiragino Sans', 'Yu Gothic UI', 'Noto Sans JP', sans-serif",
  serif: "'Hiragino Mincho ProN', 'Yu Mincho', 'Noto Serif JP', serif",
  mono: "ui-monospace, 'SF Mono', Menlo, 'Noto Sans Mono JP', monospace",
}

export interface VisibleBlock {
  block: Block
  depth: number
  hasChildren: boolean
}
