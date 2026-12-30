import * as React from 'react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import {
  FileTextIcon,
  FileUpIcon,
  FolderIcon,
  FolderOpenIcon,
  PlayIcon,
  ShuffleIcon,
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
import { CreateQuizSetButton } from '@/features/editor/public-client'
import {
  FolderDetailHeaderActions,
  QuizSetRowActions,
  SubfolderCardActions,
} from '@/features/folders/components/folder-detail-actions'
import { getFolderDetail, getSidebarFolderTree } from '@/features/folders/queries'
import { TagBadgeList } from '@/features/tags/public-client'
import { getSidebarTags } from '@/features/tags/queries'

export const dynamic = 'force-dynamic'

const dateTimeFormatter = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'medium',
  timeStyle: 'short',
})

export default async function FolderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const [detail, sidebarData, tagData] = await Promise.all([
    getFolderDetail(id),
    getSidebarFolderTree(),
    getSidebarTags(),
  ])

  if (!detail) {
    notFound()
  }

  const parentAncestor =
    detail.ancestors.length >= 2 ? detail.ancestors[detail.ancestors.length - 2] : null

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
            {detail.ancestors.map((item, index) => {
              const isCurrent = index === detail.ancestors.length - 1
              return (
                <React.Fragment key={item.id}>
                  <BreadcrumbSeparator />
                  <BreadcrumbItem>
                    {isCurrent ? (
                      <BreadcrumbPage>{item.name}</BreadcrumbPage>
                    ) : (
                      <Link
                        href={`/folders/${item.id}`}
                        className="hover:text-foreground transition-colors"
                      >
                        {item.name}
                      </Link>
                    )}
                  </BreadcrumbItem>
                </React.Fragment>
              )
            })}
          </BreadcrumbList>
        </Breadcrumb>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 flex-col gap-1.5">
            <div className="flex items-center gap-2.5">
              <FolderOpenIcon
                className="text-muted-foreground size-6 shrink-0"
                aria-hidden="true"
              />
              <h1 className="truncate text-2xl font-semibold tracking-tight lg:text-3xl">
                {detail.folder.name}
              </h1>
            </div>
            <p className="text-muted-foreground text-sm">
              {detail.children.length} thư mục con trực tiếp · {detail.quizSets.length} bộ đề trực
              tiếp
              {detail.subtreeStats.subfolderCount > detail.children.length ||
              detail.subtreeStats.quizSetCount > detail.quizSets.length
                ? ` (Tổng toàn nhánh: ${detail.subtreeStats.subfolderCount} thư mục con, ${detail.subtreeStats.quizSetCount} bộ đề)`
                : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {detail.subtreeStats.quizSetCount > 0 ? (
              <Button
                variant="secondary"
                render={<Link href={`/practice/custom?folderId=${detail.folder.id}`} />}
                nativeButton={false}
              >
                <ShuffleIcon data-icon="inline-start" aria-hidden="true" />
                Ôn tập tổng hợp
              </Button>
            ) : null}
            <CreateQuizSetButton
              folderId={detail.folder.id}
              folderName={detail.folder.name}
              availableTags={tagData.tags}
              variant="outline"
            />
            <FolderDetailHeaderActions
              folder={{
                id: detail.folder.id,
                name: detail.folder.name,
                parentId: detail.folder.parentId,
                parentName: parentAncestor?.name ?? null,
              }}
              subtreeStats={detail.subtreeStats}
              tree={sidebarData.tree}
            />
          </div>
        </div>
      </div>

      <Separator />

      {detail.children.length === 0 && detail.quizSets.length === 0 ? (
        <Empty className="border-border bg-card/50 border border-dashed p-10">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <FolderIcon />
            </EmptyMedia>
            <EmptyTitle>Thư mục đang trống</EmptyTitle>
            <EmptyDescription>
              Bạn có thể tạo bộ đề mới để soạn trực tiếp, tạo thư mục con, hoặc Import bộ đề JSON từ
              Gemini vào thư mục này.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button
                render={<Link href={`/import?folderId=${detail.folder.id}`} />}
                nativeButton={false}
              >
                <FileUpIcon data-icon="inline-start" aria-hidden="true" />
                Import JSON vào thư mục này
              </Button>
              <CreateQuizSetButton
                folderId={detail.folder.id}
                folderName={detail.folder.name}
                availableTags={tagData.tags}
                variant="outline"
              />
            </div>
          </EmptyContent>
        </Empty>
      ) : (
        <div className="flex flex-col gap-8">
          {detail.children.length > 0 ? (
            <section aria-label="Thư mục con" className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold tracking-tight">Thư mục con</h2>
                <Badge variant="secondary">{detail.children.length}</Badge>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {detail.children.map((child) => (
                  <Card key={child.id} className="hover:border-foreground/25 transition-colors">
                    <CardHeader className="flex flex-row items-start justify-between gap-2">
                      <Link
                        href={`/folders/${child.id}`}
                        className="focus-visible:ring-ring flex min-w-0 flex-1 flex-col gap-1 rounded-lg outline-none focus-visible:ring-2"
                      >
                        <CardTitle className="flex items-center gap-2 text-base">
                          <FolderIcon
                            className="text-muted-foreground size-4 shrink-0"
                            aria-hidden="true"
                          />
                          <span className="truncate">{child.name}</span>
                        </CardTitle>
                        <CardDescription className="text-xs">
                          {child.totalSubfolderCount} thư mục con · {child.totalQuizSetCount} bộ đề
                        </CardDescription>
                      </Link>
                      <SubfolderCardActions
                        subfolder={child}
                        parentName={detail.folder.name}
                        tree={sidebarData.tree}
                      />
                    </CardHeader>
                  </Card>
                ))}
              </div>
            </section>
          ) : null}

          {detail.quizSets.length > 0 ? (
            <section aria-label="Bộ đề trong thư mục" className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold tracking-tight">Bộ đề trong thư mục</h2>
                <Badge variant="secondary">{detail.quizSets.length}</Badge>
              </div>
              <div className="flex flex-col gap-3">
                {detail.quizSets.map((quizSet) => (
                  <Card key={quizSet.id} className="hover:border-foreground/25 transition-colors">
                    <CardHeader className="flex flex-row items-start justify-between gap-3">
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
                        <TagBadgeList tags={quizSet.tags} maxVisible={4} />
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <Badge variant="outline">{quizSet.questionCount} câu</Badge>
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
                        <QuizSetRowActions quizSet={quizSet} tree={sidebarData.tree} />
                      </div>
                    </CardHeader>
                    <CardContent className="text-muted-foreground pt-0 text-xs">
                      Cập nhật lần cuối: {dateTimeFormatter.format(new Date(quizSet.updatedAt))}
                    </CardContent>
                  </Card>
                ))}
              </div>
            </section>
          ) : null}
        </div>
      )}
    </div>
  )
}
