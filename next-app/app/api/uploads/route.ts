import { NextResponse } from 'next/server'
import { ImageStorageError, saveUploadedImageBuffer } from '@/lib/image-storage'
import {
  MAX_IMAGE_UPLOAD_BYTES,
  formatImageByteSize,
  type ImageUploadApiResponse,
  type ImageUploadErrorCode,
} from '@/lib/image-upload-config'

export const dynamic = 'force-dynamic'

// Headroom for multipart/form-data boundaries & headers around a 5 MB file
const MAX_MULTIPART_CONTENT_LENGTH = MAX_IMAGE_UPLOAD_BYTES + 256 * 1024

function statusForUploadError(code: ImageUploadErrorCode): number {
  switch (code) {
    case 'MISSING_FILE':
    case 'EMPTY_FILE':
    case 'INVALID_FILENAME':
      return 400
    case 'FILE_TOO_LARGE':
      return 413
    case 'UNSUPPORTED_IMAGE_TYPE':
      return 415
    case 'FILE_IN_USE':
      return 409
    case 'NOT_FOUND':
      return 404
    default:
      return 500
  }
}

export async function POST(request: Request) {
  const contentLengthHeader = request.headers.get('content-length')
  if (contentLengthHeader) {
    const declaredLength = Number.parseInt(contentLengthHeader, 10)
    if (Number.isFinite(declaredLength) && declaredLength > MAX_MULTIPART_CONTENT_LENGTH) {
      const body: ImageUploadApiResponse = {
        ok: false,
        code: 'FILE_TOO_LARGE',
        error: `Ảnh vượt quá giới hạn tối đa ${formatImageByteSize(MAX_IMAGE_UPLOAD_BYTES)}.`,
      }
      return NextResponse.json(body, { status: 413, headers: { 'Cache-Control': 'no-store' } })
    }
  }

  let formData: FormData
  try {
    formData = await request.formData()
  } catch {
    const body: ImageUploadApiResponse = {
      ok: false,
      code: 'MISSING_FILE',
      error: 'Yêu cầu tải ảnh lên không hợp lệ (cần gửi multipart/form-data với trường "file").',
    }
    return NextResponse.json(body, { status: 400, headers: { 'Cache-Control': 'no-store' } })
  }

  const rawFile = formData.get('file')
  if (!(rawFile instanceof File)) {
    const body: ImageUploadApiResponse = {
      ok: false,
      code: 'MISSING_FILE',
      error: 'Không tìm thấy tệp hình ảnh trong yêu cầu tải lên.',
    }
    return NextResponse.json(body, { status: 400, headers: { 'Cache-Control': 'no-store' } })
  }

  if (rawFile.size <= 0) {
    const body: ImageUploadApiResponse = {
      ok: false,
      code: 'EMPTY_FILE',
      error: 'Tệp hình ảnh đang trống (0 byte). Vui lòng chọn ảnh khác.',
    }
    return NextResponse.json(body, { status: 400, headers: { 'Cache-Control': 'no-store' } })
  }

  if (rawFile.size > MAX_IMAGE_UPLOAD_BYTES) {
    const body: ImageUploadApiResponse = {
      ok: false,
      code: 'FILE_TOO_LARGE',
      error: `Ảnh vượt quá giới hạn ${formatImageByteSize(MAX_IMAGE_UPLOAD_BYTES)} (tệp hiện tại: ${formatImageByteSize(rawFile.size)}).`,
    }
    return NextResponse.json(body, { status: 413, headers: { 'Cache-Control': 'no-store' } })
  }

  try {
    const arrayBuffer = await rawFile.arrayBuffer()
    const buffer = Buffer.from(arrayBuffer)
    const saved = await saveUploadedImageBuffer(buffer)

    const body: ImageUploadApiResponse = { ok: true, data: saved }
    return NextResponse.json(body, { status: 201, headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    if (error instanceof ImageStorageError) {
      const body: ImageUploadApiResponse = {
        ok: false,
        code: error.code,
        error: error.message,
      }
      return NextResponse.json(body, {
        status: statusForUploadError(error.code),
        headers: { 'Cache-Control': 'no-store' },
      })
    }

    const body: ImageUploadApiResponse = {
      ok: false,
      code: 'INTERNAL_ERROR',
      error: 'Không thể lưu hình ảnh trên máy chủ. Vui lòng thử lại.',
    }
    return NextResponse.json(body, { status: 500, headers: { 'Cache-Control': 'no-store' } })
  }
}
