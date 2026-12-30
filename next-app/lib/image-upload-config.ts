export const MAX_IMAGE_UPLOAD_BYTES = 5 * 1024 * 1024 // 5 MB
export const MAX_EMBEDDED_BACKUP_ASSETS_BYTES = 25 * 1024 * 1024 // 25 MB
export const ORPHAN_UPLOAD_MIN_AGE_MS = 10 * 60 * 1000 // 10 phút

export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
] as const

export type AllowedImageMimeType = (typeof ALLOWED_IMAGE_MIME_TYPES)[number]

export const ALLOWED_IMAGE_EXTENSIONS = ['png', 'jpg', 'webp', 'gif'] as const

export type AllowedImageExtension = (typeof ALLOWED_IMAGE_EXTENSIONS)[number]

export const IMAGE_ACCEPT_ATTRIBUTE = ALLOWED_IMAGE_MIME_TYPES.join(',')

export const UPLOAD_URL_PREFIX = '/api/uploads/'

export const SAFE_UPLOAD_FILENAME_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(png|jpg|webp|gif)$/i

const ALLOWED_EXTENSION_TO_MIME: Record<AllowedImageExtension, AllowedImageMimeType> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
}

const ALLOWED_CLIENT_FILE_EXTENSIONS = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif'])

export type ImageUploadErrorCode =
  | 'MISSING_FILE'
  | 'EMPTY_FILE'
  | 'FILE_TOO_LARGE'
  | 'UNSUPPORTED_IMAGE_TYPE'
  | 'INVALID_FILENAME'
  | 'FILE_IN_USE'
  | 'NOT_FOUND'
  | 'INTERNAL_ERROR'

export interface UploadedImageInfo {
  url: string
  filename: string
  mimeType: AllowedImageMimeType
  size: number
}

export type ImageUploadApiResponse =
  { ok: true; data: UploadedImageInfo } | { ok: false; code: ImageUploadErrorCode; error: string }

export type ImageDeleteApiResponse =
  | { ok: true; data: { deleted: boolean; filename: string } }
  | { ok: false; code: ImageUploadErrorCode; error: string }

export interface LocalUploadStorageStats {
  totalFiles: number
  totalBytes: number
  referencedFiles: number
  referencedBytes: number
  orphanFiles: number
  orphanBytes: number
  recentUnreferencedFiles: number
  canEmbedInBackup: boolean
}

export function isAllowedImageMimeType(value: string): value is AllowedImageMimeType {
  return (ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(value.toLowerCase())
}

export function isSafeUploadFilename(filename: string): boolean {
  return SAFE_UPLOAD_FILENAME_REGEX.test(filename)
}

export function normalizeUploadFilename(filename: string): string {
  return filename.trim().toLowerCase()
}

export function getExtensionFromFilename(filename: string): AllowedImageExtension | null {
  if (!isSafeUploadFilename(filename)) {
    return null
  }
  const dotIdx = filename.lastIndexOf('.')
  if (dotIdx === -1) return null
  const ext = filename.slice(dotIdx + 1).toLowerCase()
  if (ext === 'png' || ext === 'jpg' || ext === 'webp' || ext === 'gif') {
    return ext
  }
  return null
}

export function getMimeTypeForExtension(ext: AllowedImageExtension): AllowedImageMimeType {
  return ALLOWED_EXTENSION_TO_MIME[ext]
}

export function buildManagedUploadUrl(filename: string): string {
  return `${UPLOAD_URL_PREFIX}${normalizeUploadFilename(filename)}`
}

export function extractManagedUploadFilename(url: string | null | undefined): string | null {
  if (!url) return null
  const trimmed = url.trim()
  if (!trimmed.startsWith(UPLOAD_URL_PREFIX)) {
    return null
  }
  const rest = trimmed.slice(UPLOAD_URL_PREFIX.length)
  if (!isSafeUploadFilename(rest)) {
    return null
  }
  return normalizeUploadFilename(rest)
}

export function isManagedUploadUrl(url: string | null | undefined): boolean {
  return extractManagedUploadFilename(url) !== null
}

export function formatImageByteSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B'
  if (bytes < 1024) return `${Math.round(bytes)} B`
  const kb = bytes / 1024
  if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 1)} KB`
  const mb = kb / 1024
  return `${mb.toFixed(mb >= 10 ? 1 : 2)} MB`
}

export function validateImageFileMetaClient(file: {
  name: string
  size: number
  type: string
}): { ok: true } | { ok: false; code: ImageUploadErrorCode; error: string } {
  if (file.size <= 0) {
    return {
      ok: false,
      code: 'EMPTY_FILE',
      error: 'Tệp hình ảnh đang trống (0 byte). Vui lòng chọn ảnh khác.',
    }
  }

  if (file.size > MAX_IMAGE_UPLOAD_BYTES) {
    return {
      ok: false,
      code: 'FILE_TOO_LARGE',
      error: `Ảnh vượt quá giới hạn ${formatImageByteSize(MAX_IMAGE_UPLOAD_BYTES)} (tệp hiện tại: ${formatImageByteSize(file.size)}).`,
    }
  }

  const normalizedType = file.type.trim().toLowerCase()
  if (normalizedType === 'image/svg+xml' || file.name.trim().toLowerCase().endsWith('.svg')) {
    return {
      ok: false,
      code: 'UNSUPPORTED_IMAGE_TYPE',
      error: 'Không hỗ trợ định dạng SVG vì lý do bảo mật. Vui lòng dùng PNG, JPG, WebP hoặc GIF.',
    }
  }

  if (normalizedType.length > 0) {
    if (!isAllowedImageMimeType(normalizedType)) {
      return {
        ok: false,
        code: 'UNSUPPORTED_IMAGE_TYPE',
        error: 'Định dạng ảnh không được hỗ trợ. Chỉ chấp nhận PNG, JPG, WebP hoặc GIF.',
      }
    }
    return { ok: true }
  }

  const dotIdx = file.name.lastIndexOf('.')
  const ext = dotIdx >= 0 ? file.name.slice(dotIdx + 1).toLowerCase() : ''
  if (!ALLOWED_CLIENT_FILE_EXTENSIONS.has(ext)) {
    return {
      ok: false,
      code: 'UNSUPPORTED_IMAGE_TYPE',
      error:
        'Định dạng ảnh không được hỗ trợ. Chỉ chấp nhận tệp .png, .jpg, .jpeg, .webp hoặc .gif.',
    }
  }

  return { ok: true }
}
