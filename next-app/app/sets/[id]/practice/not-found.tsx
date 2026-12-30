import { FileQuestionIcon } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'

export default function PracticeQuizSetNotFound() {
  return (
    <div className="bg-background flex min-h-svh items-center justify-center px-4 py-10">
      <Empty className="border-border max-w-lg border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <FileQuestionIcon />
          </EmptyMedia>
          <EmptyTitle>Không tìm thấy bộ đề</EmptyTitle>
          <EmptyDescription>
            Bộ đề này có thể đã bị xóa hoặc đường dẫn không hợp lệ. Vui lòng quay lại trang chủ để
            chọn bộ đề khác.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button render={<Link href="/" />} nativeButton={false}>
            Quay về trang chủ
          </Button>
        </EmptyContent>
      </Empty>
    </div>
  )
}
