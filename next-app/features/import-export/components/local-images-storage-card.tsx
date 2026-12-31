'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { ImageIcon, InfoIcon, Trash2Icon } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Item, ItemContent, ItemDescription, ItemTitle } from '@/components/ui/item'
import { Spinner } from '@/components/ui/spinner'
import { toast } from '@/components/ui/toast'
import { formatImageByteSize, type LocalUploadStorageStats } from '@/lib/image-upload-config'
import { cleanupOrphanUploadsAction } from '../actions'

export interface LocalImagesStorageCardProps {
  initialStats: LocalUploadStorageStats
}

export function LocalImagesStorageCard({ initialStats }: LocalImagesStorageCardProps) {
  const router = useRouter()
  const [prevInitial, setPrevInitial] = React.useState(initialStats)
  const [storage, setStorage] = React.useState<LocalUploadStorageStats>(initialStats)
  if (prevInitial !== initialStats) {
    setPrevInitial(initialStats)
    setStorage(initialStats)
  }

  const [isCleaning, setIsCleaning] = React.useState(false)

  const handleCleanup = async () => {
    if (isCleaning || storage.orphanFiles === 0) return
    setIsCleaning(true)

    try {
      const result = await cleanupOrphanUploadsAction({})
      if (!result.ok) {
        toast.add({
          type: 'error',
          title: 'Dọn ảnh thừa thất bại',
          description: result.error,
        })
        return
      }

      setStorage(result.data.remainingStats)
      toast.add({
        type: 'success',
        title:
          result.data.deletedCount > 0
            ? `Đã dọn ${result.data.deletedCount} tệp ảnh không còn dùng`
            : 'Không có tệp ảnh thừa nào cần xóa',
        description:
          result.data.deletedCount > 0
            ? `Đã giải phóng ${formatImageByteSize(result.data.freedBytes)} dung lượng đĩa.`
            : 'Tất cả hình ảnh hiện tại đều đang được sử dụng hoặc mới tải lên gần đây.',
      })
      router.refresh()
    } catch {
      toast.add({
        type: 'error',
        title: 'Dọn ảnh thừa thất bại',
        description: 'Không thể kết nối tới máy chủ để dọn tệp ảnh cục bộ.',
      })
    } finally {
      setIsCleaning(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2 text-base">
          <ImageIcon className="text-muted-foreground size-4" aria-hidden="true" />
          <span>Lưu trữ hình ảnh cục bộ</span>
          {storage.orphanFiles > 0 ? (
            <Badge variant="warning">{storage.orphanFiles} ảnh không còn dùng</Badge>
          ) : null}
        </CardTitle>
        <CardDescription>
          Hình ảnh tải lên từ trình soạn thảo được lưu trên ổ đĩa tại thư mục{' '}
          <code className="bg-muted rounded px-1 py-0.5 font-mono text-xs">uploads/</code> (hoặc
          Docker volume{' '}
          <code className="bg-muted rounded px-1 py-0.5 font-mono text-xs">
            gemini_quiz_uploads
          </code>
          ).
        </CardDescription>
        <CardAction>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isCleaning || storage.orphanFiles === 0}
            onClick={() => {
              void handleCleanup()
            }}
          >
            {isCleaning ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <Trash2Icon data-icon="inline-start" aria-hidden="true" />
            )}
            Dọn ảnh không còn dùng
          </Button>
        </CardAction>
      </CardHeader>

      <CardContent className="flex flex-col gap-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Item variant="muted" size="xs" className="border-border rounded-xl border px-3 py-2.5">
            <ItemContent className="gap-0.5">
              <ItemDescription className="text-xs">Ảnh đang gắn trong câu hỏi</ItemDescription>
              <ItemTitle className="font-mono text-base font-semibold tabular-nums">
                {storage.referencedFiles.toLocaleString('vi-VN')} tệp ·{' '}
                {formatImageByteSize(storage.referencedBytes)}
              </ItemTitle>
            </ItemContent>
          </Item>

          <Item variant="muted" size="xs" className="border-border rounded-xl border px-3 py-2.5">
            <ItemContent className="gap-0.5">
              <ItemDescription className="text-xs">Ảnh thừa có thể dọn</ItemDescription>
              <ItemTitle className="font-mono text-base font-semibold tabular-nums">
                {storage.orphanFiles.toLocaleString('vi-VN')} tệp ·{' '}
                {formatImageByteSize(storage.orphanBytes)}
              </ItemTitle>
            </ItemContent>
          </Item>

          <Item variant="muted" size="xs" className="border-border rounded-xl border px-3 py-2.5">
            <ItemContent className="gap-0.5">
              <ItemDescription className="text-xs">Tổng dung lượng cục bộ</ItemDescription>
              <ItemTitle className="font-mono text-base font-semibold tabular-nums">
                {storage.totalFiles.toLocaleString('vi-VN')} tệp ·{' '}
                {formatImageByteSize(storage.totalBytes)}
              </ItemTitle>
            </ItemContent>
          </Item>
        </div>

        {storage.recentUnreferencedFiles > 0 ? (
          <Alert variant="info">
            <InfoIcon />
            <AlertTitle className="text-xs font-medium">
              Có {storage.recentUnreferencedFiles} ảnh vừa tải lên dưới 10 phút chưa gắn vào câu hỏi
            </AlertTitle>
            <AlertDescription className="text-xs">
              Hệ thống tạm giữ lại các tệp mới tải lên để tránh xóa nhầm ảnh bạn đang soạn dở ở tab
              khác.
            </AlertDescription>
          </Alert>
        ) : null}
      </CardContent>
    </Card>
  )
}
