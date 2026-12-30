'use client'

import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ClockIcon,
  DownloadIcon,
  FolderInputIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlayIcon,
  RotateCcwIcon,
  Trash2Icon,
} from 'lucide-react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Spinner } from '@/components/ui/spinner'
import { toast } from '@/components/ui/toast'
import type { FolderTreeNode } from '@/features/folders/schemas'
import { downloadJsonExport } from '@/features/import-export/public-client'
import { resetDeckProgressAction } from '../actions'
import { getFlashcardDeckExportUrl } from '../public-client'
import { DeleteFlashcardDeckDialog } from './delete-flashcard-deck-dialog'
import { MoveFlashcardDeckDialog } from './move-flashcard-deck-dialog'

export interface FlashcardDeckDetailActionsProps {
  deck: {
    id: string
    folderId: string
    title: string
  }
  totalCards: number
  dueCards: number
  hasReviewedAny: boolean
  tree: FolderTreeNode[]
}

export function FlashcardDeckDetailActions({
  deck,
  totalCards,
  dueCards,
  hasReviewedAny,
  tree,
}: FlashcardDeckDetailActionsProps) {
  const router = useRouter()
  const [moveOpen, setMoveOpen] = React.useState(false)
  const [deleteOpen, setDeleteOpen] = React.useState(false)
  const [resetOpen, setResetOpen] = React.useState(false)
  const [isExporting, setIsExporting] = React.useState(false)
  const [isResetting, startResetTransition] = React.useTransition()

  const handleExport = async () => {
    setIsExporting(true)
    try {
      await downloadJsonExport(getFlashcardDeckExportUrl(deck.id), {
        fallbackFilename: 'geminiquiz-flashcard-deck.json',
        successTitle: 'Đã xuất bộ thẻ Flashcard JSON',
      })
    } finally {
      setIsExporting(false)
    }
  }

  const handleResetProgress = () => {
    startResetTransition(async () => {
      const result = await resetDeckProgressAction({ deckId: deck.id })
      if (!result.ok) {
        toast.add({
          type: 'error',
          title: 'Đặt lại tiến độ thất bại',
          description: result.error,
        })
        return
      }
      toast.add({
        type: 'success',
        title: 'Đã đặt lại lịch ôn SRS',
        description: `Toàn bộ ${totalCards} thẻ trong "${deck.title}" đã trở về trạng thái Mới.`,
      })
      setResetOpen(false)
      router.refresh()
    })
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {totalCards > 0 ? (
        <>
          {dueCards > 0 ? (
            <Button render={<Link href={`/flashcards/${deck.id}/study?mode=due`} />} nativeButton={false}>
              <ClockIcon data-icon="inline-start" aria-hidden="true" />
              Ôn thẻ đến hạn ({dueCards})
            </Button>
          ) : (
            <Button type="button" disabled>
              <ClockIcon data-icon="inline-start" aria-hidden="true" />
              Ôn thẻ đến hạn (0)
            </Button>
          )}

          <Button
            variant={dueCards > 0 ? 'secondary' : 'default'}
            render={<Link href={`/flashcards/${deck.id}/study?mode=free`} />}
            nativeButton={false}
          >
            <PlayIcon data-icon="inline-start" aria-hidden="true" />
            Ôn tự do toàn bộ ({totalCards})
          </Button>
        </>
      ) : null}

      <Button
        variant="outline"
        render={<Link href={`/flashcards/${deck.id}/edit`} />}
        nativeButton={false}
      >
        <PencilIcon data-icon="inline-start" aria-hidden="true" />
        Chỉnh sửa bộ thẻ
      </Button>

      <Button
        type="button"
        variant="outline"
        disabled={totalCards === 0 || isExporting}
        onClick={() => {
          void handleExport()
        }}
      >
        {isExporting ? (
          <Spinner data-icon="inline-start" />
        ) : (
          <DownloadIcon data-icon="inline-start" aria-hidden="true" />
        )}
        Xuất JSON
      </Button>

      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Thao tác thêm với bộ thẻ"
            />
          }
        >
          <MoreHorizontalIcon aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-48">
          <DropdownMenuGroup>
            <DropdownMenuItem onClick={() => setMoveOpen(true)}>
              <FolderInputIcon aria-hidden="true" />
              Di chuyển sang thư mục khác...
            </DropdownMenuItem>
            <DropdownMenuItem
              disabled={!hasReviewedAny}
              onClick={() => setResetOpen(true)}
            >
              <RotateCcwIcon aria-hidden="true" />
              Đặt lại tiến độ SRS
            </DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuItem variant="destructive" onClick={() => setDeleteOpen(true)}>
              <Trash2Icon aria-hidden="true" />
              Xóa bộ thẻ
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>

      <MoveFlashcardDeckDialog
        open={moveOpen}
        onOpenChange={setMoveOpen}
        tree={tree}
        target={{ id: deck.id, title: deck.title, currentFolderId: deck.folderId }}
        onMoved={() => router.refresh()}
      />

      <DeleteFlashcardDeckDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        target={{ id: deck.id, title: deck.title, folderId: deck.folderId }}
        onDeleted={(deleted) => {
          router.push(`/flashcards/folders/${deleted.folderId}`)
          router.refresh()
        }}
      />

      <AlertDialog open={resetOpen} onOpenChange={setResetOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Đặt lại toàn bộ tiến độ SRS?</AlertDialogTitle>
            <AlertDialogDescription>
              Mọi thẻ trong &ldquo;{deck.title}&rdquo; sẽ trở về trạng thái <strong>Mới</strong> và
              đến hạn ôn lại ngay lập tức. Nội dung thẻ và hình ảnh vẫn được giữ nguyên.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isResetting}>Hủy</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={isResetting}
              onClick={handleResetProgress}
            >
              {isResetting ? <Spinner data-icon="inline-start" /> : null}
              Đặt lại tiến độ
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
