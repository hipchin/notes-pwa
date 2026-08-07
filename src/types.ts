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

export interface VisibleBlock {
  block: Block
  depth: number
  hasChildren: boolean
}
