'use client'

import Link from 'next/link'
import {
  AlertCircleIcon,
  BookOpenCheckIcon,
  CheckCircle2Icon,
  ShuffleIcon,
  SparklesIcon,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import type { MistakeStatus } from '../schemas'

export interface MistakesEmptyStateProps {
  status: MistakeStatus
  hasFiltersApplied: boolean
  resolvedCount: number
  onResetFilters: () => void
  onSwitchToResolved: () => void
}

export function MistakesEmptyState({
  status,
  hasFiltersApplied,
  resolvedCount,
  onResetFilters,
  onSwitchToResolved,
}: MistakesEmptyStateProps) {
  return (
    <Empty className="border-border bg-card/50 border border-dashed p-10">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          {hasFiltersApplied ? (
            <AlertCircleIcon />
          ) : status === 'ACTIVE' && resolvedCount > 0 ? (
            <CheckCircle2Icon className="text-success" />
          ) : status === 'ACTIVE' ? (
            <SparklesIcon />
          ) : (
            <BookOpenCheckIcon />
          )}
        </EmptyMedia>
        <EmptyTitle>
          {hasFiltersApplied
            ? 'Không có câu nào khớp bộ lọc hiện tại'
            : status === 'ACTIVE' && resolvedCount > 0
              ? 'Tuyệt vời! Bạn đã xử lý hết Kho câu sai'
              : status === 'ACTIVE'
                ? 'Kho câu sai đang trống'
                : 'Chưa có câu nào trong mục Đã thuộc'}
        </EmptyTitle>
        <EmptyDescription>
          {hasFiltersApplied
            ? 'Hãy thử mở rộng thư mục, bỏ bớt Tag hoặc xóa từ khóa tìm kiếm.'
            : status === 'ACTIVE' && resolvedCount > 0
              ? `Tất cả ${resolvedCount} câu từng sai đã được đánh dấu thuộc. Bạn có thể xem lại trong tab "Đã thuộc".`
              : status === 'ACTIVE'
                ? 'Khi bạn làm bài và trả lời sai bất kỳ câu nào, hệ thống sẽ tự động gom về đây để ôn lại.'
                : 'Các câu bạn làm đúng lại (không dùng gợi ý) hoặc bấm "Đánh dấu đã thuộc" sẽ hiển thị tại đây.'}
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        {hasFiltersApplied ? (
          <Button type="button" variant="outline" onClick={onResetFilters}>
            Xóa bộ lọc
          </Button>
        ) : status === 'ACTIVE' && resolvedCount > 0 ? (
          <Button type="button" variant="outline" onClick={onSwitchToResolved}>
            Xem tab Đã thuộc ({resolvedCount})
          </Button>
        ) : (
          <Button variant="outline" render={<Link href="/practice/custom" />} nativeButton={false}>
            <ShuffleIcon data-icon="inline-start" aria-hidden="true" />
            Đi tới Làm bài tổng hợp
          </Button>
        )}
      </EmptyContent>
    </Empty>
  )
}
