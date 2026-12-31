'use client'

import * as React from 'react'
import { FileJsonIcon, Trash2Icon, UploadIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { cn } from '@/lib/utils'
import { MAX_BACKUP_RESTORE_BYTES } from '../export-schemas'

export interface BackupFileDropzoneProps {
  hasLoadedFile: boolean
  isReadingFile: boolean
  disabled: boolean
  onFileSelected: (file: File) => void
  onClear: () => void
}

export function BackupFileDropzone({
  hasLoadedFile,
  isReadingFile,
  disabled,
  onFileSelected,
  onClear,
}: BackupFileDropzoneProps) {
  const fileInputId = React.useId()
  const fileInputRef = React.useRef<HTMLInputElement | null>(null)
  const [isDragging, setIsDragging] = React.useState(false)

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (file) onFileSelected(file)
  }

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setIsDragging(false)
    const file = event.dataTransfer.files?.[0]
    if (file) onFileSelected(file)
  }

  return (
    <>
      <Input
        ref={fileInputRef}
        id={fileInputId}
        type="file"
        accept=".json,application/json"
        className="sr-only"
        onChange={handleFileChange}
      />

      <Empty
        onDragOver={(event) => {
          event.preventDefault()
          setIsDragging(true)
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={cn(
          'gap-3 rounded-2xl border p-6 transition-colors sm:p-8',
          isDragging ? 'border-primary bg-accent/50' : 'border-border bg-muted/30',
        )}
      >
        <EmptyHeader className="gap-1">
          <EmptyMedia variant="icon">
            <FileJsonIcon aria-hidden="true" />
          </EmptyMedia>
          <EmptyTitle className="text-sm font-medium">
            {isDragging
              ? 'Thả tệp sao lưu .json vào đây để kiểm tra'
              : 'Kéo thả tệp sao lưu .json vào đây hoặc bấm nút chọn tệp'}
          </EmptyTitle>
          <EmptyDescription className="text-xs">
            Hỗ trợ tệp bản sao lưu toàn bộ (exportType: full_backup), dung lượng tối đa{' '}
            {(MAX_BACKUP_RESTORE_BYTES / (1024 * 1024)).toFixed(0)} MB.
          </EmptyDescription>
        </EmptyHeader>

        <EmptyContent className="flex-row flex-wrap items-center justify-center gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={isReadingFile || disabled}
            onClick={() => fileInputRef.current?.click()}
          >
            {isReadingFile ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <UploadIcon data-icon="inline-start" aria-hidden="true" />
            )}
            {isReadingFile ? 'Đang kiểm tra tệp...' : 'Chọn tệp sao lưu .json'}
          </Button>

          {hasLoadedFile ? (
            <Button type="button" variant="ghost" size="sm" onClick={onClear} disabled={disabled}>
              <Trash2Icon data-icon="inline-start" aria-hidden="true" />
              Bỏ chọn
            </Button>
          ) : null}
        </EmptyContent>
      </Empty>
    </>
  )
}
