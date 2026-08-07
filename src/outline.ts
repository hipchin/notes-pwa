import type { Block, VisibleBlock } from './types'

export function siblingsOf(blocks: Block[], parentId: string | null): Block[] {
  return blocks
    .filter((b) => b.parentId === parentId)
    .sort((a, b) => a.order - b.order)
}

function reindex(list: Block[]): Block[] {
  return list.map((b, i) => (b.order === i ? b : { ...b, order: i }))
}

function stampUpdated(list: Block[]): Block[] {
  const now = Date.now()
  return list.map((b) => ({ ...b, updatedAt: now }))
}

export function getVisibleBlocks(blocks: Block[]): VisibleBlock[] {
  const result: VisibleBlock[] = []

  function walk(parentId: string | null, depth: number) {
    for (const block of siblingsOf(blocks, parentId)) {
      const children = siblingsOf(blocks, block.id)
      result.push({ block, depth, hasChildren: children.length > 0 })
      if (children.length > 0 && !block.collapsed) {
        walk(block.id, depth + 1)
      }
    }
  }

  walk(null, 0)
  return result
}

function applyChanges(blocks: Block[], changed: Block[]): Block[] {
  const byId = new Map(changed.map((b) => [b.id, b]))
  return blocks.map((b) => byId.get(b.id) ?? b)
}

export interface OutlineResult {
  blocks: Block[]
  changed: Block[]
  removedIds?: string[]
  focusId?: string
  focusAtStart?: boolean
  focusCursorPos?: number
}

function result(blocks: Block[], changed: Block[], extra: Partial<OutlineResult> = {}): OutlineResult {
  const stamped = stampUpdated(changed)
  return { blocks: applyChanges(blocks, stamped), changed: stamped, ...extra }
}

export function createBlock(noteId: string, parentId: string | null, order: number, text = ''): Block {
  return {
    id: crypto.randomUUID(),
    noteId,
    parentId,
    text,
    order,
    collapsed: false,
    updatedAt: Date.now(),
  }
}

export function insertAfter(blocks: Block[], noteId: string, afterId: string): OutlineResult {
  const after = blocks.find((b) => b.id === afterId)
  if (!after) return { blocks, changed: [] }

  const siblings = siblingsOf(blocks, after.parentId)
  const idx = siblings.findIndex((b) => b.id === afterId)
  const next = createBlock(noteId, after.parentId, idx + 1)

  const newSiblings = reindex([...siblings.slice(0, idx + 1), next, ...siblings.slice(idx + 1)])
  const otherBlocks = blocks.filter((b) => b.parentId !== after.parentId)

  return {
    ...result([...otherBlocks, ...newSiblings], newSiblings),
    focusId: next.id,
  }
}

export function insertFirstBlock(noteId: string): OutlineResult {
  const block = createBlock(noteId, null, 0)
  return { blocks: [block], changed: [block], focusId: block.id }
}

export function updateText(blocks: Block[], id: string, text: string): OutlineResult {
  const block = blocks.find((b) => b.id === id)
  if (!block) return { blocks, changed: [] }
  return result(blocks, [{ ...block, text }])
}

export function toggleCollapsed(blocks: Block[], id: string): OutlineResult {
  const block = blocks.find((b) => b.id === id)
  if (!block) return { blocks, changed: [] }
  return result(blocks, [{ ...block, collapsed: !block.collapsed }])
}

export function indent(blocks: Block[], id: string): OutlineResult {
  const block = blocks.find((b) => b.id === id)
  if (!block) return { blocks, changed: [] }

  const siblings = siblingsOf(blocks, block.parentId)
  const idx = siblings.findIndex((b) => b.id === id)
  if (idx <= 0) return { blocks, changed: [] }

  const prevSibling = siblings[idx - 1]
  const remainingSiblings = reindex(siblings.filter((b) => b.id !== id))

  const newChildren = siblingsOf(blocks, prevSibling.id)
  const movedBlock = { ...block, parentId: prevSibling.id }
  const updatedChildren = reindex([...newChildren, movedBlock])

  const changed: Block[] = [...remainingSiblings, ...updatedChildren]
  if (prevSibling.collapsed) {
    changed.push({ ...prevSibling, collapsed: false })
  }

  return { ...result(blocks, changed), focusId: id }
}

export function outdent(blocks: Block[], id: string): OutlineResult {
  const block = blocks.find((b) => b.id === id)
  if (!block || block.parentId === null) return { blocks, changed: [] }

  const parent = blocks.find((b) => b.id === block.parentId)
  if (!parent) return { blocks, changed: [] }

  const oldSiblings = siblingsOf(blocks, block.parentId)
  const idx = oldSiblings.findIndex((b) => b.id === id)
  const followingSiblings = oldSiblings.slice(idx + 1)
  const remainingOldSiblings = reindex(oldSiblings.slice(0, idx))

  const ownChildren = siblingsOf(blocks, id)
  const newOwnChildren = reindex([
    ...ownChildren,
    ...followingSiblings.map((b) => ({ ...b, parentId: id })),
  ])

  const parentSiblings = siblingsOf(blocks, parent.parentId)
  const parentIdx = parentSiblings.findIndex((b) => b.id === parent.id)
  const movedBlock = { ...block, parentId: parent.parentId }
  const newParentSiblings = reindex([
    ...parentSiblings.slice(0, parentIdx + 1),
    movedBlock,
    ...parentSiblings.slice(parentIdx + 1),
  ])

  const changed: Block[] = [...remainingOldSiblings, ...newOwnChildren, ...newParentSiblings]
  return { ...result(blocks, changed), focusId: id }
}

export function deleteBlockPromotingChildren(blocks: Block[], id: string): OutlineResult {
  const block = blocks.find((b) => b.id === id)
  if (!block) return { blocks, changed: [] }

  const siblings = siblingsOf(blocks, block.parentId)
  const idx = siblings.findIndex((b) => b.id === id)
  const children = siblingsOf(blocks, id).map((c) => ({ ...c, parentId: block.parentId }))

  const remaining = siblings.filter((b) => b.id !== id)
  const merged = reindex([...remaining.slice(0, idx), ...children, ...remaining.slice(idx)])

  const visibleBefore = getVisibleBlocks(blocks)
  const posBefore = visibleBefore.findIndex((v) => v.block.id === id)
  const focusId = posBefore > 0 ? visibleBefore[posBefore - 1].block.id : undefined

  return {
    ...result(
      blocks.filter((b) => b.id !== id),
      merged,
      { removedIds: [id], focusId, focusAtStart: false },
    ),
  }
}

export function mergeWithPrevious(blocks: Block[], id: string): OutlineResult {
  const visible = getVisibleBlocks(blocks)
  const pos = visible.findIndex((v) => v.block.id === id)
  if (pos <= 0) return { blocks, changed: [] }

  const block = visible[pos].block
  const hasChildren = visible[pos].hasChildren
  if (hasChildren) return { blocks, changed: [] }

  const prev = visible[pos - 1].block
  const mergedPrevText = prev.text
  const updatedPrev = { ...prev, text: prev.text + block.text }

  const siblings = siblingsOf(blocks, block.parentId)
  const remaining = reindex(siblings.filter((b) => b.id !== id))

  return result(
    blocks.filter((b) => b.id !== id),
    [...remaining, updatedPrev],
    { removedIds: [id], focusId: prev.id, focusCursorPos: mergedPrevText.length },
  )
}
