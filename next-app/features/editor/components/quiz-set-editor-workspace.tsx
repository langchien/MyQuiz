'use client'

import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeftIcon, FilePenLineIcon, HelpCircleIcon, PlayIcon, PlusIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { Separator } from '@/components/ui/separator'
import { Spinner } from '@/components/ui/spinner'
import { toast } from '@/components/ui/toast'
import { QuizSetTagBar, type SidebarTagItem } from '@/features/tags/public-client'
import { reorderQuestionsAction } from '../actions'
import { moveItemToIndex } from '../reorder'
import type {
  DeleteQuestionData,
  EditableQuestion,
  EditableQuizSetData,
  UpdateQuizSetMetaData,
} from '../schemas'
import { DeleteQuestionDialog } from './delete-question-dialog'
import { EditorQuestionCard } from './editor-question-card'
import { QuestionEditorSheet } from './question-editor-sheet'
import { QuizSetMetaCard } from './quiz-set-meta-card'

export interface QuizSetEditorWorkspaceProps {
  initialData: EditableQuizSetData
  availableTags: readonly SidebarTagItem[]
}

type EditorSheetState = { mode: 'create' } | { mode: 'edit'; question: EditableQuestion } | null

export function QuizSetEditorWorkspace({
  initialData,
  availableTags,
}: QuizSetEditorWorkspaceProps) {
  const router = useRouter()
  const [title, setTitle] = React.useState(initialData.quizSet.title)
  const [description, setDescription] = React.useState(initialData.quizSet.description)
  const [updatedAt, setUpdatedAt] = React.useState(initialData.quizSet.updatedAt)
  const [questions, setQuestions] = React.useState<EditableQuestion[]>(initialData.questions)
  const [editorSheet, setEditorSheet] = React.useState<EditorSheetState>(null)
  const [deleteTarget, setDeleteTarget] = React.useState<{
    question: EditableQuestion
    questionNumber: number
  } | null>(null)
  const [isReordering, startReorderTransition] = React.useTransition()

  const quizSetId = initialData.quizSet.id

  const handleMetaUpdated = (updated: UpdateQuizSetMetaData) => {
    setTitle(updated.title)
    setDescription(updated.description)
    setUpdatedAt(updated.updatedAt)
  }

  const handleQuestionSaved = (saved: EditableQuestion) => {
    setQuestions((prev) => {
      const exists = prev.some((item) => item.id === saved.id)
      if (!exists) {
        return [...prev, saved]
      }
      return prev.map((item) => (item.id === saved.id ? saved : item))
    })
    router.refresh()
  }

  const handleQuestionDeleted = (deleted: DeleteQuestionData) => {
    setQuestions((prev) =>
      prev
        .filter((item) => item.id !== deleted.deletedQuestionId)
        .map((item, idx) => ({ ...item, position: idx })),
    )
    router.refresh()
  }

  const handleMoveQuestion = (fromIndex: number, toIndex: number) => {
    if (isReordering) {
      return
    }
    const reordered = moveItemToIndex(questions, fromIndex, toIndex).map((item, idx) => ({
      ...item,
      position: idx,
    }))
    const hasChanged = reordered.some((item, idx) => item.id !== questions[idx]?.id)
    if (!hasChanged) {
      return
    }

    const previousQuestions = questions
    setQuestions(reordered)

    startReorderTransition(async () => {
      const result = await reorderQuestionsAction({
        quizSetId,
        orderedQuestionIds: reordered.map((item) => item.id),
      })

      if (!result.ok) {
        setQuestions(previousQuestions)
        toast.add({
          type: 'error',
          title: 'Không thể thay đổi thứ tự câu hỏi',
          description: result.error,
        })
        return
      }

      toast.add({
        type: 'success',
        title: 'Đã cập nhật thứ tự câu hỏi',
        description: `Đã chuyển câu ${fromIndex + 1} sang vị trí ${toIndex + 1}.`,
      })
      router.refresh()
    })
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          <div className="flex items-center gap-2.5">
            <FilePenLineIcon className="text-muted-foreground size-6 shrink-0" aria-hidden="true" />
            <h1 className="truncate text-2xl font-semibold tracking-tight lg:text-3xl">{title}</h1>
          </div>
          <p className="text-muted-foreground text-sm">
            Chỉnh sửa thông tin bộ đề, gắn Tag phân loại, thêm/sửa/xóa câu hỏi và sắp xếp thứ tự
            trực tiếp.
          </p>
          <QuizSetTagBar
            quizSetId={quizSetId}
            initialTags={initialData.tags}
            allTags={availableTags}
            showLabel
            className="pt-1"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            render={<Link href={`/sets/${quizSetId}`} />}
            nativeButton={false}
          >
            <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
            Quay về bộ đề
          </Button>

          {questions.length > 0 ? (
            <Button render={<Link href={`/sets/${quizSetId}/practice`} />} nativeButton={false}>
              <PlayIcon data-icon="inline-start" aria-hidden="true" />
              Bắt đầu làm bài
            </Button>
          ) : (
            <Button type="button" disabled>
              <PlayIcon data-icon="inline-start" aria-hidden="true" />
              Bắt đầu làm bài
            </Button>
          )}
        </div>
      </div>

      <QuizSetMetaCard
        quizSetId={quizSetId}
        initialTitle={title}
        initialDescription={description}
        updatedAt={updatedAt}
        onUpdated={handleMetaUpdated}
      />

      <Separator />

      <section aria-label="Danh sách câu hỏi của bộ đề" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold tracking-tight">Danh sách câu hỏi</h2>
            <Badge variant="secondary" className="tabular-nums">
              {questions.length} câu
            </Badge>
            {isReordering ? (
              <span className="text-muted-foreground inline-flex items-center gap-1.5 text-xs">
                <Spinner className="size-3.5" />
                Đang lưu thứ tự...
              </span>
            ) : null}
          </div>

          <Button
            type="button"
            onClick={() => setEditorSheet({ mode: 'create' })}
            disabled={isReordering}
          >
            <PlusIcon data-icon="inline-start" aria-hidden="true" />
            Thêm câu hỏi
          </Button>
        </div>

        {questions.length === 0 ? (
          <Empty className="border-border bg-card/50 border border-dashed p-10">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <HelpCircleIcon />
              </EmptyMedia>
              <EmptyTitle>Bộ đề chưa có câu hỏi nào</EmptyTitle>
              <EmptyDescription>
                Bắt đầu soạn câu hỏi đầu tiên cho bộ đề này. Bạn có thể dùng Markdown, khối code và
                xem trước trực tiếp trước khi lưu.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button type="button" onClick={() => setEditorSheet({ mode: 'create' })}>
                <PlusIcon data-icon="inline-start" aria-hidden="true" />
                Thêm câu hỏi đầu tiên
              </Button>
            </EmptyContent>
          </Empty>
        ) : (
          <div className="flex flex-col gap-3">
            {questions.map((question, index) => (
              <EditorQuestionCard
                key={question.id}
                question={question}
                index={index}
                total={questions.length}
                isReordering={isReordering}
                onMoveToIndex={handleMoveQuestion}
                onEdit={(target) => setEditorSheet({ mode: 'edit', question: target })}
                onDelete={(target, questionNumber) =>
                  setDeleteTarget({ question: target, questionNumber })
                }
              />
            ))}
          </div>
        )}
      </section>

      <QuestionEditorSheet
        open={editorSheet !== null}
        onOpenChange={(open) => {
          if (!open) setEditorSheet(null)
        }}
        mode={editorSheet?.mode ?? 'create'}
        quizSetId={quizSetId}
        question={editorSheet?.mode === 'edit' ? editorSheet.question : null}
        onSaved={handleQuestionSaved}
      />

      <DeleteQuestionDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        question={deleteTarget?.question ?? null}
        questionNumber={deleteTarget?.questionNumber ?? null}
        onDeleted={handleQuestionDeleted}
      />
    </div>
  )
}
