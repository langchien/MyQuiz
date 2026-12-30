'use client'

import * as React from 'react'
import { DatabaseBackupIcon, DownloadIcon, ImageIcon, InfoIcon } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Spinner } from '@/components/ui/spinner'
import { Switch } from '@/components/ui/switch'
import { MAX_EMBEDDED_BACKUP_ASSETS_BYTES, formatImageByteSize } from '@/lib/image-upload-config'
import type { BackupOverviewStats } from '../export-schemas'

export interface BackupExportCardProps {
  stats: BackupOverviewStats
  includeAssets: boolean
  isDownloading: boolean
  onIncludeAssetsChange: (checked: boolean) => void
  onDownload: () => void
}

export function BackupExportCard({
  stats,
  includeAssets,
  isDownloading,
  onIncludeAssetsChange,
  onDownload,
}: BackupExportCardProps) {
  const switchId = React.useId()
  const items = [
    { label: 'Thư mục', value: stats.folders },
    { label: 'Bộ đề Quiz', value: stats.quizSets },
    { label: 'Câu hỏi', value: stats.questions },
    { label: 'Tag', value: stats.tags },
    { label: 'Phiên lịch sử', value: stats.quizAttempts },
    { label: 'Kho câu sai', value: stats.mistakeRecords },
    { label: 'Bộ thẻ Flashcard', value: stats.flashcardDecks },
    { label: 'Thẻ Flashcard', value: stats.flashcards },
    {
      label: 'Tiến độ SRS',
      value: stats.flashcardProgresses + stats.questionFlashcardProgresses,
    },
  ]

  const hasLocalImages = stats.localImages.referencedFiles > 0
  const canEmbed = stats.localImages.canEmbedInBackup

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <CardTitle className="flex items-center gap-2 text-base">
              <DatabaseBackupIcon className="text-muted-foreground size-4" aria-hidden="true" />
              <span>Sao lưu toàn bộ dữ liệu (Cấp 3)</span>
            </CardTitle>
            <CardDescription>
              Xuất toàn bộ cây thư mục, bộ đề, câu hỏi (kèm ID cố định), Tag, lịch sử làm bài, Kho
              câu sai và phân khu Flashcard (kèm lịch ôn SRS) ra một tệp{' '}
              <code className="bg-muted rounded px-1 py-0.5 font-mono text-xs">.json</code> duy nhất
              để lưu trữ định kỳ.
            </CardDescription>
          </div>

          <Button type="button" onClick={onDownload} disabled={!stats.ok || isDownloading}>
            {isDownloading ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <DownloadIcon data-icon="inline-start" aria-hidden="true" />
            )}
            Tải xuống bản sao lưu (.json)
          </Button>
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {items.map((item) => (
            <div
              key={item.label}
              className="border-border bg-muted/30 flex flex-col gap-0.5 rounded-xl border px-3 py-2.5"
            >
              <span className="text-muted-foreground text-xs">{item.label}</span>
              <span className="font-mono text-lg font-semibold tabular-nums">
                {item.value.toLocaleString('vi-VN')}
              </span>
            </div>
          ))}
        </div>

        {hasLocalImages ? (
          <div className="border-border bg-muted/20 flex flex-col gap-3 rounded-xl border p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex min-w-0 flex-1 items-start gap-2.5">
                <ImageIcon
                  className="text-muted-foreground mt-0.5 size-4 shrink-0"
                  aria-hidden="true"
                />
                <div className="flex flex-col gap-0.5">
                  <Label htmlFor={switchId} className="cursor-pointer text-sm font-medium">
                    Nhúng {stats.localImages.referencedFiles} ảnh cục bộ vào tệp sao lưu (
                    {formatImageByteSize(stats.localImages.referencedBytes)})
                  </Label>
                  <p className="text-muted-foreground text-xs">
                    Khi bật, bản sao lưu tự chứa cả tệp ảnh để khôi phục trọn vẹn sang máy hoặc
                    container mới chỉ với một tệp <span className="font-mono">.json</span> duy nhất.
                  </p>
                </div>
              </div>

              <Switch
                id={switchId}
                checked={canEmbed && includeAssets}
                disabled={!canEmbed || isDownloading}
                onCheckedChange={(checked) => onIncludeAssetsChange(Boolean(checked))}
              />
            </div>

            {!canEmbed ? (
              <Alert className="border-warning/40 bg-warning/10">
                <InfoIcon className="text-warning" />
                <AlertTitle className="text-xs">
                  Tổng dung lượng ảnh cục bộ vượt ngưỡng nhúng{' '}
                  {formatImageByteSize(MAX_EMBEDDED_BACKUP_ASSETS_BYTES)}
                </AlertTitle>
                <AlertDescription className="text-xs">
                  Bản sao lưu sẽ chỉ lưu đường dẫn ảnh để giữ tệp JSON gọn nhẹ. Hãy sao lưu song
                  song thư mục <span className="font-mono">next-app/uploads/</span> hoặc Docker
                  volume <span className="font-mono">gemini_quiz_uploads</span>.
                </AlertDescription>
              </Alert>
            ) : !includeAssets ? (
              <p className="text-muted-foreground text-xs">
                Đang tắt nhúng ảnh: khi khôi phục sang máy mới, hãy chép kèm thư mục{' '}
                <span className="font-mono">uploads/</span> (hoặc volume{' '}
                <span className="font-mono">gemini_quiz_uploads</span>).
              </p>
            ) : null}
          </div>
        ) : null}
      </CardContent>
    </Card>
  )
}
