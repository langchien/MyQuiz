'use client'

export function getFlashcardDeckExportUrl(deckId: string): string {
  return `/api/export/flashcard-deck/${encodeURIComponent(deckId)}`
}

export {
  CreateFlashcardDeckDialog,
  type CreateFlashcardDeckDialogProps,
} from './components/create-flashcard-deck-dialog'
export {
  DeleteFlashcardDeckDialog,
  type DeleteFlashcardDeckDialogProps,
  type DeleteFlashcardDeckTarget,
} from './components/delete-flashcard-deck-dialog'
export {
  MoveFlashcardDeckDialog,
  type MoveFlashcardDeckDialogProps,
  type MoveFlashcardDeckTarget,
} from './components/move-flashcard-deck-dialog'
export {
  FlashcardImportPreviewStep,
  type FlashcardImportPreviewStepProps,
} from './components/flashcard-import-preview-step'
export {
  QuizSetFlashcardBar,
  type QuizSetFlashcardBarProps,
} from './components/quiz-set-flashcard-bar'
export { setQuizSetFlashcardEnabledAction } from './actions'
