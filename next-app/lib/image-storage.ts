import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import {
  MAX_IMAGE_UPLOAD_BYTES,
  buildManagedUploadUrl,
  formatImageByteSize,
  getExtensionFromFilename,
  getMimeTypeForExtension,
  isSafeUploadFilename,
  normalizeUploadFilename,
  type AllowedImageExtension,
  type AllowedImageMimeType,
  type ImageUploadErrorCode,
  type UploadedImageInfo,
} from './image-upload-config'

export class ImageStorageError extends Error {
  readonly code: ImageUploadErrorCode

  constructor(code: ImageUploadErrorCode, message: string) {
    super(message)
    this.name = 'ImageStorageError'
    this.code = code
  }
}

export interface DetectedImageSignature {
  mimeType: AllowedImageMimeType
  ext: AllowedImageExtension
}

export interface StoredImageFile {
  filename: string
  mimeType: AllowedImageMimeType
  size: number
  mtimeMs: number
  buffer: Buffer
}

export interface ManagedUploadFileEntry {
  filename: string
  url: string
  mimeType: AllowedImageMimeType
  size: number
  mtimeMs: number
}

const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const

export function resolveUploadDir(overrideDir?: string): string {
  if (overrideDir && overrideDir.trim().length > 0) {
    return path.resolve(overrideDir.trim())
  }
  const envDir = process.env['UPLOAD_DIR']?.trim()
  if (envDir && envDir.length > 0) {
    return path.resolve(envDir)
  }
  return path.resolve(process.cwd(), 'uploads')
}

/**
 * Verifies real binary image signatures (Magic Bytes) for PNG, JPEG, WebP, and GIF.
 * Explicitly rejects SVG, HTML, scripts, WAV/AVI (RIFF without WEBP), and disguised files.
 */
export function detectImageSignature(bytes: Uint8Array): DetectedImageSignature | null {
  if (bytes.length < 3) {
    return null
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (bytes.length >= 8 && PNG_MAGIC.every((byte, idx) => bytes[idx] === byte)) {
    return { mimeType: 'image/png', ext: 'png' }
  }

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { mimeType: 'image/jpeg', ext: 'jpg' }
  }

  // GIF87a or GIF89a: 47 49 46 38 (37|39) 61
  if (
    bytes.length >= 6 &&
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38 &&
    (bytes[4] === 0x37 || bytes[4] === 0x39) &&
    bytes[5] === 0x61
  ) {
    return { mimeType: 'image/gif', ext: 'gif' }
  }

  // WebP: RIFF....WEBP (bytes 0..3 = RIFF, bytes 8..11 = WEBP)
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { mimeType: 'image/webp', ext: 'webp' }
  }

  return null
}

/**
 * Resolves a filename safely inside the uploads directory with 2-layer traversal protection.
 */
export function resolveSafeUploadFilePath(filename: string, uploadDir?: string): string {
  const normalized = normalizeUploadFilename(filename)
  if (!isSafeUploadFilename(normalized) || path.basename(normalized) !== normalized) {
    throw new ImageStorageError('INVALID_FILENAME', 'Tên tệp hình ảnh không hợp lệ.')
  }

  const baseDir = resolveUploadDir(uploadDir)
  const resolvedPath = path.resolve(baseDir, normalized)
  const baseWithSep = baseDir.endsWith(path.sep) ? baseDir : `${baseDir}${path.sep}`

  if (!resolvedPath.startsWith(baseWithSep)) {
    throw new ImageStorageError('INVALID_FILENAME', 'Đường dẫn tệp hình ảnh không hợp lệ.')
  }

  return resolvedPath
}

export interface SaveUploadedImageOptions {
  uploadDir?: string
  /** Optional explicit `<uuid>.<ext>` filename when restoring embedded backup assets. */
  targetFilename?: string
  /** When true, skips writing if a regular file already exists at targetFilename. */
  skipIfExists?: boolean
}

export async function saveUploadedImageBuffer(
  buffer: Buffer,
  options: SaveUploadedImageOptions = {},
): Promise<UploadedImageInfo> {
  if (buffer.byteLength <= 0) {
    throw new ImageStorageError(
      'EMPTY_FILE',
      'Tệp hình ảnh đang trống (0 byte). Vui lòng chọn ảnh khác.',
    )
  }

  if (buffer.byteLength > MAX_IMAGE_UPLOAD_BYTES) {
    throw new ImageStorageError(
      'FILE_TOO_LARGE',
      `Ảnh vượt quá giới hạn ${formatImageByteSize(MAX_IMAGE_UPLOAD_BYTES)} (tệp hiện tại: ${formatImageByteSize(buffer.byteLength)}).`,
    )
  }

  const detected = detectImageSignature(buffer)
  if (!detected) {
    throw new ImageStorageError(
      'UNSUPPORTED_IMAGE_TYPE',
      'Nội dung tệp không phải hình ảnh hợp lệ (chỉ chấp nhận PNG, JPEG, WebP hoặc GIF; không hỗ trợ SVG).',
    )
  }

  let filename: string
  if (options.targetFilename) {
    const normalizedTarget = normalizeUploadFilename(options.targetFilename)
    const targetExt = getExtensionFromFilename(normalizedTarget)
    if (!targetExt) {
      throw new ImageStorageError('INVALID_FILENAME', 'Tên tệp đích không đúng chuẩn an toàn.')
    }
    if (targetExt !== detected.ext) {
      throw new ImageStorageError(
        'UNSUPPORTED_IMAGE_TYPE',
        `Định dạng nhị phân thực tế (${detected.ext}) không khớp phần mở rộng tệp (${targetExt}).`,
      )
    }
    filename = normalizedTarget
  } else {
    filename = `${crypto.randomUUID()}.${detected.ext}`
  }

  const baseDir = resolveUploadDir(options.uploadDir)
  await fs.mkdir(baseDir, { recursive: true })

  const finalPath = resolveSafeUploadFilePath(filename, baseDir)

  if (options.skipIfExists) {
    try {
      const existingStat = await fs.lstat(finalPath)
      if (existingStat.isFile() && !existingStat.isSymbolicLink()) {
        return {
          url: buildManagedUploadUrl(filename),
          filename,
          mimeType: detected.mimeType,
          size: existingStat.size,
        }
      }
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code
      if (code !== 'ENOENT') {
        throw error
      }
    }
  }

  const tempPath = path.join(baseDir, `.${filename}.${crypto.randomBytes(6).toString('hex')}.tmp`)
  try {
    await fs.writeFile(tempPath, buffer)
    await fs.rename(tempPath, finalPath)
  } catch (error) {
    await fs.unlink(tempPath).catch(() => undefined)
    throw error
  }

  return {
    url: buildManagedUploadUrl(filename),
    filename,
    mimeType: detected.mimeType,
    size: buffer.byteLength,
  }
}

export async function readUploadedImageFile(
  filename: string,
  options: { uploadDir?: string } = {},
): Promise<StoredImageFile | null> {
  const normalized = normalizeUploadFilename(filename)
  const ext = getExtensionFromFilename(normalized)
  if (!ext) {
    return null
  }

  let filePath: string
  try {
    filePath = resolveSafeUploadFilePath(normalized, options.uploadDir)
  } catch {
    return null
  }

  let stat: Awaited<ReturnType<typeof fs.lstat>>
  try {
    stat = await fs.lstat(filePath)
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code
    if (code === 'ENOENT' || code === 'ENOTDIR') {
      return null
    }
    throw error
  }

  if (stat.isSymbolicLink() || !stat.isFile()) {
    return null
  }

  const buffer = await fs.readFile(/*turbopackIgnore: true*/ filePath)
  return {
    filename: normalized,
    mimeType: getMimeTypeForExtension(ext),
    size: buffer.byteLength,
    mtimeMs: stat.mtimeMs,
    buffer,
  }
}

export async function deleteUploadedImageFile(
  filename: string,
  options: { uploadDir?: string } = {},
): Promise<boolean> {
  const filePath = resolveSafeUploadFilePath(filename, options.uploadDir)
  try {
    const stat = await fs.lstat(filePath)
    if (stat.isSymbolicLink() || !stat.isFile()) {
      return false
    }
    await fs.unlink(filePath)
    return true
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code
    if (code === 'ENOENT') {
      return false
    }
    throw error
  }
}

export async function listManagedUploadFiles(
  options: { uploadDir?: string } = {},
): Promise<ManagedUploadFileEntry[]> {
  const baseDir = resolveUploadDir(options.uploadDir)
  let entries: string[]
  try {
    entries = await fs.readdir(/*turbopackIgnore: true*/ baseDir)
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code
    if (code === 'ENOENT') {
      return []
    }
    throw error
  }

  const results: ManagedUploadFileEntry[] = []
  for (const filename of entries) {
    const normalized = normalizeUploadFilename(filename)
    const ext = getExtensionFromFilename(normalized)
    if (!ext) {
      continue
    }

    const filePath = path.resolve(baseDir, filename)
    try {
      const stat = await fs.lstat(filePath)
      if (!stat.isFile() || stat.isSymbolicLink()) {
        continue
      }
      results.push({
        filename: normalized,
        url: buildManagedUploadUrl(normalized),
        mimeType: getMimeTypeForExtension(ext),
        size: stat.size,
        mtimeMs: stat.mtimeMs,
      })
    } catch {
      // Ignore files removed concurrently
    }
  }

  results.sort((a, b) => a.filename.localeCompare(b.filename))
  return results
}
