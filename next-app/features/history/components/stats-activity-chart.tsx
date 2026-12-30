'use client'

import { ActivityIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import type { DailyActivityPoint } from '../schemas'

export interface StatsActivityChartProps {
  points: readonly DailyActivityPoint[]
}

export function StatsActivityChart({ points }: StatsActivityChartProps) {
  if (points.length === 0) return null

  const maxQuestions = points.reduce((max, point) => Math.max(max, point.totalQuestions), 0)
  const totalWindowQuestions = points.reduce((sum, point) => sum + point.totalQuestions, 0)
  const activeDaysInWindow = points.filter((point) => point.attemptCount > 0).length

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-col gap-1">
            <CardTitle className="flex items-center gap-2 text-base">
              <ActivityIcon className="text-muted-foreground size-4" aria-hidden="true" />
              <span>Nhịp luyện tập {points.length} ngày gần nhất</span>
            </CardTitle>
            <CardDescription className="tabular-nums">
              {activeDaysInWindow}/{points.length} ngày có luyện tập · {totalWindowQuestions} lượt
              trả lời. Di chuột vào từng cột để xem chi tiết.
            </CardDescription>
          </div>
          <div className="text-muted-foreground flex flex-wrap items-center gap-3 text-xs">
            <span className="inline-flex items-center gap-1.5">
              <span className="bg-success size-2.5 rounded-xs" aria-hidden="true" />
              Đúng hoàn toàn
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="quiz-progress-hint size-2.5 rounded-xs" aria-hidden="true" />
              Nhờ gợi ý
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="bg-destructive size-2.5 rounded-xs" aria-hidden="true" />
              Sai
            </span>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        <div
          role="img"
          aria-label={`Biểu đồ nhịp luyện tập ${points.length} ngày gần nhất với tổng cộng ${totalWindowQuestions} câu đã luyện trong ${activeDaysInWindow} ngày`}
          className="flex h-36 items-end gap-1.5 pt-2 sm:gap-2"
        >
          {points.map((point, index) => {
            const barHeightPercent =
              maxQuestions > 0 && point.totalQuestions > 0
                ? Math.max(10, Math.round((point.totalQuestions / maxQuestions) * 100))
                : 0
            const correctPct =
              point.totalQuestions > 0
                ? (point.correctWithoutHintCount / point.totalQuestions) * 100
                : 0
            const hintPct =
              point.totalQuestions > 0
                ? (point.correctWithHintCount / point.totalQuestions) * 100
                : 0
            const wrongPct =
              point.totalQuestions > 0 ? (point.wrongCount / point.totalQuestions) * 100 : 0
            const showLabel =
              points.length <= 7 || index === 0 || index === points.length - 1 || index % 2 === 1

            return (
              <div
                key={point.dateKey}
                className="flex h-full min-w-0 flex-1 flex-col items-center gap-1.5"
              >
                <Tooltip>
                  <TooltipTrigger
                    type="button"
                    aria-label={`${point.label}: ${point.attemptCount} phiên, ${point.totalQuestions} câu (${point.correctWithoutHintCount} đúng, ${point.correctWithHintCount} gợi ý, ${point.wrongCount} sai)`}
                    className="hover:bg-accent/50 focus-visible:ring-ring flex h-full w-full flex-col justify-end rounded-lg px-0.5 pt-1 transition-colors outline-none focus-visible:ring-2"
                  >
                    {barHeightPercent > 0 ? (
                      <div
                        className="flex w-full flex-col-reverse overflow-hidden rounded-md"
                        style={{ height: `${barHeightPercent}%` }}
                      >
                        {point.correctWithoutHintCount > 0 ? (
                          <div className="bg-success w-full" style={{ height: `${correctPct}%` }} />
                        ) : null}
                        {point.correctWithHintCount > 0 ? (
                          <div
                            className="quiz-progress-hint w-full"
                            style={{ height: `${hintPct}%` }}
                          />
                        ) : null}
                        {point.wrongCount > 0 ? (
                          <div
                            className="bg-destructive w-full"
                            style={{ height: `${wrongPct}%` }}
                          />
                        ) : null}
                      </div>
                    ) : (
                      <div className="bg-muted h-1.5 w-full rounded-full" />
                    )}
                  </TooltipTrigger>
                  <TooltipContent side="top" className="flex flex-col items-start gap-1 py-2">
                    <div className="flex items-center gap-2 font-medium tabular-nums">
                      <span>Ngày {point.label}</span>
                      <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                        {point.attemptCount} phiên
                      </Badge>
                    </div>
                    {point.totalQuestions > 0 ? (
                      <div className="flex flex-col gap-0.5 text-[11px] tabular-nums opacity-90">
                        <span>Tổng: {point.totalQuestions} câu</span>
                        <span>
                          Đúng: {point.correctWithoutHintCount} · Gợi ý:{' '}
                          {point.correctWithHintCount} · Sai: {point.wrongCount}
                        </span>
                      </div>
                    ) : (
                      <span className="text-[11px] opacity-80">Chưa có phiên hoàn thành</span>
                    )}
                  </TooltipContent>
                </Tooltip>

                <span className="text-muted-foreground h-4 text-[10px] tabular-nums">
                  {showLabel ? point.label : ''}
                </span>
              </div>
            )
          })}
        </div>
      </CardContent>
    </Card>
  )
}
