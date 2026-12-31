'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircleIcon, ArrowLeftIcon, FolderTreeIcon, SaveIcon } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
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
import { toast } from '@/components/ui/toast'
import { FOLDER_NAME_MAX_LENGTH, type FolderTreeNode } from '@/features/folders/schemas'
import {
  findFolderNodeInTree,
  flattenFolderOptions,
  normalizeFolderNameForCompare,
} from '@/features/folders/tree'
import { expandFolderInStorage } from '@/features/folders/use-expanded-folders'
import type { FolderBranchValidationResult } from '@/lib/export-json-schema'
import type { RestoreApiResponse } from '../export-schemas'
import {
  FolderBranchIssuesAlert,
  FolderBranchSummaryCards,
  FolderBranchTreePreviewCard,
} from './folder-branch-tree-preview'

const ROOT_PARENT_VALUE = '__ROOT__'

export interface FolderBranchPreviewStepProps {
  rawJson: string
  validation: FolderBranchValidationResult
  sourceFileName: string | null
  tree: FolderTreeNode[]
  initialParentFolderId: string | null
  onBackToInput: () => void
}

export function FolderBranchPreviewStep({
  rawJson,
  validation,
  sourceFileName,
  tree,
  initialParentFolderId,
  onBackToInput,
}: FolderBranchPreviewStepProps) {
  const router = useRouter()
  const parentSelectId = React.useId()
  const rootNameInputId = React.useId()

  const [targetParentValue, setTargetParentValue] = React.useState<string>(
    initialParentFolderId ?? ROOT_PARENT_VALUE,
  )
  const [rootName, setRootName] = React.useState<string>(validation.data?.rootFolder.name ?? '')
  const [submitError, setSubmitError] = React.useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = React.useState(false)

  const folderOptions = React.useMemo(() => flattenFolderOptions(tree), [tree])
  const parentSelectItems = React.useMemo(
    () => [
      { label: 'Cấp gốc (Thư mục cấp cao nhất)', value: ROOT_PARENT_VALUE },
      ...folderOptions.map((option) => ({
        label: option.pathLabel,
        value: option.id,
      })),
    ],
    [folderOptions],
  )

  const resolvedParentId = targetParentValue === ROOT_PARENT_VALUE ? null : targetParentValue

  const willAutoRename = React.useMemo(() => {
    const trimmed = rootName.trim()
    if (trimmed.length === 0) return false
    const targetKey = normalizeFolderNameForCompare(trimmed)
    const siblings =
      resolvedParentId === null
        ? tree
        : (findFolderNodeInTree(tree, resolvedParentId)?.children ?? [])
    return siblings.some((sibling) => normalizeFolderNameForCompare(sibling.name) === targetKey)
  }, [resolvedParentId, rootName, tree])

  const trimmedRootName = rootName.trim()
  const canSave = validation.valid && trimmedRootName.length > 0 && !isSubmitting

  const handleSaveBranch = async () => {
    if (!canSave) return
    setSubmitError(null)
    setIsSubmitting(true)

    try {
      const response = await fetch('/api/import/restore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'folder_branch',
          rawJson,
          targetParentFolderId: resolvedParentId,
          rootNameOverride: trimmedRootName,
        }),
      })

      const body = (await response.json()) as RestoreApiResponse
      if (!response.ok || !body.ok || body.data.kind !== 'folder_branch') {
        const message = !body.ok ? body.error : 'Không thể lưu nhánh thư mục.'
        setSubmitError(message)
        toast.add({
          type: 'error',
          title: 'Import nhánh thư mục thất bại',
          description: message,
        })
        return
      }

      const saved = body.data
      if (saved.parentFolderId) {
        expandFolderInStorage(saved.parentFolderId)
      }
      expandFolderInStorage(saved.rootFolderId)

      const renameNote = saved.renamedFrom
        ? ` Đã tự đổi tên từ "${saved.renamedFrom}" thành "${saved.rootFolderName}" để tránh trùng.`
        : ''

      const deckPart =
        saved.flashcardDeckCount > 0
          ? `, ${saved.flashcardDeckCount} bộ thẻ Flashcard (${saved.flashcardCount} thẻ)`
          : ''

      toast.add({
        type: 'success',
        title: 'Đã nhập nhánh thư mục thành công',
        description: `Tạo ${saved.folderCount} thư mục, ${saved.quizSetCount} bộ đề (${saved.questionCount} câu hỏi)${deckPart}.${renameNote}`,
      })

      router.push(`/folders/${saved.rootFolderId}`)
      router.refresh()
    } catch {
      const message = 'Không thể kết nối tới máy chủ để lưu nhánh thư mục. Vui lòng thử lại.'
      setSubmitError(message)
      toast.add({
        type: 'error',
        title: 'Import nhánh thư mục thất bại',
        description: message,
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onBackToInput}
            disabled={isSubmitting}
          >
            <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
            Quay lại chỉnh JSON
          </Button>
          <Badge variant="secondary">
            <FolderTreeIcon data-icon="inline-start" aria-hidden="true" />
            Nhánh thư mục (Cấp 2)
          </Badge>
          {sourceFileName ? <Badge variant="outline">{sourceFileName}</Badge> : null}
        </div>

        <Button type="button" onClick={handleSaveBranch} disabled={!canSave}>
          {isSubmitting ? (
            <Spinner data-icon="inline-start" />
          ) : (
            <SaveIcon data-icon="inline-start" aria-hidden="true" />
          )}
          Lưu nhánh thư mục
        </Button>
      </div>

      <FolderBranchSummaryCards summary={validation.summary} />

      <FolderBranchIssuesAlert errors={validation.errors} warnings={validation.warnings} />

      {submitError ? (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertTitle>Không thể lưu nhánh thư mục</AlertTitle>
          <AlertDescription>{submitError}</AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Vị trí đích &amp; Tên thư mục gốc</CardTitle>
          <CardDescription>
            Chỉ nhập cấu trúc thư mục, bộ đề và Tag đi kèm — tuyệt đối không ghi đè dữ liệu hoặc
            lịch sử làm bài hiện có.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <Field data-disabled={isSubmitting || !validation.valid}>
              <FieldLabel htmlFor={parentSelectId}>Đặt nhánh này bên trong</FieldLabel>
              <Select
                items={parentSelectItems}
                value={targetParentValue}
                onValueChange={(value) => {
                  if (value) setTargetParentValue(value)
                }}
                disabled={isSubmitting || !validation.valid}
              >
                <SelectTrigger id={parentSelectId} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent alignItemWithTrigger={false}>
                  <SelectGroup>
                    {parentSelectItems.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
              <FieldDescription>
                Chọn &ldquo;Cấp gốc&rdquo; để tạo thành thư mục cấp cao nhất hoặc chọn một thư mục
                hiện có làm thư mục cha.
              </FieldDescription>
            </Field>

            <Field
              data-invalid={validation.valid && trimmedRootName.length === 0}
              data-disabled={isSubmitting || !validation.valid}
            >
              <FieldLabel htmlFor={rootNameInputId}>Tên thư mục gốc khi nhập</FieldLabel>
              <Input
                id={rootNameInputId}
                value={rootName}
                onChange={(event) => setRootName(event.target.value)}
                maxLength={FOLDER_NAME_MAX_LENGTH}
                disabled={isSubmitting || !validation.valid}
                aria-invalid={validation.valid && trimmedRootName.length === 0}
              />
              {validation.valid && trimmedRootName.length === 0 ? (
                <FieldError>Tên thư mục gốc không được để trống.</FieldError>
              ) : willAutoRename ? (
                <FieldDescription className="text-warning">
                  Cấp đích đã có thư mục trùng tên &ldquo;{trimmedRootName}&rdquo;. Khi lưu, hệ
                  thống sẽ tự động thêm hậu tố &ldquo;(Bản sao)&rdquo; để giữ an toàn dữ liệu cũ
                  (hoặc bạn có thể đổi tên ngay tại đây).
                </FieldDescription>
              ) : (
                <FieldDescription>
                  Toàn bộ thư mục con, bộ đề và Tag bên trong nhánh sẽ được giữ nguyên cấu trúc.
                </FieldDescription>
              )}
            </Field>
          </FieldGroup>
        </CardContent>
      </Card>

      {validation.data ? (
        <FolderBranchTreePreviewCard
          rootFolder={validation.data.rootFolder}
          displayRootName={trimmedRootName}
        />
      ) : null}

      <Separator />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button type="button" variant="outline" onClick={onBackToInput} disabled={isSubmitting}>
          <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
          Quay lại chỉnh JSON
        </Button>

        <Button type="button" onClick={handleSaveBranch} disabled={!canSave}>
          {isSubmitting ? (
            <Spinner data-icon="inline-start" />
          ) : (
            <SaveIcon data-icon="inline-start" aria-hidden="true" />
          )}
          {validation.valid ? 'Lưu nhánh thư mục' : 'Vui lòng sửa lỗi JSON trước khi lưu'}
        </Button>
      </div>
    </div>
  )
}
