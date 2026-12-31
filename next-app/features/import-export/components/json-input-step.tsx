'use client'

import * as React from 'react'
import {
  AlertCircleIcon,
  ClipboardPasteIcon,
  EyeIcon,
  FileJsonIcon,
  Trash2Icon,
  UploadIcon,
} from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Kbd, KbdGroup } from '@/components/ui/kbd'
import { Spinner } from '@/components/ui/spinner'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import { MAX_BRANCH_IMPORT_BYTES } from '../export-schemas'
import { validateImportFileMeta } from '../preview'

export type ImportInputTab = 'paste' | 'file'

export interface JsonInputStepProps {
  rawJson: string
  sourceFileName: string | null
  activeTab: ImportInputTab
  onActiveTabChange: (tab: ImportInputTab) => void
  onRawJsonChange: (value: string) => void
  onFileLoaded: (content: string, fileName: string) => void
  onProceedToPreview: () => void
  onClear: () => void
}

const PLACEHOLDER_JSON = `{
  "title": "Kanji N4 — Từ ghép phổ biến",
  "description": "Ôn tập biến âm trong từ ghép Kanji N4",
  "questions": [
    {
      "type": "SINGLE_CHOICE",
      "question": "Cách đọc đúng của **出発** là gì?",
      "hint": "Chú ý biến âm hàng は sau âm ngắt っ.",
      "options": [
        { "text": "しゅっぱつ", "isCorrect": true, "explanation": "Đúng." },
        { "text": "しゅつはつ", "isCorrect": false, "explanation": "Sai." }
      ]
    }
  ]
}`

export function JsonInputStep({
  rawJson,
  sourceFileName,
  activeTab,
  onActiveTabChange,
  onRawJsonChange,
  onFileLoaded,
  onProceedToPreview,
  onClear,
}: JsonInputStepProps) {
  const textareaId = React.useId()
  const fileInputId = React.useId()
  const fileInputRef = React.useRef<HTMLInputElement | null>(null)
  const [isDragging, setIsDragging] = React.useState(false)
  const [fileError, setFileError] = React.useState<string | null>(null)
  const [isReadingFile, setIsReadingFile] = React.useState(false)

  const trimmedLength = rawJson.trim().length
  const lineCount = trimmedLength > 0 ? rawJson.split(/\r?\n/).length : 0

  const processSelectedFile = async (file: File) => {
    setFileError(null)
    const metaCheck = validateImportFileMeta(
      {
        name: file.name,
        size: file.size,
        type: file.type,
      },
      MAX_BRANCH_IMPORT_BYTES,
    )

    if (!metaCheck.ok) {
      setFileError(metaCheck.error)
      return
    }

    setIsReadingFile(true)
    try {
      const content = await file.text()
      if (content.trim().length === 0) {
        setFileError(`Tệp "${file.name}" không chứa nội dung văn bản.`)
        return
      }
      onFileLoaded(content, file.name)
    } catch {
      setFileError(`Không thể đọc tệp "${file.name}". Vui lòng kiểm tra lại tệp và thử lại.`)
    } finally {
      setIsReadingFile(false)
    }
  }

  const handleFileInputChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    await processSelectedFile(file)
  }

  const handleDrop = async (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setIsDragging(false)
    const file = event.dataTransfer.files?.[0]
    if (!file) return
    await processSelectedFile(file)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Bước 1 — Nhập dữ liệu JSON</CardTitle>
        <CardDescription>
          Dán trực tiếp kết quả từ AI (Gemini, ChatGPT, Claude... — ứng dụng tự bóc khung mã{' '}
          <code className="bg-muted rounded px-1 py-0.5 font-mono text-xs">```json</code>) hoặc tải
          file <code className="bg-muted rounded px-1 py-0.5 font-mono text-xs">.json</code> từ máy
          tính.
        </CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        <Tabs
          value={activeTab}
          onValueChange={(value) => {
            if (value === 'paste' || value === 'file') {
              onActiveTabChange(value)
              setFileError(null)
            }
          }}
        >
          <TabsList className="w-full sm:w-fit">
            <TabsTrigger value="paste" className="px-3">
              <ClipboardPasteIcon aria-hidden="true" />
              Dán mã JSON
            </TabsTrigger>
            <TabsTrigger value="file" className="px-3">
              <UploadIcon aria-hidden="true" />
              Tải file .json
            </TabsTrigger>
          </TabsList>

          <TabsContent value="paste" className="mt-4">
            <FieldGroup>
              <Field>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <FieldLabel htmlFor={textareaId}>Nội dung JSON bộ đề</FieldLabel>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {sourceFileName ? (
                      <Badge variant="secondary">
                        <FileJsonIcon data-icon="inline-start" aria-hidden="true" />
                        {sourceFileName}
                      </Badge>
                    ) : null}
                    {trimmedLength > 0 ? (
                      <Badge variant="outline">
                        {lineCount} dòng · {trimmedLength.toLocaleString('vi-VN')} ký tự
                      </Badge>
                    ) : null}
                  </div>
                </div>

                <Textarea
                  id={textareaId}
                  value={rawJson}
                  onChange={(event) => onRawJsonChange(event.target.value)}
                  onKeyDown={(event) => {
                    if (
                      (event.ctrlKey || event.metaKey) &&
                      event.key === 'Enter' &&
                      trimmedLength > 0
                    ) {
                      event.preventDefault()
                      onProceedToPreview()
                    }
                  }}
                  placeholder={PLACEHOLDER_JSON}
                  spellCheck={false}
                  className="field-sizing-fixed max-h-112 min-h-64 resize-y overflow-y-auto font-mono text-xs leading-relaxed"
                />

                <FieldDescription>
                  Tự động nhận diện bộ đề Trắc nghiệm (4 dạng bài), bộ thẻ Flashcard và nhánh thư
                  mục. Bạn có thể dán nguyên phản hồi của Gemini kể cả khi có khung mã{' '}
                  <span className="font-mono">```json</span>, rồi bấm{' '}
                  <KbdGroup className="align-middle">
                    <Kbd>Ctrl</Kbd>
                    <Kbd>Enter</Kbd>
                  </KbdGroup>{' '}
                  để xem trước nhanh.
                </FieldDescription>
              </Field>
            </FieldGroup>
          </TabsContent>

          <TabsContent value="file" className="mt-4 flex flex-col gap-4">
            <Input
              ref={fileInputRef}
              id={fileInputId}
              type="file"
              accept=".json,application/json"
              className="sr-only"
              onChange={handleFileInputChange}
            />

            <Empty
              onDragOver={(event) => {
                event.preventDefault()
                setIsDragging(true)
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={cn(
                'gap-3 rounded-2xl border p-8 transition-colors sm:p-10',
                isDragging ? 'border-primary bg-accent/50' : 'border-border bg-muted/30',
              )}
            >
              <EmptyHeader className="gap-1">
                <EmptyMedia variant="icon">
                  <FileJsonIcon aria-hidden="true" />
                </EmptyMedia>
                <EmptyTitle className="text-sm font-medium">
                  {isDragging
                    ? 'Thả tệp .json vào đây để đọc ngay'
                    : 'Kéo thả tệp .json vào đây hoặc bấm nút chọn tệp'}
                </EmptyTitle>
                <EmptyDescription className="text-xs">
                  Chấp nhận tệp <span className="font-mono">.json</span> chuẩn UTF-8: bộ đề Trắc
                  nghiệm / bộ thẻ Flashcard lẻ (≤ 2 MB) hoặc nhánh thư mục xuất từ GeminiQuiz (≤ 10
                  MB).
                </EmptyDescription>
              </EmptyHeader>

              <EmptyContent className="gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={isReadingFile}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {isReadingFile ? (
                    <Spinner data-icon="inline-start" />
                  ) : (
                    <UploadIcon data-icon="inline-start" aria-hidden="true" />
                  )}
                  {isReadingFile ? 'Đang đọc tệp...' : 'Chọn file .json từ máy'}
                </Button>

                {sourceFileName ? (
                  <Badge variant="secondary">
                    <FileJsonIcon data-icon="inline-start" aria-hidden="true" />
                    Đã tải: {sourceFileName}
                  </Badge>
                ) : null}
              </EmptyContent>
            </Empty>

            {fileError ? (
              <Alert variant="destructive">
                <AlertCircleIcon />
                <AlertTitle>Không thể nạp tệp JSON</AlertTitle>
                <AlertDescription>{fileError}</AlertDescription>
              </Alert>
            ) : null}
          </TabsContent>
        </Tabs>
      </CardContent>

      <CardFooter className="flex flex-wrap items-center justify-between gap-2 border-t">
        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            setFileError(null)
            onClear()
          }}
          disabled={trimmedLength === 0 && !sourceFileName}
        >
          <Trash2Icon data-icon="inline-start" aria-hidden="true" />
          Xóa nội dung
        </Button>

        <Button type="button" onClick={onProceedToPreview} disabled={trimmedLength === 0}>
          <EyeIcon data-icon="inline-start" aria-hidden="true" />
          Kiểm tra & Xem trước
        </Button>
      </CardFooter>
    </Card>
  )
}
