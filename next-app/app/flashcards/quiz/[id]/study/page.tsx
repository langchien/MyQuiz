import { notFound, redirect } from 'next/navigation'
import { FlashcardStudyWorkspace } from '@/features/flashcards/components/flashcard-study-workspace'
import { getQuizFlashcardStudyData } from '@/features/flashcards/quiz-queries'
import type { FlashcardStudyMode } from '@/features/flashcards/schemas'

export const dynamic = 'force-dynamic'

export default async function QuizFlashcardStudyPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ mode?: string }>
}) {
  const [{ id }, { mode: rawMode }] = await Promise.all([params, searchParams])
  const mode: FlashcardStudyMode = rawMode === 'free' ? 'free' : 'due'
  const result = await getQuizFlashcardStudyData(id, mode)

  if (!result) {
    notFound()
  }

  if (!result.flashcardEnabled) {
    redirect(`/flashcards/quiz/${id}`)
  }

  return <FlashcardStudyWorkspace session={result.session} />
}
