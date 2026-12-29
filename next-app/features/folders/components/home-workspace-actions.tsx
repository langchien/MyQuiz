'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { FolderPlusIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { FolderFormDialog } from './folder-form-dialog'

export interface HomeCreateFolderButtonProps {
  label?: string
  variant?: 'default' | 'outline' | 'secondary'
  disabled?: boolean
}

export function HomeCreateFolderButton({
  label = 'Tạo thư mục mới',
  variant = 'default',
  disabled = false,
}: HomeCreateFolderButtonProps) {
  const router = useRouter()
  const [open, setOpen] = React.useState(false)

  return (
    <>
      <Button type="button" variant={variant} onClick={() => setOpen(true)} disabled={disabled}>
        <FolderPlusIcon data-icon="inline-start" aria-hidden="true" />
        {label}
      </Button>

      <FolderFormDialog
        open={open}
        onOpenChange={setOpen}
        mode="create"
        parentFolder={null}
        onSuccess={(created) => {
          router.push(`/folders/${created.id}`)
          router.refresh()
        }}
      />
    </>
  )
}
