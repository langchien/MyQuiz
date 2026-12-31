import type {
  FlatFolderRow,
  FolderBreadcrumbItem,
  FolderSelectOption,
  FolderSubtreeStats,
  FolderTreeNode,
  SidebarFlashcardDeckItem,
  SidebarQuizSetItem,
} from './schemas'

export interface FolderParentLink {
  id: string
  parentId: string | null
}

export function normalizeFolderNameForCompare(name: string): string {
  return name.trim().toLocaleLowerCase('vi')
}

export function compareFolderRows(a: FlatFolderRow, b: FlatFolderRow): number {
  if (a.position !== b.position) {
    return a.position - b.position
  }
  const nameOrder = a.name.localeCompare(b.name, 'vi', { sensitivity: 'base' })
  if (nameOrder !== 0) {
    return nameOrder
  }
  return a.id.localeCompare(b.id)
}

export function compareSidebarQuizSets(a: SidebarQuizSetItem, b: SidebarQuizSetItem): number {
  const titleOrder = a.title.localeCompare(b.title, 'vi', { sensitivity: 'base' })
  if (titleOrder !== 0) {
    return titleOrder
  }
  return a.id.localeCompare(b.id)
}

/**
 * Checks whether moving `folderId` under `targetParentId` would create a cycle
 * (moving into itself or into any of its descendants).
 */
export function detectFolderCycle(
  folders: readonly FolderParentLink[],
  folderId: string,
  targetParentId: string | null,
): boolean {
  if (targetParentId === null) {
    return false
  }
  if (targetParentId === folderId) {
    return true
  }

  const parentById = new Map<string, string | null>()
  for (const folder of folders) {
    parentById.set(folder.id, folder.parentId)
  }

  const visited = new Set<string>()
  let current: string | null = targetParentId

  while (current !== null) {
    if (current === folderId) {
      return true
    }
    if (visited.has(current)) {
      return true
    }
    visited.add(current)
    current = parentById.get(current) ?? null
  }

  return false
}

/**
 * Returns `[rootFolderId, ...allDescendantIds]` using BFS with cycle protection.
 */
export function getSubtreeFolderIds(
  folders: readonly FolderParentLink[],
  rootFolderId: string,
): string[] {
  const childrenByParent = new Map<string, string[]>()
  let rootExists = false

  for (const folder of folders) {
    if (folder.id === rootFolderId) {
      rootExists = true
    }
    if (folder.parentId !== null) {
      const list = childrenByParent.get(folder.parentId)
      if (list) {
        list.push(folder.id)
      } else {
        childrenByParent.set(folder.parentId, [folder.id])
      }
    }
  }

  if (!rootExists) {
    return []
  }

  const result: string[] = []
  const visited = new Set<string>()
  const queue: string[] = [rootFolderId]

  while (queue.length > 0) {
    const currentId = queue.shift()!
    if (visited.has(currentId)) {
      continue
    }
    visited.add(currentId)
    result.push(currentId)

    const children = childrenByParent.get(currentId)
    if (children) {
      for (const childId of children) {
        if (!visited.has(childId)) {
          queue.push(childId)
        }
      }
    }
  }

  return result
}

/**
 * Returns ancestor path from root down to `folderId` (inclusive).
 */
export function getFolderAncestors(
  folders: readonly FlatFolderRow[],
  folderId: string,
): FolderBreadcrumbItem[] {
  const byId = new Map<string, FlatFolderRow>()
  for (const folder of folders) {
    byId.set(folder.id, folder)
  }

  const path: FolderBreadcrumbItem[] = []
  const visited = new Set<string>()
  let currentId: string | null = folderId

  while (currentId !== null) {
    if (visited.has(currentId)) {
      break
    }
    const folder = byId.get(currentId)
    if (!folder) {
      break
    }
    visited.add(currentId)
    path.push({ id: folder.id, name: folder.name })
    currentId = folder.parentId
  }

  path.reverse()
  return path
}

/**
 * Builds a sorted multi-level folder tree from flat DB rows.
 * Protects against orphaned parentId references and accidental cycles.
 */
export function buildFolderTree(
  folders: readonly FlatFolderRow[],
  quizSets: readonly SidebarQuizSetItem[] = [],
  flashcardDecks: readonly SidebarFlashcardDeckItem[] = [],
): FolderTreeNode[] {
  const nodeMap = new Map<string, FolderTreeNode>()
  const orderedFolders = [...folders].sort(compareFolderRows)

  for (const folder of orderedFolders) {
    nodeMap.set(folder.id, {
      id: folder.id,
      name: folder.name,
      parentId: folder.parentId,
      position: folder.position,
      children: [],
      quizSets: [],
      flashcardDecks: [],
    })
  }

  for (const quizSet of quizSets) {
    const folderNode = nodeMap.get(quizSet.folderId)
    if (folderNode) {
      folderNode.quizSets.push(quizSet)
    }
  }

  for (const deck of flashcardDecks) {
    const folderNode = nodeMap.get(deck.folderId)
    if (folderNode) {
      folderNode.flashcardDecks.push(deck)
    }
  }

  const roots: FolderTreeNode[] = []

  const wouldCreateCycle = (childId: string, parentId: string): boolean => {
    const visited = new Set<string>([childId])
    let cursor: string | null = parentId
    while (cursor !== null) {
      if (visited.has(cursor)) {
        return true
      }
      visited.add(cursor)
      const parentNode = nodeMap.get(cursor)
      cursor = parentNode?.parentId ?? null
    }
    return false
  }

  for (const folder of orderedFolders) {
    const node = nodeMap.get(folder.id)!
    if (
      folder.parentId !== null &&
      nodeMap.has(folder.parentId) &&
      !wouldCreateCycle(folder.id, folder.parentId)
    ) {
      nodeMap.get(folder.parentId)!.children.push(node)
    } else {
      roots.push(node)
    }
  }

  const sortSubtree = (nodes: FolderTreeNode[], seen: Set<string>) => {
    nodes.sort(compareFolderRows)
    for (const node of nodes) {
      if (seen.has(node.id)) {
        continue
      }
      seen.add(node.id)
      node.quizSets.sort(compareSidebarQuizSets)
      node.flashcardDecks.sort(compareSidebarQuizSets)
      sortSubtree(node.children, seen)
    }
  }

  sortSubtree(roots, new Set<string>())
  return roots
}

export function findFolderNodeInTree(
  tree: readonly FolderTreeNode[],
  folderId: string,
): FolderTreeNode | null {
  for (const node of tree) {
    if (node.id === folderId) {
      return node
    }
    const found = findFolderNodeInTree(node.children, folderId)
    if (found) {
      return found
    }
  }
  return null
}

function countStandaloneDecks(decks: readonly SidebarFlashcardDeckItem[]): number {
  let count = 0
  for (const deck of decks) {
    if (deck.sourceKind !== 'quiz_set') {
      count += 1
    }
  }
  return count
}

export function computeSubtreeStats(node: FolderTreeNode): FolderSubtreeStats {
  let subfolderCount = 0
  let quizSetCount = node.quizSets.length
  const directStandaloneDecks = countStandaloneDecks(node.flashcardDecks)
  let flashcardDeckCount = directStandaloneDecks

  const walk = (current: FolderTreeNode) => {
    for (const child of current.children) {
      subfolderCount += 1
      quizSetCount += child.quizSets.length
      flashcardDeckCount += countStandaloneDecks(child.flashcardDecks)
      walk(child)
    }
  }

  walk(node)

  return {
    subfolderCount,
    quizSetCount,
    directSubfolderCount: node.children.length,
    directQuizSetCount: node.quizSets.length,
    flashcardDeckCount,
    directFlashcardDeckCount: directStandaloneDecks,
  }
}

/**
 * Đếm tổng số mục lá thuộc toàn nhánh thư mục theo chế độ Sidebar:
 * - `'quiz'`: tổng bộ đề trắc nghiệm.
 * - `'flashcards'`: tổng bộ thẻ độc lập + bộ đề trắc nghiệm đã bật Flashcard.
 */
export function countSubtreeItemsForMode(
  node: FolderTreeNode,
  mode: 'quiz' | 'flashcards',
): number {
  let total = mode === 'flashcards' ? node.flashcardDecks.length : node.quizSets.length
  for (const child of node.children) {
    total += countSubtreeItemsForMode(child, mode)
  }
  return total
}

export interface FlattenFolderOptionsConfig {
  excludeSubtreeOfId?: string
  excludeIds?: ReadonlySet<string>
}

/**
 * Flattens a folder tree into an ordered list for Select dropdowns,
 * marking invalid targets (e.g. a folder and its descendants when moving) as `disabled`.
 */
export function flattenFolderOptions(
  tree: readonly FolderTreeNode[],
  config: FlattenFolderOptionsConfig = {},
): FolderSelectOption[] {
  const { excludeSubtreeOfId, excludeIds } = config
  const options: FolderSelectOption[] = []

  const walk = (
    nodes: readonly FolderTreeNode[],
    depth: number,
    parentPath: string,
    inExcludedSubtree: boolean,
  ) => {
    for (const node of nodes) {
      const pathLabel = parentPath ? `${parentPath} / ${node.name}` : node.name
      const isExcludedBranch = inExcludedSubtree || node.id === excludeSubtreeOfId
      const disabled = isExcludedBranch || Boolean(excludeIds?.has(node.id))

      options.push({
        id: node.id,
        name: node.name,
        depth,
        pathLabel,
        disabled,
      })

      walk(node.children, depth + 1, pathLabel, isExcludedBranch)
    }
  }

  walk(tree, 0, '', false)
  return options
}
