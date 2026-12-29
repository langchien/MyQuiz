import Link from 'next/link'
import { FolderXIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'

export default function FolderNotFound() {
  return (
    <Empty className="border-border bg-card/50 border border-dashed p-10">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <FolderXIcon />
        </EmptyMedia>
        <EmptyTitle>Không tìm thấy thư mục</EmptyTitle>
        <EmptyDescription>
          Thư mục này có thể đã bị xóa hoặc đường dẫn không hợp lệ.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button render={<Link href="/" />} nativeButton={false}>
          Quay về trang chủ
        </Button>
      </EmptyContent>
    </Empty>
  )
}
