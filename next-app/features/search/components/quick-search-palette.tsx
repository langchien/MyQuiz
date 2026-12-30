'use client'

import {
  BarChart3Icon,
  FileTextIcon,
  FileUpIcon,
  FolderIcon,
  HashIcon,
  HomeIcon,
  LayersIcon,
  ShuffleIcon,
} from 'lucide-react'
import { usePathname, useRouter } from 'next/navigation'
import * as React from 'react'
import { Badge } from '@/components/ui/badge'
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from '@/components/ui/command'
import { filterQuickSearchItem } from '../search-filter'
import type { SearchableItems } from '../schemas'

interface QuickAction {
  id: string
  label: string
  href: string
  keywords: string[]
  icon: React.ReactNode
}

const QUICK_ACTIONS: QuickAction[] = [
  {
    id: 'custom-practice',
    label: 'Làm bài tổng hợp',
    href: '/practice/custom',
    keywords: ['ôn tập tổng hợp', 'luyện tập', 'trộn đề', 'custom practice'],
    icon: <ShuffleIcon aria-hidden="true" />,
  },
  {
    id: 'import',
    label: 'Import JSON',
    href: '/import',
    keywords: ['nhập đề', 'tải lên', 'import'],
    icon: <FileUpIcon aria-hidden="true" />,
  },
  {
    id: 'stats',
    label: 'Thống kê học tập',
    href: '/stats',
    keywords: ['thống kê', 'lịch sử', 'tiến độ', 'điểm yếu', 'stats', 'history'],
    icon: <BarChart3Icon aria-hidden="true" />,
  },
  {
    id: 'flashcards',
    label: 'Phân khu Flashcard',
    href: '/flashcards',
    keywords: ['flashcard', 'thẻ nhớ', 'lật thẻ', 'srs', 'ôn thẻ'],
    icon: <LayersIcon aria-hidden="true" />,
  },
  {
    id: 'home',
    label: 'Kho đề (trang chủ)',
    href: '/',
    keywords: ['trang chủ', 'home'],
    icon: <HomeIcon aria-hidden="true" />,
  },
]

export interface QuickSearchPaletteProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  items: SearchableItems
}

export function QuickSearchPalette({ open, onOpenChange, items }: QuickSearchPaletteProps) {
  const router = useRouter()
  const pathname = usePathname()
  const isFlashcardMode = pathname?.startsWith('/flashcards') ?? false
  const [search, setSearch] = React.useState('')

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) setSearch('')
    onOpenChange(nextOpen)
  }

  const go = (href: string) => {
    handleOpenChange(false)
    router.push(href)
  }

  return (
    <CommandDialog
      open={open}
      onOpenChange={handleOpenChange}
      title="Tìm kiếm nhanh"
      description="Tìm bộ đề, Tag hoặc thư mục rồi nhấn Enter để mở."
      className="sm:max-w-xl"
    >
      <Command filter={filterQuickSearchItem} loop>
        <CommandInput
          value={search}
          onValueChange={setSearch}
          placeholder="Tìm bộ đề, Tag, thư mục… (gõ #tag để lọc Tag)"
        />
        <CommandList className="max-h-96">
          <CommandEmpty>Không tìm thấy kết quả phù hợp.</CommandEmpty>

          {items.quizSets.length > 0 ? (
            <CommandGroup heading="Bộ đề">
              {items.quizSets.map((quizSet) => (
                <CommandItem
                  key={quizSet.id}
                  value={`set:${quizSet.id}`}
                  keywords={[quizSet.title, quizSet.folderPath]}
                  onSelect={() => go(`/sets/${quizSet.id}`)}
                >
                  <FileTextIcon aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate">{quizSet.title}</span>
                  <CommandShortcut className="max-w-44 shrink-0 truncate tracking-normal">
                    {quizSet.folderPath}
                  </CommandShortcut>
                </CommandItem>
              ))}
            </CommandGroup>
          ) : null}

          {items.flashcardDecks.length > 0 ? (
            <CommandGroup heading="Bộ thẻ Flashcard">
              {items.flashcardDecks.map((deck) => (
                <CommandItem
                  key={`${deck.sourceKind ?? 'standalone'}:${deck.id}`}
                  value={`deck:${deck.sourceKind ?? 'standalone'}:${deck.id}`}
                  keywords={[deck.title, deck.folderPath, 'flashcard']}
                  onSelect={() =>
                    go(
                      deck.sourceKind === 'quiz_set'
                        ? `/flashcards/quiz/${deck.id}`
                        : `/flashcards/${deck.id}`,
                    )
                  }
                >
                  <LayersIcon aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate">{deck.title}</span>
                  {deck.sourceKind === 'quiz_set' ? (
                    <Badge variant="outline" className="shrink-0 text-[10px] font-normal">
                      Từ Trắc nghiệm
                    </Badge>
                  ) : null}
                  <CommandShortcut className="max-w-44 shrink-0 truncate tracking-normal">
                    {deck.folderPath}
                  </CommandShortcut>
                </CommandItem>
              ))}
            </CommandGroup>
          ) : null}

          {items.tags.length > 0 ? (
            <CommandGroup heading="Tag">
              {items.tags.map((tag) => (
                <CommandItem
                  key={tag.id}
                  value={`tag:${tag.id}`}
                  keywords={[tag.name]}
                  onSelect={() =>
                    go(isFlashcardMode ? `/flashcards/tags/${tag.id}` : `/tags/${tag.id}`)
                  }
                >
                  <HashIcon aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate">{tag.name}</span>
                  <CommandShortcut className="shrink-0 tracking-normal">
                    <Badge variant="secondary" className="tabular-nums">
                      {isFlashcardMode
                        ? `${tag.flashcardDeckCount} bộ thẻ`
                        : `${tag.quizSetCount} bộ đề`}
                    </Badge>
                  </CommandShortcut>
                </CommandItem>
              ))}
            </CommandGroup>
          ) : null}

          {items.folders.length > 0 ? (
            <CommandGroup heading="Thư mục">
              {items.folders.map((folder) => (
                <CommandItem
                  key={folder.id}
                  value={`folder:${folder.id}`}
                  keywords={[folder.pathLabel]}
                  onSelect={() =>
                    go(
                      isFlashcardMode
                        ? `/flashcards/folders/${folder.id}`
                        : `/folders/${folder.id}`,
                    )
                  }
                >
                  <FolderIcon aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate">{folder.pathLabel}</span>
                  <CommandShortcut className="shrink-0 tracking-normal tabular-nums">
                    {isFlashcardMode
                      ? `${folder.totalFlashcardDeckCount} bộ thẻ`
                      : `${folder.totalQuizSetCount} bộ đề`}
                  </CommandShortcut>
                </CommandItem>
              ))}
            </CommandGroup>
          ) : null}

          <CommandSeparator />

          <CommandGroup heading="Thao tác nhanh">
            {QUICK_ACTIONS.map((action) => (
              <CommandItem
                key={action.id}
                value={`action:${action.id}`}
                keywords={[action.label, ...action.keywords]}
                onSelect={() => go(action.href)}
              >
                {action.icon}
                <span className="min-w-0 flex-1 truncate">{action.label}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </Command>
    </CommandDialog>
  )
}
