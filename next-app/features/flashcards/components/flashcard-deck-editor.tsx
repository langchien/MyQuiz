'use client'

import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowDownIcon,
  ArrowLeftIcon,
  ArrowUpIcon,
  ImageIcon,
  LightbulbIcon,
  PencilIcon,
  PlayIcon,
  PlusIcon,
  Trash2Icon,
} from 'lucide-react'
import { MarkdownContent } from '@/components/markdown-content'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ButtonGroup } from '@/components/ui/button-group'
import { Card, CardAction, CardContent, CardHeader } from '@/components/ui/card'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { Item, ItemContent, ItemTitle } from '@/components/ui/item'
import { Spinner } from '@/components/ui/spinner'
import { toast } from '@/components/ui/toast'
import type { FolderTreeNode } from '@/features/folders/schemas'
import type { SidebarTagItem } from '@/features/tags/public-client'
import { deleteFlashcardAction, reorderFlashcardsAction } from '../actions'
import {
  MAX_CARDS_PER_DECK,
  type FlashcardDeckDetailData,
  type FlashcardItemData,
} from '../schemas'
import { FlashcardCardFormDialog } from './flashcard-card-form-dialog'
import { FlashcardDeckMetaCard } from './flashcard-deck-meta-card'

export interface FlashcardDeckEditorProps {
  detail: FlashcardDeckDetailData
  tree: FolderTreeNode[]
  availableTags: readonly SidebarTagItem[]
}

const STATUS_LABEL: Record<FlashcardItemData['progress']['status'], string> = {
  NEW: 'Mới',
  LEARNING: 'Đang học',
  MASTERED: 'Đã thuộc',
}

export function FlashcardDeckEditor({ detail, tree, availableTags }: FlashcardDeckEditorProps) {
  const router = useRouter()
  const [cards, setCards] = React.useState<FlashcardItemData[]>(detail.cards)
  const [isReordering, startReorder] = React.useTransition()
  const [isDeleting, startDelete] = React.useTransition()

  const [cardDialog, setCardDialog] = React.useState<
    { mode: 'create' } | { mode: 'edit'; card: FlashcardItemData } | null
  >(null)
  const [deleteTarget, setDeleteTarget] = React.useState<FlashcardItemData | null>(null)

  const handleMoveCard = (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction
    if (targetIdx < 0 || targetIdx >= cards.length) return
    const nextCards = [...cards]
    const moved = nextCards[index]!
    nextCards[index] = nextCards[targetIdx]!
    nextCards[targetIdx] = moved
    const reindexed = nextCards.map((c, pos) => ({ ...c, position: pos }))
    setCards(reindexed)

    startReorder(async () => {
      const result = await reorderFlashcardsAction({
        deckId: detail.deck.id,
        orderedCardIds: reindexed.map((c) => c.id),
      })
      if (!result.ok) {
        setCards(cards)
        toast.add({
          type: 'error',
          title: 'Sắp xếp thẻ thất bại',
          description: result.error,
        })
        return
      }
      router.refresh()
    })
  }

  const handleConfirmDelete = () => {
    if (!deleteTarget) return
    const targetId = deleteTarget.id
    startDelete(async () => {
      const result = await deleteFlashcardAction({ cardId: targetId })
      if (!result.ok) {
        toast.add({
          type: 'error',
          title: 'Xóa thẻ thất bại',
          description: result.error,
        })
        return
      }
      setCards((prev) =>
        prev.filter((c) => c.id !== targetId).map((c, pos) => ({ ...c, position: pos })),
      )
      setDeleteTarget(null)
      toast.add({ type: 'success', title: 'Đã xóa thẻ Flashcard' })
      router.refresh()
    })
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          variant="outline"
          size="sm"
          render={<Link href={`/flashcards/${detail.deck.id}`} />}
          nativeButton={false}
        >
          <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
          Quay về bộ thẻ
        </Button>

        <div className="flex flex-wrap items-center gap-2">
          {cards.length > 0 ? (
            <Button
              size="sm"
              variant="secondary"
              render={<Link href={`/flashcards/${detail.deck.id}/study`} />}
              nativeButton={false}
            >
              <PlayIcon data-icon="inline-start" aria-hidden="true" />
              Học bộ thẻ này
            </Button>
          ) : null}
          <Button
            type="button"
            size="sm"
            disabled={cards.length >= MAX_CARDS_PER_DECK}
            onClick={() => setCardDialog({ mode: 'create' })}
          >
            <PlusIcon data-icon="inline-start" aria-hidden="true" />
            Thêm thẻ mới
          </Button>
        </div>
      </div>

      <FlashcardDeckMetaCard
        deck={detail.deck}
        tags={detail.tags}
        tree={tree}
        availableTags={availableTags}
      />

      <section aria-label="Danh sách thẻ trong bộ thẻ" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold tracking-tight">Danh sách thẻ</h2>
            <Badge variant="secondary" className="tabular-nums">
              {cards.length} / {MAX_CARDS_PER_DECK} thẻ
            </Badge>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={cards.length >= MAX_CARDS_PER_DECK}
            onClick={() => setCardDialog({ mode: 'create' })}
          >
            <PlusIcon data-icon="inline-start" aria-hidden="true" />
            Thêm thẻ
          </Button>
        </div>

        {cards.length === 0 ? (
          <Empty className="border-border bg-card/50 border border-dashed p-10">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <PlusIcon />
              </EmptyMedia>
              <EmptyTitle>Bộ thẻ chưa có thẻ nào</EmptyTitle>
              <EmptyDescription>
                Thêm thẻ đầu tiên với nội dung mặt trước, mặt sau, gợi ý và hình ảnh minh họa.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button type="button" onClick={() => setCardDialog({ mode: 'create' })}>
                <PlusIcon data-icon="inline-start" aria-hidden="true" />
                Thêm thẻ đầu tiên
              </Button>
            </EmptyContent>
          </Empty>
        ) : (
          <div className="flex flex-col gap-3">
            {cards.map((card, index) => (
              <Card key={card.id}>
                <CardHeader className="pb-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline" className="font-mono tabular-nums">
                      Thẻ {index + 1}
                    </Badge>
                    <Badge variant="secondary">{STATUS_LABEL[card.progress.status]}</Badge>
                    {card.hint ? (
                      <Badge variant="outline">
                        <LightbulbIcon data-icon="inline-start" aria-hidden="true" />
                        Có gợi ý
                      </Badge>
                    ) : null}
                    {card.frontImageUrl || card.backImageUrl ? (
                      <Badge variant="outline">
                        <ImageIcon data-icon="inline-start" aria-hidden="true" />
                        Có ảnh
                      </Badge>
                    ) : null}
                  </div>

                  <CardAction className="flex items-center gap-1.5">
                    <ButtonGroup>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-xs"
                        aria-label={`Đưa thẻ ${index + 1} lên trên`}
                        disabled={index === 0 || isReordering}
                        onClick={() => handleMoveCard(index, -1)}
                      >
                        <ArrowUpIcon aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-xs"
                        aria-label={`Đưa thẻ ${index + 1} xuống dưới`}
                        disabled={index === cards.length - 1 || isReordering}
                        onClick={() => handleMoveCard(index, 1)}
                      >
                        <ArrowDownIcon aria-hidden="true" />
                      </Button>
                    </ButtonGroup>
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      onClick={() => setCardDialog({ mode: 'edit', card })}
                    >
                      <PencilIcon data-icon="inline-start" aria-hidden="true" />
                      Sửa
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      aria-label={`Xóa thẻ ${index + 1}`}
                      className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      onClick={() => setDeleteTarget(card)}
                    >
                      <Trash2Icon aria-hidden="true" />
                    </Button>
                  </CardAction>
                </CardHeader>

                <CardContent className="grid gap-3 sm:grid-cols-2">
                  <Item variant="muted" size="sm" className="border-border items-start border">
                    <ItemContent>
                      <ItemTitle className="text-muted-foreground text-[11px] uppercase">
                        Mặt trước
                      </ItemTitle>
                      <MarkdownContent content={card.front} compact />
                    </ItemContent>
                  </Item>
                  <Item variant="muted" size="sm" className="border-border items-start border">
                    <ItemContent>
                      <ItemTitle className="text-muted-foreground text-[11px] uppercase">
                        Mặt sau
                      </ItemTitle>
                      <MarkdownContent content={card.back} compact />
                    </ItemContent>
                  </Item>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      <FlashcardCardFormDialog
        open={cardDialog !== null}
        onOpenChange={(open) => {
          if (!open) setCardDialog(null)
        }}
        deckId={detail.deck.id}
        mode={cardDialog?.mode === 'edit' ? 'edit' : 'create'}
        card={cardDialog?.mode === 'edit' ? cardDialog.card : null}
        onSaved={(saved) => {
          setCards((prev) => {
            const exists = prev.some((c) => c.id === saved.id)
            return exists ? prev.map((c) => (c.id === saved.id ? saved : c)) : [...prev, saved]
          })
          router.refresh()
        }}
      />

      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xóa thẻ Flashcard này?</AlertDialogTitle>
            <AlertDialogDescription>
              Thẻ và tiến độ ôn SRS của thẻ sẽ bị xóa vĩnh viễn khỏi bộ thẻ.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Hủy</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={isDeleting}
              onClick={handleConfirmDelete}
            >
              {isDeleting ? <Spinner data-icon="inline-start" /> : null}
              Xóa thẻ
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
