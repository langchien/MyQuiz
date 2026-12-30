import Link from 'next/link'
import { notFound } from 'next/navigation'
import {
  FileTextIcon,
  FileUpIcon,
  FolderIcon,
  HashIcon,
  PencilIcon,
  PlayIcon,
  ShuffleIcon,
  TagIcon,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { Separator } from '@/components/ui/separator'
import {
  TagBadgeList,
  TagDetailHeaderActions,
  TagQuizSetRemoveButton,
} from '@/features/tags/public-client'
import { getTagDetail } from '@/features/tags/queries'

export const dynamic = 'force-dynamic'

const dateTimeFormatter = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'medium',
  timeStyle: 'short',
})

export default async function TagDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const detail = await getTagDetail(id)

  if (!detail) {
    notFound()
  }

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
              <span className="text-muted-foreground">Thẻ (Tag)</span>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>#{detail.tag.name}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 flex-col gap-1.5">
            <div className="flex items-center gap-2">
              <HashIcon className="text-muted-foreground size-6 shrink-0" aria-hidden="true" />
              <h1 className="truncate text-2xl font-semibold tracking-tight lg:text-3xl">
                {detail.tag.name}
              </h1>
            </div>
            <p className="text-muted-foreground text-sm">
              {detail.tag.quizSetCount > 0
                ? `${detail.tag.quizSetCount} bộ đề đang gắn Tag này trên toàn bộ kho đề.`
                : 'Chưa có bộ đề nào được gắn Tag này.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {detail.tag.quizSetCount > 0 ? (
              <Button
                variant="secondary"
                render={<Link href={`/practice/custom?tagIds=${detail.tag.id}`} />}
                nativeButton={false}
              >
                <ShuffleIcon data-icon="inline-start" aria-hidden="true" />
                Ôn tập tổng hợp
              </Button>
            ) : null}
            <TagDetailHeaderActions
              tag={{
                id: detail.tag.id,
                name: detail.tag.name,
                quizSetCount: detail.tag.quizSetCount,
              }}
            />
          </div>
        </div>
      </div>

      <Separator />

      {detail.quizSets.length === 0 ? (
        <Empty className="border-border bg-card/50 border border-dashed p-10">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <TagIcon />
            </EmptyMedia>
            <EmptyTitle>Chưa có bộ đề mang Tag #{detail.tag.name}</EmptyTitle>
            <EmptyDescription>
              Bạn có thể gắn Tag này tại trang chi tiết bộ đề, màn hình chỉnh sửa bộ đề hoặc ngay
              trong bước xem trước khi Import JSON.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button render={<Link href="/import" />} nativeButton={false}>
                <FileUpIcon data-icon="inline-start" aria-hidden="true" />
                Import bộ đề mới
              </Button>
              <Button variant="outline" render={<Link href="/" />} nativeButton={false}>
                Về kho đề
              </Button>
            </div>
          </EmptyContent>
        </Empty>
      ) : (
        <section aria-label="Danh sách bộ đề mang Tag" className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold tracking-tight">Bộ đề mang Tag</h2>
            <Badge variant="secondary" className="tabular-nums">
              {detail.quizSets.length} bộ đề
            </Badge>
          </div>

          <div className="flex flex-col gap-3">
            {detail.quizSets.map((quizSet) => (
              <Card key={quizSet.id} className="hover:border-foreground/25 transition-colors">
                <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 flex-1 flex-col gap-2">
                    <Link
                      href={`/sets/${quizSet.id}`}
                      className="focus-visible:ring-ring flex min-w-0 flex-col gap-1 rounded-lg outline-none focus-visible:ring-2"
                    >
                      <CardTitle className="flex items-center gap-2 text-base">
                        <FileTextIcon
                          className="text-muted-foreground size-4 shrink-0"
                          aria-hidden="true"
                        />
                        <span className="truncate">{quizSet.title}</span>
                      </CardTitle>
                      {quizSet.description ? (
                        <CardDescription className="line-clamp-2">
                          {quizSet.description}
                        </CardDescription>
                      ) : null}
                    </Link>

                    <div className="flex flex-wrap items-center gap-2">
                      {quizSet.folderPath ? (
                        <Link
                          href={`/folders/${quizSet.folderId}`}
                          className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-xs transition-colors"
                        >
                          <FolderIcon className="size-3.5 shrink-0" aria-hidden="true" />
                          <span>{quizSet.folderPath}</span>
                        </Link>
                      ) : null}
                    </div>

                    <TagBadgeList tags={quizSet.tags} activeTagId={detail.tag.id} />
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <Badge variant="outline" className="tabular-nums">
                      {quizSet.questionCount} câu
                    </Badge>
                    {quizSet.questionCount > 0 ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        render={<Link href={`/sets/${quizSet.id}/practice`} />}
                        nativeButton={false}
                      >
                        <PlayIcon data-icon="inline-start" aria-hidden="true" />
                        Làm bài
                      </Button>
                    ) : null}
                    <Button
                      size="sm"
                      variant="outline"
                      render={<Link href={`/sets/${quizSet.id}/edit`} />}
                      nativeButton={false}
                    >
                      <PencilIcon data-icon="inline-start" aria-hidden="true" />
                      Chỉnh sửa
                    </Button>
                    <TagQuizSetRemoveButton
                      quizSetId={quizSet.id}
                      quizSetTitle={quizSet.title}
                      tagId={detail.tag.id}
                      tagName={detail.tag.name}
                    />
                  </div>
                </CardHeader>
                <CardContent className="text-muted-foreground pt-0 text-xs">
                  Cập nhật lần cuối: {dateTimeFormatter.format(new Date(quizSet.updatedAt))}
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
