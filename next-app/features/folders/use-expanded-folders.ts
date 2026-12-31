'use client'

import * as React from 'react'
import type { FlatFolderRow, FolderTreeNode } from './schemas'
import { getFolderAncestors } from './tree'

const EXPANDED_STORAGE_KEY = 'gemini-quiz:sidebar-expanded-folders:v1'
const EMPTY_IDS: readonly string[] = []

let cachedRawValue: string | null | undefined = undefined
let cachedParsedIds: readonly string[] = EMPTY_IDS
const storageListeners = new Set<() => void>()

function emitStorageChange() {
  for (const listener of storageListeners) {
    listener()
  }
}

function subscribeExpandedStorage(listener: () => void) {
  storageListeners.add(listener)
  const onWindowStorage = (event: StorageEvent) => {
    if (event.key === EXPANDED_STORAGE_KEY) {
      cachedRawValue = undefined
      listener()
    }
  }
  window.addEventListener('storage', onWindowStorage)
  return () => {
    storageListeners.delete(listener)
    window.removeEventListener('storage', onWindowStorage)
  }
}

function getExpandedStorageSnapshot(): readonly string[] {
  try {
    const raw = window.localStorage.getItem(EXPANDED_STORAGE_KEY)
    if (raw === cachedRawValue) {
      return cachedParsedIds
    }
    cachedRawValue = raw
    if (!raw) {
      cachedParsedIds = EMPTY_IDS
      return cachedParsedIds
    }
    const parsed: unknown = JSON.parse(raw)
    cachedParsedIds = Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string')
      : EMPTY_IDS
    return cachedParsedIds
  } catch {
    return EMPTY_IDS
  }
}

function getExpandedServerSnapshot(): readonly string[] {
  return EMPTY_IDS
}

function updateStoredExpandedIds(updater: (current: Set<string>) => void): void {
  const next = new Set(getExpandedStorageSnapshot())
  updater(next)
  const serialized = JSON.stringify([...next])
  try {
    window.localStorage.setItem(EXPANDED_STORAGE_KEY, serialized)
  } catch {
    // Ignore storage quota or private-mode errors
  }
  cachedRawValue = serialized
  cachedParsedIds = [...next]
  emitStorageChange()
}

export function expandFolderInStorage(folderId: string | null): void {
  if (!folderId) return
  updateStoredExpandedIds((set) => {
    set.add(folderId)
  })
}

export function findQuizSetFolderId(
  tree: readonly FolderTreeNode[],
  quizSetId: string,
): string | null {
  for (const node of tree) {
    if (node.quizSets.some((set) => set.id === quizSetId)) {
      return node.id
    }
    const nested = findQuizSetFolderId(node.children, quizSetId)
    if (nested) {
      return nested
    }
  }
  return null
}

export function findFlashcardDeckFolderId(
  tree: readonly FolderTreeNode[],
  deckId: string,
): string | null {
  for (const node of tree) {
    if (node.flashcardDecks.some((deck) => deck.id === deckId)) {
      return node.id
    }
    const nested = findFlashcardDeckFolderId(node.children, deckId)
    if (nested) {
      return nested
    }
  }
  return null
}

export function collectSubtreeQuizSetIds(node: FolderTreeNode): string[] {
  const ids = node.quizSets.map((set) => set.id)
  for (const child of node.children) {
    ids.push(...collectSubtreeQuizSetIds(child))
  }
  return ids
}

export function collectSubtreeFlashcardDeckIds(node: FolderTreeNode): string[] {
  const ids = node.flashcardDecks.map((deck) => deck.id)
  for (const child of node.children) {
    ids.push(...collectSubtreeFlashcardDeckIds(child))
  }
  return ids
}

const RESERVED_FLASHCARD_SEGMENTS = new Set(['folders', 'tags', 'study', 'import', 'quiz'])

export function parseFolderRouteTarget(pathname: string): {
  activeFolderId: string | null
  activeQuizSetId: string | null
  activeFlashcardDeckId: string | null
} {
  const folderMatch = pathname.match(/^\/folders\/([^/]+)/)
  if (folderMatch?.[1]) {
    return { activeFolderId: folderMatch[1], activeQuizSetId: null, activeFlashcardDeckId: null }
  }
  const flashcardFolderMatch = pathname.match(/^\/flashcards\/folders\/([^/]+)/)
  if (flashcardFolderMatch?.[1]) {
    return {
      activeFolderId: flashcardFolderMatch[1],
      activeQuizSetId: null,
      activeFlashcardDeckId: null,
    }
  }
  const setMatch = pathname.match(/^\/sets\/([^/]+)/)
  if (setMatch?.[1]) {
    return { activeFolderId: null, activeQuizSetId: setMatch[1], activeFlashcardDeckId: null }
  }
  const quizDeckMatch = pathname.match(/^\/flashcards\/quiz\/([^/]+)/)
  if (quizDeckMatch?.[1]) {
    return {
      activeFolderId: null,
      activeQuizSetId: null,
      activeFlashcardDeckId: quizDeckMatch[1],
    }
  }
  const deckMatch = pathname.match(/^\/flashcards\/([^/]+)/)
  if (deckMatch?.[1] && !RESERVED_FLASHCARD_SEGMENTS.has(deckMatch[1])) {
    return { activeFolderId: null, activeQuizSetId: null, activeFlashcardDeckId: deckMatch[1] }
  }
  return { activeFolderId: null, activeQuizSetId: null, activeFlashcardDeckId: null }
}

export function useExpandedFolders(params: {
  pathname: string
  activeFolderId: string | null
  activeQuizSetId: string | null
  activeFlashcardDeckId?: string | null
  flatFolders: readonly FlatFolderRow[]
  tree: readonly FolderTreeNode[]
}) {
  const {
    pathname,
    activeFolderId,
    activeQuizSetId,
    activeFlashcardDeckId = null,
    flatFolders,
    tree,
  } = params

  const storedExpandedList = React.useSyncExternalStore(
    subscribeExpandedStorage,
    getExpandedStorageSnapshot,
    getExpandedServerSnapshot,
  )

  const [collapsedOnPath, setCollapsedOnPath] = React.useState<{
    pathname: string
    ids: string[]
  }>({ pathname, ids: [] })

  const activeAncestorIds = React.useMemo(() => {
    if (activeFolderId) {
      // Only auto-expand strict ancestors so the active folder stays visible
      // while preserving the user's explicit expand/collapse state on the folder itself across reloads.
      return getFolderAncestors(flatFolders, activeFolderId)
        .slice(0, -1)
        .map((item) => item.id)
    }
    if (activeQuizSetId) {
      const folderId = findQuizSetFolderId(tree, activeQuizSetId)
      if (!folderId) return []
      return getFolderAncestors(flatFolders, folderId).map((item) => item.id)
    }
    if (activeFlashcardDeckId) {
      const folderId = findFlashcardDeckFolderId(tree, activeFlashcardDeckId)
      if (!folderId) return []
      return getFolderAncestors(flatFolders, folderId).map((item) => item.id)
    }
    return []
  }, [activeFolderId, activeQuizSetId, activeFlashcardDeckId, flatFolders, tree])

  const activeCollapsedIds = React.useMemo(
    () =>
      collapsedOnPath.pathname === pathname ? new Set(collapsedOnPath.ids) : new Set<string>(),
    [collapsedOnPath, pathname],
  )

  const expandedIds = React.useMemo(() => {
    const next = new Set<string>(storedExpandedList)
    for (const id of activeAncestorIds) {
      if (!activeCollapsedIds.has(id)) {
        next.add(id)
      }
    }
    return next
  }, [storedExpandedList, activeAncestorIds, activeCollapsedIds])

  const expandFolder = React.useCallback(
    (folderId: string | null) => {
      if (!folderId) return
      updateStoredExpandedIds((set) => {
        set.add(folderId)
      })
      setCollapsedOnPath((prev) =>
        prev.pathname === pathname
          ? { pathname, ids: prev.ids.filter((item) => item !== folderId) }
          : { pathname, ids: [] },
      )
    },
    [pathname],
  )

  const toggleExpand = React.useCallback(
    (folderId: string) => {
      const currentlyExpanded = expandedIds.has(folderId)
      updateStoredExpandedIds((set) => {
        if (currentlyExpanded) {
          set.delete(folderId)
        } else {
          set.add(folderId)
        }
      })
      setCollapsedOnPath((prev) => {
        const baseIds = prev.pathname === pathname ? prev.ids : []
        if (currentlyExpanded) {
          return {
            pathname,
            ids: baseIds.includes(folderId) ? baseIds : [...baseIds, folderId],
          }
        }
        return {
          pathname,
          ids: baseIds.filter((item) => item !== folderId),
        }
      })
    },
    [expandedIds, pathname],
  )

  const removeExpandedIds = React.useCallback((idsToRemove: Iterable<string>) => {
    updateStoredExpandedIds((set) => {
      for (const deletedId of idsToRemove) {
        set.delete(deletedId)
      }
    })
  }, [])

  const collapseAllFolders = React.useCallback(() => {
    updateStoredExpandedIds((set) => {
      set.clear()
    })
    setCollapsedOnPath({
      pathname,
      ids: activeAncestorIds.length > 0 ? [...activeAncestorIds] : [],
    })
  }, [activeAncestorIds, pathname])

  return {
    expandedIds,
    expandFolder,
    toggleExpand,
    removeExpandedIds,
    collapseAllFolders,
  }
}
