export type SemanticBadgeVariant =
  | 'default'
  | 'secondary'
  | 'destructive'
  | 'outline'
  | 'brand'
  | 'info'
  | 'success'
  | 'warning'
  | 'note'

export function getQuestionTypeBadgeVariant(type: string): SemanticBadgeVariant {
  switch (type) {
    case 'SINGLE_CHOICE':
      return 'brand'
    case 'MULTIPLE_CHOICE':
      return 'info'
    case 'FILL_BLANK':
      return 'note'
    case 'TRUE_FALSE':
      return 'warning'
    default:
      return 'secondary'
  }
}

export function getAttemptSourceBadgeVariant(sourceType: string): SemanticBadgeVariant {
  switch (sourceType) {
    case 'QUIZ_SET':
      return 'brand'
    case 'CUSTOM_PRACTICE':
      return 'info'
    case 'MISTAKE_REVIEW':
      return 'destructive'
    default:
      return 'outline'
  }
}

export function getFlashcardStatusBadgeVariant(status: string): SemanticBadgeVariant {
  switch (status) {
    case 'NEW':
      return 'info'
    case 'LEARNING':
      return 'warning'
    case 'MASTERED':
      return 'success'
    default:
      return 'outline'
  }
}
