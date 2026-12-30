import type { SidebarFolderData, FolderTreeNode } from '@/features/folders/schemas'
import { computeSubtreeStats } from '@/features/folders/tree'
import type { SidebarTagData } from '@/features/tags/schemas'
import type { SearchableItems } from './schemas'

/**
 * Chuẩn hóa chuỗi để so khớp: bỏ dấu tổ hợp Latin (`U+0300..U+036F`), đổi `đ/Đ` → `d`,
 * gộp dạng toàn/bán chiều. Dấu dakuten / handakuten tiếng Nhật (`U+3099`, `U+309A`) được
 * ghép lại bằng NFKC nên `が` không bao giờ bị coi là `か`.
 */
export function normalizeForSearch(raw: string): string {
  return raw
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .normalize('NFKC')
    .toLocaleLowerCase('vi')
}

export function tokenizeSearchQuery(query: string): string[] {
  return normalizeForSearch(query)
    .split(/\s+/)
    .map((token) => token.replace(/^#+/, ''))
    .filter((token) => token.length > 0)
}

function startsAnyWord(text: string, token: string): boolean {
  return text.split(/[\s\-_/·.,:;()[\]]+/).some((word) => word.length > 0 && word.startsWith(token))
}

/**
 * Điểm khớp `0..1` dùng cho prop `filter` của `cmdk` (0 = ẩn).
 * Mọi từ khóa (tách bởi khoảng trắng) đều phải khớp; ưu tiên khớp chính xác > đầu chuỗi >
 * đầu từ > chứa chuỗi > khớp qua `keywords` (ví dụ đường dẫn thư mục).
 */
export function scoreSearchMatch(
  query: string,
  primaryText: string,
  keywords: readonly string[] = [],
): number {
  const tokens = tokenizeSearchQuery(query)
  if (tokens.length === 0) {
    return 1
  }

  const primary = normalizeForSearch(primaryText)
  const extras = keywords.map(normalizeForSearch)
  let total = 0

  for (const token of tokens) {
    let best = 0
    if (primary === token) {
      best = 1
    } else if (primary.startsWith(token)) {
      best = 0.9
    } else if (startsAnyWord(primary, token)) {
      best = 0.8
    } else if (primary.includes(token)) {
      best = 0.6
    } else if (extras.some((extra) => extra.includes(token))) {
      best = 0.3
    }

    if (best === 0) {
      return 0
    }
    total += best
  }

  return total / tokens.length
}

/**
 * Bộ lọc dành cho prop `filter` của `cmdk`.
 * Khi truy vấn bắt đầu bằng `#` (ví dụ `#` hoặc `#kanji`), chỉ giữ lại nhóm Tag (`tag:*`).
 */
export function filterQuickSearchItem(
  value: string,
  search: string,
  keywords?: readonly string[],
): number {
  const trimmed = search.trim()
  if (trimmed.startsWith('#') && !value.startsWith('tag:')) {
    return 0
  }
  const [primary = value, ...rest] = keywords ?? []
  return scoreSearchMatch(search, primary, rest)
}

function countVisibleFlashcardDecksInSubtree(node: FolderTreeNode): number {
  let count = node.flashcardDecks?.length ?? 0
  for (const child of node.children) {
    count += countVisibleFlashcardDecksInSubtree(child)
  }
  return count
}

export function buildSearchableItems(
  sidebarData: Pick<SidebarFolderData, 'ok' | 'tree'>,
  tagData: Pick<SidebarTagData, 'ok' | 'tags'>,
): SearchableItems {
  const items: SearchableItems = { quizSets: [], flashcardDecks: [], folders: [], tags: [] }

  const walk = (nodes: readonly FolderTreeNode[], parentPath: string) => {
    for (const node of nodes) {
      const pathLabel = parentPath ? `${parentPath} / ${node.name}` : node.name
      const stats = computeSubtreeStats(node)
      items.folders.push({
        id: node.id,
        name: node.name,
        pathLabel,
        totalQuizSetCount: stats.quizSetCount,
        totalFlashcardDeckCount: countVisibleFlashcardDecksInSubtree(node),
      })
      for (const quizSet of node.quizSets) {
        items.quizSets.push({
          id: quizSet.id,
          title: quizSet.title,
          folderId: node.id,
          folderPath: pathLabel,
        })
      }
      for (const deck of node.flashcardDecks ?? []) {
        items.flashcardDecks.push({
          id: deck.id,
          title: deck.title,
          folderId: node.id,
          folderPath: pathLabel,
          ...(deck.sourceKind ? { sourceKind: deck.sourceKind } : {}),
        })
      }
      walk(node.children, pathLabel)
    }
  }

  if (sidebarData.ok) {
    walk(sidebarData.tree, '')
  }

  if (tagData.ok) {
    for (const tag of tagData.tags) {
      items.tags.push({
        id: tag.id,
        name: tag.name,
        quizSetCount: tag.quizSetCount,
        flashcardDeckCount: tag.flashcardDeckCount ?? 0,
      })
    }
  }

  return items
}
