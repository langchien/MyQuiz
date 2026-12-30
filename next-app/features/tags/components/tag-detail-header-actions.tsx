'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { PencilIcon, Trash2Icon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DeleteTagDialog } from './delete-tag-dialog'
import { TagFormDialog } from './tag-form-dialog'

export interface TagDetailHeaderActionsProps {
  tag: {
    id: string
    name: string
    quizSetCount: number
  }
}

export function TagDetailHeaderActions({ tag }: TagDetailHeaderActionsProps) {
  const router = useRouter()
  const [dialog, setDialog] = React.useState<'rename' | 'delete' | null>(null)

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" onClick={() => setDialog('rename')}>
          <PencilIcon data-icon="inline-start" aria-hidden="true" />
          Đổi tên Tag
        </Button>

        <Button type="button" variant="destructive" onClick={() => setDialog('delete')}>
          <Trash2Icon data-icon="inline-start" aria-hidden="true" />
          Xóa Tag
        </Button>
      </div>

      <TagFormDialog
        open={dialog === 'rename'}
        onOpenChange={(open) => {
          if (!open) setDialog(null)
        }}
        mode="rename"
        tag={tag}
        onSuccess={() => {
          router.refresh()
        }}
      />

      <DeleteTagDialog
        open={dialog === 'delete'}
        onOpenChange={(open) => {
          if (!open) setDialog(null)
        }}
        target={dialog === 'delete' ? tag : null}
        onDeleted={() => {
          router.push('/')
          router.refresh()
        }}
      />
    </>
  )
}
