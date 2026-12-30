'use client'

import * as React from 'react'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { cn } from '@/lib/utils'
import type { RestoreMode } from '../export-schemas'

export interface RestoreModeSelectorProps {
  mode: RestoreMode
  disabled: boolean
  onModeChange: (mode: RestoreMode) => void
}

export function RestoreModeSelector({ mode, disabled, onModeChange }: RestoreModeSelectorProps) {
  const mergeRadioId = React.useId()
  const replaceRadioId = React.useId()

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium">Chọn chế độ khôi phục</span>
        <Badge variant="outline" className="text-xs font-normal">
          Chạy nguyên tử (Atomic Transaction)
        </Badge>
      </div>

      <RadioGroup
        value={mode}
        onValueChange={(value) => {
          if (value === 'merge' || value === 'replace') {
            onModeChange(value)
          }
        }}
        disabled={disabled}
      >
        <Label
          htmlFor={mergeRadioId}
          className={cn(
            'border-border flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors',
            mode === 'merge' && 'border-primary bg-accent/40',
          )}
        >
          <RadioGroupItem id={mergeRadioId} value="merge" className="mt-0.5" />
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-medium">Gộp an toàn (Merge)</span>
              <Badge variant="secondary" className="text-xs">
                Khuyến nghị
              </Badge>
            </div>
            <span className="text-muted-foreground text-xs leading-relaxed font-normal">
              Giữ nguyên toàn bộ dữ liệu và lịch sử đang có; chỉ bổ sung thư mục, bộ đề, Tag và
              phiên lịch sử chưa tồn tại. Có thể chạy lặp lại an toàn mà không sinh bản sao lịch sử.
            </span>
          </div>
        </Label>

        <Label
          htmlFor={replaceRadioId}
          className={cn(
            'border-border flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors',
            mode === 'replace' && 'border-destructive/60 bg-destructive/5',
          )}
        >
          <RadioGroupItem id={replaceRadioId} value="replace" className="mt-0.5" />
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-destructive text-sm font-medium">
                Thay thế toàn bộ (Replace)
              </span>
              <Badge variant="outline" className="border-destructive/40 text-destructive text-xs">
                Xác nhận 2 bước
              </Badge>
            </div>
            <span className="text-muted-foreground text-xs leading-relaxed font-normal">
              Xóa sạch toàn bộ dữ liệu hiện tại rồi phục hồi nguyên vẹn 100% trạng thái (ID, cấu
              trúc cây, Tag và lịch sử) của tệp sao lưu.
            </span>
          </div>
        </Label>
      </RadioGroup>
    </div>
  )
}
