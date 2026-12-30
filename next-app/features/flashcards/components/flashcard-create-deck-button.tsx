'use client'

import * as React from 'react'
import { PlusIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { FolderTreeNode } from '@/features/folders/schemas'
import type { SidebarTagItem } from '@/features/tags/public-client'
import { CreateFlashcardDeckDialog } from './create-flashcard-deck-dialog'

export interface CreateFlashcardDeckButtonProps {
  tree: FolderTreeNode[]
  availableTags?: readonly SidebarTagItem[]
  defaultFolderId?: string | null
  label?: string
  variant?: 'default' | 'outline' | 'secondary'
  disabled?: boolean
}

export function CreateFlashcardDeckButton({
  tree,
  availableTags = [],
  defaultFolderId = null,
  label = 'Tạo bộ thẻ mới',
  variant = 'default',
  disabled = false,
}: CreateFlashcardDeckButtonProps) {
  const [open, setOpen] = React.useState(false)

  return (
    <>
      <Button
        type="button"
        variant={variant}
        disabled={disabled || tree.length === 0}
        onClick={() => setOpen(true)}
      >
        <PlusIcon data-icon="inline-start" aria-hidden="true" />
        {label}
      </Button>

      <CreateFlashcardDeckDialog
        open={open}
        onOpenChange={setOpen}
        tree={tree}
        availableTags={availableTags}
        defaultFolderId={defaultFolderId}
      />
    </>
  )
}
