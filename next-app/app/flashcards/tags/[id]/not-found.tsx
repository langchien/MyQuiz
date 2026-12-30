import Link from 'next/link'
import { ArrowLeftIcon, TagIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'

export default function FlashcardTagNotFound() {
  return (
    <Empty className="border-border bg-card/50 border border-dashed p-12">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <TagIcon />
        </EmptyMedia>
        <EmptyTitle>Không tìm thấy Tag</EmptyTitle>
        <EmptyDescription>Tag này có thể đã bị xóa hoặc đường dẫn không hợp lệ.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button render={<Link href="/flashcards" />} nativeButton={false}>
          <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
          Quay về kho Flashcard
        </Button>
      </EmptyContent>
    </Empty>
  )
}
