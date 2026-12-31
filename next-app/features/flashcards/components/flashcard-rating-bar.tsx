'use client'

import { CheckCircle2Icon, HelpCircleIcon, RotateCcwIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Kbd, KbdGroup } from '@/components/ui/kbd'
import type { FlashcardRating } from '../schemas'

export interface FlashcardRatingBarProps {
  intervalLabels: Record<FlashcardRating, string>
  updateSrsEnabled: boolean
  disabled?: boolean
  onRate: (rating: FlashcardRating) => void
}

export function FlashcardRatingBar({
  intervalLabels,
  updateSrsEnabled,
  disabled = false,
  onRate,
}: FlashcardRatingBarProps) {
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-muted-foreground flex flex-wrap items-center gap-1.5 text-xs font-medium">
          <span>Đánh giá mức độ ghi nhớ của bạn (hoặc bấm phím</span>
          <KbdGroup>
            <Kbd>1</Kbd>
            <Kbd>2</Kbd>
            <Kbd>3</Kbd>
          </KbdGroup>
          <span>)</span>
        </span>
        {!updateSrsEnabled ? (
          <Badge variant="outline" className="text-[11px]">
            Chế độ ôn thử · Không đổi lịch SRS
          </Badge>
        ) : null}
      </div>

      <div className="grid gap-2.5 sm:grid-cols-3">
        <Button
          type="button"
          variant="outline"
          disabled={disabled}
          onClick={() => onRate('AGAIN')}
          className="border-destructive/40 hover:bg-destructive/10 h-auto flex-col items-start gap-1 rounded-2xl p-3.5 text-left"
        >
          <div className="flex w-full items-center justify-between gap-2">
            <span className="text-destructive flex items-center gap-1.5 text-sm font-semibold">
              <RotateCcwIcon aria-hidden="true" />
              Chưa nhớ
            </span>
            <Kbd>1</Kbd>
          </div>
          <span className="text-muted-foreground text-xs">
            {updateSrsEnabled ? intervalLabels.AGAIN : 'Lặp lại cuối phiên'}
          </span>
        </Button>

        <Button
          type="button"
          variant="outline"
          disabled={disabled}
          onClick={() => onRate('HARD')}
          className="border-warning/40 hover:bg-warning/10 h-auto flex-col items-start gap-1 rounded-2xl p-3.5 text-left"
        >
          <div className="flex w-full items-center justify-between gap-2">
            <span className="text-warning flex items-center gap-1.5 text-sm font-semibold">
              <HelpCircleIcon aria-hidden="true" />
              Mơ hồ
            </span>
            <Kbd>2</Kbd>
          </div>
          <span className="text-muted-foreground text-xs">
            {updateSrsEnabled ? `Hẹn ôn sau ${intervalLabels.HARD}` : 'Qua thẻ tiếp theo'}
          </span>
        </Button>

        <Button
          type="button"
          variant="outline"
          disabled={disabled}
          onClick={() => onRate('GOOD')}
          className="border-success/40 hover:bg-success/10 h-auto flex-col items-start gap-1 rounded-2xl p-3.5 text-left"
        >
          <div className="flex w-full items-center justify-between gap-2">
            <span className="text-success flex items-center gap-1.5 text-sm font-semibold">
              <CheckCircle2Icon aria-hidden="true" />
              Đã nhớ
            </span>
            <Kbd>3</Kbd>
          </div>
          <span className="text-muted-foreground text-xs">
            {updateSrsEnabled ? `Hẹn ôn sau ${intervalLabels.GOOD}` : 'Qua thẻ tiếp theo'}
          </span>
        </Button>
      </div>
    </div>
  )
}
