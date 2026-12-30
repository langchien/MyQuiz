'use client'

import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { TagIcon, XIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { toast } from '@/components/ui/toast'
import { compareTags } from '@/lib/tag-utils'
import { cn } from '@/lib/utils'
import {
  addTagToQuizSetAction,
  createAndAttachTagAction,
  removeTagFromQuizSetAction,
} from '../actions'
import type { SidebarTagItem, TagSummary } from '../schemas'
import { TagPickerPopover } from './tag-picker-popover'

export interface QuizSetTagBarProps {
  quizSetId: string
  initialTags: readonly TagSummary[]
  allTags: readonly SidebarTagItem[]
  className?: string
  showLabel?: boolean
}

export function QuizSetTagBar({
  quizSetId,
  initialTags,
  allTags,
  className,
  showLabel = false,
}: QuizSetTagBarProps) {
  const router = useRouter()

  const [prevInitialTags, setPrevInitialTags] = React.useState(initialTags)
  const [prevAllTags, setPrevAllTags] = React.useState(allTags)
  const [tags, setTags] = React.useState<TagSummary[]>(() => [...initialTags].sort(compareTags))
  const [knownTags, setKnownTags] = React.useState<SidebarTagItem[]>(() =>
    [...allTags].sort(compareTags),
  )

  if (initialTags !== prevInitialTags) {
    setPrevInitialTags(initialTags)
    setTags([...initialTags].sort(compareTags))
  }

  if (allTags !== prevAllTags) {
    setPrevAllTags(allTags)
    setKnownTags([...allTags].sort(compareTags))
  }

  const [busyTagId, setBusyTagId] = React.useState<string | null>(null)
  const [isCreating, setIsCreating] = React.useState(false)

  const selectedTagIds = React.useMemo(() => tags.map((tag) => tag.id), [tags])

  const handleToggleExistingTag = async (tag: SidebarTagItem, nextSelected: boolean) => {
    if (busyTagId !== null || isCreating) {
      return
    }
    setBusyTagId(tag.id)

    try {
      if (nextSelected) {
        const result = await addTagToQuizSetAction({ quizSetId, tagId: tag.id })
        if (!result.ok) {
          toast.add({
            type: 'error',
            title: 'Không thể gắn Tag',
            description: result.error,
          })
          return
        }

        setTags((prev) =>
          prev.some((item) => item.id === result.data.tag.id)
            ? prev
            : [...prev, result.data.tag].sort(compareTags),
        )
        if (result.data.attached) {
          setKnownTags((prev) =>
            prev.map((item) =>
              item.id === tag.id ? { ...item, quizSetCount: item.quizSetCount + 1 } : item,
            ),
          )
          toast.add({
            type: 'success',
            title: 'Đã gắn Tag',
            description: `Đã gắn "#${result.data.tag.name}" vào bộ đề.`,
          })
        }
        router.refresh()
        return
      }

      const result = await removeTagFromQuizSetAction({ quizSetId, tagId: tag.id })
      if (!result.ok) {
        toast.add({
          type: 'error',
          title: 'Không thể gỡ Tag',
          description: result.error,
        })
        return
      }

      setTags((prev) => prev.filter((item) => item.id !== tag.id))
      if (result.data.detached) {
        setKnownTags((prev) =>
          prev.map((item) =>
            item.id === tag.id
              ? { ...item, quizSetCount: Math.max(0, item.quizSetCount - 1) }
              : item,
          ),
        )
        toast.add({
          type: 'success',
          title: 'Đã gỡ Tag',
          description: `Đã gỡ "#${tag.name}" khỏi bộ đề.`,
        })
      }
      router.refresh()
    } catch {
      toast.add({
        type: 'error',
        title: 'Thao tác Tag thất bại',
        description: 'Không thể kết nối tới máy chủ. Vui lòng thử lại.',
      })
    } finally {
      setBusyTagId(null)
    }
  }

  const handleRemoveTag = async (tag: TagSummary) => {
    const matched = knownTags.find((item) => item.id === tag.id) ?? {
      ...tag,
      quizSetCount: 1,
      flashcardDeckCount: 0,
    }
    await handleToggleExistingTag(matched, false)
  }

  const handleCreateAndAttach = async (name: string) => {
    if (busyTagId !== null || isCreating) {
      return
    }
    setIsCreating(true)

    try {
      const result = await createAndAttachTagAction({ quizSetId, name })
      if (!result.ok) {
        toast.add({
          type: 'error',
          title: 'Không thể tạo và gắn Tag',
          description: result.error,
        })
        return
      }

      const { tag, created, attached } = result.data
      setTags((prev) =>
        prev.some((item) => item.id === tag.id) ? prev : [...prev, tag].sort(compareTags),
      )
      setKnownTags((prev) => {
        const exists = prev.some((item) => item.id === tag.id)
        if (!exists) {
          return [...prev, { ...tag, quizSetCount: attached ? 1 : 0, flashcardDeckCount: 0 }].sort(
            compareTags,
          )
        }
        return prev.map((item) =>
          item.id === tag.id && attached ? { ...item, quizSetCount: item.quizSetCount + 1 } : item,
        )
      })

      toast.add({
        type: 'success',
        title: created ? 'Đã tạo và gắn Tag mới' : 'Đã gắn Tag',
        description: created
          ? `Đã tạo "#${tag.name}" và gắn vào bộ đề.`
          : `Đã gắn "#${tag.name}" vào bộ đề.`,
      })
      router.refresh()
    } catch {
      toast.add({
        type: 'error',
        title: 'Không thể tạo và gắn Tag',
        description: 'Không thể kết nối tới máy chủ. Vui lòng thử lại.',
      })
    } finally {
      setIsCreating(false)
    }
  }

  return (
    <div className={cn('flex flex-wrap items-center gap-1.5', className)}>
      {showLabel ? (
        <span className="text-muted-foreground mr-1 inline-flex items-center gap-1 text-xs font-medium">
          <TagIcon className="size-3.5" aria-hidden="true" />
          Tag:
        </span>
      ) : null}

      {tags.map((tag) => {
        const isRemoving = busyTagId === tag.id
        return (
          <div
            key={tag.id}
            className="bg-secondary text-secondary-foreground inline-flex h-6 max-w-52 items-center gap-0.5 rounded-2xl pr-1 pl-2.5 text-xs font-medium"
          >
            <Link
              href={`/tags/${tag.id}`}
              title={`Xem tất cả bộ đề gắn #${tag.name}`}
              className="hover:text-foreground focus-visible:ring-ring truncate rounded-sm outline-none hover:underline focus-visible:ring-2"
            >
              #{tag.name}
            </Link>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              className="text-muted-foreground hover:text-foreground size-4 shrink-0 rounded-full"
              aria-label={`Gỡ Tag #${tag.name}`}
              disabled={busyTagId !== null || isCreating}
              onClick={() => handleRemoveTag(tag)}
            >
              {isRemoving ? (
                <Spinner className="size-2.5" />
              ) : (
                <XIcon className="size-3" aria-hidden="true" />
              )}
            </Button>
          </div>
        )
      })}

      <TagPickerPopover
        availableTags={knownTags}
        selectedTagIds={selectedTagIds}
        busyTagId={busyTagId}
        isCreating={isCreating}
        disabled={isCreating}
        triggerLabel={tags.length === 0 ? 'Gắn Tag' : 'Thêm Tag'}
        onToggleExistingTag={handleToggleExistingTag}
        onCreateTagName={handleCreateAndAttach}
      />
    </div>
  )
}
