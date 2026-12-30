'use client'

import * as React from 'react'
import { FilePlus2Icon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { SidebarTagItem } from '@/features/tags/public-client'
import { CreateQuizSetDialog } from './create-quiz-set-dialog'

export interface CreateQuizSetButtonProps {
  folderId: string
  folderName: string
  availableTags?: readonly SidebarTagItem[]
  variant?: React.ComponentProps<typeof Button>['variant']
  size?: React.ComponentProps<typeof Button>['size']
  label?: string
}

export function CreateQuizSetButton({
  folderId,
  folderName,
  availableTags = [],
  variant = 'outline',
  size = 'default',
  label = 'Tạo bộ đề mới',
}: CreateQuizSetButtonProps) {
  const [open, setOpen] = React.useState(false)

  return (
    <>
      <Button type="button" variant={variant} size={size} onClick={() => setOpen(true)}>
        <FilePlus2Icon data-icon="inline-start" aria-hidden="true" />
        {label}
      </Button>

      <CreateQuizSetDialog
        open={open}
        onOpenChange={setOpen}
        folderId={folderId}
        folderName={folderName}
        availableTags={availableTags}
      />
    </>
  )
}
