import { or } from '@prisma/orm-postgres/orm-client'
import { ImageStorageError, deleteUploadedImageFile, listManagedUploadFiles } from './image-storage'
import {
  MAX_EMBEDDED_BACKUP_ASSETS_BYTES,
  ORPHAN_UPLOAD_MIN_AGE_MS,
  buildManagedUploadUrl,
  extractManagedUploadFilename,
  isSafeUploadFilename,
  normalizeUploadFilename,
  type ImageUploadErrorCode,
  type LocalUploadStorageStats,
} from './image-upload-config'
import type { PrismaDb } from './prisma'

const IN_QUERY_CHUNK_SIZE = 500

function chunkStrings(values: readonly string[], size: number): string[][] {
  if (values.length === 0) return []
  const chunks: string[][] = []
  for (let i = 0; i < values.length; i += size) {
    chunks.push(values.slice(i, i + size))
  }
  return chunks
}

/**
 * Checks whether any Question or Flashcard row currently references the given managed upload URL.
 */
export async function isUploadUrlReferencedInDb(dbClient: PrismaDb, url: string): Promise<boolean> {
  const filename = extractManagedUploadFilename(url)
  if (!filename) {
    return false
  }
  const canonicalUrl = buildManagedUploadUrl(filename)

  const [questionMatch, flashcardMatch] = await Promise.all([
    dbClient.orm.public.Question.where((q) =>
      or(q.imageUrl.eq(canonicalUrl), q.explanationImageUrl.eq(canonicalUrl)),
    )
      .select('id')
      .first(),
    dbClient.orm.public.Flashcard.where((c) =>
      or(c.frontImageUrl.eq(canonicalUrl), c.backImageUrl.eq(canonicalUrl)),
    )
      .select('id')
      .first(),
  ])

  return questionMatch !== null || flashcardMatch !== null
}

export type SafeDeleteUploadResult =
  | { ok: true; deleted: boolean; filename: string }
  | { ok: false; code: ImageUploadErrorCode; error: string }

/**
 * Deletes a managed upload file ONLY if no Question in `dbClient` references it.
 * Used by `DELETE /api/uploads/[filename]` and integration tests against `TEST_DATABASE_URL`.
 */
export async function deleteUploadedImageIfUnreferenced(
  dbClient: PrismaDb,
  filename: string,
  options: { uploadDir?: string } = {},
): Promise<SafeDeleteUploadResult> {
  if (!isSafeUploadFilename(filename)) {
    return {
      ok: false,
      code: 'INVALID_FILENAME',
      error: 'Tên tệp hình ảnh không hợp lệ.',
    }
  }

  const normalizedFilename = normalizeUploadFilename(filename)
  const canonicalUrl = buildManagedUploadUrl(normalizedFilename)

  try {
    const isReferenced = await isUploadUrlReferencedInDb(dbClient, canonicalUrl)
    if (isReferenced) {
      return {
        ok: false,
        code: 'FILE_IN_USE',
        error: 'Hình ảnh vẫn đang được sử dụng bởi một câu hỏi hoặc thẻ Flashcard khác nên không thể xóa.',
      }
    }

    const deleted = await deleteUploadedImageFile(normalizedFilename, {
      uploadDir: options.uploadDir,
    })
    return {
      ok: true,
      deleted,
      filename: normalizedFilename,
    }
  } catch (error) {
    if (error instanceof ImageStorageError) {
      return {
        ok: false,
        code: error.code,
        error: error.message,
      }
    }
    return {
      ok: false,
      code: 'INTERNAL_ERROR',
      error: 'Không thể xóa tệp hình ảnh trên máy chủ.',
    }
  }
}

/**
 * Collects the normalized set of managed upload filenames currently referenced
 * by any Question or Flashcard in PostgreSQL.
 */
export async function getReferencedManagedFilenames(dbClient: PrismaDb): Promise<Set<string>> {
  const [questionRows, flashcardRows] = await Promise.all([
    dbClient.orm.public.Question.where((q) =>
      or(q.imageUrl.isNotNull(), q.explanationImageUrl.isNotNull()),
    )
      .select('imageUrl', 'explanationImageUrl')
      .all(),
    dbClient.orm.public.Flashcard.where((c) =>
      or(c.frontImageUrl.isNotNull(), c.backImageUrl.isNotNull()),
    )
      .select('frontImageUrl', 'backImageUrl')
      .all(),
  ])

  const referenced = new Set<string>()
  for (const row of questionRows) {
    const qFile = extractManagedUploadFilename(row.imageUrl)
    if (qFile) referenced.add(qFile)
    const expFile = extractManagedUploadFilename(row.explanationImageUrl)
    if (expFile) referenced.add(expFile)
  }
  for (const row of flashcardRows) {
    const frontFile = extractManagedUploadFilename(row.frontImageUrl)
    if (frontFile) referenced.add(frontFile)
    const backFile = extractManagedUploadFilename(row.backImageUrl)
    if (backFile) referenced.add(backFile)
  }
  return referenced
}

export interface CleanupUnreferencedResult {
  deletedFilenames: string[]
  skippedReferenced: string[]
  failedFilenames: string[]
}

/**
 * Best-effort reference-safe deletion of managed upload files.
 * Never deletes a file that is still referenced by at least one Question in PostgreSQL.
 */
export async function cleanupUnreferencedUploads(
  dbClient: PrismaDb,
  candidateUrls: Iterable<string | null | undefined>,
  options: { uploadDir?: string } = {},
): Promise<CleanupUnreferencedResult> {
  const candidateFilenames = new Set<string>()
  for (const url of candidateUrls) {
    const filename = extractManagedUploadFilename(url)
    if (filename) {
      candidateFilenames.add(filename)
    }
  }

  if (candidateFilenames.size === 0) {
    return { deletedFilenames: [], skippedReferenced: [], failedFilenames: [] }
  }

  const candidateUrlList = [...candidateFilenames].map((filename) =>
    buildManagedUploadUrl(filename),
  )

  const stillReferenced = new Set<string>()
  try {
    for (const urlChunk of chunkStrings(candidateUrlList, IN_QUERY_CHUNK_SIZE)) {
      const [questionRows, flashcardRows] = await Promise.all([
        dbClient.orm.public.Question.where((q) =>
          or(q.imageUrl.in(urlChunk), q.explanationImageUrl.in(urlChunk)),
        )
          .select('imageUrl', 'explanationImageUrl')
          .all(),
        dbClient.orm.public.Flashcard.where((c) =>
          or(c.frontImageUrl.in(urlChunk), c.backImageUrl.in(urlChunk)),
        )
          .select('frontImageUrl', 'backImageUrl')
          .all(),
      ])

      for (const row of questionRows) {
        const qFile = extractManagedUploadFilename(row.imageUrl)
        if (qFile) stillReferenced.add(qFile)
        const expFile = extractManagedUploadFilename(row.explanationImageUrl)
        if (expFile) stillReferenced.add(expFile)
      }
      for (const row of flashcardRows) {
        const frontFile = extractManagedUploadFilename(row.frontImageUrl)
        if (frontFile) stillReferenced.add(frontFile)
        const backFile = extractManagedUploadFilename(row.backImageUrl)
        if (backFile) stillReferenced.add(backFile)
      }
    }
  } catch {
    // If DB check fails, err on the safe side and keep all files untouched.
    return {
      deletedFilenames: [],
      skippedReferenced: [...candidateFilenames],
      failedFilenames: [],
    }
  }

  const deletedFilenames: string[] = []
  const skippedReferenced: string[] = []
  const failedFilenames: string[] = []

  for (const filename of candidateFilenames) {
    if (stillReferenced.has(filename)) {
      skippedReferenced.push(filename)
      continue
    }

    try {
      const removed = await deleteUploadedImageFile(filename, { uploadDir: options.uploadDir })
      if (removed) {
        deletedFilenames.push(filename)
      }
    } catch {
      failedFilenames.push(filename)
    }
  }

  return { deletedFilenames, skippedReferenced, failedFilenames }
}

export interface OrphanSweepOptions {
  uploadDir?: string
  minAgeMs?: number
  nowMs?: number
}

export async function getLocalUploadStorageStats(
  dbClient: PrismaDb,
  options: OrphanSweepOptions = {},
): Promise<LocalUploadStorageStats> {
  const nowMs = options.nowMs ?? Date.now()
  const minAgeMs = options.minAgeMs ?? ORPHAN_UPLOAD_MIN_AGE_MS

  const [files, referencedFilenames] = await Promise.all([
    listManagedUploadFiles({ uploadDir: options.uploadDir }),
    getReferencedManagedFilenames(dbClient),
  ])

  let totalBytes = 0
  let referencedFiles = 0
  let referencedBytes = 0
  let orphanFiles = 0
  let orphanBytes = 0
  let recentUnreferencedFiles = 0

  for (const file of files) {
    totalBytes += file.size
    if (referencedFilenames.has(file.filename)) {
      referencedFiles += 1
      referencedBytes += file.size
    } else if (nowMs - file.mtimeMs >= minAgeMs) {
      orphanFiles += 1
      orphanBytes += file.size
    } else {
      recentUnreferencedFiles += 1
    }
  }

  return {
    totalFiles: files.length,
    totalBytes,
    referencedFiles,
    referencedBytes,
    orphanFiles,
    orphanBytes,
    recentUnreferencedFiles,
    canEmbedInBackup: referencedBytes <= MAX_EMBEDDED_BACKUP_ASSETS_BYTES,
  }
}

export interface SweepOrphanUploadsResult {
  deletedCount: number
  freedBytes: number
  skippedRecentCount: number
  failedCount: number
  deletedFilenames: string[]
}

/**
 * Deletes local managed upload files that are no longer referenced by any Question
 * and are older than `minAgeMs` (default 10 minutes to avoid deleting in-flight drafts).
 */
export async function sweepOrphanUploads(
  dbClient: PrismaDb,
  options: OrphanSweepOptions = {},
): Promise<SweepOrphanUploadsResult> {
  const nowMs = options.nowMs ?? Date.now()
  const minAgeMs = options.minAgeMs ?? ORPHAN_UPLOAD_MIN_AGE_MS

  const [files, referencedFilenames] = await Promise.all([
    listManagedUploadFiles({ uploadDir: options.uploadDir }),
    getReferencedManagedFilenames(dbClient),
  ])

  let deletedCount = 0
  let freedBytes = 0
  let skippedRecentCount = 0
  let failedCount = 0
  const deletedFilenames: string[] = []

  for (const file of files) {
    if (referencedFilenames.has(file.filename)) {
      continue
    }

    if (nowMs - file.mtimeMs < minAgeMs) {
      skippedRecentCount += 1
      continue
    }

    try {
      const removed = await deleteUploadedImageFile(file.filename, {
        uploadDir: options.uploadDir,
      })
      if (removed) {
        deletedCount += 1
        freedBytes += file.size
        deletedFilenames.push(file.filename)
      }
    } catch {
      failedCount += 1
    }
  }

  return {
    deletedCount,
    freedBytes,
    skippedRecentCount,
    failedCount,
    deletedFilenames,
  }
}
