'use client'

import * as React from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  AlertCircleIcon,
  ChevronRightIcon,
  HashIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  TagIcon,
  Trash2Icon,
} from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import type { SidebarTagData, SidebarTagItem } from '../schemas'
import { DeleteTagDialog } from './delete-tag-dialog'
import { TagFormDialog } from './tag-form-dialog'

type TagDialogState =
  | { kind: 'create' }
  | { kind: 'rename'; tag: SidebarTagItem }
  | { kind: 'delete'; tag: SidebarTagItem }
  | null

function parseActiveTagId(pathname: string | null, mode: 'quiz' | 'flashcards'): string | null {
  if (!pathname) return null
  const match =
    mode === 'flashcards'
      ? pathname.match(/^\/flashcards\/tags\/([^/]+)/)
      : pathname.match(/^\/tags\/([^/]+)/)
  return match?.[1] ?? null
}

export interface TagSidebarSectionProps {
  data: SidebarTagData
  mode?: 'quiz' | 'flashcards'
  onNavigate?: () => void
}

export function TagSidebarSection({ data, mode = 'quiz', onNavigate }: TagSidebarSectionProps) {
  const pathname = usePathname()
  const router = useRouter()
  const activeTagId = parseActiveTagId(pathname, mode)

  const [sectionOpen, setSectionOpen] = React.useState(true)
  const [dialogState, setDialogState] = React.useState<TagDialogState>(null)

  return (
    <Collapsible open={sectionOpen} onOpenChange={setSectionOpen}>
      <section aria-label="Danh sách Tag" className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-1">
          <CollapsibleTrigger
            render={
              <Button
                type="button"
                variant="ghost"
                size="xs"
                className="text-muted-foreground hover:text-foreground -ml-1.5 h-6 gap-1 px-1.5 text-xs font-medium tracking-wide uppercase"
              />
            }
          >
            <ChevronRightIcon
              className={cn(
                'size-3.5 transition-transform duration-150',
                sectionOpen && 'rotate-90',
              )}
              aria-hidden="true"
            />
            <span>Thẻ (Tag)</span>
            {data.ok && data.totalTags > 0 ? (
              <span className="text-muted-foreground/80 ml-0.5 font-normal tabular-nums">
                ({data.totalTags})
              </span>
            ) : null}
          </CollapsibleTrigger>

          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label="Tạo Tag mới"
                  onClick={() => setDialogState({ kind: 'create' })}
                  disabled={!data.ok}
                />
              }
            >
              <PlusIcon aria-hidden="true" />
            </TooltipTrigger>
            <TooltipContent side="right">Tạo Tag mới</TooltipContent>
          </Tooltip>
        </div>

        <CollapsibleContent>
          {!data.ok ? (
            <Alert variant="destructive">
              <AlertCircleIcon />
              <AlertTitle>Chưa kết nối DB</AlertTitle>
              <AlertDescription className="text-xs">
                Không tải được danh sách Tag từ PostgreSQL.
              </AlertDescription>
            </Alert>
          ) : data.tags.length === 0 ? (
            <Empty className="border-sidebar-border bg-background/50 border border-dashed p-4">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <TagIcon />
                </EmptyMedia>
                <EmptyTitle className="text-sm">Chưa có Tag</EmptyTitle>
                <EmptyDescription className="text-xs">
                  Tạo Tag như #kanji-n4 hoặc #on-thi để phân loại chéo các bộ đề.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setDialogState({ kind: 'create' })}
                >
                  <PlusIcon data-icon="inline-start" aria-hidden="true" />
                  Tạo Tag
                </Button>
              </EmptyContent>
            </Empty>
          ) : (
            <nav aria-label="Danh sách thẻ Tag">
              <ul className="flex flex-col gap-0.5">
                {data.tags.map((tag) => {
                  const isActive = activeTagId === tag.id
                  const itemCount =
                    mode === 'flashcards' ? tag.flashcardDeckCount : tag.quizSetCount
                  const tagHref =
                    mode === 'flashcards' ? `/flashcards/tags/${tag.id}` : `/tags/${tag.id}`
                  const itemLabel = mode === 'flashcards' ? 'bộ thẻ' : 'bộ đề'
                  return (
                    <li key={tag.id}>
                      <div
                        className={cn(
                          'group/tag flex items-center gap-0.5 rounded-xl pr-1 pl-2 transition-colors',
                          isActive
                            ? 'bg-sidebar-accent text-sidebar-accent-foreground font-medium'
                            : 'text-sidebar-foreground hover:bg-sidebar-accent/60',
                        )}
                      >
                        <Link
                          href={tagHref}
                          onClick={onNavigate}
                          title={`#${tag.name} (${itemCount} ${itemLabel})`}
                          className="focus-visible:ring-sidebar-ring flex min-w-0 flex-1 items-center justify-between gap-2 rounded-lg py-1.5 pr-1 text-sm outline-none focus-visible:ring-2"
                        >
                          <span className="flex min-w-0 items-center gap-1.5">
                            <HashIcon
                              className={cn(
                                'size-3.5 shrink-0',
                                isActive ? 'text-brand' : 'text-note',
                              )}
                              aria-hidden="true"
                            />
                            <span className="truncate">{tag.name}</span>
                          </span>
                          <span className="text-muted-foreground shrink-0 text-xs tabular-nums">
                            {itemCount}
                          </span>
                        </Link>

                        <DropdownMenu>
                          <DropdownMenuTrigger
                            render={
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-xs"
                                aria-label={`Thao tác với Tag #${tag.name}`}
                                className="text-muted-foreground hover:text-foreground shrink-0 opacity-100 transition-opacity lg:opacity-0 lg:group-hover/tag:opacity-100 lg:focus-visible:opacity-100 lg:aria-expanded:opacity-100"
                              />
                            }
                          >
                            <MoreHorizontalIcon aria-hidden="true" />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" sideOffset={4} className="min-w-40">
                            <DropdownMenuGroup>
                              <DropdownMenuItem
                                onClick={() => setDialogState({ kind: 'rename', tag })}
                              >
                                <PencilIcon aria-hidden="true" />
                                Đổi tên Tag
                              </DropdownMenuItem>
                            </DropdownMenuGroup>
                            <DropdownMenuSeparator />
                            <DropdownMenuGroup>
                              <DropdownMenuItem
                                variant="destructive"
                                onClick={() => setDialogState({ kind: 'delete', tag })}
                              >
                                <Trash2Icon aria-hidden="true" />
                                Xóa Tag
                              </DropdownMenuItem>
                            </DropdownMenuGroup>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </li>
                  )
                })}
              </ul>
            </nav>
          )}
        </CollapsibleContent>

        <TagFormDialog
          open={dialogState?.kind === 'create' || dialogState?.kind === 'rename'}
          onOpenChange={(open) => {
            if (!open) setDialogState(null)
          }}
          mode={dialogState?.kind === 'rename' ? 'rename' : 'create'}
          tag={dialogState?.kind === 'rename' ? dialogState.tag : null}
          onSuccess={() => {
            router.refresh()
          }}
        />

        <DeleteTagDialog
          open={dialogState?.kind === 'delete'}
          onOpenChange={(open) => {
            if (!open) setDialogState(null)
          }}
          target={dialogState?.kind === 'delete' ? dialogState.tag : null}
          onDeleted={(deleted) => {
            if (activeTagId === deleted.id) {
              router.push(mode === 'flashcards' ? '/flashcards' : '/')
            }
            router.refresh()
          }}
        />
      </section>
    </Collapsible>
  )
}
