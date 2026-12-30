import { NextResponse } from 'next/server'
import { ExportServiceError, exportFullBackup } from '@/features/import-export/export-service'
import { buildContentDispositionHeader } from '@/lib/export-json-schema'
import { db } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const url = new URL(request.url)
  const includeAssetsParam = url.searchParams.get('includeAssets')
  const includeAssets = includeAssetsParam !== '0' && includeAssetsParam !== 'false'

  try {
    const result = await exportFullBackup(db, { includeAssets })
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
      return NextResponse.json(
        { ok: false, code: error.code, error: error.message },
        { status: 500, headers: { 'Cache-Control': 'no-store' } },
      )
    }

    return NextResponse.json(
      {
        ok: false,
        code: 'INTERNAL_ERROR',
        error: 'Không thể tạo tệp sao lưu toàn bộ do lỗi máy chủ. Vui lòng thử lại.',
      },
      { status: 500, headers: { 'Cache-Control': 'no-store' } },
    )
  }
}
