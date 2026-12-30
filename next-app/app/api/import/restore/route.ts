import { revalidatePath } from 'next/cache'
import { NextResponse } from 'next/server'
import {
  MAX_BACKUP_RESTORE_BYTES,
  restoreApiRequestSchema,
  type RestoreApiResponse,
  type RestoreErrorCode,
} from '@/features/import-export/export-schemas'
import {
  RestoreServiceError,
  importFolderBranch,
  restoreFullBackup,
} from '@/features/import-export/restore-service'
import { db } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

// Allow headroom for JSON string escaping (`\"`, `\\n`) when rawJson is wrapped in the request envelope.
// Exact raw payload limits (10 MB branch / 25 MB full backup) are enforced inside restore-service.
const MAX_HTTP_BODY_BYTES = MAX_BACKUP_RESTORE_BYTES * 2

function statusForRestoreError(code: RestoreErrorCode): number {
  switch (code) {
    case 'PAYLOAD_TOO_LARGE':
      return 413
    case 'TARGET_FOLDER_NOT_FOUND':
      return 404
    case 'VALIDATION_ERROR':
    case 'UNSUPPORTED_SCHEMA_VERSION':
    case 'INVALID_PACKAGE_TYPE':
    case 'INVALID_BRANCH_JSON':
    case 'INVALID_BACKUP_JSON':
    case 'CONFIRMATION_REQUIRED':
      return 400
    default:
      return 500
  }
}

export async function POST(request: Request) {
  const contentLengthHeader = request.headers.get('content-length')
  if (contentLengthHeader) {
    const declaredLength = Number.parseInt(contentLengthHeader, 10)
    if (Number.isFinite(declaredLength) && declaredLength > MAX_HTTP_BODY_BYTES) {
      const body: RestoreApiResponse = {
        ok: false,
        code: 'PAYLOAD_TOO_LARGE',
        error: `Nội dung yêu cầu vượt quá giới hạn cho phép (${(MAX_BACKUP_RESTORE_BYTES / (1024 * 1024)).toFixed(0)} MB).`,
      }
      return NextResponse.json(body, { status: 413, headers: { 'Cache-Control': 'no-store' } })
    }
  }

  let rawBodyText: string
  try {
    rawBodyText = await request.text()
  } catch {
    const body: RestoreApiResponse = {
      ok: false,
      code: 'VALIDATION_ERROR',
      error: 'Không thể đọc nội dung yêu cầu gửi lên.',
    }
    return NextResponse.json(body, { status: 400, headers: { 'Cache-Control': 'no-store' } })
  }

  if (Buffer.byteLength(rawBodyText, 'utf8') > MAX_HTTP_BODY_BYTES) {
    const body: RestoreApiResponse = {
      ok: false,
      code: 'PAYLOAD_TOO_LARGE',
      error: `Nội dung yêu cầu vượt quá giới hạn cho phép (${(MAX_BACKUP_RESTORE_BYTES / (1024 * 1024)).toFixed(0)} MB).`,
    }
    return NextResponse.json(body, { status: 413, headers: { 'Cache-Control': 'no-store' } })
  }

  let parsedBody: unknown
  try {
    parsedBody = JSON.parse(rawBodyText)
  } catch {
    const body: RestoreApiResponse = {
      ok: false,
      code: 'VALIDATION_ERROR',
      error: 'Body yêu cầu phải là JSON hợp lệ.',
    }
    return NextResponse.json(body, { status: 400, headers: { 'Cache-Control': 'no-store' } })
  }

  const validated = restoreApiRequestSchema.safeParse(parsedBody)
  if (!validated.success) {
    const body: RestoreApiResponse = {
      ok: false,
      code: 'VALIDATION_ERROR',
      error: validated.error.issues[0]?.message ?? 'Tham số khôi phục không hợp lệ.',
    }
    return NextResponse.json(body, { status: 400, headers: { 'Cache-Control': 'no-store' } })
  }

  try {
    const payload = validated.data
    const data =
      payload.kind === 'folder_branch'
        ? await importFolderBranch(db, payload)
        : await restoreFullBackup(db, payload)

    revalidatePath('/', 'layout')

    const body: RestoreApiResponse = { ok: true, data }
    return NextResponse.json(body, { status: 200, headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    if (error instanceof RestoreServiceError) {
      const body: RestoreApiResponse = {
        ok: false,
        code: error.code,
        error: error.message,
        issues: error.issues,
      }
      return NextResponse.json(body, {
        status: statusForRestoreError(error.code),
        headers: { 'Cache-Control': 'no-store' },
      })
    }

    const body: RestoreApiResponse = {
      ok: false,
      code: 'INTERNAL_ERROR',
      error:
        'Đã xảy ra lỗi khi khôi phục dữ liệu vào PostgreSQL. Toàn bộ thay đổi đã được hoàn tác an toàn.',
    }
    return NextResponse.json(body, { status: 500, headers: { 'Cache-Control': 'no-store' } })
  }
}
