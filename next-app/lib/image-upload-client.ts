'use client'

import {
  extractManagedUploadFilename,
  validateImageFileMetaClient,
  type ImageUploadApiResponse,
} from '@/lib/image-upload-config'

/**
 * Extracts an image File from a paste ClipboardEvent's DataTransfer.
 * When `ignoreIfPlainText` is true (used inside textareas), text pastes pass through normally
 * so pasting text copied from web pages does not unexpectedly trigger an image upload.
 */
export function extractPastedImageFile(
  clipboardData: DataTransfer | null,
  options: { ignoreIfPlainText?: boolean } = {},
): File | null {
  if (!clipboardData) {
    return null
  }

  if (options.ignoreIfPlainText) {
    const plainText = clipboardData.getData('text/plain')
    if (plainText && plainText.trim().length > 0) {
      return null
    }
  }

  if (clipboardData.items) {
    for (let i = 0; i < clipboardData.items.length; i += 1) {
      const item = clipboardData.items[i]
      if (item && item.kind === 'file' && item.type.startsWith('image/')) {
        const file = item.getAsFile()
        if (file) {
          return file
        }
      }
    }
  }

  if (clipboardData.files) {
    for (let i = 0; i < clipboardData.files.length; i += 1) {
      const file = clipboardData.files[i]
      if (file && file.type.startsWith('image/')) {
        return file
      }
    }
  }

  return null
}

/**
 * Validates image file metadata locally and uploads to `POST /api/uploads`.
 */
export async function uploadManagedImage(file: File): Promise<ImageUploadApiResponse> {
  const clientCheck = validateImageFileMetaClient({
    name: file.name,
    size: file.size,
    type: file.type,
  })
  if (!clientCheck.ok) {
    return {
      ok: false,
      code: clientCheck.code,
      error: clientCheck.error,
    }
  }

  const formData = new FormData()
  formData.append('file', file, file.name || 'pasted-image.png')

  try {
    const response = await fetch('/api/uploads', {
      method: 'POST',
      body: formData,
    })

    const body = (await response.json().catch(() => null)) as ImageUploadApiResponse | null
    if (!body) {
      return {
        ok: false,
        code: 'INTERNAL_ERROR',
        error: 'Máy chủ trả về phản hồi không hợp lệ khi tải ảnh lên.',
      }
    }
    return body
  } catch {
    return {
      ok: false,
      code: 'INTERNAL_ERROR',
      error: 'Không thể kết nối máy chủ để tải hình ảnh lên. Vui lòng thử lại.',
    }
  }
}

/**
 * Best-effort cleanup of an unsaved temporary uploaded image via `DELETE /api/uploads/[filename]`.
 * Server always re-verifies that no Question or Flashcard in PostgreSQL references the file before deleting.
 */
export async function deleteTemporaryUpload(
  url: string,
  options: { keepalive?: boolean } = {},
): Promise<void> {
  const filename = extractManagedUploadFilename(url)
  if (!filename) {
    return
  }

  try {
    await fetch(`/api/uploads/${encodeURIComponent(filename)}`, {
      method: 'DELETE',
      keepalive: options.keepalive,
    })
  } catch {
    // Best-effort cleanup; periodic/manual orphan cleanup handles any network drop.
  }
}
