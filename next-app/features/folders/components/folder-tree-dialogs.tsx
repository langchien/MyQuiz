'use client'

import { useRouter } from 'next/navigation'
import {
  CreateFlashcardDeckDialog,
  DeleteFlashcardDeckDialog,
  MoveFlashcardDeckDialog,
  type DeleteFlashcardDeckTarget,
  type MoveFlashcardDeckTarget,
} from '@/features/flashcards/public-client'
import type { SidebarTagItem } from '@/features/tags/public-client'
import type { DeleteFolderResult, FolderTreeNode } from '../schemas'
import { DeleteFolderDialog, type DeleteFolderTarget } from './delete-folder-dialog'
import { DeleteQuizSetDialog, type DeleteQuizSetTarget } from './delete-quiz-set-dialog'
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
  | { kind: 'delete-quiz-set'; target: DeleteQuizSetTarget }
  | { kind: 'create-deck'; folderId: string }
  | { kind: 'move-deck'; target: MoveFlashcardDeckTarget }
  | { kind: 'delete-deck'; target: DeleteFlashcardDeckTarget }
  | null

export interface FolderTreeDialogsProps {
  dialogState: FolderSidebarDialogState
  onClose: () => void
  tree: FolderTreeNode[]
  availableTags: readonly SidebarTagItem[]
  activeQuizSetId: string | null
  activeFlashcardDeckId: string | null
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
  activeQuizSetId,
  activeFlashcardDeckId,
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

      <DeleteQuizSetDialog
        open={dialogState?.kind === 'delete-quiz-set'}
        onOpenChange={(open) => {
          if (!open) onClose()
        }}
        target={dialogState?.kind === 'delete-quiz-set' ? dialogState.target : null}
        onDeleted={(deleted) => {
          if (activeQuizSetId === deleted.id) router.push(`/folders/${deleted.folderId}`)
          router.refresh()
        }}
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

      <MoveFlashcardDeckDialog
        open={dialogState?.kind === 'move-deck'}
        onOpenChange={(open) => {
          if (!open) onClose()
        }}
        tree={tree}
        target={dialogState?.kind === 'move-deck' ? dialogState.target : null}
        onMoved={(destinationFolderId) => {
          onExpandFolder(destinationFolderId)
          router.refresh()
        }}
      />

      <DeleteFlashcardDeckDialog
        open={dialogState?.kind === 'delete-deck'}
        onOpenChange={(open) => {
          if (!open) onClose()
        }}
        target={dialogState?.kind === 'delete-deck' ? dialogState.target : null}
        onDeleted={(deleted) => {
          if (activeFlashcardDeckId === deleted.id) {
            router.push(`/flashcards/folders/${deleted.folderId}`)
          }
          router.refresh()
        }}
      />
    </>
  )
}
