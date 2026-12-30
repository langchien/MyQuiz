import Link from 'next/link'
import {
  AlertCircleIcon,
  ArrowRightIcon,
  CheckCircle2Icon,
  ClockIcon,
  FileUpIcon,
  FolderIcon,
  HashIcon,
  LayersIcon,
  SparklesIcon,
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
import { CreateFlashcardDeckButton } from '@/features/flashcards/components/flashcard-create-deck-button'
import { FlashcardDeckCard } from '@/features/flashcards/components/flashcard-deck-card'
import { getFlashcardOverviewData } from '@/features/flashcards/queries'
import { HomeCreateFolderButton } from '@/features/folders/components/home-workspace-actions'
import { getSidebarFolderTree } from '@/features/folders/queries'
import { getSidebarTags } from '@/features/tags/queries'

export const dynamic = 'force-dynamic'

export default async function FlashcardsHomePage() {
  const [sidebarData, tagData, overview] = await Promise.all([
    getSidebarFolderTree(),
    getSidebarTags(),
    getFlashcardOverviewData(),
  ])

  const tagsWithDecks = tagData.ok ? tagData.tags.filter((t) => t.flashcardDeckCount > 0) : []

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <h1 className="text-2xl font-semibold tracking-tight lg:text-3xl">
            Kho Flashcard cá nhân
          </h1>
          <p className="text-muted-foreground max-w-2xl text-sm lg:text-base">
            Luyện nhớ chủ động bằng thẻ lật theo lịch SRS cơ bản, dùng chung cây thư mục và Tag với
            kho đề trắc nghiệm.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {overview.ok && overview.dueCards > 0 ? (
            <Button render={<Link href="/flashcards/study" />} nativeButton={false}>
              <ClockIcon data-icon="inline-start" aria-hidden="true" />
              Ôn ngay thẻ đến hạn ({overview.dueCards})
            </Button>
          ) : null}

          {sidebarData.ok ? (
            <>
              <CreateFlashcardDeckButton
                tree={sidebarData.tree}
                availableTags={tagData.tags}
                variant={overview.ok && overview.dueCards > 0 ? 'secondary' : 'default'}
              />
              <Button
                variant="outline"
                render={<Link href="/import?type=flashcards" />}
                nativeButton={false}
              >
                <FileUpIcon data-icon="inline-start" aria-hidden="true" />
                Import JSON
              </Button>
            </>
          ) : null}
        </div>
      </section>

      {!overview.ok ? (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertTitle>Chưa kết nối được PostgreSQL</AlertTitle>
          <AlertDescription>
            {overview.error ??
              'Hãy kiểm tra container PostgreSQL local (cổng 15433) và DATABASE_URL.'}
          </AlertDescription>
        </Alert>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2">
                  <CardDescription>Tổng số bộ thẻ</CardDescription>
                  <span className="bg-note/12 text-note flex size-8 shrink-0 items-center justify-center rounded-xl">
                    <LayersIcon className="size-4" aria-hidden="true" />
                  </span>
                </div>
                <CardTitle className="text-2xl tabular-nums">{overview.totalDecks}</CardTitle>
              </CardHeader>
              <CardContent className="text-muted-foreground text-xs">
                Tổ chức chung trong cây thư mục {sidebarData.totalFolders} thư mục.
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2">
                  <CardDescription>Tổng số thẻ</CardDescription>
                  <span className="bg-brand-soft text-brand flex size-8 shrink-0 items-center justify-center rounded-xl">
                    <SparklesIcon className="size-4" aria-hidden="true" />
                  </span>
                </div>
                <CardTitle className="text-2xl tabular-nums">{overview.totalCards}</CardTitle>
              </CardHeader>
              <CardContent className="text-muted-foreground text-xs">
                Hỗ trợ Markdown, tiếng Nhật, gợi ý và hình ảnh minh họa.
              </CardContent>
            </Card>

            <Link
              href="/flashcards/study"
              className="group focus-visible:ring-ring rounded-2xl outline-none focus-visible:ring-2"
            >
              <Card className="group-hover:border-brand-border group-hover:bg-brand-soft/35 h-full transition-colors">
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between gap-2">
                    <CardDescription>Thẻ đến hạn hôm nay</CardDescription>
                    <span
                      className={
                        overview.dueCards > 0
                          ? 'bg-warning/15 text-warning flex size-8 shrink-0 items-center justify-center rounded-xl'
                          : 'bg-muted text-muted-foreground flex size-8 shrink-0 items-center justify-center rounded-xl'
                      }
                    >
                      <ClockIcon className="size-4" aria-hidden="true" />
                    </span>
                  </div>
                  <CardTitle className="text-2xl tabular-nums">{overview.dueCards}</CardTitle>
                </CardHeader>
                <CardContent className="text-muted-foreground flex items-center justify-between gap-2 text-xs">
                  <span>
                    {overview.dueCards > 0
                      ? 'Bấm để ôn tập trung ngay'
                      : 'Bạn đã hoàn thành hôm nay'}
                  </span>
                  <ArrowRightIcon
                    className="group-hover:text-brand size-3.5 shrink-0 transition-colors"
                    aria-hidden="true"
                  />
                </CardContent>
              </Card>
            </Link>

            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2">
                  <CardDescription>Thẻ đã thuộc (SRS ≥ 7 ngày)</CardDescription>
                  <span className="bg-success/12 text-success flex size-8 shrink-0 items-center justify-center rounded-xl">
                    <CheckCircle2Icon className="size-4" aria-hidden="true" />
                  </span>
                </div>
                <CardTitle className="text-2xl tabular-nums">{overview.masteredCards}</CardTitle>
              </CardHeader>
              <CardContent className="text-muted-foreground text-xs">
                {overview.totalCards > 0
                  ? `Chiếm ${Math.round((overview.masteredCards / overview.totalCards) * 100)}% tổng số thẻ.`
                  : 'Bắt đầu tạo hoặc Import bộ thẻ đầu tiên.'}
              </CardContent>
            </Card>
          </div>

          {overview.recentDueDecks.length > 0 ? (
            <section aria-label="Bộ thẻ có thẻ đến hạn" className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold tracking-tight">Bộ thẻ cần ôn hôm nay</h2>
                <Badge variant="secondary" className="tabular-nums">
                  {overview.recentDueDecks.length} bộ thẻ
                </Badge>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {overview.recentDueDecks.map((deck) => (
                  <FlashcardDeckCard key={deck.id} deck={deck} showFolderPath />
                ))}
              </div>
            </section>
          ) : null}

          {tagsWithDecks.length > 0 ? (
            <section aria-label="Lọc Flashcard theo Tag" className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold tracking-tight">Lọc nhanh theo Tag</h2>
                <Badge variant="secondary">{tagsWithDecks.length} Tag</Badge>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {tagsWithDecks.map((tag) => (
                  <Link
                    key={tag.id}
                    href={`/flashcards/tags/${tag.id}`}
                    className="focus-visible:ring-ring rounded-full outline-none focus-visible:ring-2"
                  >
                    <Badge
                      variant="outline"
                      className="hover:border-brand-border hover:bg-brand-soft hover:text-brand gap-1.5 px-3 py-1 transition-colors"
                    >
                      <HashIcon className="text-note size-3" aria-hidden="true" />
                      <span>{tag.name}</span>
                      <span className="text-muted-foreground tabular-nums">
                        ({tag.flashcardDeckCount})
                      </span>
                    </Badge>
                  </Link>
                ))}
              </div>
            </section>
          ) : null}

          <section aria-label="Thư mục gốc Flashcard" className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold tracking-tight">Thư mục cấp gốc</h2>
              {overview.rootFolders.length > 0 ? (
                <Badge variant="secondary">{overview.rootFolders.length} thư mục</Badge>
              ) : null}
            </div>

            {overview.rootFolders.length === 0 ? (
              <Empty className="border-border bg-card/50 border border-dashed p-10">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <FolderIcon />
                  </EmptyMedia>
                  <EmptyTitle>Chưa có thư mục nào</EmptyTitle>
                  <EmptyDescription>
                    Tạo thư mục đầu tiên để lưu bộ thẻ Flashcard (thư mục được dùng chung với kho đề
                    trắc nghiệm).
                  </EmptyDescription>
                </EmptyHeader>
                <EmptyContent>
                  <HomeCreateFolderButton label="Tạo thư mục đầu tiên" />
                </EmptyContent>
              </Empty>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {overview.rootFolders.map((folder) => (
                  <Link
                    key={folder.id}
                    href={`/flashcards/folders/${folder.id}`}
                    className="group focus-visible:ring-ring rounded-2xl outline-none focus-visible:ring-2"
                  >
                    <Card className="group-hover:border-brand-border group-hover:bg-brand-soft/35 h-full transition-colors">
                      <CardHeader>
                        <div className="flex items-start justify-between gap-2">
                          <CardTitle className="flex min-w-0 items-center gap-2 text-base">
                            <FolderIcon
                              className="text-folder size-4 shrink-0"
                              aria-hidden="true"
                            />
                            <span className="truncate">{folder.name}</span>
                          </CardTitle>
                          {folder.dueCount > 0 ? (
                            <Badge variant="warning" className="shrink-0 tabular-nums">
                              {folder.dueCount} đến hạn
                            </Badge>
                          ) : null}
                        </div>
                        <CardDescription>
                          {folder.subfolderCount} thư mục con · {folder.deckCount} bộ thẻ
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
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  )
}
