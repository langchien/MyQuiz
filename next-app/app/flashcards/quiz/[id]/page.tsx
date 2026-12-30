import * as React from 'react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import {
  AlertCircleIcon,
  CheckCircle2Icon,
  ClockIcon,
  HashIcon,
  ImageIcon,
  LayersIcon,
  LightbulbIcon,
  ListIcon,
  PencilIcon,
  SparklesIcon,
} from 'lucide-react'
import { MarkdownContent } from '@/components/markdown-content'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { Separator } from '@/components/ui/separator'
import { ZoomableImage } from '@/components/zoomable-image'
import { QuizFlashcardDetailActions } from '@/features/flashcards/components/quiz-flashcard-detail-actions'
import { getQuizFlashcardDetail } from '@/features/flashcards/quiz-queries'
import { getQuestionTypeShortLabel, type SupportedQuestionType } from '@/lib/question-types'

export const dynamic = 'force-dynamic'

const dateFormatter = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'medium',
})

const STATUS_LABELS = {
  NEW: 'Mới',
  LEARNING: 'Đang học',
  MASTERED: 'Đã thuộc',
} as const

export default async function QuizFlashcardDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const detail = await getQuizFlashcardDetail(id)

  if (!detail) {
    notFound()
  }

  const hasReviewedAny = detail.cards.some((c) => c.progress.reviewCount > 0)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <Link href="/flashcards" className="hover:text-foreground transition-colors">
                Flashcard
              </Link>
            </BreadcrumbItem>
            {detail.ancestors.map((ancestor) => (
              <React.Fragment key={ancestor.id}>
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  <Link
                    href={`/flashcards/folders/${ancestor.id}`}
                    className="hover:text-foreground transition-colors"
                  >
                    {ancestor.name}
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

        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <LayersIcon className="text-muted-foreground size-6 shrink-0" aria-hidden="true" />
              <h1 className="text-2xl font-semibold tracking-tight lg:text-3xl">
                {detail.quizSet.title}
              </h1>
              <Badge variant="secondary">Đồng bộ từ Trắc nghiệm</Badge>
            </div>
            {detail.quizSet.description ? (
              <p className="text-muted-foreground max-w-3xl text-sm lg:text-base">
                {detail.quizSet.description}
              </p>
            ) : null}
          </div>

          {detail.tags.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {detail.tags.map((tag) => (
                <Link
                  key={tag.id}
                  href={`/flashcards/tags/${tag.id}`}
                  className="focus-visible:ring-ring rounded-full outline-none focus-visible:ring-2"
                >
                  <Badge
                    variant="secondary"
                    className="hover:bg-accent gap-1 px-2.5 py-0.5 text-xs transition-colors"
                  >
                    <HashIcon className="size-3" aria-hidden="true" />
                    {tag.name}
                  </Badge>
                </Link>
              ))}
            </div>
          ) : null}

          <QuizFlashcardDetailActions
            quizSet={detail.quizSet}
            totalCards={detail.stats.totalCards}
            dueCards={detail.stats.dueCards}
            hasReviewedAny={hasReviewedAny}
          />
        </div>
      </div>

      {!detail.quizSet.flashcardEnabled ? (
        <Alert>
          <AlertCircleIcon />
          <AlertTitle>Chế độ Flashcard đang tắt cho bộ đề này</AlertTitle>
          <AlertDescription>
            Bộ đề hiện đã được ẩn khỏi phân khu Flashcard và hàng đợi thẻ đến hạn. Lịch ôn SRS cũ
            vẫn được bảo toàn — bấm &ldquo;Bật lại Flashcard cho bộ đề này&rdquo; bất cứ lúc nào để
            học tiếp.
          </AlertDescription>
        </Alert>
      ) : null}

      {detail.skippedInvalidQuestionCount > 0 ? (
        <Alert>
          <AlertCircleIcon />
          <AlertTitle>
            Đã bỏ qua {detail.skippedInvalidQuestionCount} câu hỏi chưa có đáp án đúng
          </AlertTitle>
          <AlertDescription>
            Chỉ các câu hỏi hợp lệ có ít nhất một đáp án đúng mới được hiển thị làm thẻ Flashcard.
          </AlertDescription>
        </Alert>
      ) : null}

      <Separator />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Tổng số thẻ</CardDescription>
            <CardTitle className="flex items-center gap-2 text-2xl tabular-nums">
              <LayersIcon className="text-muted-foreground size-4" aria-hidden="true" />
              {detail.stats.totalCards}
            </CardTitle>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Đến hạn hôm nay</CardDescription>
            <CardTitle className="text-warning flex items-center gap-2 text-2xl tabular-nums">
              <ClockIcon className="size-4" aria-hidden="true" />
              {detail.stats.dueCards}
            </CardTitle>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Mới / Đang học</CardDescription>
            <CardTitle className="flex items-center gap-2 text-2xl tabular-nums">
              <SparklesIcon className="text-muted-foreground size-4" aria-hidden="true" />
              {detail.stats.newCards + detail.stats.learningCards}
            </CardTitle>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Đã thuộc (≥ 7 ngày)</CardDescription>
            <CardTitle className="text-success flex items-center gap-2 text-2xl tabular-nums">
              <CheckCircle2Icon className="size-4" aria-hidden="true" />
              {detail.stats.masteredCards}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <section aria-label="Danh sách thẻ đồng bộ từ Trắc nghiệm" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold tracking-tight">Nội dung thẻ</h2>
          {detail.stats.dueCards === 0 && detail.stats.nextDueAt ? (
            <Badge variant="outline" className="text-xs">
              Lượt ôn gần nhất tiếp theo: {dateFormatter.format(new Date(detail.stats.nextDueAt))}
            </Badge>
          ) : null}
        </div>

        {detail.cards.length === 0 ? (
          <Empty className="border-border bg-card/50 border border-dashed p-10">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <LayersIcon />
              </EmptyMedia>
              <EmptyTitle>Bộ đề chưa có câu hỏi hợp lệ để học Flashcard</EmptyTitle>
              <EmptyDescription>
                Hãy thêm câu hỏi có đáp án đúng ở trình chỉnh sửa bộ đề Trắc nghiệm.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button
                render={<Link href={`/sets/${detail.quizSet.id}/edit`} />}
                nativeButton={false}
              >
                <PencilIcon data-icon="inline-start" aria-hidden="true" />
                Mở trình chỉnh sửa bộ đề
              </Button>
            </EmptyContent>
          </Empty>
        ) : (
          <div className="flex flex-col gap-3">
            {detail.cards.map((card, index) => (
              <Card key={card.id}>
                <CardHeader className="pb-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline" className="font-mono text-xs tabular-nums">
                        Thẻ {index + 1}
                      </Badge>
                      <Badge variant="secondary" className="text-xs">
                        {getQuestionTypeShortLabel(card.questionType as SupportedQuestionType)}
                      </Badge>
                      <Badge
                        variant={card.progress.status === 'MASTERED' ? 'secondary' : 'outline'}
                        className={
                          card.progress.status === 'MASTERED' ? 'text-success text-xs' : 'text-xs'
                        }
                      >
                        {STATUS_LABELS[card.progress.status]}
                      </Badge>
                      {card.progress.isDue ? (
                        <Badge variant="secondary" className="text-warning text-xs">
                          Đến hạn
                        </Badge>
                      ) : card.progress.dueAt ? (
                        <span className="text-muted-foreground text-xs">
                          Ôn lại: {dateFormatter.format(new Date(card.progress.dueAt))}
                        </span>
                      ) : null}
                    </div>

                    <div className="flex items-center gap-1.5">
                      {card.choiceCount > 0 ? (
                        <Badge variant="outline" className="gap-1 text-xs">
                          <ListIcon className="size-3" aria-hidden="true" />
                          {card.choiceCount} phương án (ẩn mặt trước)
                        </Badge>
                      ) : null}
                      {card.hint ? (
                        <Badge variant="outline" className="gap-1 text-xs">
                          <LightbulbIcon className="size-3" aria-hidden="true" />
                          Gợi ý
                        </Badge>
                      ) : null}
                      {card.frontImageUrl || card.backImageUrl ? (
                        <Badge variant="outline" className="gap-1 text-xs">
                          <ImageIcon className="size-3" aria-hidden="true" />
                          Ảnh
                        </Badge>
                      ) : null}
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="grid gap-4 sm:grid-cols-2">
                  <div className="border-border bg-muted/20 flex flex-col gap-2 rounded-xl border p-3.5">
                    <span className="text-muted-foreground text-[11px] font-medium uppercase">
                      Mặt trước (Ẩn đáp án)
                    </span>
                    <MarkdownContent content={card.front} compact />
                    {card.frontImageUrl ? (
                      <ZoomableImage
                        src={card.frontImageUrl}
                        alt={`Ảnh mặt trước thẻ ${index + 1}`}
                        size="thumbnail"
                      />
                    ) : null}
                  </div>
                  <div className="border-border bg-muted/20 flex flex-col gap-2 rounded-xl border p-3.5">
                    <span className="text-muted-foreground text-[11px] font-medium uppercase">
                      Mặt sau (Đáp án & Giải thích)
                    </span>
                    <MarkdownContent content={card.back} compact />
                    {card.backImageUrl ? (
                      <ZoomableImage
                        src={card.backImageUrl}
                        alt={`Ảnh mặt sau thẻ ${index + 1}`}
                        size="thumbnail"
                      />
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
