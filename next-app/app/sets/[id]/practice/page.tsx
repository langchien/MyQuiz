import { ClipboardListIcon } from 'lucide-react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Button } from '@/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { QuizFocusHeader } from '@/features/quiz/components/quiz-focus-header'
import { QuizPracticeWorkspace } from '@/features/quiz/components/quiz-practice-workspace'
import { getPracticeQuizSet } from '@/features/quiz/queries'

export const dynamic = 'force-dynamic'

export default async function PracticeQuizSetPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const practiceData = await getPracticeQuizSet(id)

  if (!practiceData) {
    notFound()
  }

  if (practiceData.questions.length === 0) {
    return (
      <div className="bg-background flex min-h-svh flex-col">
        <QuizFocusHeader
          title={practiceData.title}
          folderName={practiceData.folderName}
          backHref={practiceData.backHref}
          phase="setup"
        />
        <main className="mx-auto flex w-full max-w-5xl flex-1 items-center justify-center px-4 py-10 sm:px-6">
          <Empty className="border-border max-w-xl border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <ClipboardListIcon />
              </EmptyMedia>
              <EmptyTitle>Bộ đề chưa có câu hỏi hợp lệ để luyện tập</EmptyTitle>
              <EmptyDescription>
                {practiceData.skippedInvalidQuestionCount > 0
                  ? `Có ${practiceData.skippedInvalidQuestionCount} câu hỏi chưa đủ điều kiện hợp lệ (cần tối thiểu 2 phương án và đúng 1 đáp án đúng) nên tạm thời chưa thể bắt đầu làm bài.`
                  : 'Hãy thêm hoặc nhập câu hỏi từ JSON vào bộ đề này trước khi bắt đầu luyện tập.'}
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button variant="outline" render={<Link href={`/sets/${id}`} />} nativeButton={false}>
                Quay về bộ đề
              </Button>
            </EmptyContent>
          </Empty>
        </main>
      </div>
    )
  }

  return <QuizPracticeWorkspace data={practiceData} />
}
