'use client'

import * as React from 'react'
import {
  AlertCircleIcon,
  ClipboardPasteIcon,
  ImagePlusIcon,
  Link2Icon,
  Trash2Icon,
  UploadIcon,
} from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ButtonGroup } from '@/components/ui/button-group'
import { Collapsible, CollapsibleContent } from '@/components/ui/collapsible'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@/components/ui/input-group'
import { Kbd, KbdGroup } from '@/components/ui/kbd'
import { Spinner } from '@/components/ui/spinner'
import { toast } from '@/components/ui/toast'
import { ZoomableImage } from '@/components/zoomable-image'
import { extractPastedImageFile, uploadManagedImage } from '@/lib/image-upload-client'
import {
  IMAGE_ACCEPT_ATTRIBUTE,
  MAX_IMAGE_UPLOAD_BYTES,
  formatImageByteSize,
  isManagedUploadUrl,
} from '@/lib/image-upload-config'
import { isValidImageUrl } from '@/lib/quiz-json-schema'
import { cn } from '@/lib/utils'

export interface ImageUploadFieldProps {
  label: string
  description?: string
  imageAlt: string
  saveHintText?: string
  value: string | null
  error?: string
  disabled?: boolean
  isExternalUploading?: boolean
  onChange: (nextUrl: string | null) => void
  onUploadedNewUrl: (url: string) => void
  onUploadingChange: (uploading: boolean) => void
}

export function ImageUploadField({
  label,
  description,
  imageAlt,
  saveHintText = 'Bấm Lưu để gắn vào nội dung.',
  value,
  error,
  disabled = false,
  isExternalUploading = false,
  onChange,
  onUploadedNewUrl,
  onUploadingChange,
}: ImageUploadFieldProps) {
  const fileInputId = React.useId()
  const urlInputId = React.useId()
  const fileInputRef = React.useRef<HTMLInputElement | null>(null)

  const [isDragging, setIsDragging] = React.useState(false)
  const [isLocalUploading, setIsLocalUploading] = React.useState(false)
  const [uploadError, setUploadError] = React.useState<string | null>(null)
  const [urlEditorOpen, setUrlEditorOpen] = React.useState(false)
  const [urlDraft, setUrlDraft] = React.useState('')
  const [urlDraftError, setUrlDraftError] = React.useState<string | null>(null)

  const isUploading = isLocalUploading || isExternalUploading
  const isDisabled = disabled || isUploading
  const hasImage = Boolean(value && value.trim().length > 0)
  const isManagedLocal = isManagedUploadUrl(value)

  const handleUploadFile = React.useCallback(
    async (file: File) => {
      if (isDisabled) return
      setUploadError(null)
      setUrlDraftError(null)
      setIsLocalUploading(true)
      onUploadingChange(true)

      try {
        const result = await uploadManagedImage(file)
        if (!result.ok) {
          setUploadError(result.error)
          toast.add({
            type: 'error',
            title: 'Không thể tải ảnh lên',
            description: result.error,
          })
          return
        }

        onUploadedNewUrl(result.data.url)
        onChange(result.data.url)
        setUrlEditorOpen(false)
        setUrlDraft('')
        toast.add({
          type: 'success',
          title: 'Đã tải hình ảnh lên',
          description: `${formatImageByteSize(result.data.size)} · ${saveHintText}`,
        })
      } finally {
        setIsLocalUploading(false)
        onUploadingChange(false)
      }
    },
    [isDisabled, onChange, onUploadedNewUrl, onUploadingChange, saveHintText],
  )

  const handleFileInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (file) {
      void handleUploadFile(file)
    }
  }

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setIsDragging(false)
    if (isDisabled) return
    const file = event.dataTransfer.files?.[0]
    if (file) {
      void handleUploadFile(file)
    }
  }

  const handleDropzonePaste = (event: React.ClipboardEvent<HTMLDivElement>) => {
    if (isDisabled) return
    const file = extractPastedImageFile(event.clipboardData)
    if (!file) return
    event.preventDefault()
    void handleUploadFile(file)
  }

  const handleOpenUrlEditor = () => {
    setUploadError(null)
    setUrlDraftError(null)
    setUrlDraft(value ?? '')
    setUrlEditorOpen((prev) => !prev)
  }

  const handleApplyUrl = () => {
    const trimmed = urlDraft.trim()
    if (trimmed.length === 0) {
      onChange(null)
      setUrlDraftError(null)
      setUrlEditorOpen(false)
      return
    }
    if (!isValidImageUrl(trimmed)) {
      setUrlDraftError(
        'Đường dẫn không hợp lệ. Chỉ chấp nhận liên kết http(s):// hoặc ảnh nội bộ /api/uploads/...',
      )
      return
    }
    setUrlDraftError(null)
    setUploadError(null)
    onChange(trimmed)
    setUrlEditorOpen(false)
  }

  return (
    <Field data-invalid={Boolean(error || uploadError)} data-disabled={isDisabled}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <FieldLabel htmlFor={fileInputId}>{label}</FieldLabel>
        <div className="flex flex-wrap items-center gap-1.5">
          {hasImage ? (
            <Badge variant="outline">
              {isManagedLocal ? 'Ảnh tải lên cục bộ' : 'Liên kết ngoài'}
            </Badge>
          ) : null}
          <Button
            type="button"
            variant="ghost"
            size="xs"
            disabled={isDisabled}
            onClick={handleOpenUrlEditor}
          >
            <Link2Icon data-icon="inline-start" aria-hidden="true" />
            {urlEditorOpen ? 'Đóng nhập URL' : hasImage ? 'Sửa URL' : 'Dùng URL ảnh'}
          </Button>
        </div>
      </div>

      <Input
        ref={fileInputRef}
        id={fileInputId}
        type="file"
        accept={IMAGE_ACCEPT_ATTRIBUTE}
        className="sr-only"
        disabled={isDisabled}
        onChange={handleFileInputChange}
      />

      {hasImage && value ? (
        <div
          onDragOver={(event) => {
            event.preventDefault()
            if (!isDisabled) setIsDragging(true)
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onPaste={handleDropzonePaste}
          className={cn(
            'flex flex-col gap-3 rounded-2xl border p-3 transition-colors',
            isDragging ? 'border-primary bg-accent/40' : 'border-border bg-muted/20',
          )}
        >
          <ZoomableImage src={value} alt={imageAlt} size="thumbnail" />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-muted-foreground min-w-0 flex-1 truncate font-mono text-[11px]">
              {value}
            </span>

            <ButtonGroup className="shrink-0">
              <Button
                type="button"
                variant="outline"
                size="xs"
                disabled={isDisabled}
                onClick={() => fileInputRef.current?.click()}
              >
                {isUploading ? (
                  <Spinner data-icon="inline-start" />
                ) : (
                  <UploadIcon data-icon="inline-start" aria-hidden="true" />
                )}
                {isUploading ? 'Đang tải...' : 'Đổi ảnh'}
              </Button>

              <Button
                type="button"
                variant="outline"
                size="xs"
                disabled={isDisabled}
                onClick={() => {
                  setUploadError(null)
                  setUrlDraftError(null)
                  onChange(null)
                }}
                className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
              >
                <Trash2Icon data-icon="inline-start" aria-hidden="true" />
                Gỡ ảnh
              </Button>
            </ButtonGroup>
          </div>
        </div>
      ) : (
        <Empty
          tabIndex={isDisabled ? -1 : 0}
          role="group"
          aria-label={`Khu vực tải lên ${label.toLowerCase()}`}
          onDragOver={(event) => {
            event.preventDefault()
            if (!isDisabled) setIsDragging(true)
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onPaste={handleDropzonePaste}
          className={cn(
            'focus-visible:ring-ring gap-3 rounded-2xl border px-4 py-5 transition-colors outline-none focus-visible:ring-2',
            isDragging ? 'border-primary bg-accent/50' : 'border-border bg-muted/25',
            isDisabled && 'opacity-70',
          )}
        >
          <EmptyHeader className="gap-1">
            <EmptyMedia variant="icon" className="mb-1">
              {isUploading ? <Spinner /> : <ImagePlusIcon aria-hidden="true" />}
            </EmptyMedia>
            <EmptyTitle className="text-xs font-medium sm:text-sm">
              {isUploading
                ? 'Đang kiểm tra và tải hình ảnh lên...'
                : isDragging
                  ? 'Thả hình ảnh vào đây để đính kèm ngay'
                  : 'Kéo thả ảnh, chọn file hoặc dán ảnh trực tiếp'}
            </EmptyTitle>
            <EmptyDescription className="text-xs">
              Hỗ trợ PNG, JPG, WebP, GIF · tối đa {formatImageByteSize(MAX_IMAGE_UPLOAD_BYTES)}
            </EmptyDescription>
          </EmptyHeader>

          <EmptyContent className="flex-row flex-wrap items-center justify-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isDisabled}
              onClick={() => fileInputRef.current?.click()}
            >
              <UploadIcon data-icon="inline-start" aria-hidden="true" />
              Chọn ảnh từ máy
            </Button>
            <span className="text-muted-foreground hidden items-center gap-1.5 text-xs sm:inline-flex">
              <ClipboardPasteIcon className="size-3.5" aria-hidden="true" />
              <span>hoặc dán</span>
              <KbdGroup>
                <Kbd>Ctrl</Kbd>
                <Kbd>V</Kbd>
              </KbdGroup>
            </span>
          </EmptyContent>
        </Empty>
      )}

      <Collapsible open={urlEditorOpen} onOpenChange={setUrlEditorOpen}>
        <CollapsibleContent className="border-border bg-muted/30 flex flex-col gap-2 rounded-xl border p-3">
          <InputGroup>
            <InputGroupInput
              id={urlInputId}
              type="url"
              value={urlDraft}
              onChange={(event) => {
                setUrlDraft(event.target.value)
                if (urlDraftError) setUrlDraftError(null)
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  handleApplyUrl()
                }
              }}
              placeholder="https://example.com/diagram.png hoặc /api/uploads/..."
              disabled={isDisabled}
              aria-label={`Nhập URL cho ${label.toLowerCase()}`}
              aria-invalid={Boolean(urlDraftError)}
              className="font-mono text-xs"
            />
            <InputGroupAddon align="inline-end">
              <InputGroupButton
                type="button"
                variant="default"
                size="xs"
                disabled={isDisabled}
                onClick={handleApplyUrl}
              >
                Áp dụng
              </InputGroupButton>
            </InputGroupAddon>
          </InputGroup>
          {urlDraftError ? <FieldError className="text-xs">{urlDraftError}</FieldError> : null}
        </CollapsibleContent>
      </Collapsible>

      {uploadError ? (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertTitle>Tải hình ảnh thất bại</AlertTitle>
          <AlertDescription>{uploadError}</AlertDescription>
        </Alert>
      ) : null}

      {description ? <FieldDescription>{description}</FieldDescription> : null}
      {error ? <FieldError>{error}</FieldError> : null}
    </Field>
  )
}
