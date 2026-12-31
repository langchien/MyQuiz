'use client'

import { useRouter } from 'next/navigation'
import { CreateFlashcardDeckDialog } from '@/features/flashcards/public-client'
import type { SidebarTagItem } from '@/features/tags/public-client'
import type { DeleteFolderResult, FolderTreeNode } from '../schemas'
import { DeleteFolderDialog, type DeleteFolderTarget } from './delete-folder-dialog'
import { FolderFormDialog } from './folder-form-dialog'
import { MoveItemDialog, type MoveItemTarget } from './move-item-dialog'

export type FolderSidebarDialogState =
  | { kind: 'create'; parentFolder: { id: string; name: string } | null }
  | { kind: 'rename'; folder: { id: string; name: string } }
  | { kind: 'move'; target: MoveItemTarget }
  | {
      kind: 'delete-folder'
      target: DeleteFolderTarget
      subtreeQuizSetIds: string[]
      subtreeDeckIds: string[]
    }
  | { kind: 'create-deck'; folderId: string }
  | null

export interface FolderTreeDialogsProps {
  dialogState: FolderSidebarDialogState
  onClose: () => void
  tree: FolderTreeNode[]
  availableTags: readonly SidebarTagItem[]
  onExpandFolder: (folderId: string | null) => void
  onFolderDeleted: (
    result: DeleteFolderResult,
    deleteMode: 'restrict' | 'move_to_parent' | 'delete_recursive',
  ) => void
}

export function FolderTreeDialogs({
  dialogState,
  onClose,
  tree,
  availableTags,
  onExpandFolder,
  onFolderDeleted,
}: FolderTreeDialogsProps) {
  const router = useRouter()

  return (
    <>
      <FolderFormDialog
        open={dialogState?.kind === 'create' || dialogState?.kind === 'rename'}
        onOpenChange={(open) => {
          if (!open) onClose()
        }}
        mode={dialogState?.kind === 'rename' ? 'rename' : 'create'}
        parentFolder={dialogState?.kind === 'create' ? dialogState.parentFolder : null}
        folder={dialogState?.kind === 'rename' ? dialogState.folder : null}
        onSuccess={(folder) => {
          if (folder.parentId) onExpandFolder(folder.parentId)
          router.refresh()
        }}
      />

      <MoveItemDialog
        open={dialogState?.kind === 'move'}
        onOpenChange={(open) => {
          if (!open) onClose()
        }}
        tree={tree}
        target={dialogState?.kind === 'move' ? dialogState.target : null}
        onSuccess={(destinationFolderId) => {
          onExpandFolder(destinationFolderId)
          router.refresh()
        }}
      />

      <DeleteFolderDialog
        open={dialogState?.kind === 'delete-folder'}
        onOpenChange={(open) => {
          if (!open) onClose()
        }}
        target={dialogState?.kind === 'delete-folder' ? dialogState.target : null}
        tree={tree}
        onDeleted={onFolderDeleted}
      />

      <CreateFlashcardDeckDialog
        open={dialogState?.kind === 'create-deck'}
        onOpenChange={(open) => {
          if (!open) onClose()
        }}
        tree={tree}
        availableTags={availableTags}
        defaultFolderId={dialogState?.kind === 'create-deck' ? dialogState.folderId : null}
      />
    </>
  )
}
