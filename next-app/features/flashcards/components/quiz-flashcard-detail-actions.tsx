'use client'

import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ClockIcon,
  FileTextIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlayIcon,
  PowerOffIcon,
  RotateCcwIcon,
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
import {
  resetQuizSetFlashcardProgressAction,
  setQuizSetFlashcardEnabledAction,
} from '../actions'

export interface QuizFlashcardDetailActionsProps {
  quizSet: {
    id: string
    folderId: string
    title: string
    flashcardEnabled: boolean
  }
  totalCards: number
  dueCards: number
  hasReviewedAny: boolean
}

export function QuizFlashcardDetailActions({
  quizSet,
  totalCards,
  dueCards,
  hasReviewedAny,
}: QuizFlashcardDetailActionsProps) {
  const router = useRouter()
  const [resetOpen, setResetOpen] = React.useState(false)
  const [isToggling, startToggleTransition] = React.useTransition()
  const [isResetting, startResetTransition] = React.useTransition()

  const handleToggleEnabled = (nextEnabled: boolean) => {
    startToggleTransition(async () => {
      const result = await setQuizSetFlashcardEnabledAction({
        quizSetId: quizSet.id,
        enabled: nextEnabled,
      })
      if (!result.ok) {
        toast.add({
          type: 'error',
          title: 'Cập nhật chế độ Flashcard thất bại',
          description: result.error,
        })
        return
      }
      toast.add({
        type: 'success',
        title: nextEnabled
          ? 'Đã bật lại Flashcard cho bộ đề'
          : 'Đã tắt Flashcard cho bộ đề',
        description: nextEnabled
          ? 'Lịch ôn SRS đã lưu trước đó vẫn được tiếp tục.'
          : 'Bộ đề đã ẩn khỏi phân khu Flashcard; tiến độ SRS vẫn được giữ lại.',
      })
      if (!nextEnabled) {
        router.push(`/flashcards/folders/${quizSet.folderId}`)
      }
      router.refresh()
    })
  }

  const handleResetProgress = () => {
    startResetTransition(async () => {
      const result = await resetQuizSetFlashcardProgressAction({ quizSetId: quizSet.id })
      if (!result.ok) {
        toast.add({
          type: 'error',
          title: 'Đặt lại tiến độ SRS thất bại',
          description: result.error,
        })
        return
      }
      toast.add({
        type: 'success',
        title: 'Đã đặt lại lịch ôn SRS',
        description: `Toàn bộ ${totalCards} thẻ từ "${quizSet.title}" đã trở về trạng thái Mới (không ảnh hưởng Lịch sử hay Kho câu sai).`,
      })
      setResetOpen(false)
      router.refresh()
    })
  }

  if (!quizSet.flashcardEnabled) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          disabled={isToggling}
          onClick={() => handleToggleEnabled(true)}
        >
          {isToggling ? <Spinner data-icon="inline-start" /> : null}
          Bật lại Flashcard cho bộ đề này
        </Button>
        <Button variant="outline" render={<Link href={`/sets/${quizSet.id}`} />} nativeButton={false}>
          <FileTextIcon data-icon="inline-start" aria-hidden="true" />
          Mở bộ đề Trắc nghiệm
        </Button>
      </div>
    )
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {totalCards > 0 ? (
        <>
          {dueCards > 0 ? (
            <Button
              render={<Link href={`/flashcards/quiz/${quizSet.id}/study?mode=due`} />}
              nativeButton={false}
            >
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
            render={<Link href={`/flashcards/quiz/${quizSet.id}/study?mode=free`} />}
            nativeButton={false}
          >
            <PlayIcon data-icon="inline-start" aria-hidden="true" />
            Ôn tự do toàn bộ ({totalCards})
          </Button>
        </>
      ) : null}

      <Button variant="outline" render={<Link href={`/sets/${quizSet.id}`} />} nativeButton={false}>
        <FileTextIcon data-icon="inline-start" aria-hidden="true" />
        Mở bên Trắc nghiệm
      </Button>

      <Button
        variant="outline"
        render={<Link href={`/sets/${quizSet.id}/edit`} />}
        nativeButton={false}
      >
        <PencilIcon data-icon="inline-start" aria-hidden="true" />
        Sửa câu hỏi
      </Button>

      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Thao tác thêm với Flashcard từ Trắc nghiệm"
            />
          }
        >
          <MoreHorizontalIcon aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-52">
          <DropdownMenuGroup>
            <DropdownMenuItem disabled={!hasReviewedAny} onClick={() => setResetOpen(true)}>
              <RotateCcwIcon aria-hidden="true" />
              Đặt lại tiến độ SRS
            </DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuItem
              disabled={isToggling}
              onClick={() => handleToggleEnabled(false)}
            >
              <PowerOffIcon aria-hidden="true" />
              Tắt Flashcard cho bộ đề này
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog open={resetOpen} onOpenChange={setResetOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Đặt lại tiến độ SRS của bộ đề này?</AlertDialogTitle>
            <AlertDialogDescription>
              Mọi thẻ từ &ldquo;{quizSet.title}&rdquo; sẽ trở về trạng thái <strong>Mới</strong> và
              đến hạn ôn lại ngay lập tức. Nội dung câu hỏi, Lịch sử làm bài Trắc nghiệm và Kho câu
              sai vẫn được giữ nguyên hoàn toàn.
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
              Đặt lại tiến độ SRS
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
