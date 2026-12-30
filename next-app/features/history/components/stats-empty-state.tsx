'use client'

import Link from 'next/link'
import { BarChart3Icon, CalendarIcon, FileUpIcon, FolderTreeIcon, ShuffleIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import type { StatsTimeRange } from '../schemas'

export interface StatsEmptyStateProps {
  variant: 'no_history_ever' | 'empty_in_range'
  range: StatsTimeRange
  onShowAllTime?: () => void
}

function getRangeText(range: StatsTimeRange): string {
  if (range === '7d') return '7 ngày gần nhất'
  if (range === '30d') return '30 ngày gần nhất'
  return 'giai đoạn đã chọn'
}

export function StatsEmptyState({ variant, range, onShowAllTime }: StatsEmptyStateProps) {
  if (variant === 'empty_in_range') {
    return (
      <Empty className="border-border bg-card/50 border border-dashed p-10">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <CalendarIcon />
          </EmptyMedia>
          <EmptyTitle>Chưa có phiên làm bài nào trong {getRangeText(range)}</EmptyTitle>
          <EmptyDescription>
            Lịch sử cũ hơn của bạn vẫn được lưu nguyên vẹn. Hãy chuyển về Toàn thời gian hoặc bắt
            đầu một phiên luyện tập mới.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {onShowAllTime ? (
              <Button type="button" onClick={onShowAllTime}>
                Xem toàn thời gian
              </Button>
            ) : null}
            <Button
              variant="outline"
              render={<Link href="/practice/custom" />}
              nativeButton={false}
            >
              <ShuffleIcon data-icon="inline-start" aria-hidden="true" />
              Làm bài tổng hợp
            </Button>
          </div>
        </EmptyContent>
      </Empty>
    )
  }

  return (
    <Empty className="border-border bg-card/50 border border-dashed p-10">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <BarChart3Icon />
        </EmptyMedia>
        <EmptyTitle>Chưa có dữ liệu lịch sử học tập</EmptyTitle>
        <EmptyDescription>
          Mỗi khi bạn hoàn thành một phiên làm bài, hệ thống sẽ tự động ghi nhận kết quả (đúng hoàn
          toàn, đúng nhờ gợi ý, làm sai) để tổng hợp thống kê và chỉ ra điểm yếu cần ôn.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button render={<Link href="/" />} nativeButton={false}>
            <FolderTreeIcon data-icon="inline-start" aria-hidden="true" />
            Mở Kho đề
          </Button>
          <Button
            variant="secondary"
            render={<Link href="/practice/custom" />}
            nativeButton={false}
          >
            <ShuffleIcon data-icon="inline-start" aria-hidden="true" />
            Làm bài tổng hợp
          </Button>
          <Button variant="outline" render={<Link href="/import" />} nativeButton={false}>
            <FileUpIcon data-icon="inline-start" aria-hidden="true" />
            Import JSON
          </Button>
        </div>
      </EmptyContent>
    </Empty>
  )
}
