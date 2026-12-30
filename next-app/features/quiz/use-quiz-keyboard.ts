'use client'

import { useEffect } from 'react'

export interface UseQuizKeyboardOptions {
  enabled: boolean
  optionCount: number
  canSelectOption: boolean
  hasHint: boolean
  canGoNext: boolean
  canGoPrev: boolean
  onSelectOptionIndex: (index: number) => void
  onToggleHint: () => void
  onGoNext: () => void
  onGoPrev: () => void
  onQuickEdit?: () => void
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false
  }
  const tagName = target.tagName
  return (
    tagName === 'INPUT' ||
    tagName === 'TEXTAREA' ||
    tagName === 'SELECT' ||
    target.isContentEditable
  )
}

function isInteractiveButtonOrLink(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) {
    return false
  }
  return Boolean(
    target.closest(
      'button, a, [role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="option"]',
    ),
  )
}

function hasOpenModalDialog(): boolean {
  if (typeof document === 'undefined') {
    return false
  }
  return document.querySelector('[role="dialog"], [role="alertdialog"]') !== null
}

export function useQuizKeyboard({
  enabled,
  optionCount,
  canSelectOption,
  hasHint,
  canGoNext,
  canGoPrev,
  onSelectOptionIndex,
  onToggleHint,
  onGoNext,
  onGoPrev,
  onQuickEdit,
}: UseQuizKeyboardOptions): void {
  useEffect(() => {
    if (!enabled) {
      return
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing) {
        return
      }
      if (hasOpenModalDialog()) {
        return
      }
      if (isEditableTarget(event.target)) {
        return
      }

      const key = event.key

      if (key >= '1' && key <= '8') {
        const index = Number(key) - 1
        if (index < optionCount && canSelectOption) {
          event.preventDefault()
          onSelectOptionIndex(index)
        }
        return
      }

      const lowerKey = key.toLowerCase()

      if (lowerKey === 'h') {
        if (hasHint) {
          event.preventDefault()
          onToggleHint()
        } else if (optionCount >= 8 && canSelectOption) {
          event.preventDefault()
          onSelectOptionIndex(7)
        }
        return
      }

      if (lowerKey === 'e') {
        if (optionCount >= 5 && canSelectOption) {
          event.preventDefault()
          onSelectOptionIndex(4)
        } else if (onQuickEdit) {
          event.preventDefault()
          onQuickEdit()
        }
        return
      }

      if (lowerKey >= 'a' && lowerKey <= 'g') {
        const index = lowerKey.charCodeAt(0) - 'a'.charCodeAt(0)
        if (index < optionCount && canSelectOption) {
          event.preventDefault()
          onSelectOptionIndex(index)
        }
        return
      }

      if (key === 'Enter') {
        if (isInteractiveButtonOrLink(event.target)) {
          return
        }
        if (canGoNext) {
          event.preventDefault()
          onGoNext()
        }
        return
      }

      if (key === 'ArrowRight') {
        if (canGoNext) {
          event.preventDefault()
          onGoNext()
        }
        return
      }

      if (key === 'ArrowLeft') {
        if (canGoPrev) {
          event.preventDefault()
          onGoPrev()
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [
    enabled,
    optionCount,
    canSelectOption,
    hasHint,
    canGoNext,
    canGoPrev,
    onSelectOptionIndex,
    onToggleHint,
    onGoNext,
    onGoPrev,
    onQuickEdit,
  ])
}
