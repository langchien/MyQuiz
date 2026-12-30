import Link from 'next/link'
import { AlertCircleIcon } from 'lucide-react'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { getSidebarFolderTree } from '@/features/folders/queries'
import {
  CustomPracticeBuilder,
  buildCustomPracticeConfigUrl,
  parseCustomPracticeSearchParams,
  type RawSearchParams,
} from '@/features/search/public-client'
import { getCustomPracticePreview } from '@/features/search/queries'
import { getSidebarTags } from '@/features/tags/queries'

export const dynamic = 'force-dynamic'

const DEFAULT_LIMIT = 20

export default async function CustomPracticePage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>
}) {
  const parsed = parseCustomPracticeSearchParams(await searchParams)
  const [sidebarData, tagData] = await Promise.all([getSidebarFolderTree(), getSidebarTags()])

  const notices: string[] = []
  if (parsed.hasInvalidParams) {
    notices.push('Một số tham số trong đường dẫn không hợp lệ nên đã bị bỏ qua.')
  }

  let folderId = parsed.filter.folderId
  if (
    folderId &&
    sidebarData.ok &&
    !sidebarData.flatFolders.some((folder) => folder.id === folderId)
  ) {
    folderId = null
    notices.push('Thư mục trong đường dẫn không còn tồn tại, đã chuyển về toàn bộ kho đề.')
  }

  let tagIds = parsed.filter.tagIds
  if (tagData.ok) {
    const knownTagIds = new Set(tagData.tags.map((tag) => tag.id))
    const keptTagIds = tagIds.filter((id) => knownTagIds.has(id))
    if (keptTagIds.length < tagIds.length) {
      notices.push('Một số Tag trong đường dẫn không còn tồn tại và đã được bỏ khỏi bộ lọc.')
    }
    tagIds = keptTagIds
  }

  const filter = { folderId, tagIds, tagMatchMode: parsed.filter.tagMatchMode }
  const initialLimit = parsed.limitSpecified ? parsed.limit : DEFAULT_LIMIT
  const builderKey = buildCustomPracticeConfigUrl(filter, {
    limit: initialLimit ?? 'all',
    shuffleQuestions: parsed.shuffleQuestions,
  })

  const canQuery = sidebarData.ok && tagData.ok
  const preview = canQuery
    ? await getCustomPracticePreview(filter.folderId, filter.tagIds.join(','), filter.tagMatchMode)
    : null

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <Link href="/" className="hover:text-foreground transition-colors">
                Kho đề
              </Link>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Làm bài tổng hợp</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
        <div className="flex flex-col gap-1.5">
          <h1 className="text-2xl font-semibold tracking-tight lg:text-3xl">Làm bài tổng hợp</h1>
          <p className="text-muted-foreground max-w-2xl text-sm lg:text-base">
            Trộn câu hỏi từ nhiều bộ đề theo thư mục (gồm thư mục con), Tag hoặc cả hai, rồi luyện
            tập một phiên ngẫu nhiên.
          </p>
        </div>
      </div>

      {preview ? (
        <CustomPracticeBuilder
          key={builderKey}
          tree={sidebarData.tree}
          tags={tagData.tags}
          initialFilter={filter}
          initialPreview={preview}
          initialLimit={initialLimit}
          initialShuffle={parsed.shuffleQuestions}
          notices={notices}
        />
      ) : (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertTitle>Chưa kết nối được PostgreSQL</AlertTitle>
          <AlertDescription>
            Không tải được danh sách thư mục hoặc Tag. Hãy kiểm tra container PostgreSQL local và
            thử lại tại{' '}
            <Link href={buildCustomPracticeConfigUrl(filter)} className="underline">
              trang này
            </Link>
            .
          </AlertDescription>
        </Alert>
      )}
    </div>
  )
}
