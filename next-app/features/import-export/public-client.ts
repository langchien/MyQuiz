'use client'

import { toast } from '@/components/ui/toast'

export function getQuizSetExportUrl(quizSetId: string): string {
  return `/api/export/set/${encodeURIComponent(quizSetId)}`
}

export function getFolderBranchExportUrl(folderId: string): string {
  return `/api/export/folder/${encodeURIComponent(folderId)}`
}

export function getFullBackupExportUrl(options: { includeAssets?: boolean } = {}): string {
  if (options.includeAssets === false) {
    return '/api/export/backup?includeAssets=0'
  }
  return '/api/export/backup?includeAssets=1'
}

function parseFilenameFromContentDisposition(
  headerValue: string | null,
  fallbackFilename: string,
): string {
  if (!headerValue) {
    return fallbackFilename
  }

  const utf8Match = headerValue.match(/filename\*\s*=\s*UTF-8''([^;]+)/i)
  if (utf8Match?.[1]) {
    try {
      const decoded = decodeURIComponent(utf8Match[1].trim())
      if (decoded.length > 0) {
        return decoded
      }
    } catch {
      // Fall through to plain filename
    }
  }

  const plainMatch = headerValue.match(/filename\s*=\s*"([^"]+)"|filename\s*=\s*([^;\s]+)/i)
  const rawName = (plainMatch?.[1] ?? plainMatch?.[2] ?? '').trim()
  return rawName.length > 0 ? rawName : fallbackFilename
}

export interface DownloadJsonExportOptions {
  fallbackFilename: string
  successTitle: string
  errorTitle?: string
}

/**
 * Fetches an Export Route Handler, surfaces structured JSON errors via Base UI
 * toast instead of navigating to raw error JSON, and triggers a browser file download.
 */
export async function downloadJsonExport(
  url: string,
  options: DownloadJsonExportOptions,
): Promise<boolean> {
  const { fallbackFilename, successTitle, errorTitle = 'Xuất JSON thất bại' } = options

  try {
    const response = await fetch(url, {
      method: 'GET',
      cache: 'no-store',
    })

    if (!response.ok) {
      let message = `Máy chủ trả về lỗi (${response.status}).`
      try {
        const body = (await response.json()) as { error?: unknown }
        if (typeof body.error === 'string' && body.error.trim().length > 0) {
          message = body.error
        }
      } catch {
        // Ignore malformed error body
      }

      toast.add({
        type: 'error',
        title: errorTitle,
        description: message,
      })
      return false
    }

    const blob = await response.blob()
    const filename = parseFilenameFromContentDisposition(
      response.headers.get('Content-Disposition'),
      fallbackFilename,
    )

    const objectUrl = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = objectUrl
    link.download = filename
    link.style.display = 'none'
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)

    toast.add({
      type: 'success',
      title: successTitle,
      description: `Đã tải xuống tệp "${filename}".`,
    })
    return true
  } catch {
    toast.add({
      type: 'error',
      title: errorTitle,
      description: 'Không thể kết nối tới máy chủ để tải tệp JSON. Vui lòng thử lại.',
    })
    return false
  }
}
