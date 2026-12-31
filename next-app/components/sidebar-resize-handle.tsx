'use client'

import * as React from 'react'
import { useSidebar } from '@/components/ui/sidebar'
import {
  SIDEBAR_WIDTH_DEFAULT,
  SIDEBAR_WIDTH_MAX,
  SIDEBAR_WIDTH_MIN,
  SIDEBAR_WIDTH_STEP,
  clampSidebarWidth,
} from '@/lib/sidebar-layout'
import { cn } from '@/lib/utils'

export interface SidebarResizeHandleProps {
  width: number
  onWidthChange: (nextWidth: number) => void
  onWidthCommit: (finalWidth: number) => void
  onResizingChange: (isResizing: boolean) => void
}

/**
 * Thanh kéo dọc ở mép phải Sidebar (desktop, khi đang mở).
 * Hỗ trợ kéo chuột (240px–420px), phím mũi tên và double-click để reset về 19rem (304px).
 */
export function SidebarResizeHandle({
  width,
  onWidthChange,
  onWidthCommit,
  onResizingChange,
}: SidebarResizeHandleProps) {
  const { isMobile, state } = useSidebar()
  const [isDragging, setIsDragging] = React.useState(false)
  const dragStateRef = React.useRef<{ startX: number; startWidth: number; latestWidth: number } | null>(
    null,
  )

  if (isMobile || state !== 'expanded') {
    return null
  }

  const finishDrag = (element: HTMLDivElement | null, pointerId: number | null) => {
    const active = dragStateRef.current
    if (!active) return
    dragStateRef.current = null
    setIsDragging(false)
    onResizingChange(false)
    if (element && pointerId !== null) {
      try {
        if (element.hasPointerCapture(pointerId)) {
          element.releasePointerCapture(pointerId)
        }
      } catch {
        // Bỏ qua nếu pointer capture đã bị hủy bởi trình duyệt
      }
    }
    onWidthCommit(active.latestWidth)
  }

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    dragStateRef.current = {
      startX: event.clientX,
      startWidth: width,
      latestWidth: width,
    }
    setIsDragging(true)
    onResizingChange(true)
  }

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const active = dragStateRef.current
    if (!active) return
    const deltaX = event.clientX - active.startX
    const nextWidth = clampSidebarWidth(active.startWidth + deltaX)
    if (nextWidth !== active.latestWidth) {
      active.latestWidth = nextWidth
      onWidthChange(nextWidth)
    }
  }

  const handlePointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    finishDrag(event.currentTarget, event.pointerId)
  }

  const handlePointerCancel = (event: React.PointerEvent<HTMLDivElement>) => {
    finishDrag(event.currentTarget, event.pointerId)
  }

  const handleDoubleClick = () => {
    onWidthChange(SIDEBAR_WIDTH_DEFAULT)
    onWidthCommit(SIDEBAR_WIDTH_DEFAULT)
  }

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    let nextWidth: number | null = null
    if (event.key === 'ArrowLeft') {
      nextWidth = clampSidebarWidth(width - SIDEBAR_WIDTH_STEP)
    } else if (event.key === 'ArrowRight') {
      nextWidth = clampSidebarWidth(width + SIDEBAR_WIDTH_STEP)
    } else if (event.key === 'Home') {
      nextWidth = SIDEBAR_WIDTH_MIN
    } else if (event.key === 'End') {
      nextWidth = SIDEBAR_WIDTH_MAX
    }

    if (nextWidth !== null) {
      event.preventDefault()
      onWidthChange(nextWidth)
      onWidthCommit(nextWidth)
    }
  }

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Kéo để thay đổi độ rộng thanh điều hướng"
      aria-valuemin={SIDEBAR_WIDTH_MIN}
      aria-valuemax={SIDEBAR_WIDTH_MAX}
      aria-valuenow={width}
      title="Kéo để thay đổi độ rộng • Double-click để đặt lại mặc định"
      tabIndex={0}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onDoubleClick={handleDoubleClick}
      onKeyDown={handleKeyDown}
      className={cn(
        'group/resize-handle focus-visible:ring-sidebar-ring absolute inset-y-0 -right-1.5 z-30 hidden w-3 cursor-col-resize touch-none items-center justify-center outline-none select-none focus-visible:ring-2 md:flex',
      )}
    >
      <div
        className={cn(
          'bg-sidebar-border/0 h-full w-0.5 transition-colors duration-150',
          'group-hover/resize-handle:bg-sidebar-border group-focus-visible/resize-handle:bg-brand',
          isDragging && 'bg-brand',
        )}
      />
    </div>
  )
}
