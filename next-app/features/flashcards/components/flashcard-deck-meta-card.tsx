'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { SaveIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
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
import { toast } from '@/components/ui/toast'
import type { FolderTreeNode } from '@/features/folders/schemas'
import { flattenFolderOptions } from '@/features/folders/tree'
import type { SidebarTagItem, TagSummary } from '@/features/tags/public-client'
import { updateFlashcardDeckMetadataAction } from '../actions'
import { DECK_DESCRIPTION_MAX_LENGTH, DECK_TITLE_MAX_LENGTH } from '../schemas'
import { FlashcardDeckTagBar } from './flashcard-deck-tag-bar'

export interface FlashcardDeckMetaCardProps {
  deck: {
    id: string
    folderId: string
    title: string
    description: string | null
  }
  tags: readonly TagSummary[]
  tree: FolderTreeNode[]
  availableTags: readonly SidebarTagItem[]
}

export function FlashcardDeckMetaCard({
  deck,
  tags,
  tree,
  availableTags,
}: FlashcardDeckMetaCardProps) {
  const router = useRouter()
  const titleId = React.useId()
  const descId = React.useId()
  const folderIdField = React.useId()

  const [title, setTitle] = React.useState(deck.title)
  const [description, setDescription] = React.useState(deck.description ?? '')
  const [folderId, setFolderId] = React.useState(deck.folderId)
  const [metaError, setMetaError] = React.useState<string | null>(null)
  const [isSavingMeta, startSaveMeta] = React.useTransition()

  const folderOptions = React.useMemo(
    () =>
      flattenFolderOptions(tree)
        .filter((opt) => !opt.disabled)
        .map((opt) => ({ label: opt.pathLabel, value: opt.id })),
    [tree],
  )

  const isMetaDirty =
    title.trim() !== deck.title ||
    (description.trim() || null) !== deck.description ||
    folderId !== deck.folderId

  const handleSaveMeta = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (title.trim().length === 0) {
      setMetaError('Tên bộ thẻ không được để trống.')
      return
    }
    setMetaError(null)
    startSaveMeta(async () => {
      const result = await updateFlashcardDeckMetadataAction({
        deckId: deck.id,
        title: title.trim(),
        description: description.trim().length > 0 ? description.trim() : null,
        folderId,
      })
      if (!result.ok) {
        setMetaError(result.error)
        return
      }
      toast.add({
        type: 'success',
        title: 'Đã cập nhật thông tin bộ thẻ',
      })
      router.refresh()
    })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Thông tin bộ thẻ &amp; Tag</CardTitle>
        <CardDescription>
          Chỉnh sửa tên, mô tả, thư mục lưu trữ và Tag phân loại của bộ thẻ Flashcard.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <form onSubmit={handleSaveMeta} className="flex flex-col gap-4">
          <FieldGroup>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor={titleId}>Tên bộ thẻ</FieldLabel>
                <Input
                  id={titleId}
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  maxLength={DECK_TITLE_MAX_LENGTH}
                  disabled={isSavingMeta}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor={folderIdField}>Thư mục lưu trữ</FieldLabel>
                <Select
                  items={folderOptions}
                  value={folderId}
                  onValueChange={(value) => {
                    if (value) setFolderId(value)
                  }}
                  disabled={isSavingMeta}
                >
                  <SelectTrigger id={folderIdField} className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent alignItemWithTrigger={false}>
                    <SelectGroup>
                      {folderOptions.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>
            </div>
            <Field>
              <FieldLabel htmlFor={descId}>Mô tả ngắn</FieldLabel>
              <Textarea
                id={descId}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                maxLength={DECK_DESCRIPTION_MAX_LENGTH}
                rows={2}
                disabled={isSavingMeta}
              />
            </Field>
          </FieldGroup>
          {metaError ? <FieldError>{metaError}</FieldError> : null}
          <div className="flex justify-end">
            <Button type="submit" size="sm" disabled={isSavingMeta || !isMetaDirty}>
              {isSavingMeta ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <SaveIcon data-icon="inline-start" aria-hidden="true" />
              )}
              Lưu thông tin bộ thẻ
            </Button>
          </div>
        </form>

        <Separator />

        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium">Tag phân loại</span>
          <FlashcardDeckTagBar deckId={deck.id} tags={tags} availableTags={availableTags} />
        </div>
      </CardContent>
    </Card>
  )
}
