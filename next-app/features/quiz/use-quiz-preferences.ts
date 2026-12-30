'use client'

import { useCallback, useSyncExternalStore } from 'react'

const SHUFFLE_QUESTIONS_STORAGE_KEY = 'gemini-quiz:practice-shuffle-questions'
const PREFERENCE_CHANGE_EVENT = 'gemini-quiz:practice-preferences-change'

function subscribeToShufflePreference(onStoreChange: () => void): () => void {
  if (typeof window === 'undefined') {
    return () => {}
  }

  const handleStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === SHUFFLE_QUESTIONS_STORAGE_KEY) {
      onStoreChange()
    }
  }

  window.addEventListener('storage', handleStorage)
  window.addEventListener(PREFERENCE_CHANGE_EVENT, onStoreChange)

  return () => {
    window.removeEventListener('storage', handleStorage)
    window.removeEventListener(PREFERENCE_CHANGE_EVENT, onStoreChange)
  }
}

function getShuffleSnapshot(): boolean {
  if (typeof window === 'undefined') {
    return false
  }
  try {
    return window.localStorage.getItem(SHUFFLE_QUESTIONS_STORAGE_KEY) === 'true'
  } catch {
    return false
  }
}

function getServerShuffleSnapshot(): boolean {
  return false
}

export function useQuizPreferences(): {
  shuffleQuestions: boolean
  setShuffleQuestions: (next: boolean) => void
} {
  const shuffleQuestions = useSyncExternalStore(
    subscribeToShufflePreference,
    getShuffleSnapshot,
    getServerShuffleSnapshot,
  )

  const setShuffleQuestions = useCallback((next: boolean) => {
    if (typeof window === 'undefined') {
      return
    }
    try {
      window.localStorage.setItem(SHUFFLE_QUESTIONS_STORAGE_KEY, String(next))
    } catch {
      // Ignore storage write errors in restricted browsing contexts.
    }
    window.dispatchEvent(new Event(PREFERENCE_CHANGE_EVENT))
  }, [])

  return { shuffleQuestions, setShuffleQuestions }
}
