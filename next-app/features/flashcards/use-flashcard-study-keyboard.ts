'use client'

import * as React from 'react'
import type { FlashcardRating } from './schemas'

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  const tagName = target.tagName.toLowerCase()
  return tagName === 'input' || tagName === 'textarea' || tagName === 'select'
}

export interface UseFlashcardStudyKeyboardParams {
  enabled: boolean
  isFlipped: boolean
  hasHint: boolean
  hasChoices: boolean
  canQuickEdit: boolean
  onFlip: () => void
  onToggleHint: () => void
  onToggleChoices: () => void
  onRate: (rating: FlashcardRating) => void
  onQuickEdit: () => void
}

export function useFlashcardStudyKeyboard({
  enabled,
  isFlipped,
  hasHint,
  hasChoices,
  canQuickEdit,
  onFlip,
  onToggleHint,
  onToggleChoices,
  onRate,
  onQuickEdit,
}: UseFlashcardStudyKeyboardParams) {
  React.useEffect(() => {
    if (!enabled) return

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return
      if (isEditableElement(event.target)) return
      if (document.querySelector('[role="dialog"]:not([data-slot="toast"]), [role="alertdialog"]')) {
        return
      }

      const key = event.key

      if (key === ' ' || key === 'Enter') {
        if (!isFlipped) {
          event.preventDefault()
          onFlip()
        } else if (key === ' ') {
          event.preventDefault()
          onFlip()
        }
        return
      }

      if (key.toLowerCase() === 'h' && hasHint && !isFlipped) {
        event.preventDefault()
        onToggleHint()
        return
      }

      if (key.toLowerCase() === 'c' && hasChoices && !isFlipped) {
        event.preventDefault()
        onToggleChoices()
        return
      }

      if (key.toLowerCase() === 'e' && canQuickEdit) {
        event.preventDefault()
        onQuickEdit()
        return
      }

      if (!isFlipped) return

      if (key === '1') {
        event.preventDefault()
        onRate('AGAIN')
      } else if (key === '2') {
        event.preventDefault()
        onRate('HARD')
      } else if (key === '3') {
        event.preventDefault()
        onRate('GOOD')
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [
    canQuickEdit,
    enabled,
    hasChoices,
    hasHint,
    isFlipped,
    onFlip,
    onQuickEdit,
    onRate,
    onToggleChoices,
    onToggleHint,
  ])
}
