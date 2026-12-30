'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { XIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { toast } from '@/components/ui/toast'
import { removeTagFromQuizSetAction } from '../actions'

export interface TagQuizSetRemoveButtonProps {
  quizSetId: string
  quizSetTitle: string
  tagId: string
  tagName: string
}

export function TagQuizSetRemoveButton({
  quizSetId,
  quizSetTitle,
  tagId,
  tagName,
}: TagQuizSetRemoveButtonProps) {
  const router = useRouter()
  const [isPending, startTransition] = React.useTransition()

  const handleRemove = () => {
    startTransition(async () => {
      try {
        const result = await removeTagFromQuizSetAction({ quizSetId, tagId })
        if (!result.ok) {
          toast.add({
            type: 'error',
            title: 'Không thể gỡ Tag',
            description: result.error,
          })
          return
        }

        toast.add({
          type: 'success',
          title: 'Đã gỡ Tag khỏi bộ đề',
          description: `Đã gỡ "#${tagName}" khỏi "${quizSetTitle}".`,
        })
        router.refresh()
      } catch {
        toast.add({
          type: 'error',
          title: 'Không thể gỡ Tag',
          description: 'Không thể kết nối tới máy chủ. Vui lòng thử lại.',
        })
      }
    })
  }

  return (
    <Button
      type="button"
      size="sm"
      variant="ghost"
      onClick={handleRemove}
      disabled={isPending}
      aria-label={`Gỡ Tag #${tagName} khỏi bộ đề ${quizSetTitle}`}
    >
      {isPending ? (
        <Spinner data-icon="inline-start" />
      ) : (
        <XIcon data-icon="inline-start" aria-hidden="true" />
      )}
      Gỡ Tag
    </Button>
  )
}
