import { notFound } from 'next/navigation'
import { FlashcardStudyWorkspace } from '@/features/flashcards/components/flashcard-study-workspace'
import { getAggregateDueStudyData } from '@/features/flashcards/queries'

export const dynamic = 'force-dynamic'

export default async function FlashcardAggregateDueStudyPage({
  searchParams,
}: {
  searchParams: Promise<{ folderId?: string; tagId?: string }>
}) {
  const { folderId, tagId } = await searchParams
  const session = await getAggregateDueStudyData({ folderId, tagId })

  if (!session) {
    notFound()
  }

  return <FlashcardStudyWorkspace session={session} />
}
