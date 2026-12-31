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
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { Item, ItemContent, ItemTitle } from '@/components/ui/item'
import { Separator } from '@/components/ui/separator'
import { ZoomableImage } from '@/components/zoomable-image'
import { QuizFlashcardDetailActions } from '@/features/flashcards/components/quiz-flashcard-detail-actions'
import { getQuizFlashcardDetail } from '@/features/flashcards/quiz-queries'
import { getQuestionTypeShortLabel, type SupportedQuestionType } from '@/lib/question-types'
import {
  getFlashcardStatusBadgeVariant,
  getQuestionTypeBadgeVariant,
} from '@/lib/semantic-badges'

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
              <BreadcrumbLink render={<Link href="/flashcards" />}>Flashcard</BreadcrumbLink>
            </BreadcrumbItem>
            {detail.ancestors.map((ancestor) => (
              <React.Fragment key={ancestor.id}>
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  <BreadcrumbLink render={<Link href={`/flashcards/folders/${ancestor.id}`} />}>
                    {ancestor.name}
                  </BreadcrumbLink>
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
                <Badge
                  key={tag.id}
                  variant="secondary"
                  render={<Link href={`/flashcards/tags/${tag.id}`} />}
                  className="hover:bg-accent transition-colors"
                >
                  <HashIcon data-icon="inline-start" aria-hidden="true" />
                  {tag.name}
                </Badge>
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
        <Alert variant="info">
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
        <Alert variant="warning">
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
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline" className="font-mono tabular-nums">
                      Thẻ {index + 1}
                    </Badge>
                    <Badge
                      variant={getQuestionTypeBadgeVariant(
                        card.questionType as SupportedQuestionType,
                      )}
                    >
                      {getQuestionTypeShortLabel(card.questionType as SupportedQuestionType)}
                    </Badge>
                    <Badge variant={getFlashcardStatusBadgeVariant(card.progress.status)}>
                      {STATUS_LABELS[card.progress.status]}
                    </Badge>
                    {card.progress.isDue ? (
                      <Badge variant="warning">Đến hạn</Badge>
                    ) : card.progress.dueAt ? (
                      <span className="text-muted-foreground text-xs">
                        Ôn lại: {dateFormatter.format(new Date(card.progress.dueAt))}
                      </span>
                    ) : null}
                  </div>

                  {card.choiceCount > 0 || card.hint || card.frontImageUrl || card.backImageUrl ? (
                    <CardAction className="flex flex-wrap items-center gap-1.5">
                      {card.choiceCount > 0 ? (
                        <Badge variant="outline">
                          <ListIcon data-icon="inline-start" aria-hidden="true" />
                          {card.choiceCount} phương án (ẩn mặt trước)
                        </Badge>
                      ) : null}
                      {card.hint ? (
                        <Badge variant="outline">
                          <LightbulbIcon data-icon="inline-start" aria-hidden="true" />
                          Gợi ý
                        </Badge>
                      ) : null}
                      {card.frontImageUrl || card.backImageUrl ? (
                        <Badge variant="outline">
                          <ImageIcon data-icon="inline-start" aria-hidden="true" />
                          Ảnh
                        </Badge>
                      ) : null}
                    </CardAction>
                  ) : null}
                </CardHeader>
                <CardContent className="grid gap-4 sm:grid-cols-2">
                  <Item variant="muted" size="sm" className="border-border items-start border">
                    <ItemContent className="gap-2">
                      <ItemTitle className="text-muted-foreground text-[11px] uppercase">
                        Mặt trước (Ẩn đáp án)
                      </ItemTitle>
                      <MarkdownContent content={card.front} compact />
                      {card.frontImageUrl ? (
                        <ZoomableImage
                          src={card.frontImageUrl}
                          alt={`Ảnh mặt trước thẻ ${index + 1}`}
                          size="thumbnail"
                        />
                      ) : null}
                    </ItemContent>
                  </Item>
                  <Item variant="muted" size="sm" className="border-border items-start border">
                    <ItemContent className="gap-2">
                      <ItemTitle className="text-muted-foreground text-[11px] uppercase">
                        Mặt sau (Đáp án &amp; Giải thích)
                      </ItemTitle>
                      <MarkdownContent content={card.back} compact />
                      {card.backImageUrl ? (
                        <ZoomableImage
                          src={card.backImageUrl}
                          alt={`Ảnh mặt sau thẻ ${index + 1}`}
                          size="thumbnail"
                        />
                      ) : null}
                    </ItemContent>
                  </Item>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
