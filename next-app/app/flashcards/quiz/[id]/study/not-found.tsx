import Link from 'next/link'
import { ArrowLeftIcon, LayersIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'

export default function QuizFlashcardStudyNotFound() {
  return (
    <div className="bg-background text-foreground flex min-h-screen items-center justify-center p-6">
      <Empty className="border-border bg-card max-w-md border p-10">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <LayersIcon />
          </EmptyMedia>
          <EmptyTitle>Không tìm thấy phiên học Flashcard</EmptyTitle>
          <EmptyDescription>
            Bộ đề này không tồn tại hoặc đã bị xóa khỏi hệ thống.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button render={<Link href="/flashcards" />} nativeButton={false}>
            <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
            Quay về Flashcard
          </Button>
        </EmptyContent>
      </Empty>
    </div>
  )
}
