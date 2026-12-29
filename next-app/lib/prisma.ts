import postgres from '@prisma/orm-postgres/runtime'
import { contractFromJson } from '@prisma/orm-postgres/static'
import type { Contract } from '@/prisma/contract'
import contractJson from '@/prisma/contract.json' with { type: 'json' }

export const contract = contractFromJson<Contract>(contractJson)

export function createDbClient(url: string | undefined = process.env['DATABASE_URL']) {
  return postgres({
    contract,
    url,
  })
}

export type PrismaDb = ReturnType<typeof createDbClient>

const globalForPrisma = globalThis as unknown as {
  geminiQuizDb?: PrismaDb
}

export const db: PrismaDb = globalForPrisma.geminiQuizDb ?? createDbClient()

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.geminiQuizDb = db
}

export type DatabaseHealthResult = { ok: true; latencyMs: number } | { ok: false; error: string }

export async function checkDatabaseHealth(): Promise<DatabaseHealthResult> {
  const startedAt = Date.now()
  try {
    const plan = db.raw.sql`SELECT 1 AS ok`.returnsRow({ ok: 'pg/int4@1' }).build()
    const rows: Array<{ ok: number }> = []
    for await (const row of db.query(plan)) {
      rows.push(row)
    }
    if (rows[0]?.ok !== 1) {
      return {
        ok: false,
        error: 'Truy vấn kiểm tra kết nối PostgreSQL không trả về kết quả hợp lệ.',
      }
    }
    return { ok: true, latencyMs: Date.now() - startedAt }
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Không thể kết nối tới PostgreSQL.',
    }
  }
}
