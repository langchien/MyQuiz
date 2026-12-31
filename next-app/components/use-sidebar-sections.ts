'use client'

import * as React from 'react'

export type SidebarSectionId = 'quiz' | 'flashcards' | 'folders' | 'tags'

const COLLAPSED_SECTIONS_STORAGE_KEY = 'gemini-quiz:sidebar-collapsed-sections:v1'
const VALID_SECTION_IDS = new Set<SidebarSectionId>(['quiz', 'flashcards', 'folders', 'tags'])
const EMPTY_SECTIONS: readonly SidebarSectionId[] = []

let cachedRawValue: string | null | undefined = undefined
let cachedParsedIds: readonly SidebarSectionId[] = EMPTY_SECTIONS
const storageListeners = new Set<() => void>()

function emitStorageChange() {
  for (const listener of storageListeners) {
    listener()
  }
}

function subscribeCollapsedSections(listener: () => void) {
  storageListeners.add(listener)
  const onWindowStorage = (event: StorageEvent) => {
    if (event.key === COLLAPSED_SECTIONS_STORAGE_KEY) {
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

function getCollapsedSectionsSnapshot(): readonly SidebarSectionId[] {
  try {
    const raw = window.localStorage.getItem(COLLAPSED_SECTIONS_STORAGE_KEY)
    if (raw === cachedRawValue) {
      return cachedParsedIds
    }
    cachedRawValue = raw
    if (!raw) {
      cachedParsedIds = EMPTY_SECTIONS
      return cachedParsedIds
    }
    const parsed: unknown = JSON.parse(raw)
    cachedParsedIds = Array.isArray(parsed)
      ? parsed.filter(
          (item): item is SidebarSectionId =>
            typeof item === 'string' && VALID_SECTION_IDS.has(item as SidebarSectionId),
        )
      : EMPTY_SECTIONS
    return cachedParsedIds
  } catch {
    return EMPTY_SECTIONS
  }
}

function getCollapsedSectionsServerSnapshot(): readonly SidebarSectionId[] {
  return EMPTY_SECTIONS
}

function updateStoredCollapsedSections(updater: (current: Set<SidebarSectionId>) => void): void {
  const next = new Set(getCollapsedSectionsSnapshot())
  updater(next)
  const serialized = JSON.stringify([...next])
  try {
    window.localStorage.setItem(COLLAPSED_SECTIONS_STORAGE_KEY, serialized)
  } catch {
    // Bỏ qua lỗi quota hoặc chế độ ẩn danh
  }
  cachedRawValue = serialized
  cachedParsedIds = [...next]
  emitStorageChange()
}

export function useSidebarSections() {
  const collapsedList = React.useSyncExternalStore(
    subscribeCollapsedSections,
    getCollapsedSectionsSnapshot,
    getCollapsedSectionsServerSnapshot,
  )

  const collapsedSet = React.useMemo(() => new Set<SidebarSectionId>(collapsedList), [collapsedList])

  const isCollapsed = React.useCallback(
    (sectionId: SidebarSectionId) => collapsedSet.has(sectionId),
    [collapsedSet],
  )

  const toggleSection = React.useCallback((sectionId: SidebarSectionId) => {
    updateStoredCollapsedSections((set) => {
      if (set.has(sectionId)) {
        set.delete(sectionId)
      } else {
        set.add(sectionId)
      }
    })
  }, [])

  const expandSection = React.useCallback((sectionId: SidebarSectionId) => {
    updateStoredCollapsedSections((set) => {
      set.delete(sectionId)
    })
  }, [])

  return {
    isCollapsed,
    toggleSection,
    expandSection,
  }
}
