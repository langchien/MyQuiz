'use client'

import { LightbulbIcon, PencilIcon, RotateCwIcon } from 'lucide-react'
import { MarkdownContent } from '@/components/markdown-content'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { ZoomableImage } from '@/components/zoomable-image'
import type { FlashcardStudyCard } from '../schemas'

export interface FlashcardFlipCardProps {
  card: FlashcardStudyCard
  showDeckTitle?: boolean
  isFlipped: boolean
  hintVisible: boolean
  isRequeued: boolean
  onFlip: () => void
  onToggleHint: () => void
  onQuickEdit: () => void
}

const STATUS_BADGE: Record<FlashcardStudyCard['progress']['status'], string> = {
  NEW: 'Thẻ mới',
  LEARNING: 'Đang học',
  MASTERED: 'Đã thuộc',
}

export function FlashcardFlipCard({
  card,
  showDeckTitle = false,
  isFlipped,
  hintVisible,
  isRequeued,
  onFlip,
  onToggleHint,
  onQuickEdit,
}: FlashcardFlipCardProps) {
  const hasHint = Boolean(card.hint && card.hint.trim().length > 0)

  return (
    <Card className="border-border bg-card shadow-xs transition-all duration-200">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={isFlipped ? 'default' : 'secondary'}>
            {isFlipped ? 'Mặt sau · Đáp án' : 'Mặt trước'}
          </Badge>
          <Badge variant="outline" className="text-xs">
            {STATUS_BADGE[card.progress.status]}
          </Badge>
          {isRequeued ? (
            <Badge variant="outline" className="border-warning/50 text-warning text-xs">
              Ôn lại trong phiên
            </Badge>
          ) : null}
          {showDeckTitle ? (
            <Badge variant="outline" className="max-w-52 truncate text-xs font-normal">
              {card.deckTitle}
            </Badge>
          ) : null}
        </div>

        <Button
          type="button"
          variant="ghost"
          size="xs"
          onClick={onQuickEdit}
          aria-label="Sửa nhanh thẻ này"
        >
          <PencilIcon data-icon="inline-start" aria-hidden="true" />
          Sửa nhanh
        </Button>
      </CardHeader>

      <CardContent className="flex min-h-64 flex-col justify-center gap-5 py-6">
        {!isFlipped ? (
          <div className="flex flex-col items-center gap-5 text-center">
            <div className="w-full max-w-2xl text-left sm:text-center">
              <MarkdownContent content={card.front} className="text-base lg:text-lg" />
            </div>

            {card.frontImageUrl ? (
              <div className="w-full max-w-md">
                <ZoomableImage
                  src={card.frontImageUrl}
                  alt="Hình ảnh mặt trước thẻ Flashcard"
                  size="compact"
                />
              </div>
            ) : null}

            {hasHint && hintVisible && card.hint ? (
              <div className="border-warning/40 bg-warning/10 w-full max-w-xl rounded-xl border p-3.5 text-left">
                <div className="text-warning mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase">
                  <LightbulbIcon className="size-3.5" aria-hidden="true" />
                  <span>Gợi ý</span>
                </div>
                <MarkdownContent content={card.hint} compact />
              </div>
            ) : null}
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            <div className="border-border bg-muted/30 flex flex-col gap-2 rounded-xl border p-3.5">
              <span className="text-muted-foreground text-[11px] font-medium uppercase">
                Mặt trước
              </span>
              <MarkdownContent content={card.front} compact />
            </div>

            <Separator />

            <div className="flex flex-col gap-4">
              <MarkdownContent content={card.back} className="text-base lg:text-[17px]" />
              {card.backImageUrl ? (
                <div className="w-full max-w-md">
                  <ZoomableImage
                    src={card.backImageUrl}
                    alt="Hình ảnh mặt sau thẻ Flashcard"
                    size="default"
                  />
                </div>
              ) : null}
            </div>
          </div>
        )}
      </CardContent>

      <CardFooter className="border-border flex flex-wrap items-center justify-between gap-2 border-t pt-4">
        <div>
          {!isFlipped && hasHint ? (
            <Button type="button" variant="outline" size="sm" onClick={onToggleHint}>
              <LightbulbIcon data-icon="inline-start" aria-hidden="true" />
              {hintVisible ? 'Ẩn gợi ý (H)' : 'Xem gợi ý (H)'}
            </Button>
          ) : null}
        </div>

        <Button
          type="button"
          variant={isFlipped ? 'outline' : 'default'}
          onClick={onFlip}
          aria-label={isFlipped ? 'Lật lại mặt trước' : 'Lật xem mặt sau'}
        >
          <RotateCwIcon data-icon="inline-start" aria-hidden="true" />
          {isFlipped ? 'Xem lại mặt trước (Space)' : 'Lật xem đáp án (Space)'}
        </Button>
      </CardFooter>
    </Card>
  )
}
