import Link from 'next/link'
import { notFound } from 'next/navigation'
import { PencilIcon } from 'lucide-react'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'
import { Separator } from '@/components/ui/separator'
import { FlashcardDeckEditor } from '@/features/flashcards/components/flashcard-deck-editor'
import { getFlashcardDeckDetail } from '@/features/flashcards/queries'
import { getSidebarFolderTree } from '@/features/folders/queries'
import { getSidebarTags } from '@/features/tags/queries'

export const dynamic = 'force-dynamic'

export default async function FlashcardDeckEditPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const [detail, sidebarData, tagData] = await Promise.all([
    getFlashcardDeckDetail(id),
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
              <BreadcrumbLink render={<Link href="/flashcards" />}>Flashcard</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink render={<Link href={`/flashcards/${detail.deck.id}`} />}>
                {detail.deck.title}
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Chỉnh sửa</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>

        <div className="flex items-center gap-2.5">
          <PencilIcon className="text-muted-foreground size-6 shrink-0" aria-hidden="true" />
          <h1 className="text-2xl font-semibold tracking-tight lg:text-3xl">
            Chỉnh sửa bộ thẻ Flashcard
          </h1>
        </div>
      </div>

      <Separator />

      <FlashcardDeckEditor detail={detail} tree={sidebarData.tree} availableTags={tagData.tags} />
    </div>
  )
}
