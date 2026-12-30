import { BookXIcon } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import {
  MistakePracticeSessionView,
  buildMistakesListUrl,
  parseMistakeSearchParams,
  type RawMistakeSearchParams,
} from '@/features/mistakes/public-client'
import { fetchMistakePracticeQuiz } from '@/features/mistakes/queries'
import { QuizFocusHeader } from '@/features/quiz/public-client'
import { db } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

const BACK_LABEL = 'Về Kho câu sai'

function MistakeSessionErrorView({ message, backHref }: { message: string; backHref: string }) {
  return (
    <div className="bg-background flex min-h-svh flex-col">
      <QuizFocusHeader
        title="Ôn Kho câu sai"
        folderName={null}
        backHref={backHref}
        backLabel={BACK_LABEL}
        phase="setup"
      />
      <main className="mx-auto flex w-full max-w-5xl flex-1 items-center justify-center px-4 py-10 sm:px-6">
        <Empty className="border-border max-w-xl border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <BookXIcon />
            </EmptyMedia>
            <EmptyTitle>Chưa thể bắt đầu phiên ôn Kho câu sai</EmptyTitle>
            <EmptyDescription>{message}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="outline" render={<Link href={backHref} />} nativeButton={false}>
              {BACK_LABEL}
            </Button>
          </EmptyContent>
        </Empty>
      </main>
    </div>
  )
}

export default async function MistakePracticePage({
  searchParams,
}: {
  searchParams: Promise<RawMistakeSearchParams>
}) {
  const parsed = parseMistakeSearchParams(await searchParams)
  const fallbackBackHref = buildMistakesListUrl({
    status: 'ACTIVE',
    folderId: parsed.filter.folderId,
    tagIds: parsed.filter.tagIds,
    tagMatchMode: parsed.filter.tagMatchMode,
    query: parsed.filter.query,
    sortField: parsed.sortField,
    sortDirection: parsed.sortDirection,
  })

  if (parsed.hasInvalidParams) {
    return (
      <MistakeSessionErrorView
        message="Đường dẫn chứa tham số lọc không hợp lệ. Hãy mở lại từ trang Kho câu sai."
        backHref="/mistakes"
      />
    )
  }

  const result = await fetchMistakePracticeQuiz(db, {
    folderId: parsed.filter.folderId,
    tagIds: parsed.filter.tagIds,
    tagMatchMode: parsed.filter.tagMatchMode,
    query: parsed.filter.query,
    sortField: parsed.sortField,
    sortDirection: parsed.sortDirection,
    limit: parsed.limit,
    shuffleQuestions: parsed.shuffleQuestions,
    selectedQuestionIds: parsed.selectedQuestionIds,
  })

  if (!result.ok) {
    return (
      <MistakeSessionErrorView
        message={result.message}
        backHref={result.backHref || fallbackBackHref}
      />
    )
  }

  return (
    <MistakePracticeSessionView
      key={parsed.nonce ?? 'initial'}
      data={result.data}
      initialAttemptId={result.initialAttemptId}
      shuffleQuestions={result.shuffleQuestions}
      filter={parsed.filter}
      sortField={parsed.sortField}
      sortDirection={parsed.sortDirection}
      limit={parsed.limit}
      selectedQuestionIds={parsed.selectedQuestionIds}
    />
  )
}
