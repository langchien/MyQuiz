'use client'

import * as React from 'react'
import {
  AlertCircleIcon,
  CheckCircle2Icon,
  ChevronDownIcon,
  FileJsonIcon,
  ShieldCheckIcon,
} from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import type { FullBackupValidationResult } from '@/lib/export-json-schema'
import { cn } from '@/lib/utils'
import type { BackupOverviewStats, RestoreFullBackupResult } from '../export-schemas'

const dateTimeFormatter = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'medium',
  timeStyle: 'short',
})

const INITIAL_VISIBLE_ERRORS = 6

export interface BackupPreviewPanelProps {
  sourceFileName: string | null
  validation: FullBackupValidationResult
  currentStats: BackupOverviewStats
  restoreResult: RestoreFullBackupResult | null
}

export function BackupPreviewPanel({
  sourceFileName,
  validation,
  currentStats,
  restoreResult,
}: BackupPreviewPanelProps) {
  const [showAllErrors, setShowAllErrors] = React.useState(false)

  const formattedExportedAt = React.useMemo(() => {
    if (!validation.exportedAt) return null
    const parsed = new Date(validation.exportedAt)
    return Number.isNaN(parsed.getTime()) ? null : dateTimeFormatter.format(parsed)
  }, [validation.exportedAt])

  const comparisonRows = React.useMemo(() => {
    if (!validation.stats) return []
    return [
      { label: 'Thư mục', backup: validation.stats.folders, current: currentStats.folders },
      { label: 'Tag', backup: validation.stats.tags, current: currentStats.tags },
      { label: 'Bộ đề', backup: validation.stats.quizSets, current: currentStats.quizSets },
      { label: 'Câu hỏi', backup: validation.stats.questions, current: currentStats.questions },
      {
        label: 'Phiên lịch sử làm bài',
        backup: validation.stats.quizAttempts,
        current: currentStats.quizAttempts,
      },
      {
        label: 'Bản ghi câu trả lời',
        backup: validation.stats.attemptAnswers,
        current: currentStats.attemptAnswers,
      },
      {
        label: 'Bản ghi Kho câu sai',
        backup: validation.stats.mistakeRecords,
        current: currentStats.mistakeRecords,
      },
    ]
  }, [currentStats, validation.stats])

  const visibleErrors = validation.errors.slice(0, INITIAL_VISIBLE_ERRORS)
  const overflowErrors = validation.errors.slice(INITIAL_VISIBLE_ERRORS)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        {sourceFileName ? (
          <Badge variant="secondary" className="gap-1">
            <FileJsonIcon className="size-3.5" aria-hidden="true" />
            {sourceFileName}
          </Badge>
        ) : null}

        {validation.schemaVersion !== null ? (
          <Badge variant="outline" className="font-mono">
            schemaVersion v{validation.schemaVersion}
          </Badge>
        ) : null}

        {formattedExportedAt ? (
          <Badge variant="outline">Sao lưu lúc: {formattedExportedAt}</Badge>
        ) : null}

        {validation.valid ? (
          <Badge variant="secondary" className="text-success gap-1">
            <ShieldCheckIcon className="size-3.5" aria-hidden="true" />
            Hợp lệ — Toàn vẹn khóa ngoại
          </Badge>
        ) : (
          <Badge variant="destructive" className="gap-1">
            <AlertCircleIcon className="size-3.5" aria-hidden="true" />
            {validation.totalErrorCount} lỗi dữ liệu
          </Badge>
        )}
      </div>

      {!validation.valid ? (
        <Alert variant="destructive" className="border-destructive/40 bg-destructive/5">
          <AlertCircleIcon />
          <AlertTitle>
            Tệp sao lưu không hợp lệ ({validation.totalErrorCount} lỗi được phát hiện)
          </AlertTitle>
          <AlertDescription className="mt-1 flex flex-col gap-2">
            <p className="text-xs">
              Hệ thống đã chặn khôi phục để bảo vệ dữ liệu hiện có. Hãy kiểm tra lại tệp sao lưu
              hoặc chọn một bản sao lưu khác.
            </p>
            <ul className="flex flex-col gap-1 text-xs">
              {visibleErrors.map((issue, idx) => (
                <li key={`${issue.code}-${idx}`} className="leading-relaxed">
                  {issue.path ? (
                    <span className="font-mono font-medium">[{issue.path}] </span>
                  ) : null}
                  {issue.message}
                </li>
              ))}
            </ul>
            {overflowErrors.length > 0 ? (
              <Collapsible open={showAllErrors} onOpenChange={setShowAllErrors}>
                <CollapsibleContent>
                  <ul className="border-destructive/20 mt-1 flex flex-col gap-1 border-t pt-1 text-xs">
                    {overflowErrors.map((issue, idx) => (
                      <li key={`${issue.code}-more-${idx}`} className="leading-relaxed">
                        {issue.path ? (
                          <span className="font-mono font-medium">[{issue.path}] </span>
                        ) : null}
                        {issue.message}
                      </li>
                    ))}
                  </ul>
                </CollapsibleContent>
                <CollapsibleTrigger
                  render={<Button type="button" variant="ghost" size="xs" className="mt-1" />}
                >
                  <ChevronDownIcon
                    data-icon="inline-start"
                    className={cn(
                      'transition-transform duration-150',
                      showAllErrors && 'rotate-180',
                    )}
                    aria-hidden="true"
                  />
                  {showAllErrors
                    ? 'Thu gọn danh sách lỗi'
                    : `Xem thêm ${overflowErrors.length} lỗi khác`}
                </CollapsibleTrigger>
              </Collapsible>
            ) : null}
          </AlertDescription>
        </Alert>
      ) : null}

      {validation.valid && comparisonRows.length > 0 ? (
        <Card className="bg-muted/20">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold">Đối chiếu dữ liệu bản sao lưu</CardTitle>
            <CardDescription className="text-xs">
              {validation.schemaVersion === 1
                ? 'Tệp sao lưu phiên bản v1 (trước M10): khi khôi phục, hệ thống sẽ tự động tổng hợp lại Kho câu sai từ lịch sử câu trả lời.'
                : 'So sánh số lượng bản ghi trong tệp sao lưu với dữ liệu hiện tại trong PostgreSQL.'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="border-border overflow-hidden rounded-xl border text-sm">
              <div className="bg-muted/60 text-muted-foreground grid grid-cols-3 gap-2 px-3 py-2 text-xs font-medium">
                <span>Hạng mục</span>
                <span className="text-right">Trong tệp Backup</span>
                <span className="text-right">Kho hiện tại</span>
              </div>
              <div className="divide-border divide-y">
                {comparisonRows.map((row) => (
                  <div
                    key={row.label}
                    className="bg-background grid grid-cols-3 items-center gap-2 px-3 py-2 text-xs sm:text-sm"
                  >
                    <span className="font-medium">{row.label}</span>
                    <span className="text-right font-mono tabular-nums">
                      {row.backup.toLocaleString('vi-VN')}
                    </span>
                    <span className="text-muted-foreground text-right font-mono tabular-nums">
                      {row.current.toLocaleString('vi-VN')}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {restoreResult ? (
        <Alert className="border-success/40 bg-success/10">
          <CheckCircle2Icon className="text-success" />
          <AlertTitle>
            Khôi phục thành công (
            {restoreResult.mode === 'replace' ? 'Thay thế toàn bộ' : 'Gộp an toàn'})
          </AlertTitle>
          <AlertDescription className="mt-1 flex flex-col gap-1 text-xs">
            <p>
              Đã khôi phục: <strong>{restoreResult.restored.folders}</strong> thư mục,{' '}
              <strong>{restoreResult.restored.tags}</strong> Tag,{' '}
              <strong>{restoreResult.restored.quizSets}</strong> bộ đề (
              <strong>{restoreResult.restored.questions}</strong> câu hỏi),{' '}
              <strong>{restoreResult.restored.quizAttempts}</strong> phiên lịch sử và{' '}
              <strong>{restoreResult.restored.mistakeRecords}</strong> bản ghi Kho câu sai.
            </p>
            {restoreResult.mode === 'merge' &&
            (restoreResult.skipped.folders > 0 ||
              restoreResult.skipped.mergedFolders > 0 ||
              restoreResult.skipped.quizSets > 0 ||
              restoreResult.skipped.quizAttempts > 0 ||
              restoreResult.skipped.tags > 0 ||
              restoreResult.skipped.mistakeRecords > 0) ? (
              <p className="text-muted-foreground">
                Giữ nguyên / bỏ qua do đã tồn tại: {restoreResult.skipped.folders} thư mục trùng ID,{' '}
                {restoreResult.skipped.mergedFolders} thư mục gộp cùng tên,{' '}
                {restoreResult.skipped.tags} Tag, {restoreResult.skipped.quizSets} bộ đề,{' '}
                {restoreResult.skipped.quizAttempts} phiên lịch sử và{' '}
                {restoreResult.skipped.mistakeRecords} bản ghi Kho câu sai.
              </p>
            ) : null}
          </AlertDescription>
        </Alert>
      ) : null}
    </div>
  )
}
