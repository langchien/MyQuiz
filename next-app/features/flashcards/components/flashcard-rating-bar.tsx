'use client'

import { CheckCircle2Icon, HelpCircleIcon, RotateCcwIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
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
        <span className="text-muted-foreground text-xs font-medium">
          Đánh giá mức độ ghi nhớ của bạn (hoặc bấm phím <span className="font-mono">1 / 2 / 3</span>)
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
              <RotateCcwIcon className="size-4" aria-hidden="true" />
              Chưa nhớ
            </span>
            <kbd className="border-border bg-muted rounded px-1.5 py-0.5 font-mono text-[11px]">
              1
            </kbd>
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
              <HelpCircleIcon className="size-4" aria-hidden="true" />
              Mơ hồ
            </span>
            <kbd className="border-border bg-muted rounded px-1.5 py-0.5 font-mono text-[11px]">
              2
            </kbd>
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
              <CheckCircle2Icon className="size-4" aria-hidden="true" />
              Đã nhớ
            </span>
            <kbd className="border-border bg-muted rounded px-1.5 py-0.5 font-mono text-[11px]">
              3
            </kbd>
          </div>
          <span className="text-muted-foreground text-xs">
            {updateSrsEnabled ? `Hẹn ôn sau ${intervalLabels.GOOD}` : 'Qua thẻ tiếp theo'}
          </span>
        </Button>
      </div>
    </div>
  )
}
