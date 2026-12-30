import Link from 'next/link'
import {
  AlertCircleIcon,
  ArrowRightIcon,
  BookXIcon,
  FileTextIcon,
  FileUpIcon,
  FolderIcon,
  FolderTreeIcon,
  ShuffleIcon,
  TagIcon,
} from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { HomeCreateFolderButton } from '@/features/folders/components/home-workspace-actions'
import { getSidebarFolderTree } from '@/features/folders/queries'
import { computeSubtreeStats } from '@/features/folders/tree'
import { getActiveMistakeCount } from '@/features/mistakes/queries'
import { TagBadgeList } from '@/features/tags/public-client'
import { getSidebarTags } from '@/features/tags/queries'

export const dynamic = 'force-dynamic'

export default async function HomePage() {
  const [sidebarData, tagData, mistakeCount] = await Promise.all([
    getSidebarFolderTree(),
    getSidebarTags(),
    getActiveMistakeCount(),
  ])

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <h1 className="text-2xl font-semibold tracking-tight lg:text-3xl">Kho đề trắc nghiệm</h1>
          <p className="text-muted-foreground max-w-2xl text-sm lg:text-base">
            Tổ chức bài ôn tập tiếng Nhật và CNTT theo cây thư mục đa cấp giống máy tính.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {sidebarData.ok ? (
            <Button render={<Link href="/import" />} nativeButton={false}>
              <FileUpIcon data-icon="inline-start" aria-hidden="true" />
              Import JSON
            </Button>
          ) : null}
          {sidebarData.ok && sidebarData.totalQuizSets > 0 ? (
            <Button
              variant="secondary"
              render={<Link href="/practice/custom" />}
              nativeButton={false}
            >
              <ShuffleIcon data-icon="inline-start" aria-hidden="true" />
              Làm bài tổng hợp
            </Button>
          ) : null}
          <HomeCreateFolderButton variant="outline" disabled={!sidebarData.ok} />
        </div>
      </section>

      {!sidebarData.ok ? (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertTitle>Chưa kết nối được PostgreSQL</AlertTitle>
          <AlertDescription>
            {sidebarData.error ??
              'Hãy kiểm tra container PostgreSQL local (cổng 15433) và DATABASE_URL.'}
          </AlertDescription>
        </Alert>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2">
                  <CardDescription>Tổng số thư mục</CardDescription>
                  <span className="bg-folder/12 text-folder flex size-8 shrink-0 items-center justify-center rounded-xl">
                    <FolderTreeIcon className="size-4" aria-hidden="true" />
                  </span>
                </div>
                <CardTitle className="text-2xl tabular-nums">{sidebarData.totalFolders}</CardTitle>
              </CardHeader>
              <CardContent className="text-muted-foreground text-xs">
                Gồm {sidebarData.tree.length} thư mục gốc, hỗ trợ lồng cấp không giới hạn.
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2">
                  <CardDescription>Tổng số bộ đề</CardDescription>
                  <span className="bg-brand-soft text-brand flex size-8 shrink-0 items-center justify-center rounded-xl">
                    <FileTextIcon className="size-4" aria-hidden="true" />
                  </span>
                </div>
                <CardTitle className="text-2xl tabular-nums">{sidebarData.totalQuizSets}</CardTitle>
              </CardHeader>
              <CardContent className="text-muted-foreground text-xs">
                Mỗi bộ đề nằm gọn trong một thư mục duy nhất, hỗ trợ Import JSON từ Gemini.
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2">
                  <CardDescription>Tổng số Tag</CardDescription>
                  <span className="bg-note/12 text-note flex size-8 shrink-0 items-center justify-center rounded-xl">
                    <TagIcon className="size-4" aria-hidden="true" />
                  </span>
                </div>
                <CardTitle className="text-2xl tabular-nums">{tagData.totalTags}</CardTitle>
              </CardHeader>
              <CardContent className="text-muted-foreground text-xs">
                Phân loại chéo nhiều-nhiều theo chủ đề, cấp độ hoặc mục tiêu ôn thi.
              </CardContent>
            </Card>

            <Link
              href="/mistakes"
              className="group focus-visible:ring-ring rounded-2xl outline-none focus-visible:ring-2"
            >
              <Card className="group-hover:border-brand-border group-hover:bg-brand-soft/35 h-full transition-colors">
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between gap-2">
                    <CardDescription>Kho câu sai</CardDescription>
                    <span
                      className={
                        mistakeCount.activeCount > 0
                          ? 'bg-destructive/12 text-destructive flex size-8 shrink-0 items-center justify-center rounded-xl'
                          : 'bg-muted text-muted-foreground flex size-8 shrink-0 items-center justify-center rounded-xl'
                      }
                    >
                      <BookXIcon className="size-4" aria-hidden="true" />
                    </span>
                  </div>
                  <CardTitle className="text-2xl tabular-nums">
                    {mistakeCount.activeCount}
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-muted-foreground flex items-center justify-between gap-2 text-xs">
                  <span>
                    {mistakeCount.activeCount > 0
                      ? 'Câu đang chờ ôn lại ngay'
                      : 'Không có câu nào chờ ôn'}
                  </span>
                  <ArrowRightIcon
                    className="group-hover:text-brand size-3.5 shrink-0 transition-colors"
                    aria-hidden="true"
                  />
                </CardContent>
              </Card>
            </Link>
          </div>

          {tagData.ok && tagData.tags.length > 0 ? (
            <section aria-label="Lọc nhanh theo Tag" className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold tracking-tight">Lọc nhanh theo Tag</h2>
                <Badge variant="secondary">{tagData.totalTags} Tag</Badge>
              </div>
              <TagBadgeList tags={tagData.tags} />
            </section>
          ) : null}

          <section aria-label="Thư mục gốc" className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold tracking-tight">Thư mục cấp gốc</h2>
              {sidebarData.tree.length > 0 ? (
                <Badge variant="secondary">{sidebarData.tree.length} thư mục</Badge>
              ) : null}
            </div>

            {sidebarData.tree.length === 0 ? (
              <Empty className="border-border bg-card/50 border border-dashed p-10">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <FolderTreeIcon />
                  </EmptyMedia>
                  <EmptyTitle>Kho đề chưa có thư mục nào</EmptyTitle>
                  <EmptyDescription>
                    Bắt đầu bằng cách tạo thư mục gốc như &ldquo;Tiếng Nhật&rdquo; hoặc &ldquo;Mạng
                    máy tính&rdquo;, sau đó lồng các thư mục con bên trong.
                  </EmptyDescription>
                </EmptyHeader>
                <EmptyContent>
                  <HomeCreateFolderButton label="Tạo thư mục đầu tiên" />
                </EmptyContent>
              </Empty>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {sidebarData.tree.map((rootFolder) => {
                  const stats = computeSubtreeStats(rootFolder)
                  return (
                    <Link
                      key={rootFolder.id}
                      href={`/folders/${rootFolder.id}`}
                      className="group focus-visible:ring-ring rounded-2xl outline-none focus-visible:ring-2"
                    >
                      <Card className="group-hover:border-brand-border group-hover:bg-brand-soft/35 h-full transition-colors">
                        <CardHeader>
                          <CardTitle className="flex items-center gap-2 text-base">
                            <FolderIcon
                              className="text-folder size-4 shrink-0"
                              aria-hidden="true"
                            />
                            <span className="truncate">{rootFolder.name}</span>
                          </CardTitle>
                          <CardDescription>
                            {stats.subfolderCount} thư mục con · {stats.quizSetCount} bộ đề
                          </CardDescription>
                        </CardHeader>
                        <CardFooter className="text-muted-foreground text-xs">
                          <span className="group-hover:text-brand inline-flex items-center gap-1 transition-colors">
                            Mở thư mục
                            <ArrowRightIcon className="size-3.5" aria-hidden="true" />
                          </span>
                        </CardFooter>
                      </Card>
                    </Link>
                  )
                })}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  )
}
