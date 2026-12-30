import Link from 'next/link'
import { notFound } from 'next/navigation'
import {
  ArrowRightIcon,
  ClockIcon,
  FileUpIcon,
  FolderIcon,
  FolderOpenIcon,
  LayersIcon,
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
import {
  Card,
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
import { Separator } from '@/components/ui/separator'
import { CreateFlashcardDeckButton } from '@/features/flashcards/components/flashcard-create-deck-button'
import { FlashcardDeckCard } from '@/features/flashcards/components/flashcard-deck-card'
import { getFlashcardFolderDetail } from '@/features/flashcards/queries'
import { getSidebarFolderTree } from '@/features/folders/queries'
import { getSidebarTags } from '@/features/tags/queries'

export const dynamic = 'force-dynamic'

export default async function FlashcardFolderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const [detail, sidebarData, tagData] = await Promise.all([
    getFlashcardFolderDetail(id),
    getSidebarFolderTree(),
    getSidebarTags(),
  ])

  if (!detail) {
    notFound()
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <Link href="/flashcards" className="hover:text-foreground transition-colors">
                Flashcard
              </Link>
            </BreadcrumbItem>
            {detail.ancestors.map((ancestor, idx) => {
              const isLast = idx === detail.ancestors.length - 1
              return (
                <span key={ancestor.id} className="contents">
                  <BreadcrumbSeparator />
                  <BreadcrumbItem>
                    {isLast ? (
                      <BreadcrumbPage>{ancestor.name}</BreadcrumbPage>
                    ) : (
                      <Link
                        href={`/flashcards/folders/${ancestor.id}`}
                        className="hover:text-foreground transition-colors"
                      >
                        {ancestor.name}
                      </Link>
                    )}
                  </BreadcrumbItem>
                </span>
              )
            })}
          </BreadcrumbList>
        </Breadcrumb>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2.5">
              <FolderOpenIcon className="text-muted-foreground size-6 shrink-0" aria-hidden="true" />
              <h1 className="text-2xl font-semibold tracking-tight lg:text-3xl">
                {detail.folder.name}
              </h1>
            </div>
            <p className="text-muted-foreground text-sm">
              {detail.subtreeDeckCount} bộ thẻ · {detail.subtreeCardCount} thẻ ·{' '}
              {detail.subtreeDueCount} thẻ đến hạn trong toàn nhánh thư mục này.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {detail.subtreeDueCount > 0 ? (
              <Button
                render={<Link href={`/flashcards/study?folderId=${detail.folder.id}`} />}
                nativeButton={false}
              >
                <ClockIcon data-icon="inline-start" aria-hidden="true" />
                Ôn thẻ đến hạn ({detail.subtreeDueCount})
              </Button>
            ) : null}

            <CreateFlashcardDeckButton
              tree={sidebarData.tree}
              availableTags={tagData.tags}
              defaultFolderId={detail.folder.id}
              variant={detail.subtreeDueCount > 0 ? 'secondary' : 'default'}
            />

            <Button
              variant="outline"
              render={<Link href={`/import?folderId=${detail.folder.id}&type=flashcards`} />}
              nativeButton={false}
            >
              <FileUpIcon data-icon="inline-start" aria-hidden="true" />
              Import JSON
            </Button>
          </div>
        </div>
      </div>

      <Separator />

      {detail.children.length > 0 ? (
        <section aria-label="Thư mục con" className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold tracking-tight">Thư mục con</h2>
            <Badge variant="secondary">{detail.children.length}</Badge>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {detail.children.map((child) => (
              <Link
                key={child.id}
                href={`/flashcards/folders/${child.id}`}
                className="group focus-visible:ring-ring rounded-2xl outline-none focus-visible:ring-2"
              >
                <Card className="group-hover:border-foreground/25 group-hover:bg-accent/30 h-full transition-colors">
                  <CardHeader>
                    <div className="flex items-start justify-between gap-2">
                      <CardTitle className="flex min-w-0 items-center gap-2 text-base">
                        <FolderIcon
                          className="text-muted-foreground size-4 shrink-0"
                          aria-hidden="true"
                        />
                        <span className="truncate">{child.name}</span>
                      </CardTitle>
                      {child.totalDueCount > 0 ? (
                        <Badge variant="secondary" className="text-warning shrink-0 tabular-nums">
                          {child.totalDueCount} đến hạn
                        </Badge>
                      ) : null}
                    </div>
                    <CardDescription>
                      {child.totalSubfolderCount} thư mục con · {child.totalDeckCount} bộ thẻ
                    </CardDescription>
                  </CardHeader>
                  <CardFooter className="text-muted-foreground text-xs">
                    <span className="group-hover:text-foreground inline-flex items-center gap-1 transition-colors">
                      Mở thư mục
                      <ArrowRightIcon className="size-3.5" aria-hidden="true" />
                    </span>
                  </CardFooter>
                </Card>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <section aria-label="Bộ thẻ Flashcard trong thư mục" className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold tracking-tight">Bộ thẻ Flashcard</h2>
          <Badge variant="secondary">{detail.decks.length} bộ thẻ</Badge>
        </div>

        {detail.decks.length === 0 ? (
          <Empty className="border-border bg-card/50 border border-dashed p-10">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <LayersIcon />
              </EmptyMedia>
              <EmptyTitle>Thư mục này chưa có bộ thẻ Flashcard nào</EmptyTitle>
              <EmptyDescription>
                Tạo bộ thẻ mới thủ công hoặc Import JSON từ Gemini ngay vào thư mục &ldquo;
                {detail.folder.name}&rdquo;.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent className="flex flex-wrap items-center justify-center gap-2">
              <CreateFlashcardDeckButton
                tree={sidebarData.tree}
                availableTags={tagData.tags}
                defaultFolderId={detail.folder.id}
              />
              <Button
                variant="outline"
                render={<Link href={`/import?folderId=${detail.folder.id}&type=flashcards`} />}
                nativeButton={false}
              >
                <FileUpIcon data-icon="inline-start" aria-hidden="true" />
                Import JSON vào đây
              </Button>
            </EmptyContent>
          </Empty>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {detail.decks.map((deck) => (
              <FlashcardDeckCard key={deck.id} deck={deck} />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
