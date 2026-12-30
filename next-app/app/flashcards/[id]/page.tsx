import Link from 'next/link'
import { notFound } from 'next/navigation'
import {
  CheckCircle2Icon,
  ClockIcon,
  ImageIcon,
  LayersIcon,
  LightbulbIcon,
  PencilIcon,
  SparklesIcon,
} from 'lucide-react'
import { MarkdownContent } from '@/components/markdown-content'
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
import { FlashcardDeckDetailActions } from '@/features/flashcards/components/flashcard-deck-detail-actions'
import { FlashcardDeckTagBar } from '@/features/flashcards/components/flashcard-deck-tag-bar'
import { getFlashcardDeckDetail } from '@/features/flashcards/queries'
import { getSidebarFolderTree } from '@/features/folders/queries'
import { getSidebarTags } from '@/features/tags/queries'

export const dynamic = 'force-dynamic'

const dateFormatter = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'medium',
})

const STATUS_LABELS = {
  NEW: 'Mới',
  LEARNING: 'Đang học',
  MASTERED: 'Đã thuộc',
} as const

export default async function FlashcardDeckDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const [detail, sidebarData, tagData] = await Promise.all([
    getFlashcardDeckDetail(id),
    getSidebarFolderTree(),
    getSidebarTags(),
  ])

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
              <span key={ancestor.id} className="contents">
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  <Link
                    href={`/flashcards/folders/${ancestor.id}`}
                    className="hover:text-foreground transition-colors"
                  >
                    {ancestor.name}
                  </Link>
                </BreadcrumbItem>
              </span>
            ))}
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>{detail.deck.title}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>

        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2.5">
              <LayersIcon className="text-muted-foreground size-6 shrink-0" aria-hidden="true" />
              <h1 className="text-2xl font-semibold tracking-tight lg:text-3xl">
                {detail.deck.title}
              </h1>
            </div>
            {detail.deck.description ? (
              <p className="text-muted-foreground max-w-3xl text-sm lg:text-base">
                {detail.deck.description}
              </p>
            ) : null}
          </div>

          <FlashcardDeckTagBar
            deckId={detail.deck.id}
            tags={detail.tags}
            availableTags={tagData.tags}
          />

          <FlashcardDeckDetailActions
            deck={detail.deck}
            totalCards={detail.stats.totalCards}
            dueCards={detail.stats.dueCards}
            hasReviewedAny={hasReviewedAny}
            tree={sidebarData.tree}
          />
        </div>
      </div>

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

      <section aria-label="Danh sách thẻ trong bộ thẻ" className="flex flex-col gap-3">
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
              <EmptyTitle>Bộ thẻ này chưa có thẻ nào</EmptyTitle>
              <EmptyDescription>
                Mở trình chỉnh sửa để thêm thẻ mặt trước/mặt sau kèm gợi ý và hình ảnh minh họa.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button render={<Link href={`/flashcards/${detail.deck.id}/edit`} />} nativeButton={false}>
                <PencilIcon data-icon="inline-start" aria-hidden="true" />
                Thêm thẻ đầu tiên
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
                      Mặt trước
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
                      Mặt sau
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
