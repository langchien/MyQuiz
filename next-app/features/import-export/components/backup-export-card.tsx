'use client'

import { DatabaseBackupIcon, DownloadIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Spinner } from '@/components/ui/spinner'
import type { BackupOverviewStats } from '../export-schemas'

export interface BackupExportCardProps {
  stats: BackupOverviewStats
  isDownloading: boolean
  onDownload: () => void
}

export function BackupExportCard({ stats, isDownloading, onDownload }: BackupExportCardProps) {
  const items = [
    { label: 'Thư mục', value: stats.folders },
    { label: 'Bộ đề', value: stats.quizSets },
    { label: 'Câu hỏi', value: stats.questions },
    { label: 'Tag', value: stats.tags },
    { label: 'Phiên lịch sử', value: stats.quizAttempts },
    { label: 'Câu đã trả lời', value: stats.attemptAnswers },
    { label: 'Kho câu sai', value: stats.mistakeRecords },
  ]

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
              Xuất toàn bộ cây thư mục, bộ đề, câu hỏi (kèm ID cố định), Tag, lịch sử làm bài và Kho
              câu sai ra một tệp{' '}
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

      <CardContent>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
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
      </CardContent>
    </Card>
  )
}
