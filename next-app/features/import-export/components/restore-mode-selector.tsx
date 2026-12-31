'use client'

import * as React from 'react'
import { Badge } from '@/components/ui/badge'
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
  FieldLegend,
  FieldSet,
  FieldTitle,
} from '@/components/ui/field'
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
    <FieldSet className="gap-3">
      <div className="flex items-center justify-between gap-2">
        <FieldLegend variant="label" className="mb-0">
          Chọn chế độ khôi phục
        </FieldLegend>
        <Badge variant="outline" className="font-normal">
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
        <FieldLabel
          htmlFor={mergeRadioId}
          className={cn(
            'cursor-pointer transition-colors',
            mode === 'merge' && 'border-primary bg-accent/40',
          )}
        >
          <Field orientation="horizontal" data-disabled={disabled}>
            <RadioGroupItem id={mergeRadioId} value="merge" className="mt-0.5" />
            <FieldContent>
              <FieldTitle className="flex-wrap">
                <span>Gộp an toàn (Merge)</span>
                <Badge variant="secondary">Khuyến nghị</Badge>
              </FieldTitle>
              <FieldDescription className="text-xs leading-relaxed">
                Giữ nguyên toàn bộ dữ liệu và lịch sử đang có; chỉ bổ sung thư mục, bộ đề, Tag và
                phiên lịch sử chưa tồn tại. Có thể chạy lặp lại an toàn mà không sinh bản sao lịch
                sử.
              </FieldDescription>
            </FieldContent>
          </Field>
        </FieldLabel>

        <FieldLabel
          htmlFor={replaceRadioId}
          className={cn(
            'cursor-pointer transition-colors',
            mode === 'replace' && 'border-destructive/60 bg-destructive/5',
          )}
        >
          <Field orientation="horizontal" data-disabled={disabled}>
            <RadioGroupItem id={replaceRadioId} value="replace" className="mt-0.5" />
            <FieldContent>
              <FieldTitle className="flex-wrap">
                <span className="text-destructive">Thay thế toàn bộ (Replace)</span>
                <Badge variant="destructive">Xác nhận 2 bước</Badge>
              </FieldTitle>
              <FieldDescription className="text-xs leading-relaxed">
                Xóa sạch toàn bộ dữ liệu hiện tại rồi phục hồi nguyên vẹn 100% trạng thái (ID, cấu
                trúc cây, Tag và lịch sử) của tệp sao lưu.
              </FieldDescription>
            </FieldContent>
          </Field>
        </FieldLabel>
      </RadioGroup>
    </FieldSet>
  )
}
