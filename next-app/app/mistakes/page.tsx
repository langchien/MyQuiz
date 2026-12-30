import {
  MistakesWorkspace,
  parseMistakeSearchParams,
  type RawMistakeSearchParams,
} from '@/features/mistakes/public-client'
import { fetchMistakeWorkspaceData } from '@/features/mistakes/queries'
import { db } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

export default async function MistakesPage({
  searchParams,
}: {
  searchParams: Promise<RawMistakeSearchParams>
}) {
  const [rawParams, initialData] = await Promise.all([searchParams, fetchMistakeWorkspaceData(db)])
  const parsed = parseMistakeSearchParams(rawParams)

  return (
    <MistakesWorkspace
      initialData={initialData}
      initialFilter={parsed.filter}
      initialSortField={parsed.sortField}
      initialSortDirection={parsed.sortDirection}
    />
  )
}
