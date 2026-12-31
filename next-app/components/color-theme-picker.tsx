'use client'

import * as React from 'react'
import { CheckIcon, PaletteIcon, RotateCcwIcon } from 'lucide-react'
import { useColorTheme } from '@/components/color-theme-provider'
import { Button } from '@/components/ui/button'
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from '@/components/ui/popover'
import { Separator } from '@/components/ui/separator'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import {
  COLOR_THEME_OPTIONS,
  DEFAULT_COLOR_THEME,
  getColorThemeOption,
  isColorThemeId,
} from '@/lib/color-theme'
import { cn } from '@/lib/utils'

export function ColorThemePicker() {
  const { colorTheme, setColorTheme, resetColorTheme } = useColorTheme()
  const [open, setOpen] = React.useState(false)
  const activeOption = getColorThemeOption(colorTheme)
  const isDefault = colorTheme === DEFAULT_COLOR_THEME

  const handleThemeChange = (values: string[]) => {
    const next = values[0]
    if (next && isColorThemeId(next)) {
      setColorTheme(next)
    }
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Tooltip>
        <TooltipTrigger
          render={
            <PopoverTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Đổi bảng màu giao diện (hiện tại: ${activeOption.label})`}
                  className="relative"
                />
              }
            />
          }
        >
          <PaletteIcon aria-hidden="true" />
          <span
            className="bg-brand ring-background absolute right-1.5 bottom-1.5 size-2 rounded-full ring-2"
            aria-hidden="true"
          />
        </TooltipTrigger>
        <TooltipContent>Bảng màu: {activeOption.label}</TooltipContent>
      </Tooltip>

      <PopoverContent align="end" sideOffset={6} className="w-76 gap-3 p-3.5">
        <PopoverHeader className="gap-0.5">
          <PopoverTitle className="text-sm font-semibold">Bảng màu giao diện</PopoverTitle>
          <PopoverDescription className="text-xs">
            10 bộ màu OKLCH chính thức từ shadcn/ui
          </PopoverDescription>
        </PopoverHeader>

        <ToggleGroup
          value={[colorTheme]}
          onValueChange={handleThemeChange}
          variant="outline"
          size="sm"
          spacing={2}
          aria-label="Chọn bảng màu chủ đạo"
          className="grid w-full grid-cols-2 gap-1.5"
        >
          {COLOR_THEME_OPTIONS.map((option) => {
            const isActive = option.id === colorTheme
            return (
              <ToggleGroupItem
                key={option.id}
                value={option.id}
                title={option.description}
                className={cn(
                  'h-8 w-full justify-between gap-1.5 rounded-xl px-2.5 text-xs font-medium',
                  isActive
                    ? 'border-brand-border bg-brand-soft text-brand hover:bg-brand-soft/80 aria-pressed:bg-brand-soft'
                    : 'hover:border-brand-border/70',
                )}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    className="ring-foreground/15 size-3 shrink-0 rounded-full ring-1"
                    style={{ backgroundColor: option.swatch }}
                    aria-hidden="true"
                  />
                  <span className="truncate">{option.label}</span>
                </span>
                {isActive ? (
                  <CheckIcon className="text-brand shrink-0" data-icon="inline-end" aria-hidden="true" />
                ) : null}
              </ToggleGroupItem>
            )
          })}
        </ToggleGroup>

        <Separator />

        <div className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground truncate text-xs">{activeOption.description}</span>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            disabled={isDefault}
            onClick={resetColorTheme}
            className="shrink-0"
          >
            <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
            Mặc định
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
