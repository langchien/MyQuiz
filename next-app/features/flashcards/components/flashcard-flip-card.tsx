'use client'

import Link from 'next/link'
import { LightbulbIcon, ListIcon, PencilIcon, RotateCwIcon } from 'lucide-react'
import { MarkdownContent } from '@/components/markdown-content'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { ZoomableImage } from '@/components/zoomable-image'
import { getFlashcardStatusBadgeVariant } from '@/lib/semantic-badges'
import type { FlashcardStudyCard } from '../schemas'

export interface FlashcardFlipCardProps {
  card: FlashcardStudyCard
  showDeckTitle?: boolean
  isFlipped: boolean
  hintVisible: boolean
  choicesVisible: boolean
  isRequeued: boolean
  onFlip: () => void
  onToggleHint: () => void
  onToggleChoices: () => void
  onQuickEdit: () => void
}

const STATUS_BADGE: Record<FlashcardStudyCard['progress']['status'], string> = {
  NEW: 'Thẻ mới',
  LEARNING: 'Đang học',
  MASTERED: 'Đã thuộc',
}

const CHOICE_LABELS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'] as const

export function FlashcardFlipCard({
  card,
  showDeckTitle = false,
  isFlipped,
  hintVisible,
  choicesVisible,
  isRequeued,
  onFlip,
  onToggleHint,
  onToggleChoices,
  onQuickEdit,
}: FlashcardFlipCardProps) {
  const hasHint = Boolean(card.hint && card.hint.trim().length > 0)
  const choiceOptions = card.choiceOptions ?? []
  const hasChoices = choiceOptions.length > 0
  const isQuizCard = card.cardKind === 'quiz_question'

  return (
    <Card className="border-border bg-card shadow-xs transition-all duration-200">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={isFlipped ? 'brand' : 'secondary'}>
            {isFlipped ? 'Mặt sau · Đáp án' : 'Mặt trước'}
          </Badge>
          <Badge variant={getFlashcardStatusBadgeVariant(card.progress.status)} className="text-xs">
            {STATUS_BADGE[card.progress.status]}
          </Badge>
          {isRequeued ? (
            <Badge variant="warning" className="text-xs">
              Ôn lại trong phiên
            </Badge>
          ) : null}
          {isQuizCard ? (
            <Badge variant="info" className="text-xs font-normal">
              Từ Trắc nghiệm
            </Badge>
          ) : null}
          {showDeckTitle ? (
            <Badge variant="outline" className="max-w-52 truncate text-xs font-normal">
              {card.deckTitle}
            </Badge>
          ) : null}
        </div>

        {isQuizCard && card.editHref ? (
          <Button
            variant="ghost"
            size="xs"
            render={<Link href={card.editHref} />}
            nativeButton={false}
            aria-label="Sửa câu hỏi bên Trắc nghiệm"
          >
            <PencilIcon data-icon="inline-start" aria-hidden="true" />
            Sửa bên Trắc nghiệm
          </Button>
        ) : (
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
        )}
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

            {hasChoices && choicesVisible ? (
              <div className="border-border bg-muted/30 flex w-full max-w-xl flex-col gap-2 rounded-xl border p-3.5 text-left">
                <div className="text-muted-foreground flex items-center gap-1.5 text-xs font-semibold uppercase">
                  <ListIcon className="size-3.5" aria-hidden="true" />
                  <span>Các phương án lựa chọn</span>
                </div>
                <ul className="flex flex-col gap-1.5">
                  {choiceOptions.map((choiceText, idx) => (
                    <li
                      key={`${idx}-${choiceText.slice(0, 24)}`}
                      className="border-border bg-card flex items-start gap-2.5 rounded-lg border px-3 py-2 text-sm"
                    >
                      <Badge variant="outline" className="mt-0.5 shrink-0 font-mono text-[11px]">
                        {CHOICE_LABELS[idx] ?? String(idx + 1)}
                      </Badge>
                      <div className="min-w-0 flex-1">
                        <MarkdownContent content={choiceText} compact />
                      </div>
                    </li>
                  ))}
                </ul>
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
        <div className="flex flex-wrap items-center gap-2">
          {!isFlipped && hasHint ? (
            <Button type="button" variant="outline" size="sm" onClick={onToggleHint}>
              <LightbulbIcon data-icon="inline-start" aria-hidden="true" />
              {hintVisible ? 'Ẩn gợi ý (H)' : 'Xem gợi ý (H)'}
            </Button>
          ) : null}
          {!isFlipped && hasChoices ? (
            <Button type="button" variant="outline" size="sm" onClick={onToggleChoices}>
              <ListIcon data-icon="inline-start" aria-hidden="true" />
              {choicesVisible ? 'Ẩn các phương án (C)' : 'Xem các phương án (C)'}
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
