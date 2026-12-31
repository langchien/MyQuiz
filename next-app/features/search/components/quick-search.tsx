'use client'

import { SearchIcon } from 'lucide-react'
import * as React from 'react'
import { Button } from '@/components/ui/button'
import { Kbd, KbdGroup } from '@/components/ui/kbd'
import type { SidebarFolderData } from '@/features/folders/schemas'
import type { SidebarTagData } from '@/features/tags/schemas'
import { buildSearchableItems } from '../search-filter'
import { QuickSearchPalette } from './quick-search-palette'

export interface QuickSearchProps {
  sidebarData: SidebarFolderData
  tagData: SidebarTagData
}

/** Nút tìm kiếm trên Header + hộp lệnh `cmdk` mở bằng `Ctrl+K` / `⌘K`. */
export function QuickSearch({ sidebarData, tagData }: QuickSearchProps) {
  const [open, setOpen] = React.useState(false)

  const items = React.useMemo(
    () => buildSearchableItems(sidebarData, tagData),
    [sidebarData, tagData],
  )

  React.useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing || event.altKey || event.shiftKey) return
      if (!(event.ctrlKey || event.metaKey)) return
      if (event.key.toLowerCase() !== 'k') return
      event.preventDefault()
      setOpen((previous) => !previous)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        aria-label="Tìm kiếm nhanh (Ctrl+K)"
        title="Tìm kiếm nhanh (Ctrl+K / ⌘K)"
        onClick={() => setOpen(true)}
        className="text-muted-foreground w-9 justify-center px-0 sm:w-56 sm:justify-start sm:px-3"
      >
        <SearchIcon data-icon="inline-start" aria-hidden="true" />
        <span className="hidden flex-1 text-left sm:inline">Tìm bộ đề, Tag…</span>
        <KbdGroup className="hidden sm:inline-flex">
          <Kbd>Ctrl</Kbd>
          <Kbd>K</Kbd>
        </KbdGroup>
      </Button>

      <QuickSearchPalette open={open} onOpenChange={setOpen} items={items} />
    </>
  )
}
