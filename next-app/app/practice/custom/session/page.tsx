import { ClipboardListIcon } from 'lucide-react'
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
import { QuizFocusHeader } from '@/features/quiz/public-client'
import {
  CustomPracticeSessionView,
  buildCustomPracticeConfigUrl,
  parseCustomPracticeSearchParams,
  type RawSearchParams,
} from '@/features/search/public-client'
import { fetchCustomPracticeQuiz } from '@/features/search/queries'
import { db } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

const BACK_LABEL = 'Về cấu hình tổng hợp'

function SessionErrorView({ message, backHref }: { message: string; backHref: string }) {
  return (
    <div className="bg-background flex min-h-svh flex-col">
      <QuizFocusHeader
        title="Làm bài tổng hợp"
        folderName={null}
        backHref={backHref}
        backLabel={BACK_LABEL}
        phase="setup"
      />
      <main className="mx-auto flex w-full max-w-5xl flex-1 items-center justify-center px-4 py-10 sm:px-6">
        <Empty className="border-border max-w-xl border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <ClipboardListIcon />
            </EmptyMedia>
            <EmptyTitle>Chưa thể bắt đầu phiên tổng hợp</EmptyTitle>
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

export default async function CustomPracticeSessionPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>
}) {
  const parsed = parseCustomPracticeSearchParams(await searchParams)
  const configHref = buildCustomPracticeConfigUrl(parsed.filter, {
    limit: parsed.limit ?? 'all',
    shuffleQuestions: parsed.shuffleQuestions,
  })

  if (parsed.hasInvalidParams) {
    return (
      <SessionErrorView
        message="Đường dẫn chứa bộ lọc không hợp lệ. Hãy thiết lập lại từ màn hình cấu hình."
        backHref="/practice/custom"
      />
    )
  }

  const result = await fetchCustomPracticeQuiz(db, {
    ...parsed.filter,
    limit: parsed.limit,
    shuffleQuestions: parsed.shuffleQuestions,
  })

  if (!result.ok) {
    return <SessionErrorView message={result.message} backHref={result.backHref || configHref} />
  }

  return (
    <CustomPracticeSessionView
      key={parsed.nonce ?? 'initial'}
      data={result.data}
      initialAttemptId={result.initialAttemptId}
      shuffleQuestions={result.shuffleQuestions}
      filter={parsed.filter}
      limit={parsed.limit}
    />
  )
}
