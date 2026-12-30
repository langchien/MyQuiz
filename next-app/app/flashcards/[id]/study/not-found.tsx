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

export default function FlashcardStudyNotFound() {
  return (
    <div className="mx-auto flex min-h-screen max-w-2xl items-center justify-center p-6">
      <Empty className="border-border bg-card/50 border border-dashed p-12">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <LayersIcon />
          </EmptyMedia>
          <EmptyTitle>Không tìm thấy bộ thẻ để học</EmptyTitle>
          <EmptyDescription>Bộ thẻ này có thể đã bị xóa hoặc không tồn tại.</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button render={<Link href="/flashcards" />} nativeButton={false}>
            <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
            Quay về kho Flashcard
          </Button>
        </EmptyContent>
      </Empty>
    </div>
  )
}
