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

export default function TagNotFound() {
  return (
    <Empty className="border-border bg-card/50 border border-dashed p-10">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <TagIcon />
        </EmptyMedia>
        <EmptyTitle>Không tìm thấy Tag</EmptyTitle>
        <EmptyDescription>
          Tag bạn đang truy cập không tồn tại hoặc đã bị xóa khỏi kho đề.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button render={<Link href="/" />} nativeButton={false}>
          <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
          Quay về Kho đề
        </Button>
      </EmptyContent>
    </Empty>
  )
}
