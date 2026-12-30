'use client'

import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { CheckIcon, HashIcon, PencilIcon, XIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { toast } from '@/components/ui/toast'
import {
  TagPickerField,
  type SidebarTagItem,
  type TagSummary,
} from '@/features/tags/public-client'
import { setFlashcardDeckTagsAction } from '../actions'

export interface FlashcardDeckTagBarProps {
  deckId: string
  tags: readonly TagSummary[]
  availableTags: readonly SidebarTagItem[]
}

export function FlashcardDeckTagBar({ deckId, tags, availableTags }: FlashcardDeckTagBarProps) {
  const router = useRouter()
  const [editing, setEditing] = React.useState(false)
  const [selectedTagIds, setSelectedTagIds] = React.useState<string[]>(() => tags.map((t) => t.id))
  const [pendingNewTagNames, setPendingNewTagNames] = React.useState<string[]>([])
  const [isPending, startTransition] = React.useTransition()

  const handleOpenEdit = () => {
    setSelectedTagIds(tags.map((t) => t.id))
    setPendingNewTagNames([])
    setEditing(true)
  }

  const handleSave = () => {
    startTransition(async () => {
      const result = await setFlashcardDeckTagsAction({
        deckId,
        tagIds: selectedTagIds,
        newTagNames: pendingNewTagNames,
      })

      if (!result.ok) {
        toast.add({
          type: 'error',
          title: 'Cập nhật Tag thất bại',
          description: result.error,
        })
        return
      }

      toast.add({
        type: 'success',
        title: 'Đã cập nhật Tag cho bộ thẻ',
        description:
          result.data.tags.length > 0
            ? `Bộ thẻ hiện có ${result.data.tags.length} Tag.`
            : 'Đã gỡ tất cả Tag khỏi bộ thẻ.',
      })
      setEditing(false)
      router.refresh()
    })
  }

  if (editing) {
    return (
      <div className="border-border bg-muted/20 flex flex-col gap-3 rounded-xl border p-3">
        <TagPickerField
          availableTags={availableTags}
          selectedTagIds={selectedTagIds}
          pendingNewTagNames={pendingNewTagNames}
          onSelectedTagIdsChange={setSelectedTagIds}
          onPendingNewTagNamesChange={setPendingNewTagNames}
          disabled={isPending}
        />
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={isPending}
            onClick={() => setEditing(false)}
          >
            <XIcon data-icon="inline-start" aria-hidden="true" />
            Hủy
          </Button>
          <Button type="button" size="sm" disabled={isPending} onClick={handleSave}>
            {isPending ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <CheckIcon data-icon="inline-start" aria-hidden="true" />
            )}
            Lưu Tag
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {tags.length > 0 ? (
        tags.map((tag) => (
          <Link
            key={tag.id}
            href={`/flashcards/tags/${tag.id}`}
            className="focus-visible:ring-ring rounded-full outline-none focus-visible:ring-2"
          >
            <Badge variant="secondary" className="hover:bg-accent gap-1 transition-colors">
              <HashIcon className="size-3" aria-hidden="true" />
              {tag.name}
            </Badge>
          </Link>
        ))
      ) : (
        <span className="text-muted-foreground text-xs">Chưa gắn Tag nào</span>
      )}

      <Button type="button" variant="ghost" size="xs" onClick={handleOpenEdit}>
        <PencilIcon data-icon="inline-start" aria-hidden="true" />
        {tags.length > 0 ? 'Sửa Tag' : 'Gắn Tag'}
      </Button>
    </div>
  )
}
