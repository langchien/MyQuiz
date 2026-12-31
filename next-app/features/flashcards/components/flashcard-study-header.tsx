'use client'

import Link from 'next/link'
import {
  ArrowLeftIcon,
  KeyboardIcon,
  RotateCcwIcon,
  ShuffleIcon,
  SlidersHorizontalIcon,
} from 'lucide-react'
import { ThemeToggle } from '@/components/theme-toggle'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Kbd, KbdGroup } from '@/components/ui/kbd'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import type { FlashcardStudyMode } from '../schemas'

export interface FlashcardStudyHeaderProps {
  title: string
  subtitle: string | null
  backHref: string
  backLabel: string
  mode: FlashcardStudyMode
  isFinished: boolean
  shuffleCards: boolean
  updateSrsEnabled: boolean
  onToggleShuffle: () => void
  onToggleUpdateSrs: () => void
  onRestart: () => void
}

export function FlashcardStudyHeader({
  title,
  subtitle,
  backHref,
  backLabel,
  mode,
  isFinished,
  shuffleCards,
  updateSrsEnabled,
  onToggleShuffle,
  onToggleUpdateSrs,
  onRestart,
}: FlashcardStudyHeaderProps) {
  return (
    <header className="border-border bg-background/95 sticky top-0 z-20 border-b backdrop-blur-xs">
      <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <Button
            variant="ghost"
            size="sm"
            aria-label={backLabel}
            render={<Link href={backHref} />}
            nativeButton={false}
            className="shrink-0"
          >
            <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
            <span className="hidden sm:inline">{backLabel}</span>
          </Button>

          <h1 className="font-heading min-w-0 truncate text-sm font-semibold sm:text-base">
            {title}
          </h1>

          <Badge variant="outline" className="hidden shrink-0 sm:inline-flex">
            {mode === 'due' ? 'Ôn thẻ đến hạn' : updateSrsEnabled ? 'Ôn tự do · Lưu SRS' : 'Ôn tự do'}
          </Badge>

          {subtitle ? (
            <Badge variant="secondary" className="hidden max-w-44 truncate md:inline-flex">
              {subtitle}
            </Badge>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {!isFinished ? (
            <>
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      aria-label="Tùy chọn phiên học Flashcard"
                    />
                  }
                >
                  <SlidersHorizontalIcon data-icon="inline-start" aria-hidden="true" />
                  <span className="hidden sm:inline">Tùy chọn</span>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-72">
                  <DropdownMenuGroup>
                    <DropdownMenuLabel>Tùy chọn phiên học</DropdownMenuLabel>
                    <DropdownMenuCheckboxItem
                      checked={shuffleCards}
                      onCheckedChange={onToggleShuffle}
                    >
                      <ShuffleIcon aria-hidden="true" />
                      <div className="flex min-w-0 flex-1 flex-col">
                        <span>Đảo thứ tự thẻ</span>
                        <span className="text-muted-foreground text-xs">
                          {shuffleCards ? 'Đang bật' : 'Đang tắt'} · Khởi động lại phiên
                        </span>
                      </div>
                    </DropdownMenuCheckboxItem>
                    {mode === 'free' ? (
                      <DropdownMenuCheckboxItem
                        checked={updateSrsEnabled}
                        onCheckedChange={onToggleUpdateSrs}
                      >
                        <SlidersHorizontalIcon aria-hidden="true" />
                        <div className="flex min-w-0 flex-1 flex-col">
                          <span>Cập nhật lịch SRS khi ôn tự do</span>
                          <span className="text-muted-foreground text-xs">
                            {updateSrsEnabled
                              ? 'Đang bật (ghi nhận vào lịch SRS)'
                              : 'Đang tắt (chỉ ôn thử)'}
                          </span>
                        </div>
                      </DropdownMenuCheckboxItem>
                    ) : null}
                  </DropdownMenuGroup>
                  <DropdownMenuSeparator />
                  <DropdownMenuGroup>
                    <DropdownMenuItem onClick={onRestart}>
                      <RotateCcwIcon aria-hidden="true" />
                      <span>Học lại phiên từ đầu</span>
                    </DropdownMenuItem>
                  </DropdownMenuGroup>
                </DropdownMenuContent>
              </DropdownMenu>

              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Phím tắt học Flashcard"
                    />
                  }
                >
                  <KeyboardIcon aria-hidden="true" />
                </TooltipTrigger>
                <TooltipContent side="bottom" align="end" className="max-w-xs">
                  <div className="flex flex-col gap-1.5">
                    <p className="font-medium">Phím tắt học Flashcard</p>
                    <div className="flex flex-col gap-1 text-[11px] opacity-90">
                      <span className="flex items-center gap-1.5">
                        <KbdGroup>
                          <Kbd>Space</Kbd>
                          <Kbd>Enter</Kbd>
                        </KbdGroup>
                        <span>Lật thẻ</span>
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Kbd>H</Kbd>
                        <span>Mở / ẩn gợi ý (khi có)</span>
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Kbd>C</Kbd>
                        <span>Xem / ẩn các phương án (khi có)</span>
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Kbd>1</Kbd>
                        <span>Chưa nhớ (lặp lại cuối phiên)</span>
                      </span>
                      <span className="flex items-center gap-1.5">
                        <KbdGroup>
                          <Kbd>2</Kbd>
                          <Kbd>3</Kbd>
                        </KbdGroup>
                        <span>Mơ hồ · Đã nhớ</span>
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Kbd>E</Kbd>
                        <span>Sửa nhanh thẻ độc lập</span>
                      </span>
                    </div>
                  </div>
                </TooltipContent>
              </Tooltip>
            </>
          ) : null}

          <ThemeToggle />
        </div>
      </div>
    </header>
  )
}
