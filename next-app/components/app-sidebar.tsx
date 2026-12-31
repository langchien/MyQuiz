'use client'

import * as React from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  BarChart3Icon,
  BookXIcon,
  ClockIcon,
  DatabaseBackupIcon,
  FileUpIcon,
  LayersIcon,
  LayoutDashboardIcon,
  ShuffleIcon,
  SparklesIcon,
} from 'lucide-react'
import { CollapsibleSidebarGroup } from '@/components/collapsible-sidebar-group'
import { SidebarResizeHandle } from '@/components/sidebar-resize-handle'
import { Badge } from '@/components/ui/badge'
import { Kbd } from '@/components/ui/kbd'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarSeparator,
  useSidebar,
} from '@/components/ui/sidebar'
import { useSidebarSections } from '@/components/use-sidebar-sections'
import { FolderTreeSidebar } from '@/features/folders/components/folder-tree-sidebar'
import type { SidebarFolderData } from '@/features/folders/schemas'
import { TagSidebarSection, type SidebarTagData } from '@/features/tags/public-client'
import { SIDEBAR_WIDTH_DEFAULT } from '@/lib/sidebar-layout'
import { cn } from '@/lib/utils'

export interface AppSidebarProps {
  data: SidebarFolderData
  tagData: SidebarTagData
  activeMistakeCount: number
  dueFlashcardCount: number
  sidebarWidth?: number
  onSidebarWidthChange?: (nextWidth: number) => void
  onSidebarWidthCommit?: (finalWidth: number) => void
  onResizingChange?: (isResizing: boolean) => void
}

interface SidebarNavItem {
  href: string
  title: string
  icon: React.ComponentType<{ className?: string }>
  isActive: boolean
  iconClassName?: string
  badgeCount?: number
  badgeVariant?: 'destructive' | 'warning' | 'brand'
}

const HEADER_ROUTE_META: ReadonlyArray<{
  prefix: string
  title: string
  description: string
}> = [
  {
    prefix: '/flashcards/study',
    title: 'Ôn thẻ đến hạn',
    description: 'Lật thẻ lặp lại ngắt quãng (SRS) với phím tắt đầy đủ',
  },
  {
    prefix: '/flashcards/folders',
    title: 'Thư mục Flashcard',
    description: 'Quản lý các bộ thẻ ghi nhớ trong thư mục',
  },
  {
    prefix: '/flashcards/tags',
    title: 'Thẻ phân loại Flashcard',
    description: 'Lọc bộ thẻ ghi nhớ theo nhãn Tag',
  },
  {
    prefix: '/flashcards',
    title: 'Flashcard',
    description: 'Kho thẻ ghi nhớ độc lập và đồng bộ từ bộ đề trắc nghiệm',
  },
  {
    prefix: '/practice/custom',
    title: 'Làm bài tổng hợp',
    description: 'Trộn câu hỏi theo thư mục, Tag và dạng câu hỏi',
  },
  {
    prefix: '/mistakes',
    title: 'Kho câu sai',
    description: 'Theo dõi và ôn luyện lại các câu thường làm nhầm',
  },
  {
    prefix: '/stats',
    title: 'Thống kê học tập',
    description: 'Biểu đồ hoạt động, độ chính xác và điểm yếu cần cải thiện',
  },
  {
    prefix: '/import',
    title: 'Import JSON',
    description: 'Nhập bộ đề trắc nghiệm hoặc bộ thẻ Flashcard từ AI',
  },
  {
    prefix: '/backup',
    title: 'Sao lưu & Khôi phục',
    description: 'Xuất và khôi phục toàn bộ dữ liệu học tập cục bộ',
  },
  {
    prefix: '/folders',
    title: 'Thư mục học tập',
    description: 'Sắp xếp bộ đề trắc nghiệm theo cây thư mục đa cấp',
  },
  {
    prefix: '/sets',
    title: 'Chi tiết bộ đề',
    description: 'Xem trước câu hỏi, gắn Tag và bắt đầu phiên luyện tập',
  },
  {
    prefix: '/tags',
    title: 'Nhãn phân loại',
    description: 'Phân loại chéo các bộ đề theo thẻ Tag',
  },
]

export function getHeaderMetaByPathname(pathname: string) {
  const matched = HEADER_ROUTE_META.find(
    (item) => pathname === item.prefix || pathname.startsWith(`${item.prefix}/`),
  )
  return (
    matched ?? {
      title: 'Tổng quan',
      description: 'Không gian tự học trắc nghiệm & Flashcard cá nhân',
    }
  )
}

function formatBadgeCount(count: number): string {
  return count > 99 ? '99+' : String(count)
}

function SidebarNavMenu({
  items,
  onNavigate,
}: {
  items: readonly SidebarNavItem[]
  onNavigate: () => void
}) {
  return (
    <SidebarMenu>
      {items.map((item) => {
        const Icon = item.icon
        const hasBadge = typeof item.badgeCount === 'number' && item.badgeCount > 0

        return (
          <SidebarMenuItem key={item.href}>
            <SidebarMenuButton
              isActive={item.isActive}
              tooltip={item.title}
              className={cn(hasBadge && 'pr-11')}
              render={<Link href={item.href} onClick={onNavigate} />}
            >
              <Icon className={item.iconClassName} aria-hidden="true" />
              <span>{item.title}</span>
            </SidebarMenuButton>

            {hasBadge ? (
              <SidebarMenuBadge>
                <Badge
                  variant={item.badgeVariant ?? 'brand'}
                  className="h-4.5 px-1.5 py-0 text-[10px] tabular-nums"
                >
                  {formatBadgeCount(item.badgeCount!)}
                </Badge>
              </SidebarMenuBadge>
            ) : null}
          </SidebarMenuItem>
        )
      })}
    </SidebarMenu>
  )
}

export function AppSidebar({
  data,
  tagData,
  activeMistakeCount,
  dueFlashcardCount,
  sidebarWidth = SIDEBAR_WIDTH_DEFAULT,
  onSidebarWidthChange,
  onSidebarWidthCommit,
  onResizingChange,
}: AppSidebarProps) {
  const pathname = usePathname() || '/'
  const { isMobile, setOpenMobile } = useSidebar()
  const { isCollapsed, toggleSection } = useSidebarSections()

  const activeSection: 'quiz' | 'flashcards' = pathname.startsWith('/flashcards')
    ? 'flashcards'
    : 'quiz'

  const handleNavigate = React.useCallback(() => {
    if (isMobile) {
      setOpenMobile(false)
    }
  }, [isMobile, setOpenMobile])

  const isQuizHome = pathname === '/'
  const isCustomPractice =
    pathname === '/practice/custom' || pathname.startsWith('/practice/custom/')
  const isMistakes = pathname === '/mistakes' || pathname.startsWith('/mistakes/')
  const isStats = pathname === '/stats' || pathname.startsWith('/stats/')
  const isFlashcardsHome = pathname === '/flashcards'
  const isFlashcardsStudy =
    pathname === '/flashcards/study' || pathname.startsWith('/flashcards/study/')
  const isImport = pathname === '/import'
  const isBackup = pathname === '/backup'

  const quizItems: SidebarNavItem[] = [
    {
      href: '/',
      title: 'Tổng quan',
      icon: LayoutDashboardIcon,
      isActive: isQuizHome,
    },
    {
      href: '/practice/custom',
      title: 'Làm bài tổng hợp',
      icon: ShuffleIcon,
      isActive: isCustomPractice,
    },
    {
      href: '/mistakes',
      title: 'Kho câu sai',
      icon: BookXIcon,
      isActive: isMistakes,
      iconClassName: cn(activeMistakeCount > 0 && !isMistakes && 'text-destructive'),
      badgeCount: activeMistakeCount,
      badgeVariant: 'destructive',
    },
    {
      href: '/stats',
      title: 'Thống kê học tập',
      icon: BarChart3Icon,
      isActive: isStats,
    },
  ]

  const flashcardItems: SidebarNavItem[] = [
    {
      href: '/flashcards',
      title: 'Tổng quan Flashcard',
      icon: LayersIcon,
      isActive: isFlashcardsHome,
    },
    {
      href: '/flashcards/study',
      title: 'Ôn thẻ đến hạn',
      icon: ClockIcon,
      isActive: isFlashcardsStudy,
      iconClassName: cn(dueFlashcardCount > 0 && !isFlashcardsStudy && 'text-warning'),
      badgeCount: dueFlashcardCount,
      badgeVariant: 'warning',
    },
  ]

  const dataItems: SidebarNavItem[] = [
    {
      href: activeSection === 'flashcards' ? '/import?type=flashcards' : '/import',
      title: 'Import JSON',
      icon: FileUpIcon,
      isActive: isImport,
    },
    {
      href: '/backup',
      title: 'Sao lưu & Khôi phục',
      icon: DatabaseBackupIcon,
      isActive: isBackup,
    },
  ]

  const canResize = Boolean(onSidebarWidthChange && onSidebarWidthCommit && onResizingChange)

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              tooltip="GeminiQuiz"
              render={
                <Link
                  href={activeSection === 'flashcards' ? '/flashcards' : '/'}
                  onClick={handleNavigate}
                />
              }
            >
              <div className="bg-primary text-primary-foreground flex size-8 shrink-0 items-center justify-center rounded-xl">
                <SparklesIcon className="size-4" aria-hidden="true" />
              </div>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-semibold tracking-tight">GeminiQuiz</span>
                <span className="text-muted-foreground truncate text-xs">
                  Trắc nghiệm &amp; Flashcard
                </span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarSeparator />

      <SidebarContent className="sidebar-scrollbar gap-0">
        <CollapsibleSidebarGroup
          label="Trắc nghiệm"
          isCollapsed={isCollapsed('quiz')}
          onToggleCollapse={() => toggleSection('quiz')}
          keepVisibleInIconMode
        >
          <SidebarNavMenu items={quizItems} onNavigate={handleNavigate} />
        </CollapsibleSidebarGroup>

        <SidebarSeparator />

        <CollapsibleSidebarGroup
          label="Flashcard"
          isCollapsed={isCollapsed('flashcards')}
          onToggleCollapse={() => toggleSection('flashcards')}
          keepVisibleInIconMode
        >
          <SidebarNavMenu items={flashcardItems} onNavigate={handleNavigate} />
        </CollapsibleSidebarGroup>

        <SidebarSeparator className="group-data-[collapsible=icon]:hidden" />

        <FolderTreeSidebar
          data={data}
          availableTags={tagData.tags}
          mode={activeSection}
          isCollapsed={isCollapsed('folders')}
          onToggleCollapse={() => toggleSection('folders')}
          onNavigate={handleNavigate}
        />

        <SidebarSeparator className="group-data-[collapsible=icon]:hidden" />

        <TagSidebarSection
          data={tagData}
          mode={activeSection}
          isCollapsed={isCollapsed('tags')}
          onToggleCollapse={() => toggleSection('tags')}
          onNavigate={handleNavigate}
        />
      </SidebarContent>

      <SidebarFooter className="border-sidebar-border gap-2 border-t p-2">
        <SidebarGroup aria-label="Dữ liệu & Hệ thống" className="p-0">
          <SidebarGroupLabel className="h-7 px-2">Dữ liệu &amp; Hệ thống</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarNavMenu items={dataItems} onNavigate={handleNavigate} />
          </SidebarGroupContent>
        </SidebarGroup>

        <div className="bg-sidebar-accent/60 text-muted-foreground flex items-center justify-between rounded-xl px-3 py-1.5 text-xs group-data-[collapsible=icon]:hidden">
          <span>Đóng/mở thanh bên</span>
          <Kbd>Ctrl + B</Kbd>
        </div>
      </SidebarFooter>

      {canResize ? (
        <SidebarResizeHandle
          width={sidebarWidth}
          onWidthChange={onSidebarWidthChange!}
          onWidthCommit={onSidebarWidthCommit!}
          onResizingChange={onResizingChange!}
        />
      ) : null}

      <SidebarRail className={cn(canResize && 'group-data-[state=expanded]:hidden')} />
    </Sidebar>
  )
}
