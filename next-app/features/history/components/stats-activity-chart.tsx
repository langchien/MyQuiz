'use client'

import { ActivityIcon } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, XAxis } from 'recharts'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart'
import type { DailyActivityPoint } from '../schemas'

export interface StatsActivityChartProps {
  points: readonly DailyActivityPoint[]
}

const activityChartConfig = {
  correctWithoutHintCount: {
    label: 'Đúng hoàn toàn',
    color: 'var(--success)',
  },
  correctWithHintCount: {
    label: 'Nhờ gợi ý',
    color: 'var(--warning)',
  },
  wrongCount: {
    label: 'Sai',
    color: 'var(--destructive)',
  },
} satisfies ChartConfig

export function StatsActivityChart({ points }: StatsActivityChartProps) {
  if (points.length === 0) return null

  const totalWindowQuestions = points.reduce((sum, point) => sum + point.totalQuestions, 0)
  const activeDaysInWindow = points.filter((point) => point.attemptCount > 0).length
  const chartData = points.map((point) => ({ ...point }))

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <ActivityIcon className="text-muted-foreground size-4" aria-hidden="true" />
          <span>Nhịp luyện tập {points.length} ngày gần nhất</span>
        </CardTitle>
        <CardDescription className="tabular-nums">
          {activeDaysInWindow}/{points.length} ngày có luyện tập · {totalWindowQuestions} lượt trả
          lời. Di chuột vào từng cột để xem chi tiết.
        </CardDescription>
      </CardHeader>

      <CardContent>
        <ChartContainer
          config={activityChartConfig}
          className="h-56 w-full"
          aria-label={`Biểu đồ nhịp luyện tập ${points.length} ngày gần nhất với tổng cộng ${totalWindowQuestions} câu đã luyện trong ${activeDaysInWindow} ngày`}
        >
          <BarChart accessibilityLayer data={chartData} margin={{ top: 8, right: 4, left: 4 }}>
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="label"
              tickLine={false}
              tickMargin={8}
              axisLine={false}
              interval={points.length <= 7 ? 0 : 'preserveStartEnd'}
            />
            <ChartTooltip
              content={
                <ChartTooltipContent
                  labelFormatter={(label, payload) => {
                    const row = payload?.[0]?.payload as DailyActivityPoint | undefined
                    if (!row) return `Ngày ${String(label ?? '')}`
                    return `Ngày ${row.label} · ${row.attemptCount} phiên (${row.totalQuestions} câu)`
                  }}
                />
              }
            />
            <ChartLegend content={<ChartLegendContent />} />
            <Bar
              dataKey="correctWithoutHintCount"
              stackId="activity"
              fill="var(--color-correctWithoutHintCount)"
              radius={[0, 0, 4, 4]}
            />
            <Bar
              dataKey="correctWithHintCount"
              stackId="activity"
              fill="var(--color-correctWithHintCount)"
              radius={[0, 0, 0, 0]}
            />
            <Bar
              dataKey="wrongCount"
              stackId="activity"
              fill="var(--color-wrongCount)"
              radius={[4, 4, 0, 0]}
            />
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  )
}
