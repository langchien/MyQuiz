'use client'

import Link from 'next/link'
import { LightbulbIcon, ListIcon, PencilIcon, RotateCwIcon } from 'lucide-react'
import { MarkdownContent } from '@/components/markdown-content'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardAction,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Collapsible, CollapsibleContent } from '@/components/ui/collapsible'
import { Item, ItemContent, ItemGroup, ItemMedia, ItemTitle } from '@/components/ui/item'
import { Kbd } from '@/components/ui/kbd'
import { Separator } from '@/components/ui/separator'
import { Toggle } from '@/components/ui/toggle'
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
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={isFlipped ? 'brand' : 'secondary'}>
            {isFlipped ? 'Mặt sau · Đáp án' : 'Mặt trước'}
          </Badge>
          <Badge variant={getFlashcardStatusBadgeVariant(card.progress.status)}>
            {STATUS_BADGE[card.progress.status]}
          </Badge>
          {isRequeued ? <Badge variant="warning">Ôn lại trong phiên</Badge> : null}
          {isQuizCard ? (
            <Badge variant="info" className="font-normal">
              Từ Trắc nghiệm
            </Badge>
          ) : null}
          {showDeckTitle ? (
            <Badge variant="outline" className="max-w-52 truncate font-normal">
              {card.deckTitle}
            </Badge>
          ) : null}
        </div>

        <CardAction>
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
        </CardAction>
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

            {hasChoices ? (
              <Collapsible open={choicesVisible} className="w-full max-w-xl">
                <CollapsibleContent>
                  <Card size="sm" className="bg-muted/30 text-left">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-muted-foreground flex items-center gap-1.5 text-xs font-semibold uppercase">
                        <ListIcon className="size-3.5" aria-hidden="true" />
                        <span>Các phương án lựa chọn</span>
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ItemGroup className="gap-1.5">
                        {choiceOptions.map((choiceText, idx) => (
                          <Item
                            key={`${idx}-${choiceText.slice(0, 24)}`}
                            variant="outline"
                            size="xs"
                            className="bg-card items-start"
                          >
                            <ItemMedia>
                              <Badge variant="outline" className="mt-0.5 font-mono text-[11px]">
                                {CHOICE_LABELS[idx] ?? String(idx + 1)}
                              </Badge>
                            </ItemMedia>
                            <ItemContent>
                              <MarkdownContent content={choiceText} compact />
                            </ItemContent>
                          </Item>
                        ))}
                      </ItemGroup>
                    </CardContent>
                  </Card>
                </CollapsibleContent>
              </Collapsible>
            ) : null}

            {hasHint && card.hint ? (
              <Collapsible open={hintVisible} className="w-full max-w-xl">
                <CollapsibleContent>
                  <Alert variant="warning" className="text-left">
                    <LightbulbIcon aria-hidden="true" />
                    <AlertTitle className="text-xs font-semibold uppercase">Gợi ý</AlertTitle>
                    <AlertDescription>
                      <MarkdownContent content={card.hint} compact />
                    </AlertDescription>
                  </Alert>
                </CollapsibleContent>
              </Collapsible>
            ) : null}
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            <Item variant="muted" size="sm" className="border-border items-start border">
              <ItemContent>
                <ItemTitle className="text-muted-foreground text-[11px] uppercase">
                  Mặt trước
                </ItemTitle>
                <MarkdownContent content={card.front} compact />
              </ItemContent>
            </Item>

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
            <Toggle
              variant="outline"
              size="sm"
              pressed={hintVisible}
              onPressedChange={onToggleHint}
              aria-label={hintVisible ? 'Ẩn gợi ý (H)' : 'Xem gợi ý (H)'}
            >
              <LightbulbIcon data-icon="inline-start" aria-hidden="true" />
              <span>{hintVisible ? 'Ẩn gợi ý' : 'Xem gợi ý'}</span>
              <Kbd className="ml-1">H</Kbd>
            </Toggle>
          ) : null}
          {!isFlipped && hasChoices ? (
            <Toggle
              variant="outline"
              size="sm"
              pressed={choicesVisible}
              onPressedChange={onToggleChoices}
              aria-label={choicesVisible ? 'Ẩn các phương án (C)' : 'Xem các phương án (C)'}
            >
              <ListIcon data-icon="inline-start" aria-hidden="true" />
              <span>{choicesVisible ? 'Ẩn các phương án' : 'Xem các phương án'}</span>
              <Kbd className="ml-1">C</Kbd>
            </Toggle>
          ) : null}
        </div>

        <Button
          type="button"
          variant={isFlipped ? 'outline' : 'default'}
          onClick={onFlip}
          aria-label={isFlipped ? 'Lật lại mặt trước' : 'Lật xem mặt sau'}
        >
          <RotateCwIcon data-icon="inline-start" aria-hidden="true" />
          <span>{isFlipped ? 'Xem lại mặt trước' : 'Lật xem đáp án'}</span>
          <Kbd
            className={
              isFlipped ? 'ml-1' : 'bg-primary-foreground/15 text-primary-foreground ml-1'
            }
          >
            Space
          </Kbd>
        </Button>
      </CardFooter>
    </Card>
  )
}
