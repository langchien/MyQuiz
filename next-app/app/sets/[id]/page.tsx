import * as React from 'react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { FileTextIcon, HelpCircleIcon, ImageIcon, LightbulbIcon, PlusIcon } from 'lucide-react'
import { MarkdownContent } from '@/components/markdown-content'
import { ZoomableImage } from '@/components/zoomable-image'
import { Badge } from '@/components/ui/badge'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { Separator } from '@/components/ui/separator'
import { QuizSetFlashcardBar } from '@/features/flashcards/public-client'
import { getQuizSetFlashcardSummary } from '@/features/flashcards/quiz-queries'
import { QuizSetDetailActions } from '@/features/folders/components/quiz-set-detail-actions'
import { getQuizSetDetail, getSidebarFolderTree } from '@/features/folders/queries'
import { QuizSetTagBar } from '@/features/tags/public-client'
import { getSidebarTags } from '@/features/tags/queries'
import { getQuestionTypeLabel, getQuestionTypeShortLabel } from '@/lib/question-types'
import { getQuestionTypeBadgeVariant } from '@/lib/semantic-badges'

export const dynamic = 'force-dynamic'

const dateTimeFormatter = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'medium',
  timeStyle: 'short',
})

export default async function QuizSetDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const [detail, sidebarData, tagData, flashcardSummary] = await Promise.all([
    getQuizSetDetail(id),
    getSidebarFolderTree(),
    getSidebarTags(),
    getQuizSetFlashcardSummary(id),
  ])

  if (!detail) {
    notFound()
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <Link href="/" className="hover:text-foreground transition-colors">
                Kho đề
              </Link>
            </BreadcrumbItem>
            {detail.ancestors.map((item) => (
              <React.Fragment key={item.id}>
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  <Link
                    href={`/folders/${item.id}`}
                    className="hover:text-foreground transition-colors"
                  >
                    {item.name}
                  </Link>
                </BreadcrumbItem>
              </React.Fragment>
            ))}
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>{detail.quizSet.title}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <FileTextIcon className="text-brand size-6 shrink-0" aria-hidden="true" />
              <h1 className="text-2xl font-semibold tracking-tight lg:text-3xl">
                {detail.quizSet.title}
              </h1>
            </div>
            {detail.quizSet.description ? (
              <p className="text-muted-foreground max-w-2xl text-sm">
                {detail.quizSet.description}
              </p>
            ) : null}
            <div className="text-muted-foreground flex flex-wrap items-center gap-2 text-xs">
              <Badge variant="secondary">{detail.quizSet.questionCount} câu hỏi</Badge>
              <span>·</span>
              <span>
                Cập nhật lần cuối: {dateTimeFormatter.format(new Date(detail.quizSet.updatedAt))}
              </span>
            </div>
            <QuizSetTagBar
              quizSetId={detail.quizSet.id}
              initialTags={detail.tags}
              allTags={tagData.tags}
              showLabel
              className="pt-1"
            />
          </div>

          <QuizSetDetailActions
            quizSet={{
              id: detail.quizSet.id,
              title: detail.quizSet.title,
              folderId: detail.quizSet.folderId,
              questionCount: detail.quizSet.questionCount,
            }}
            tree={sidebarData.tree}
          />
        </div>
      </div>

      {flashcardSummary ? (
        <QuizSetFlashcardBar
          quizSetId={detail.quizSet.id}
          initialEnabled={flashcardSummary.flashcardEnabled}
          eligibleCardCount={flashcardSummary.eligibleCardCount}
          dueCount={flashcardSummary.dueCount}
        />
      ) : null}

      <Separator />

      <section aria-label="Danh sách câu hỏi" className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold tracking-tight">Tổng quan câu hỏi</h2>
          <Badge variant="outline">{detail.questions.length} câu</Badge>
        </div>

        {detail.questions.length === 0 ? (
          <Empty className="border-border bg-card/50 border border-dashed p-10">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <HelpCircleIcon />
              </EmptyMedia>
              <EmptyTitle>Bộ đề chưa có câu hỏi</EmptyTitle>
              <EmptyDescription>
                Bộ đề này hiện chưa có câu hỏi nào. Bạn có thể thêm câu hỏi trực tiếp trong trình
                chỉnh sửa bộ đề.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button
                render={<Link href={`/sets/${detail.quizSet.id}/edit`} />}
                nativeButton={false}
              >
                <PlusIcon data-icon="inline-start" aria-hidden="true" />
                Thêm câu hỏi
              </Button>
            </EmptyContent>
          </Empty>
        ) : (
          <div className="flex flex-col gap-3">
            {detail.questions.map((question, index) => (
              <Card key={question.id}>
                <CardHeader className="pb-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <CardTitle className="text-sm font-medium">Câu {index + 1}</CardTitle>
                      <Badge
                        variant={getQuestionTypeBadgeVariant(question.type)}
                        className="text-xs"
                      >
                        {getQuestionTypeShortLabel(question.type)}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Badge variant="outline">
                        {question.type === 'FILL_BLANK'
                          ? `${question.optionCount} đáp án chấp nhận`
                          : `${question.optionCount} phương án`}
                      </Badge>
                      {question.hasHint ? (
                        <Badge variant="warning" className="gap-1">
                          <LightbulbIcon className="size-3" aria-hidden="true" />
                          Có gợi ý
                        </Badge>
                      ) : null}
                      {question.hasImage ? (
                        <Badge variant="info" className="gap-1">
                          <ImageIcon className="size-3" aria-hidden="true" />
                          Có ảnh
                        </Badge>
                      ) : null}
                    </div>
                  </div>
                  <MarkdownContent
                    content={question.content}
                    compact
                    className="text-foreground/90 pt-1"
                  />
                  {question.imageUrl ? (
                    <ZoomableImage
                      src={question.imageUrl}
                      alt={`Hình ảnh minh họa câu ${index + 1}`}
                      size="thumbnail"
                      className="mt-2"
                    />
                  ) : null}
                </CardHeader>
                <CardContent className="text-muted-foreground pt-0 text-xs">
                  Loại: <span className="font-medium">{getQuestionTypeLabel(question.type)}</span> (
                  <span className="font-mono">{question.type}</span>)
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
