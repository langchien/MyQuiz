'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { RotateCcwIcon, SaveIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { toast } from '@/components/ui/toast'
import { updateQuizSetMetaAction } from '../actions'
import {
  QUIZ_DESCRIPTION_MAX_LENGTH,
  QUIZ_TITLE_MAX_LENGTH,
  type UpdateQuizSetMetaData,
} from '../schemas'

export interface QuizSetMetaCardProps {
  quizSetId: string
  initialTitle: string
  initialDescription: string | null
  updatedAt: string
  onUpdated?: (updated: UpdateQuizSetMetaData) => void
}

const dateTimeFormatter = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'medium',
  timeStyle: 'short',
})

export function QuizSetMetaCard({
  quizSetId,
  initialTitle,
  initialDescription,
  updatedAt,
  onUpdated,
}: QuizSetMetaCardProps) {
  const router = useRouter()
  const titleId = React.useId()
  const descriptionId = React.useId()

  const [savedTitle, setSavedTitle] = React.useState(initialTitle)
  const [savedDescription, setSavedDescription] = React.useState(initialDescription ?? '')
  const [lastUpdatedAt, setLastUpdatedAt] = React.useState(updatedAt)

  const [title, setTitle] = React.useState(initialTitle)
  const [description, setDescription] = React.useState(initialDescription ?? '')
  const [titleError, setTitleError] = React.useState<string | null>(null)
  const [descriptionError, setDescriptionError] = React.useState<string | null>(null)
  const [isPending, startTransition] = React.useTransition()

  const isDirty =
    title.trim() !== savedTitle.trim() || description.trim() !== savedDescription.trim()

  const handleReset = () => {
    setTitle(savedTitle)
    setDescription(savedDescription)
    setTitleError(null)
    setDescriptionError(null)
  }

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const trimmedTitle = title.trim()
    const trimmedDescription = description.trim()

    let hasError = false
    if (trimmedTitle.length === 0) {
      setTitleError('Tiêu đề bộ đề không được để trống.')
      hasError = true
    } else if (trimmedTitle.length > QUIZ_TITLE_MAX_LENGTH) {
      setTitleError(`Tiêu đề bộ đề tối đa ${QUIZ_TITLE_MAX_LENGTH} ký tự.`)
      hasError = true
    } else {
      setTitleError(null)
    }

    if (trimmedDescription.length > QUIZ_DESCRIPTION_MAX_LENGTH) {
      setDescriptionError(`Mô tả bộ đề tối đa ${QUIZ_DESCRIPTION_MAX_LENGTH} ký tự.`)
      hasError = true
    } else {
      setDescriptionError(null)
    }

    if (hasError) {
      return
    }

    startTransition(async () => {
      try {
        const result = await updateQuizSetMetaAction({
          quizSetId,
          title: trimmedTitle,
          description: trimmedDescription.length > 0 ? trimmedDescription : null,
        })

        if (!result.ok) {
          setTitleError(result.error)
          toast.add({
            type: 'error',
            title: 'Không thể cập nhật thông tin bộ đề',
            description: result.error,
          })
          return
        }

        setSavedTitle(result.data.title)
        setSavedDescription(result.data.description ?? '')
        setTitle(result.data.title)
        setDescription(result.data.description ?? '')
        setLastUpdatedAt(result.data.updatedAt)

        toast.add({
          type: 'success',
          title: 'Đã lưu thông tin bộ đề',
          description: `Tiêu đề "${result.data.title}" đã được cập nhật.`,
        })
        onUpdated?.(result.data)
        router.refresh()
      } catch {
        const fallbackMessage =
          'Không thể kết nối máy chủ để cập nhật bộ đề. Vui lòng kiểm tra kết nối và thử lại.'
        setTitleError(fallbackMessage)
        toast.add({
          type: 'error',
          title: 'Không thể cập nhật thông tin bộ đề',
          description: fallbackMessage,
        })
      }
    })
  }

  return (
    <Card>
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <CardHeader>
          <CardTitle>Thông tin bộ đề</CardTitle>
          <CardDescription>
            Cập nhật tiêu đề và mô tả cho bộ đề. Thay đổi ở phần này được lưu riêng biệt với từng
            câu hỏi.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <FieldGroup>
            <Field data-invalid={Boolean(titleError)}>
              <FieldLabel htmlFor={titleId}>Tiêu đề bộ đề</FieldLabel>
              <Input
                id={titleId}
                value={title}
                onChange={(event) => {
                  setTitle(event.target.value)
                  if (titleError) setTitleError(null)
                }}
                placeholder="Ví dụ: JLPT N3 — Ngữ pháp tuần 1"
                maxLength={QUIZ_TITLE_MAX_LENGTH}
                disabled={isPending}
                aria-invalid={Boolean(titleError)}
              />
              {titleError ? <FieldError>{titleError}</FieldError> : null}
            </Field>

            <Field data-invalid={Boolean(descriptionError)}>
              <FieldLabel htmlFor={descriptionId}>Mô tả (tùy chọn)</FieldLabel>
              <Textarea
                id={descriptionId}
                value={description}
                onChange={(event) => {
                  setDescription(event.target.value)
                  if (descriptionError) setDescriptionError(null)
                }}
                placeholder="Ghi chú phạm vi kiến thức, nguồn đề hoặc mục tiêu ôn tập..."
                maxLength={QUIZ_DESCRIPTION_MAX_LENGTH}
                disabled={isPending}
                aria-invalid={Boolean(descriptionError)}
                className="min-h-20"
              />
              <FieldDescription>Tối đa {QUIZ_DESCRIPTION_MAX_LENGTH} ký tự.</FieldDescription>
              {descriptionError ? <FieldError>{descriptionError}</FieldError> : null}
            </Field>
          </FieldGroup>
        </CardContent>

        <CardFooter className="border-border flex flex-wrap items-center justify-between gap-3 border-t">
          <span className="text-muted-foreground text-xs" suppressHydrationWarning>
            Cập nhật lần cuối: {dateTimeFormatter.format(new Date(lastUpdatedAt))}
          </span>
          <div className="flex items-center gap-2">
            {isDirty ? (
              <Button type="button" variant="outline" onClick={handleReset} disabled={isPending}>
                <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
                Khôi phục
              </Button>
            ) : null}
            <Button type="submit" disabled={!isDirty || isPending}>
              {isPending ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <SaveIcon data-icon="inline-start" aria-hidden="true" />
              )}
              Lưu thông tin
            </Button>
          </div>
        </CardFooter>
      </form>
    </Card>
  )
}
