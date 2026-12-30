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

export default function QuizFlashcardNotFound() {
  return (
    <Empty className="border-border bg-card border p-12">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <LayersIcon />
        </EmptyMedia>
        <EmptyTitle>Không tìm thấy bộ đề Flashcard</EmptyTitle>
        <EmptyDescription>
          Bộ đề trắc nghiệm này không tồn tại hoặc đã bị xóa khỏi hệ thống.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button render={<Link href="/flashcards" />} nativeButton={false}>
          <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
          Quay về Kho Flashcard
        </Button>
      </EmptyContent>
    </Empty>
  )
}
