import { NextResponse } from 'next/server'
import { ExportServiceError, exportQuizSet } from '@/features/import-export/export-service'
import { buildContentDispositionHeader } from '@/lib/export-json-schema'
import { db } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params

  try {
    const result = await exportQuizSet(db, id)
    return new Response(JSON.stringify(result.payload, null, 2), {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': buildContentDispositionHeader(result.filenames),
        'Cache-Control': 'no-store',
      },
    })
  } catch (error) {
    if (error instanceof ExportServiceError) {
      const status =
        error.code === 'QUIZ_SET_NOT_FOUND'
          ? 404
          : error.code === 'VALIDATION_ERROR' || error.code === 'QUIZ_SET_EMPTY'
            ? 400
            : 500
      return NextResponse.json(
        { ok: false, code: error.code, error: error.message },
        { status, headers: { 'Cache-Control': 'no-store' } },
      )
    }

    return NextResponse.json(
      {
        ok: false,
        code: 'INTERNAL_ERROR',
        error: 'Không thể xuất bộ đề JSON do lỗi máy chủ. Vui lòng thử lại.',
      },
      { status: 500, headers: { 'Cache-Control': 'no-store' } },
    )
  }
}
