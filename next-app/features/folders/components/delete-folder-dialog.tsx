'use client'

import * as React from 'react'
import { AlertTriangleIcon } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { toast } from '@/components/ui/toast'
import { deleteFolderAction } from '../actions'
import type { DeleteFolderResult, FolderSubtreeStats, FolderTreeNode } from '../schemas'
import { flattenFolderOptions } from '../tree'

export interface DeleteFolderTarget {
  id: string
  name: string
  parentId: string | null
  parentName: string | null
  stats: FolderSubtreeStats
}

export interface DeleteFolderDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  target: DeleteFolderTarget | null
  tree: FolderTreeNode[]
  onDeleted?: (
    result: DeleteFolderResult,
    mode: 'restrict' | 'move_to_parent' | 'delete_recursive',
  ) => void
}

interface DeleteFolderBodyProps {
  target: DeleteFolderTarget
  tree: FolderTreeNode[]
  onClose: () => void
  onDeleted?: (
    result: DeleteFolderResult,
    mode: 'restrict' | 'move_to_parent' | 'delete_recursive',
  ) => void
}

function DeleteFolderBody({ target, tree, onClose, onDeleted }: DeleteFolderBodyProps) {
  const totalItemsInSubtree = target.stats.quizSetCount + target.stats.flashcardDeckCount
  const directItemsCount = target.stats.directQuizSetCount + target.stats.directFlashcardDeckCount
  const isEmpty = target.stats.subfolderCount === 0 && totalItemsInSubtree === 0
  const needsReassignDropdown = target.parentId === null && directItemsCount > 0

  const reassignOptions = React.useMemo(() => {
    const excluded = new Set<string>([target.id])
    return flattenFolderOptions(tree, { excludeIds: excluded })
      .filter((opt) => !opt.disabled)
      .map((opt) => ({ label: opt.pathLabel, value: opt.id }))
  }, [tree, target.id])

  const canMoveOut = !needsReassignDropdown || reassignOptions.length > 0

  const [mode, setMode] = React.useState<'move_to_parent' | 'delete_recursive'>(
    canMoveOut ? 'move_to_parent' : 'delete_recursive',
  )
  const [reassignTargetId, setReassignTargetId] = React.useState<string | null>(
    reassignOptions[0]?.value ?? null,
  )
  const [confirmText, setConfirmText] = React.useState('')
  const [confirmChecked, setConfirmChecked] = React.useState(false)
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)
  const [isPending, startTransition] = React.useTransition()

  const idPrefix = React.useId()
  const requiresNameMatch = !isEmpty && mode === 'delete_recursive' && totalItemsInSubtree > 0
  const requiresCheckbox = !isEmpty && mode === 'delete_recursive' && totalItemsInSubtree === 0

  const isConfirmReady = isEmpty
    ? true
    : mode === 'move_to_parent'
      ? canMoveOut && (!needsReassignDropdown || Boolean(reassignTargetId))
      : requiresNameMatch
        ? confirmText.trim() === target.name
        : confirmChecked

  const handleConfirm = () => {
    setErrorMessage(null)

    startTransition(async () => {
      const effectiveMode = isEmpty ? 'restrict' : mode
      const result = await deleteFolderAction({
        id: target.id,
        mode: effectiveMode,
        reassignQuizSetsToFolderId:
          effectiveMode === 'move_to_parent' && needsReassignDropdown
            ? reassignTargetId
            : undefined,
      })

      if (!result.ok) {
        setErrorMessage(result.error)
        return
      }

      if (effectiveMode === 'move_to_parent') {
        const deckSuffix =
          result.data.movedFlashcardDeckCount > 0
            ? `, ${result.data.movedFlashcardDeckCount} bộ thẻ Flashcard`
            : ''
        toast.add({
          type: 'success',
          title: 'Đã xóa thư mục và bảo toàn dữ liệu',
          description: `Đã xóa "${target.name}" và chuyển ${result.data.movedFolderCount} thư mục con, ${result.data.movedQuizSetCount} bộ đề${deckSuffix} sang vị trí mới.`,
        })
      } else if (effectiveMode === 'delete_recursive') {
        const deckSuffix =
          result.data.deletedFlashcardDeckCount > 0
            ? `, ${result.data.deletedFlashcardDeckCount} bộ thẻ Flashcard`
            : ''
        toast.add({
          type: 'success',
          title: 'Đã xóa nhánh thư mục',
          description: `Đã xóa ${result.data.deletedFolderCount} thư mục, ${result.data.deletedQuizSetCount} bộ đề${deckSuffix}. Lịch sử làm bài cũ vẫn được giữ nguyên.`,
        })
      } else {
        toast.add({
          type: 'success',
          title: 'Đã xóa thư mục',
          description: `Thư mục "${target.name}" đã được xóa.`,
        })
      }

      onDeleted?.(result.data, effectiveMode)
      onClose()
    })
  }

  return (
    <>
      <AlertDialogHeader>
        <AlertDialogTitle>Xóa thư mục &ldquo;{target.name}&rdquo;?</AlertDialogTitle>
        <AlertDialogDescription>
          {isEmpty
            ? 'Thư mục này hiện đang trống và có thể xóa ngay.'
            : 'Thư mục này đang chứa dữ liệu bên trong. Hãy chọn cách xử lý an toàn trước khi xóa.'}
        </AlertDialogDescription>
      </AlertDialogHeader>

      {!isEmpty ? (
        <div className="flex flex-col gap-4">
          <Alert variant="destructive">
            <AlertTriangleIcon />
            <AlertTitle>Thư mục không rỗng</AlertTitle>
            <AlertDescription>
              Đang chứa {target.stats.subfolderCount} thư mục con, {target.stats.quizSetCount} bộ đề
              trắc nghiệm
              {target.stats.flashcardDeckCount > 0
                ? ` và ${target.stats.flashcardDeckCount} bộ thẻ Flashcard`
                : ''}{' '}
              trong toàn bộ nhánh này.
            </AlertDescription>
          </Alert>

          <FieldSet>
            <FieldLegend variant="label">Chọn cách xử lý dữ liệu bên trong</FieldLegend>
            <RadioGroup
              value={mode}
              onValueChange={(value) => {
                if (value === 'move_to_parent' || value === 'delete_recursive') {
                  setMode(value)
                  setErrorMessage(null)
                }
              }}
              disabled={isPending}
            >
              <Field orientation="horizontal" data-disabled={!canMoveOut}>
                <RadioGroupItem
                  id={`${idPrefix}-move`}
                  value="move_to_parent"
                  disabled={!canMoveOut || isPending}
                />
                <FieldContent>
                  <FieldLabel htmlFor={`${idPrefix}-move`} className="font-medium">
                    Chuyển dữ liệu ra ngoài rồi xóa thư mục
                  </FieldLabel>
                  <FieldDescription>
                    {target.parentId !== null
                      ? `Đưa thư mục con, bộ đề và bộ thẻ Flashcard trực tiếp lên thư mục cha "${target.parentName ?? 'cấp trên'}".`
                      : needsReassignDropdown
                        ? canMoveOut
                          ? 'Đưa thư mục con lên cấp gốc và chuyển bộ đề/bộ thẻ trực tiếp sang thư mục đích bên dưới.'
                          : 'Không thể chuyển vì chưa có thư mục nào khác để nhận dữ liệu trực tiếp.'
                        : 'Đưa toàn bộ thư mục con trực tiếp lên cấp cao nhất (thư mục gốc).'}
                  </FieldDescription>
                </FieldContent>
              </Field>

              <Field orientation="horizontal">
                <RadioGroupItem
                  id={`${idPrefix}-recursive`}
                  value="delete_recursive"
                  disabled={isPending}
                />
                <FieldContent>
                  <FieldLabel
                    htmlFor={`${idPrefix}-recursive`}
                    className="text-destructive font-medium"
                  >
                    Xóa vĩnh viễn toàn bộ nhánh
                  </FieldLabel>
                  <FieldDescription>
                    Xóa thư mục cùng toàn bộ thư mục con, bộ đề trắc nghiệm và bộ thẻ Flashcard bên
                    trong. Lịch sử làm bài trắc nghiệm cũ vẫn được bảo toàn.
                  </FieldDescription>
                </FieldContent>
              </Field>
            </RadioGroup>
          </FieldSet>

          {mode === 'move_to_parent' && needsReassignDropdown && canMoveOut ? (
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor={`${idPrefix}-reassign`}>
                  Thư mục nhận bộ đề trực tiếp
                </FieldLabel>
                <Select
                  items={reassignOptions}
                  value={reassignTargetId}
                  onValueChange={(value) => {
                    setReassignTargetId(value)
                    setErrorMessage(null)
                  }}
                  disabled={isPending}
                >
                  <SelectTrigger id={`${idPrefix}-reassign`} className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent alignItemWithTrigger={false}>
                    <SelectGroup>
                      {reassignOptions.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>
            </FieldGroup>
          ) : null}

          {requiresNameMatch ? (
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor={`${idPrefix}-confirm-name`}>
                  Nhập đúng tên thư mục &ldquo;{target.name}&rdquo; để xác nhận
                </FieldLabel>
                <Input
                  id={`${idPrefix}-confirm-name`}
                  value={confirmText}
                  onChange={(event) => setConfirmText(event.target.value)}
                  placeholder={target.name}
                  disabled={isPending}
                  autoComplete="off"
                />
              </Field>
            </FieldGroup>
          ) : null}

          {requiresCheckbox ? (
            <Field orientation="horizontal">
              <Checkbox
                id={`${idPrefix}-confirm-check`}
                checked={confirmChecked}
                onCheckedChange={(checked) => setConfirmChecked(checked === true)}
                disabled={isPending}
              />
              <FieldLabel htmlFor={`${idPrefix}-confirm-check`} className="font-normal">
                Tôi xác nhận xóa vĩnh viễn toàn bộ {target.stats.subfolderCount + 1} thư mục trong
                nhánh này.
              </FieldLabel>
            </Field>
          ) : null}
        </div>
      ) : null}

      {errorMessage ? <FieldError>{errorMessage}</FieldError> : null}

      <AlertDialogFooter>
        <AlertDialogCancel disabled={isPending}>Hủy</AlertDialogCancel>
        <AlertDialogAction
          variant="destructive"
          onClick={handleConfirm}
          disabled={isPending || !isConfirmReady}
        >
          {isPending ? <Spinner data-icon="inline-start" /> : null}
          {!isEmpty && mode === 'delete_recursive'
            ? 'Xóa vĩnh viễn nhánh'
            : !isEmpty && mode === 'move_to_parent'
              ? 'Chuyển dữ liệu & Xóa'
              : 'Xóa thư mục'}
        </AlertDialogAction>
      </AlertDialogFooter>
    </>
  )
}

export function DeleteFolderDialog({
  open,
  onOpenChange,
  target,
  tree,
  onDeleted,
}: DeleteFolderDialogProps) {
  const bodyKey = target ? `${target.id}-${open ? 'open' : 'closed'}` : 'empty'

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="sm:max-w-lg">
        {open && target ? (
          <DeleteFolderBody
            key={bodyKey}
            target={target}
            tree={tree}
            onClose={() => onOpenChange(false)}
            onDeleted={onDeleted}
          />
        ) : null}
      </AlertDialogContent>
    </AlertDialog>
  )
}
