'use client'

import * as React from 'react'
import {
  AlertCircleIcon,
  CheckCircle2Icon,
  ChevronDownIcon,
  FileJsonIcon,
  ImageIcon,
  InfoIcon,
  ShieldCheckIcon,
} from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Separator } from '@/components/ui/separator'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import type { FullBackupValidationResult } from '@/lib/export-json-schema'
import { formatImageByteSize } from '@/lib/image-upload-config'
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
      {
        label: 'Bộ thẻ Flashcard',
        backup: validation.stats.flashcardDecks,
        current: currentStats.flashcardDecks,
      },
      {
        label: 'Thẻ Flashcard',
        backup: validation.stats.flashcards,
        current: currentStats.flashcards,
      },
      {
        label: 'Tiến độ SRS Flashcard',
        backup:
          validation.stats.flashcardProgresses + validation.stats.questionFlashcardProgresses,
        current: currentStats.flashcardProgresses + currentStats.questionFlashcardProgresses,
      },
    ]
  }, [currentStats, validation.stats])

  const visibleErrors = validation.errors.slice(0, INITIAL_VISIBLE_ERRORS)
  const overflowErrors = validation.errors.slice(INITIAL_VISIBLE_ERRORS)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        {sourceFileName ? (
          <Badge variant="secondary">
            <FileJsonIcon data-icon="inline-start" aria-hidden="true" />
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

        {validation.assetSummary && validation.assetSummary.embeddedAssets > 0 ? (
          <Badge variant="outline">
            <ImageIcon data-icon="inline-start" aria-hidden="true" />
            Kèm {validation.assetSummary.embeddedAssets} ảnh (
            {formatImageByteSize(validation.assetSummary.embeddedBytes)})
          </Badge>
        ) : null}

        {validation.valid ? (
          <Badge variant="success">
            <ShieldCheckIcon data-icon="inline-start" aria-hidden="true" />
            Hợp lệ — Toàn vẹn khóa ngoại
          </Badge>
        ) : (
          <Badge variant="destructive">
            <AlertCircleIcon data-icon="inline-start" aria-hidden="true" />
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
                <CollapsibleContent className="flex flex-col gap-1 pt-1">
                  <Separator className="bg-destructive/20" />
                  <ul className="flex flex-col gap-1 pt-1 text-xs">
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
            <div className="border-border bg-background overflow-hidden rounded-xl border">
              <Table>
                <TableHeader className="bg-muted/60">
                  <TableRow>
                    <TableHead className="text-xs">Hạng mục</TableHead>
                    <TableHead className="text-right text-xs">Trong tệp Backup</TableHead>
                    <TableHead className="text-right text-xs">Kho hiện tại</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {comparisonRows.map((row) => (
                    <TableRow key={row.label}>
                      <TableCell className="text-xs font-medium sm:text-sm">{row.label}</TableCell>
                      <TableCell className="text-right font-mono text-xs tabular-nums sm:text-sm">
                        {row.backup.toLocaleString('vi-VN')}
                      </TableCell>
                      <TableCell className="text-muted-foreground text-right font-mono text-xs tabular-nums sm:text-sm">
                        {row.current.toLocaleString('vi-VN')}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {validation.valid &&
      validation.assetSummary &&
      validation.assetSummary.missingEmbeddedAssets > 0 ? (
        <Alert variant="warning">
          <InfoIcon />
          <AlertTitle className="text-xs font-medium">
            Có {validation.assetSummary.missingEmbeddedAssets} đường dẫn ảnh cục bộ không được nhúng
            trong tệp sao lưu
          </AlertTitle>
          <AlertDescription className="text-xs">
            Dữ liệu câu hỏi vẫn được khôi phục bình thường. Nếu khôi phục sang máy mới, hãy chép kèm
            thư mục <span className="font-mono">uploads/</span> (hoặc Docker volume{' '}
            <span className="font-mono">gemini_quiz_uploads</span>) để ảnh hiển thị đầy đủ.
          </AlertDescription>
        </Alert>
      ) : null}

      {restoreResult ? (
        <Alert variant="success">
          <CheckCircle2Icon />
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
              <strong>{restoreResult.restored.quizAttempts}</strong> phiên lịch sử,{' '}
              <strong>{restoreResult.restored.mistakeRecords}</strong> bản ghi Kho câu sai và{' '}
              <strong>{restoreResult.restored.flashcardDecks}</strong> bộ thẻ Flashcard (
              <strong>{restoreResult.restored.flashcards}</strong> thẻ,{' '}
              <strong>
                {restoreResult.restored.flashcardProgresses +
                  restoreResult.restored.questionFlashcardProgresses}
              </strong>{' '}
              tiến độ SRS).
            </p>
            {restoreResult.assets.restored > 0 || restoreResult.assets.skippedExisting > 0 ? (
              <p>
                Hình ảnh cục bộ: khôi phục <strong>{restoreResult.assets.restored}</strong> tệp mới
                {restoreResult.assets.skippedExisting > 0
                  ? `, giữ nguyên ${restoreResult.assets.skippedExisting} tệp đã có sẵn`
                  : ''}
                .
              </p>
            ) : null}
            {restoreResult.assets.missingLocalRefs > 0 ? (
              <p className="text-warning">
                Lưu ý: còn {restoreResult.assets.missingLocalRefs} đường dẫn ảnh cục bộ chưa tìm
                thấy tệp trên đĩa (cần chép thư mục uploads/ nếu chuyển từ máy khác).
              </p>
            ) : null}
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
