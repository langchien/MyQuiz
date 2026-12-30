'use client'

import Link from 'next/link'
import { ClockIcon, FolderIcon, LayersIcon, PencilIcon, PlayIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import type { FlashcardDeckSummary } from '../schemas'

export interface FlashcardDeckCardProps {
  deck: FlashcardDeckSummary
  showFolderPath?: boolean
}

export function FlashcardDeckCard({ deck, showFolderPath = false }: FlashcardDeckCardProps) {
  const masteredPercent =
    deck.cardCount > 0 ? Math.round((deck.masteredCount / deck.cardCount) * 100) : 0
  const detailHref = deck.href
  const studyBaseHref = `${detailHref}/study`
  const editHref =
    deck.sourceKind === 'quiz_set' ? `/sets/${deck.id}/edit` : `/flashcards/${deck.id}/edit`

  return (
    <Card className="flex h-full flex-col justify-between transition-colors hover:border-foreground/25">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <Link
            href={detailHref}
            className="focus-visible:ring-ring min-w-0 flex-1 rounded-md outline-none focus-visible:ring-2"
          >
            <CardTitle className="flex items-center gap-2 text-base">
              <LayersIcon className="text-muted-foreground size-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{deck.title}</span>
            </CardTitle>
          </Link>

          {deck.dueCount > 0 ? (
            <Badge variant="secondary" className="text-warning shrink-0 gap-1 tabular-nums">
              <ClockIcon className="size-3" aria-hidden="true" />
              {deck.dueCount} đến hạn
            </Badge>
          ) : deck.cardCount > 0 ? (
            <Badge variant="outline" className="text-success shrink-0">
              Đã xong hôm nay
            </Badge>
          ) : (
            <Badge variant="outline" className="shrink-0">
              Trống
            </Badge>
          )}
        </div>

        {deck.description ? (
          <CardDescription className="line-clamp-2">{deck.description}</CardDescription>
        ) : null}
      </CardHeader>

      <CardContent className="flex flex-col gap-3 pb-3">
        {showFolderPath && deck.folderPath ? (
          <div className="text-muted-foreground flex items-center gap-1.5 text-xs">
            <FolderIcon className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{deck.folderPath}</span>
          </div>
        ) : null}

        <div className="text-muted-foreground flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs tabular-nums">
          {deck.sourceKind === 'quiz_set' ? (
            <Badge variant="outline" className="px-2 py-0 text-[11px] font-normal">
              Từ Trắc nghiệm
            </Badge>
          ) : null}
          <span>{deck.cardCount} thẻ</span>
          <span>·</span>
          <span>
            Đã thuộc: {deck.masteredCount}/{deck.cardCount} ({masteredPercent}%)
          </span>
        </div>

        {deck.tags.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {deck.tags.map((tag) => (
              <Badge
                key={tag.id}
                variant="outline"
                className="px-2 py-0 text-[11px] font-normal"
              >
                #{tag.name}
              </Badge>
            ))}
          </div>
        ) : null}
      </CardContent>

      <CardFooter className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
        <div className="flex items-center gap-1.5">
          {deck.cardCount > 0 ? (
            <Button
              size="sm"
              variant={deck.dueCount > 0 ? 'default' : 'outline'}
              render={
                <Link
                  href={deck.dueCount > 0 ? `${studyBaseHref}?mode=due` : `${studyBaseHref}?mode=free`}
                />
              }
              nativeButton={false}
            >
              <PlayIcon data-icon="inline-start" aria-hidden="true" />
              {deck.dueCount > 0 ? `Ôn ngay (${deck.dueCount})` : 'Ôn tự do'}
            </Button>
          ) : (
            <Button size="sm" variant="outline" render={<Link href={editHref} />} nativeButton={false}>
              <PencilIcon data-icon="inline-start" aria-hidden="true" />
              {deck.sourceKind === 'quiz_set' ? 'Thêm câu hỏi' : 'Thêm thẻ'}
            </Button>
          )}
        </div>

        <Button
          size="sm"
          variant="ghost"
          render={<Link href={detailHref} />}
          nativeButton={false}
        >
          Chi tiết
        </Button>
      </CardFooter>
    </Card>
  )
}
