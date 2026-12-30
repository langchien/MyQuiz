'use client'

import Link from 'next/link'
import { AlertCircleIcon, ArrowLeftIcon, ArrowRightIcon, DatabaseBackupIcon } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'

export interface ImportPackageNoticeProps {
  kind: 'full_backup' | 'unsupported_type'
  message?: string | null
  onBackToInput: () => void
}

export function ImportPackageNotice({ kind, message, onBackToInput }: ImportPackageNoticeProps) {
  if (kind === 'full_backup') {
    return (
      <Alert className="border-warning/40 bg-warning/10">
        <DatabaseBackupIcon className="text-warning" />
        <AlertTitle>Phát hiện tệp Sao lưu toàn bộ (Cấp 3 — Full Backup)</AlertTitle>
        <AlertDescription className="mt-1 flex flex-col gap-3 text-sm">
          <p>
            Tệp này chứa toàn bộ cây thư mục, bộ đề, Tag và <strong>lịch sử làm bài</strong>. Để
            khôi phục an toàn (chọn chế độ Gộp hoặc Thay thế kèm xác nhận 2 bước), vui lòng sử dụng
            trang <strong>Sao lưu &amp; Khôi phục</strong>.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button render={<Link href="/backup" />} nativeButton={false}>
              Mở trang Sao lưu &amp; Khôi phục
              <ArrowRightIcon data-icon="inline-end" aria-hidden="true" />
            </Button>
            <Button type="button" variant="outline" onClick={onBackToInput}>
              <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
              Quay lại chọn tệp khác
            </Button>
          </div>
        </AlertDescription>
      </Alert>
    )
  }

  return (
    <Alert variant="destructive">
      <AlertCircleIcon />
      <AlertTitle>Định dạng tệp JSON không được hỗ trợ</AlertTitle>
      <AlertDescription className="mt-1 flex flex-col gap-3 text-sm">
        <p>{message ?? 'Loại gói dữ liệu không được ứng dụng hỗ trợ.'}</p>
        <div>
          <Button type="button" variant="outline" size="sm" onClick={onBackToInput}>
            <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
            Quay lại chỉnh JSON
          </Button>
        </div>
      </AlertDescription>
    </Alert>
  )
}
