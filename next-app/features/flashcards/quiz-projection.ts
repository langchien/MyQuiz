import type { SupportedQuestionType } from '@/lib/question-types'

export interface ProjectableQuizOption {
  id: string
  text: string
  isCorrect: boolean
  explanation: string | null
  position: number
}

export interface ProjectableQuizQuestion {
  id: string
  type: SupportedQuestionType
  content: string
  hint: string | null
  explanation: string | null
  imageUrl: string | null
  explanationImageUrl: string | null
  caseSensitive: boolean
  position: number
  options: readonly ProjectableQuizOption[]
}

export interface ProjectedQuizFlashcardContent {
  front: string
  back: string
  hint: string | null
  frontImageUrl: string | null
  backImageUrl: string | null
  /**
   * Plain choice labels (without correctness flags) for SINGLE_CHOICE / MULTIPLE_CHOICE / TRUE_FALSE.
   * Empty for FILL_BLANK so accepted answers are never leaked on the front.
   */
  choiceOptions: string[]
  /** True for SINGLE_CHOICE / MULTIPLE_CHOICE so options are shuffled per study session. */
  shuffleChoiceOptions: boolean
}

function normalizeForCompare(value: string | null | undefined): string {
  return (value ?? '').trim().replace(/\s+/g, ' ').toLowerCase()
}

function sortOptions(options: readonly ProjectableQuizOption[]): ProjectableQuizOption[] {
  return [...options].sort((a, b) => a.position - b.position || a.id.localeCompare(b.id))
}

export function isQuestionFlashcardEligible(question: ProjectableQuizQuestion): boolean {
  if (question.content.trim().length === 0) {
    return false
  }
  return question.options.some((opt) => opt.isCorrect && opt.text.trim().length > 0)
}

export function projectQuestionToFlashcard(
  question: ProjectableQuizQuestion,
): ProjectedQuizFlashcardContent | null {
  if (!isQuestionFlashcardEligible(question)) {
    return null
  }

  const sortedOptions = sortOptions(question.options)
  const correctOptions = sortedOptions.filter((opt) => opt.isCorrect && opt.text.trim().length > 0)
  const front = question.content.trim()
  const hint = question.hint?.trim() ? question.hint.trim() : null
  const generalExplanation = question.explanation?.trim() ? question.explanation.trim() : null

  const choiceOptions =
    question.type === 'FILL_BLANK'
      ? []
      : sortedOptions.map((opt) => opt.text.trim()).filter((text) => text.length > 0)

  const shuffleChoiceOptions =
    question.type === 'SINGLE_CHOICE' || question.type === 'MULTIPLE_CHOICE'

  const backParts: string[] = []

  if (question.type === 'MULTIPLE_CHOICE') {
    const bullets = correctOptions.map((opt) => {
      const optExp = opt.explanation?.trim()
      return optExp ? `- **${opt.text.trim()}** — ${optExp}` : `- **${opt.text.trim()}**`
    })
    backParts.push(`**Các đáp án đúng:**\n${bullets.join('\n')}`)
    if (generalExplanation) {
      backParts.push(`**Giải thích chung:**\n${generalExplanation}`)
    }
  } else if (question.type === 'FILL_BLANK') {
    if (correctOptions.length === 1) {
      backParts.push(`**Đáp án:** ${correctOptions[0]!.text.trim()}`)
    } else {
      const bullets = correctOptions.map((opt) => `- ${opt.text.trim()}`)
      backParts.push(`**Các đáp án chấp nhận:**\n${bullets.join('\n')}`)
    }
    if (question.caseSensitive) {
      backParts.push('*Lưu ý: Phân biệt chữ HOA / thường.*')
    }
    if (generalExplanation) {
      backParts.push(`**Giải thích:**\n${generalExplanation}`)
    }
  } else {
    // SINGLE_CHOICE & TRUE_FALSE
    const primary = correctOptions[0]!
    backParts.push(`**Đáp án đúng:** ${primary.text.trim()}`)

    const primaryExplanation = primary.explanation?.trim() || null
    if (primaryExplanation) {
      backParts.push(primaryExplanation)
    }

    if (
      generalExplanation &&
      normalizeForCompare(generalExplanation) !== normalizeForCompare(primaryExplanation)
    ) {
      backParts.push(
        primaryExplanation ? `**Giải thích chung:**\n${generalExplanation}` : generalExplanation,
      )
    }
  }

  return {
    front,
    back: backParts.join('\n\n'),
    hint,
    frontImageUrl: question.imageUrl ?? null,
    backImageUrl: question.explanationImageUrl ?? null,
    choiceOptions,
    shuffleChoiceOptions,
  }
}
