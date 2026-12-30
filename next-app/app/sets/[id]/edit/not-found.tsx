import Link from 'next/link'
import { FileX2Icon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'

export default function QuizSetEditNotFound() {
  return (
    <Empty className="border-border bg-card/50 border border-dashed p-10">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <FileX2Icon />
        </EmptyMedia>
        <EmptyTitle>Không tìm thấy bộ đề để chỉnh sửa</EmptyTitle>
        <EmptyDescription>Bộ đề này có thể đã bị xóa hoặc đường dẫn không hợp lệ.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button render={<Link href="/" />} nativeButton={false}>
          Quay về trang chủ
        </Button>
      </EmptyContent>
    </Empty>
  )
}
