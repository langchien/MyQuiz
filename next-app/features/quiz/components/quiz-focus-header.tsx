'use client'

import {
  ArrowLeftIcon,
  KeyboardIcon,
  RotateCcwIcon,
  Settings2Icon,
  ShuffleIcon,
  SlidersHorizontalIcon,
} from 'lucide-react'
import Link from 'next/link'
import { ThemeToggle } from '@/components/theme-toggle'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Kbd, KbdGroup } from '@/components/ui/kbd'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { DEFAULT_BACK_LABEL, type PracticePhase, type QuizSessionMode } from '../schemas'

export interface QuizFocusHeaderProps {
  title: string
  folderName: string | null
  backHref: string
  backLabel?: string
  phase: PracticePhase
  sessionMode?: QuizSessionMode
  shuffleQuestions?: boolean
  onMenuOpenChange?: (open: boolean) => void
  onRequestExit?: () => void
  onRequestToggleShuffle?: () => void
  onRequestRestart?: () => void
  onRequestRestartFull?: () => void
  onRequestReturnToSetup?: () => void
}

function getSessionModeLabel(mode: QuizSessionMode | undefined): string | null {
  if (mode === 'wrong_only') return 'Làm lại câu sai'
  if (mode === 'wrong_and_hint') return 'Làm lại sai + gợi ý'
  return null
}

export function QuizFocusHeader({
  title,
  folderName,
  backHref,
  backLabel = DEFAULT_BACK_LABEL,
  phase,
  sessionMode,
  shuffleQuestions = false,
  onMenuOpenChange,
  onRequestExit,
  onRequestToggleShuffle,
  onRequestRestart,
  onRequestRestartFull,
  onRequestReturnToSetup,
}: QuizFocusHeaderProps) {
  const isInProgress = phase === 'in_progress'
  const isSubsetSession = isInProgress && Boolean(sessionMode && sessionMode !== 'full')
  const modeLabel = isSubsetSession ? getSessionModeLabel(sessionMode) : null

  return (
    <header className="border-border bg-background/95 sticky top-0 z-20 border-b backdrop-blur-xs">
      <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          {isInProgress && onRequestExit ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label={backLabel}
              onClick={onRequestExit}
              className="shrink-0"
            >
              <ArrowLeftIcon data-icon="inline-start" />
              <span className="hidden sm:inline">{backLabel}</span>
            </Button>
          ) : (
            <Button
              variant="ghost"
              size="sm"
              aria-label={backLabel}
              render={<Link href={backHref} />}
              nativeButton={false}
              className="shrink-0"
            >
              <ArrowLeftIcon data-icon="inline-start" />
              <span className="hidden sm:inline">{backLabel}</span>
            </Button>
          )}

          <h1 className="font-heading min-w-0 truncate text-sm font-semibold sm:text-base">
            {title}
          </h1>

          {modeLabel ? (
            <Badge variant="outline" className="hidden shrink-0 sm:inline-flex">
              {modeLabel}
            </Badge>
          ) : null}

          {folderName ? (
            <Badge variant="secondary" className="hidden max-w-44 truncate sm:inline-flex">
              {folderName}
            </Badge>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {isInProgress ? (
            <>
              <DropdownMenu onOpenChange={onMenuOpenChange}>
                <DropdownMenuTrigger
                  render={
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      aria-label="Tùy chọn phiên làm bài"
                    />
                  }
                >
                  <SlidersHorizontalIcon data-icon="inline-start" />
                  <span className="hidden sm:inline">Tùy chọn</span>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-72">
                  <DropdownMenuGroup>
                    <DropdownMenuLabel>Tùy chọn phiên làm bài</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={onRequestToggleShuffle}>
                      <ShuffleIcon />
                      <div className="flex min-w-0 flex-1 flex-col">
                        <span>Đảo thứ tự câu hỏi</span>
                        <span className="text-muted-foreground text-xs">
                          {shuffleQuestions ? 'Đang bật' : 'Đang tắt'} · Bắt đầu lại phiên
                        </span>
                      </div>
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={onRequestRestart}>
                      <RotateCcwIcon />
                      <span>Làm lại phiên mới</span>
                    </DropdownMenuItem>
                    {isSubsetSession && onRequestRestartFull ? (
                      <DropdownMenuItem onClick={onRequestRestartFull}>
                        <RotateCcwIcon />
                        <span>Làm lại toàn bộ bộ đề</span>
                      </DropdownMenuItem>
                    ) : null}
                  </DropdownMenuGroup>
                  <DropdownMenuSeparator />
                  <DropdownMenuGroup>
                    <DropdownMenuItem onClick={onRequestReturnToSetup}>
                      <Settings2Icon />
                      <span>Về màn hình thiết lập</span>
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
                      aria-label="Phím tắt làm bài"
                    />
                  }
                >
                  <KeyboardIcon />
                </TooltipTrigger>
                <TooltipContent side="bottom" align="end" className="max-w-xs">
                  <div className="flex flex-col gap-1.5">
                    <p className="font-medium">Phím tắt tự học</p>
                    <div className="flex flex-col gap-1 text-[11px] opacity-90">
                      <span className="flex items-center gap-1.5">
                        <KbdGroup>
                          <Kbd>1–8</Kbd>
                          <Kbd>A–G</Kbd>
                        </KbdGroup>
                        <span>Chọn phương án</span>
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Kbd>H</Kbd>
                        <span>Mở / đóng gợi ý</span>
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Kbd>E</Kbd>
                        <span>Sửa nhanh câu hiện tại (≤ 4 PA hoặc đã trả lời)</span>
                      </span>
                      <span className="flex items-center gap-1.5">
                        <KbdGroup>
                          <Kbd>Enter</Kbd>
                          <Kbd>→</Kbd>
                        </KbdGroup>
                        <span>Câu tiếp theo</span>
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Kbd>←</Kbd>
                        <span>Quay lại câu trước</span>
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
