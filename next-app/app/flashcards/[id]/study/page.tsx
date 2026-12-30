import { notFound } from 'next/navigation'
import { FlashcardStudyWorkspace } from '@/features/flashcards/components/flashcard-study-workspace'
import { getFlashcardDeckStudyData } from '@/features/flashcards/queries'
import type { FlashcardStudyMode } from '@/features/flashcards/schemas'

export const dynamic = 'force-dynamic'

export default async function FlashcardDeckStudyPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ mode?: string }>
}) {
  const [{ id }, { mode }] = await Promise.all([params, searchParams])
  const resolvedMode: FlashcardStudyMode = mode === 'free' ? 'free' : 'due'
  const session = await getFlashcardDeckStudyData(id, resolvedMode)

  if (!session) {
    notFound()
  }

  return <FlashcardStudyWorkspace session={session} />
}
