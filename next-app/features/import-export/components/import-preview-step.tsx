'use client'

import * as React from 'react'
import {
  AlertCircleIcon,
  ArrowLeftIcon,
  FolderPlusIcon,
  SaveIcon,
  SparklesIcon,
  TriangleAlertIcon,
} from 'lucide-react'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldTitle,
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import type { FolderMutationData, FolderTreeNode } from '@/features/folders/schemas'
import {
  findFolderNodeInTree,
  flattenFolderOptions,
  normalizeFolderNameForCompare,
} from '@/features/folders/tree'
import { TagPickerField, type SidebarTagItem } from '@/features/tags/public-client'
import {
  QUIZ_DESCRIPTION_MAX_LENGTH,
  QUIZ_TITLE_MAX_LENGTH,
  type QuizImportPreviewReport,
} from '../schemas'
import { ImportIssueList } from './import-issue-list'
import { ImportSummaryCards } from './import-summary-cards'
import { PreviewQuestionList, type PreviewQuestionListHandle } from './preview-question-list'
import { QuickCreateFolderDialog } from './quick-create-folder-dialog'

export interface ImportPreviewStepProps {
  report: QuizImportPreviewReport
  previewSeq: number
  sourceFileName: string | null
  tree: FolderTreeNode[]
  selectedFolderId: string | null
  availableTags: readonly SidebarTagItem[]
  selectedTagIds: readonly string[]
  pendingNewTagNames: readonly string[]
  title: string
  description: string
  submitError: string | null
  isPending: boolean
  onSelectedFolderChange: (folderId: string | null) => void
  onSelectedTagIdsChange: (nextIds: string[]) => void
  onPendingNewTagNamesChange: (nextNames: string[]) => void
  onTitleChange: (title: string) => void
  onDescriptionChange: (description: string) => void
  onFolderCreated: (folder: FolderMutationData) => void
  onBackToInput: () => void
  onSave: () => void
}

export function ImportPreviewStep({
  report,
  previewSeq,
  sourceFileName,
  tree,
  selectedFolderId,
  availableTags,
  selectedTagIds,
  pendingNewTagNames,
  title,
  description,
  submitError,
  isPending,
  onSelectedFolderChange,
  onSelectedTagIdsChange,
  onPendingNewTagNamesChange,
  onTitleChange,
  onDescriptionChange,
  onFolderCreated,
  onBackToInput,
  onSave,
}: ImportPreviewStepProps) {
  const folderSelectId = React.useId()
  const titleInputId = React.useId()
  const descriptionInputId = React.useId()
  const previewListRef = React.useRef<PreviewQuestionListHandle | null>(null)
  const [createFolderOpen, setCreateFolderOpen] = React.useState(false)

  const folderOptions = React.useMemo(() => flattenFolderOptions(tree), [tree])
  const folderSelectItems = React.useMemo(
    () => [
      { label: 'Chọn thư mục đích...', value: null },
      ...folderOptions.map((option) => ({
        label: option.pathLabel,
        value: option.id,
      })),
    ],
    [folderOptions],
  )

  const hasDuplicateTitleInFolder = React.useMemo(() => {
    const trimmedTitle = title.trim()
    if (!selectedFolderId || trimmedTitle.length === 0) return false
    const folderNode = findFolderNodeInTree(tree, selectedFolderId)
    if (!folderNode) return false
    const targetKey = normalizeFolderNameForCompare(trimmedTitle)
    return folderNode.quizSets.some((set) => normalizeFolderNameForCompare(set.title) === targetKey)
  }, [selectedFolderId, title, tree])

  const { summary, valid } = report.validation
  const titleEmpty = title.trim().length === 0
  const canSave = valid && Boolean(selectedFolderId) && !titleEmpty && !isPending

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onBackToInput}
            disabled={isPending}
          >
            <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
            Quay lại chỉnh JSON
          </Button>

          {sourceFileName ? <Badge variant="secondary">{sourceFileName}</Badge> : null}

          {report.extraction.strippedCodeFence ? (
            <Badge variant="outline">
              <SparklesIcon data-icon="inline-start" aria-hidden="true" />
              Đã tự bóc khung mã Markdown
            </Badge>
          ) : null}

          {report.extraction.strippedSurroundingText ? (
            <Badge variant="outline">Đã lược bỏ văn bản ngoài JSON</Badge>
          ) : null}
        </div>

        <Button type="button" onClick={onSave} disabled={!canSave}>
          {isPending ? (
            <Spinner data-icon="inline-start" />
          ) : (
            <SaveIcon data-icon="inline-start" aria-hidden="true" />
          )}
          Lưu bộ đề vào thư mục
        </Button>
      </div>

      <ImportSummaryCards summary={summary} />

      <ImportIssueList
        key={`issues-${previewSeq}`}
        errors={report.validation.errors}
        warnings={report.validation.warnings}
        onJumpToQuestion={(questionNumber) => {
          previewListRef.current?.jumpToQuestion(questionNumber)
        }}
      />

      {submitError ? (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertTitle>Không thể lưu bộ đề</AlertTitle>
          <AlertDescription>{submitError}</AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Thông tin bộ đề & Thư mục đích</CardTitle>
          <CardDescription>
            Kiểm tra lại tên bộ đề, mô tả và chọn thư mục lưu trữ trước khi xác nhận.
          </CardDescription>
        </CardHeader>

        <CardContent className="flex flex-col gap-4">
          {folderOptions.length === 0 ? (
            <Alert variant="warning">
              <TriangleAlertIcon />
              <AlertTitle>Kho đề chưa có thư mục nào</AlertTitle>
              <AlertDescription>
                Mỗi bộ đề cần thuộc về một thư mục. Hãy tạo nhanh thư mục đầu tiên ngay tại đây.
              </AlertDescription>
              <AlertAction>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setCreateFolderOpen(true)}
                  disabled={isPending}
                >
                  <FolderPlusIcon data-icon="inline-start" aria-hidden="true" />
                  Tạo thư mục đầu tiên
                </Button>
              </AlertAction>
            </Alert>
          ) : null}

          <FieldGroup>
            <Field data-invalid={!selectedFolderId} data-disabled={isPending || folderOptions.length === 0}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <FieldLabel htmlFor={folderSelectId}>Thư mục đích</FieldLabel>
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  className="text-foreground"
                  onClick={() => setCreateFolderOpen(true)}
                  disabled={isPending}
                >
                  <FolderPlusIcon data-icon="inline-start" aria-hidden="true" />
                  Tạo thư mục mới
                </Button>
              </div>
              <Select
                items={folderSelectItems}
                value={selectedFolderId}
                onValueChange={(value) => onSelectedFolderChange(value)}
                disabled={isPending || folderOptions.length === 0}
              >
                <SelectTrigger
                  id={folderSelectId}
                  className="w-full"
                  aria-invalid={!selectedFolderId}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent alignItemWithTrigger={false}>
                  <SelectGroup>
                    {folderOptions.map((option) => (
                      <SelectItem key={option.id} value={option.id}>
                        {option.pathLabel}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
              <FieldDescription>Mỗi bộ đề thuộc duy nhất một thư mục.</FieldDescription>
            </Field>

            <Field data-invalid={valid && titleEmpty} data-disabled={isPending || !valid}>
              <FieldLabel htmlFor={titleInputId}>Tên bộ đề</FieldLabel>
              <Input
                id={titleInputId}
                value={title}
                onChange={(event) => onTitleChange(event.target.value)}
                placeholder="Nhập tên bộ đề..."
                maxLength={QUIZ_TITLE_MAX_LENGTH}
                disabled={isPending || !valid}
                aria-invalid={valid && titleEmpty}
              />
              {valid && titleEmpty ? (
                <FieldError>Tên bộ đề không được để trống.</FieldError>
              ) : hasDuplicateTitleInFolder ? (
                <FieldDescription className="text-warning">
                  Thư mục đích đã có bộ đề trùng tên này. Bạn có thể đổi tên hoặc vẫn lưu thành bộ
                  đề mới.
                </FieldDescription>
              ) : (
                <FieldDescription>
                  Tự động điền từ trường &ldquo;title&rdquo; trong JSON; bạn có thể sửa lại trước
                  khi lưu.
                </FieldDescription>
              )}
            </Field>

            <Field data-disabled={isPending || !valid}>
              <FieldLabel htmlFor={descriptionInputId}>Mô tả (tùy chọn)</FieldLabel>
              <Textarea
                id={descriptionInputId}
                value={description}
                onChange={(event) => onDescriptionChange(event.target.value)}
                placeholder="Mô tả ngắn phạm vi ôn tập..."
                maxLength={QUIZ_DESCRIPTION_MAX_LENGTH}
                rows={2}
                disabled={isPending || !valid}
                className="field-sizing-fixed min-h-16 resize-y"
              />
            </Field>

            <Field data-disabled={isPending || !valid}>
              <FieldTitle>Thẻ phân loại (Tag — tùy chọn)</FieldTitle>
              <TagPickerField
                availableTags={availableTags}
                selectedTagIds={selectedTagIds}
                pendingNewTagNames={pendingNewTagNames}
                onSelectedTagIdsChange={onSelectedTagIdsChange}
                onPendingNewTagNamesChange={onPendingNewTagNamesChange}
                disabled={isPending || !valid}
              />
              <FieldDescription>
                {report.suggestedTags.length > 0
                  ? 'Tự động gợi ý từ trường "tags" trong JSON; bạn có thể chọn thêm, tạo nhanh hoặc gỡ bớt trước khi lưu.'
                  : 'Gắn nhiều Tag để phân loại chéo bộ đề (ví dụ: #kanji-n4, #on-thi).'}
              </FieldDescription>
            </Field>
          </FieldGroup>
        </CardContent>
      </Card>

      <PreviewQuestionList
        key={`questions-${previewSeq}`}
        ref={previewListRef}
        questions={report.questions}
      />

      <Separator />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button type="button" variant="outline" onClick={onBackToInput} disabled={isPending}>
          <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
          Quay lại chỉnh JSON
        </Button>

        <Button type="button" onClick={onSave} disabled={!canSave}>
          {isPending ? (
            <Spinner data-icon="inline-start" />
          ) : (
            <SaveIcon data-icon="inline-start" aria-hidden="true" />
          )}
          {valid ? 'Lưu bộ đề vào thư mục' : 'Vui lòng sửa lỗi JSON trước khi lưu'}
        </Button>
      </div>

      <QuickCreateFolderDialog
        open={createFolderOpen}
        onOpenChange={setCreateFolderOpen}
        tree={tree}
        defaultParentId={selectedFolderId}
        onCreated={(created) => {
          onFolderCreated(created)
        }}
      />
    </div>
  )
}
