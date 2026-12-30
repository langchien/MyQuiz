'use client'

import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowRightIcon, ClockIcon, LayersIcon, PlayIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import { Switch } from '@/components/ui/switch'
import { toast } from '@/components/ui/toast'
import { cn } from '@/lib/utils'
import { setQuizSetFlashcardEnabledAction } from '../actions'

export interface QuizSetFlashcardBarProps {
  quizSetId: string
  initialEnabled: boolean
  eligibleCardCount: number
  dueCount: number
}

export function QuizSetFlashcardBar({
  quizSetId,
  initialEnabled,
  eligibleCardCount,
  dueCount,
}: QuizSetFlashcardBarProps) {
  const router = useRouter()
  const switchId = React.useId()
  const [optimisticEnabled, setOptimisticEnabled] = React.useState<boolean | null>(null)
  const [prevInitialEnabled, setPrevInitialEnabled] = React.useState(initialEnabled)
  const [isPending, startTransition] = React.useTransition()

  if (initialEnabled !== prevInitialEnabled) {
    setPrevInitialEnabled(initialEnabled)
    setOptimisticEnabled(null)
  }

  const enabled = optimisticEnabled ?? initialEnabled

  const handleCheckedChange = (nextEnabled: boolean) => {
    setOptimisticEnabled(nextEnabled)
    startTransition(async () => {
      const result = await setQuizSetFlashcardEnabledAction({
        quizSetId,
        enabled: nextEnabled,
      })
      if (!result.ok) {
        setOptimisticEnabled(null)
        toast.add({
          type: 'error',
          title: 'Cập nhật chế độ Flashcard thất bại',
          description: result.error,
        })
        return
      }
      toast.add({
        type: 'success',
        title: nextEnabled
          ? 'Đã bật chế độ Flashcard cho bộ đề'
          : 'Đã tắt chế độ Flashcard cho bộ đề',
        description: nextEnabled
          ? 'Bộ đề này đã xuất hiện trong phân khu Flashcard và hàng đợi ôn SRS.'
          : 'Bộ đề đã ẩn khỏi phân khu Flashcard; tiến độ SRS đã ôn vẫn được giữ lại.',
      })
      router.refresh()
    })
  }

  return (
    <Card className={cn(enabled && 'border-brand-border bg-brand-soft/35 transition-colors')}>
      <CardContent className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <div
            className={cn(
              'mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl transition-colors',
              enabled ? 'bg-brand-soft text-brand' : 'bg-muted text-muted-foreground',
            )}
          >
            <LayersIcon className="size-4" aria-hidden="true" />
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <Field orientation="horizontal" className="w-fit items-center gap-2.5">
              <Switch
                id={switchId}
                checked={enabled}
                disabled={isPending}
                onCheckedChange={handleCheckedChange}
                aria-label="Học dạng Flashcard (SRS)"
              />
              <FieldLabel htmlFor={switchId} className="cursor-pointer text-sm font-medium">
                Học dạng Flashcard (SRS)
              </FieldLabel>
              {enabled ? (
                <Badge
                  variant={dueCount > 0 ? 'warning' : 'success'}
                  className="text-xs tabular-nums"
                >
                  {dueCount > 0 ? `${dueCount} đến hạn` : 'Đã xong hôm nay'}
                </Badge>
              ) : null}
            </Field>
            <FieldDescription className="text-xs">
              Dùng chung nội dung câu hỏi, đáp án, ảnh, Thư mục & Tag; lịch ôn SRS độc lập với Lịch
              sử và Kho câu sai.
            </FieldDescription>
          </div>
        </div>

        {enabled ? (
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {eligibleCardCount > 0 ? (
              <Button
                size="sm"
                variant={dueCount > 0 ? 'default' : 'secondary'}
                render={
                  <Link
                    href={
                      dueCount > 0
                        ? `/flashcards/quiz/${quizSetId}/study?mode=due`
                        : `/flashcards/quiz/${quizSetId}/study?mode=free`
                    }
                  />
                }
                nativeButton={false}
              >
                {dueCount > 0 ? (
                  <ClockIcon data-icon="inline-start" aria-hidden="true" />
                ) : (
                  <PlayIcon data-icon="inline-start" aria-hidden="true" />
                )}
                {dueCount > 0 ? `Học Flashcard (${dueCount})` : 'Ôn tự do Flashcard'}
              </Button>
            ) : null}
            <Button
              size="sm"
              variant="outline"
              render={<Link href={`/flashcards/quiz/${quizSetId}`} />}
              nativeButton={false}
            >
              Xem kho thẻ
              <ArrowRightIcon data-icon="inline-end" aria-hidden="true" />
            </Button>
          </div>
        ) : null}
      </CardContent>
    </Card>
  )
}
