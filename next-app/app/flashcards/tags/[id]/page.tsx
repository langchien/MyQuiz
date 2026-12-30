import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ClockIcon, HashIcon, LayersIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'
import { Button } from '@/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { Separator } from '@/components/ui/separator'
import { FlashcardDeckCard } from '@/features/flashcards/components/flashcard-deck-card'
import { getFlashcardTagDetail } from '@/features/flashcards/queries'

export const dynamic = 'force-dynamic'

export default async function FlashcardTagDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const detail = await getFlashcardTagDetail(id)

  if (!detail) {
    notFound()
  }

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
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>#{detail.tag.name}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2.5">
              <HashIcon className="text-muted-foreground size-6 shrink-0" aria-hidden="true" />
              <h1 className="text-2xl font-semibold tracking-tight lg:text-3xl">
                {detail.tag.name}
              </h1>
              <Badge variant="secondary" className="tabular-nums">
                {detail.tag.deckCount} bộ thẻ
              </Badge>
            </div>
            <p className="text-muted-foreground text-sm">
              Hiển thị tất cả bộ thẻ Flashcard gắn Tag #{detail.tag.name} (
              {detail.tag.dueCount} thẻ đến hạn).
            </p>
          </div>

          {detail.tag.dueCount > 0 ? (
            <Button
              render={<Link href={`/flashcards/study?tagId=${detail.tag.id}`} />}
              nativeButton={false}
            >
              <ClockIcon data-icon="inline-start" aria-hidden="true" />
              Ôn thẻ đến hạn theo Tag ({detail.tag.dueCount})
            </Button>
          ) : null}
        </div>
      </div>

      <Separator />

      {detail.decks.length === 0 ? (
        <Empty className="border-border bg-card/50 border border-dashed p-10">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <LayersIcon />
            </EmptyMedia>
            <EmptyTitle>Chưa có bộ thẻ Flashcard nào mang Tag #{detail.tag.name}</EmptyTitle>
            <EmptyDescription>
              Bạn có thể gắn Tag này trong phần chi tiết hoặc chỉnh sửa của bất kỳ bộ thẻ Flashcard
              nào.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="outline" render={<Link href="/flashcards" />} nativeButton={false}>
              Về tổng quan Flashcard
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {detail.decks.map((deck) => (
            <FlashcardDeckCard key={deck.id} deck={deck} showFolderPath />
          ))}
        </div>
      )}
    </div>
  )
}
