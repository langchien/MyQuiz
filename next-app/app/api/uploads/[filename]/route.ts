import { NextResponse } from 'next/server'
import { deleteUploadedImageIfUnreferenced } from '@/lib/image-cleanup'
import { readUploadedImageFile } from '@/lib/image-storage'
import { isSafeUploadFilename, type ImageDeleteApiResponse } from '@/lib/image-upload-config'
import { db } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

export async function GET(_request: Request, context: { params: Promise<{ filename: string }> }) {
  const { filename } = await context.params

  if (!isSafeUploadFilename(filename)) {
    return NextResponse.json(
      { ok: false, code: 'NOT_FOUND', error: 'Không tìm thấy hình ảnh.' },
      { status: 404, headers: { 'Cache-Control': 'no-store' } },
    )
  }

  try {
    const file = await readUploadedImageFile(filename)
    if (!file) {
      return NextResponse.json(
        { ok: false, code: 'NOT_FOUND', error: 'Không tìm thấy hình ảnh.' },
        { status: 404, headers: { 'Cache-Control': 'no-store' } },
      )
    }

    return new Response(new Uint8Array(file.buffer), {
      status: 200,
      headers: {
        'Content-Type': file.mimeType,
        'Content-Length': String(file.size),
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; sandbox",
        'Content-Disposition': `inline; filename="${file.filename}"`,
      },
    })
  } catch {
    return NextResponse.json(
      { ok: false, code: 'INTERNAL_ERROR', error: 'Không thể đọc tệp hình ảnh.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } },
    )
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ filename: string }> },
) {
  const { filename } = await context.params
  const result = await deleteUploadedImageIfUnreferenced(db, filename)

  if (!result.ok) {
    const status =
      result.code === 'FILE_IN_USE' ? 409 : result.code === 'INVALID_FILENAME' ? 400 : 500
    const body: ImageDeleteApiResponse = {
      ok: false,
      code: result.code,
      error: result.error,
    }
    return NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
  }

  const body: ImageDeleteApiResponse = {
    ok: true,
    data: { deleted: result.deleted, filename: result.filename },
  }
  return NextResponse.json(body, { status: 200, headers: { 'Cache-Control': 'no-store' } })
}
