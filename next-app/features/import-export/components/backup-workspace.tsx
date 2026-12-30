'use client'

import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { AlertCircleIcon, ArrowRightIcon, InfoIcon, RotateCcwIcon } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Spinner } from '@/components/ui/spinner'
import { toast } from '@/components/ui/toast'
import {
  detectExportPackageKind,
  validateFullBackupJson,
  type FullBackupValidationResult,
} from '@/lib/export-json-schema'
import {
  MAX_BACKUP_RESTORE_BYTES,
  type BackupOverviewStats,
  type RestoreApiResponse,
  type RestoreFullBackupResult,
  type RestoreMode,
} from '../export-schemas'
import { validateImportFileMeta } from '../preview'
import { downloadJsonExport, getFullBackupExportUrl } from '../public-client'
import { BackupExportCard } from './backup-export-card'
import { BackupFileDropzone } from './backup-file-dropzone'
import { BackupPreviewPanel } from './backup-preview-panel'
import { LocalImagesStorageCard } from './local-images-storage-card'
import { ReplaceRestoreConfirmDialog } from './replace-restore-confirm-dialog'
import { RestoreModeSelector } from './restore-mode-selector'

export interface BackupWorkspaceProps {
  stats: BackupOverviewStats
}

type LoadedBackupState =
  | { kind: 'idle' }
  | {
      kind: 'wrong_package'
      detectedKind: 'quiz_set' | 'flashcard_deck' | 'folder_branch'
      fileName: string
    }
  | { kind: 'backup'; fileName: string; rawJson: string; validation: FullBackupValidationResult }

export function BackupWorkspace({ stats }: BackupWorkspaceProps) {
  const router = useRouter()

  const [includeAssets, setIncludeAssets] = React.useState(stats.localImages.canEmbedInBackup)
  const [isDownloading, setIsDownloading] = React.useState(false)
  const [isReadingFile, setIsReadingFile] = React.useState(false)
  const [fileError, setFileError] = React.useState<string | null>(null)
  const [loaded, setLoaded] = React.useState<LoadedBackupState>({ kind: 'idle' })
  const [mode, setMode] = React.useState<RestoreMode>('merge')
  const [replaceDialogOpen, setReplaceDialogOpen] = React.useState(false)
  const [isRestoring, setIsRestoring] = React.useState(false)
  const [submitError, setSubmitError] = React.useState<string | null>(null)
  const [restoreResult, setRestoreResult] = React.useState<RestoreFullBackupResult | null>(null)

  const handleDownloadBackup = async () => {
    setIsDownloading(true)
    try {
      const shouldEmbed = includeAssets && stats.localImages.canEmbedInBackup
      await downloadJsonExport(getFullBackupExportUrl({ includeAssets: shouldEmbed }), {
        fallbackFilename: 'geminiquiz-backup.json',
        successTitle: 'Đã tải xuống bản sao lưu toàn bộ',
        errorTitle: 'Tạo bản sao lưu thất bại',
      })
    } finally {
      setIsDownloading(false)
    }
  }

  const processFile = async (file: File) => {
    setFileError(null)
    setSubmitError(null)
    setRestoreResult(null)

    const metaCheck = validateImportFileMeta(
      { name: file.name, size: file.size, type: file.type },
      MAX_BACKUP_RESTORE_BYTES,
    )
    if (!metaCheck.ok) {
      setFileError(metaCheck.error)
      return
    }

    setIsReadingFile(true)
    try {
      const content = await file.text()
      if (content.trim().length === 0) {
        setFileError(`Tệp "${file.name}" đang trống.`)
        return
      }

      const detected = detectExportPackageKind(content)
      if (
        detected.kind === 'quiz_set' ||
        detected.kind === 'flashcard_deck' ||
        detected.kind === 'folder_branch'
      ) {
        setLoaded({
          kind: 'wrong_package',
          detectedKind: detected.kind,
          fileName: file.name,
        })
        return
      }

      const validation = validateFullBackupJson(content)
      setLoaded({
        kind: 'backup',
        fileName: file.name,
        rawJson: content,
        validation,
      })
    } catch {
      setFileError(`Không thể đọc tệp "${file.name}". Vui lòng kiểm tra lại tệp.`)
    } finally {
      setIsReadingFile(false)
    }
  }

  const handleClearFile = () => {
    setLoaded({ kind: 'idle' })
    setFileError(null)
    setSubmitError(null)
    setRestoreResult(null)
    setMode('merge')
  }

  const executeRestore = async (targetMode: RestoreMode, confirmReplace: boolean) => {
    if (loaded.kind !== 'backup' || !loaded.validation.valid) return

    setSubmitError(null)
    setIsRestoring(true)
    try {
      const response = await fetch('/api/import/restore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'full_backup',
          rawJson: loaded.rawJson,
          mode: targetMode,
          confirmReplace,
        }),
      })

      const body = (await response.json()) as RestoreApiResponse
      if (!response.ok || !body.ok || body.data.kind !== 'full_backup') {
        const message = !body.ok ? body.error : 'Khôi phục dữ liệu thất bại.'
        setSubmitError(message)
        toast.add({
          type: 'error',
          title: 'Khôi phục bản sao lưu thất bại',
          description: message,
        })
        return
      }

      setReplaceDialogOpen(false)
      setRestoreResult(body.data)
      toast.add({
        type: 'success',
        title: 'Đã khôi phục bản sao lưu thành công',
        description: `Khôi phục ${body.data.restored.folders} thư mục, ${body.data.restored.quizSets} bộ đề và ${body.data.restored.quizAttempts} phiên lịch sử.`,
      })
      router.refresh()
    } catch {
      const message = 'Không thể kết nối tới máy chủ để khôi phục dữ liệu. Vui lòng thử lại.'
      setSubmitError(message)
      toast.add({
        type: 'error',
        title: 'Khôi phục bản sao lưu thất bại',
        description: message,
      })
    } finally {
      setIsRestoring(false)
    }
  }

  const handleStartRestore = () => {
    if (loaded.kind !== 'backup' || !loaded.validation.valid || isRestoring) return
    if (mode === 'replace') {
      setReplaceDialogOpen(true)
      return
    }
    void executeRestore('merge', false)
  }

  const canExecuteRestore =
    loaded.kind === 'backup' && loaded.validation.valid && !isRestoring && stats.ok

  return (
    <div className="flex flex-col gap-6">
      <BackupExportCard
        stats={stats}
        includeAssets={includeAssets}
        isDownloading={isDownloading}
        onIncludeAssetsChange={setIncludeAssets}
        onDownload={() => {
          void handleDownloadBackup()
        }}
      />

      <LocalImagesStorageCard initialStats={stats.localImages} />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <RotateCcwIcon className="text-muted-foreground size-4" aria-hidden="true" />
            <span>Khôi phục từ tệp sao lưu</span>
          </CardTitle>
          <CardDescription>
            Nạp tệp <code className="bg-muted rounded px-1 py-0.5 font-mono text-xs">.json</code>{' '}
            bản sao lưu toàn bộ để kiểm tra toàn vẹn khóa ngoại và chọn chế độ khôi phục an toàn.
          </CardDescription>
        </CardHeader>

        <CardContent className="flex flex-col gap-5">
          <BackupFileDropzone
            hasLoadedFile={loaded.kind !== 'idle'}
            isReadingFile={isReadingFile}
            disabled={isRestoring}
            onFileSelected={(file) => {
              void processFile(file)
            }}
            onClear={handleClearFile}
          />

          {fileError ? (
            <Alert variant="destructive">
              <AlertCircleIcon />
              <AlertTitle>Không thể nạp tệp</AlertTitle>
              <AlertDescription>{fileError}</AlertDescription>
            </Alert>
          ) : null}

          {loaded.kind === 'wrong_package' ? (
            <Alert className="border-warning/40 bg-warning/10">
              <InfoIcon className="text-warning" />
              <AlertTitle>
                Tệp &ldquo;{loaded.fileName}&rdquo; không phải bản sao lưu toàn bộ
              </AlertTitle>
              <AlertDescription className="mt-1 flex flex-col gap-3 text-sm">
                <p>
                  Hệ thống nhận diện đây là tệp{' '}
                  <strong>
                    {loaded.detectedKind === 'folder_branch'
                      ? 'Nhánh thư mục (Cấp 2)'
                      : loaded.detectedKind === 'flashcard_deck'
                        ? 'Bộ thẻ Flashcard lẻ (Cấp 1)'
                        : 'Bộ đề lẻ (Cấp 1)'}
                  </strong>
                  . Để nhập đề trắng hoặc nhánh thư mục mà không ảnh hưởng lịch sử làm bài, hãy sử
                  dụng trang <strong>Import JSON</strong>.
                </p>
                <div>
                  <Button
                    size="sm"
                    variant="outline"
                    render={<Link href="/import" />}
                    nativeButton={false}
                  >
                    Đi tới trang Import JSON
                    <ArrowRightIcon data-icon="inline-end" aria-hidden="true" />
                  </Button>
                </div>
              </AlertDescription>
            </Alert>
          ) : null}

          {loaded.kind === 'backup' ? (
            <>
              <BackupPreviewPanel
                sourceFileName={loaded.fileName}
                validation={loaded.validation}
                currentStats={stats}
                restoreResult={restoreResult}
              />

              {loaded.validation.valid ? (
                <RestoreModeSelector
                  mode={mode}
                  disabled={isRestoring}
                  onModeChange={(nextMode) => {
                    setMode(nextMode)
                    setSubmitError(null)
                  }}
                />
              ) : null}
            </>
          ) : null}

          {submitError ? (
            <Alert variant="destructive">
              <AlertCircleIcon />
              <AlertTitle>Khôi phục thất bại</AlertTitle>
              <AlertDescription>{submitError}</AlertDescription>
            </Alert>
          ) : null}
        </CardContent>

        {loaded.kind === 'backup' && loaded.validation.valid ? (
          <CardFooter className="flex flex-wrap items-center justify-end gap-2 border-t pt-4">
            <Button
              type="button"
              variant={mode === 'replace' ? 'destructive' : 'default'}
              onClick={handleStartRestore}
              disabled={!canExecuteRestore}
            >
              {isRestoring ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
              )}
              {mode === 'replace' ? 'Thay thế toàn bộ dữ liệu...' : 'Khôi phục (Gộp an toàn)'}
            </Button>
          </CardFooter>
        ) : null}
      </Card>

      <ReplaceRestoreConfirmDialog
        open={replaceDialogOpen}
        onOpenChange={setReplaceDialogOpen}
        currentStats={stats}
        isSubmitting={isRestoring}
        onConfirmReplace={() => {
          void executeRestore('replace', true)
        }}
      />
    </div>
  )
}
