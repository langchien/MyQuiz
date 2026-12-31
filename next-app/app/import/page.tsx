import Link from 'next/link'
import { AlertCircleIcon, ArrowLeftIcon, FileUpIcon } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { getSidebarFolderTree } from '@/features/folders/queries'
import { isValidFolderUuid } from '@/features/folders/schemas'
import { flattenFolderOptions } from '@/features/folders/tree'
import { ImportWorkspace } from '@/features/import-export/components/import-workspace'
import { getSidebarTags } from '@/features/tags/queries'

export const dynamic = 'force-dynamic'

export default async function ImportPage({
  searchParams,
}: {
  searchParams: Promise<{ folderId?: string; type?: string }>
}) {
  const [{ folderId, type }, sidebarData, tagData] = await Promise.all([
    searchParams,
    getSidebarFolderTree(),
    getSidebarTags(),
  ])

  const initialPromptDomain = type === 'flashcards' ? 'flashcards' : 'quiz'

  const requestedFolder =
    folderId && isValidFolderUuid(folderId)
      ? (sidebarData.flatFolders.find((folder) => folder.id === folderId) ?? null)
      : null

  const defaultFolderId =
    requestedFolder?.id ?? flattenFolderOptions(sidebarData.tree)[0]?.id ?? null

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink
                render={<Link href={initialPromptDomain === 'flashcards' ? '/flashcards' : '/'} />}
              >
                {initialPromptDomain === 'flashcards' ? 'Flashcard' : 'Kho đề'}
              </BreadcrumbLink>
            </BreadcrumbItem>
            {requestedFolder ? (
              <>
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  <BreadcrumbLink
                    render={
                      <Link
                        href={
                          initialPromptDomain === 'flashcards'
                            ? `/flashcards/folders/${requestedFolder.id}`
                            : `/folders/${requestedFolder.id}`
                        }
                      />
                    }
                  >
                    {requestedFolder.name}
                  </BreadcrumbLink>
                </BreadcrumbItem>
              </>
            ) : null}
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Import JSON</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2.5">
              <FileUpIcon className="text-muted-foreground size-6 shrink-0" aria-hidden="true" />
              <h1 className="text-2xl font-semibold tracking-tight lg:text-3xl">Import JSON</h1>
            </div>
            <p className="text-muted-foreground max-w-2xl text-sm">
              Lấy nhanh Prompt mẫu (Trắc nghiệm hoặc Flashcard) gửi Gemini, dán kết quả JSON hoặc
              tải file <span className="font-mono">.json</span> và rà soát kiểm lỗi trước khi lưu
              vào thư mục.
            </p>
          </div>

          {requestedFolder ? (
            <Button
              variant="outline"
              size="sm"
              render={
                <Link
                  href={
                    initialPromptDomain === 'flashcards'
                      ? `/flashcards/folders/${requestedFolder.id}`
                      : `/folders/${requestedFolder.id}`
                  }
                />
              }
              nativeButton={false}
            >
              <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
              Quay lại {requestedFolder.name}
            </Button>
          ) : null}
        </div>
      </div>

      <Separator />

      {!sidebarData.ok ? (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertTitle>Chưa kết nối được PostgreSQL</AlertTitle>
          <AlertDescription>
            {sidebarData.error ??
              'Hãy kiểm tra container PostgreSQL local (cổng 15433) và DATABASE_URL trước khi Import.'}
          </AlertDescription>
        </Alert>
      ) : (
        <ImportWorkspace
          sidebarData={sidebarData}
          availableTags={tagData.tags}
          initialFolderId={defaultFolderId}
          requestedFolderId={requestedFolder?.id ?? null}
          initialPromptDomain={initialPromptDomain}
        />
      )}
    </div>
  )
}
