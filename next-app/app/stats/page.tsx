import {
  StatsWorkspace,
  parseStatsSearchParams,
  type RawStatsSearchParams,
} from '@/features/history/public-client'
import { getLearningStats } from '@/features/history/queries'

export const dynamic = 'force-dynamic'

export default async function StatsPage({
  searchParams,
}: {
  searchParams: Promise<RawStatsSearchParams>
}) {
  const rawParams = await searchParams
  const parsed = parseStatsSearchParams(rawParams)
  const data = await getLearningStats(parsed.range)

  return (
    <StatsWorkspace data={data} initialSourceFilter={parsed.source} initialQuery={parsed.query} />
  )
}
