import Link from 'next/link'
import { AlertCircleIcon, DatabaseBackupIcon, FileUpIcon } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { BackupWorkspace } from '@/features/import-export/components/backup-workspace'
import { getBackupOverviewStats } from '@/features/import-export/export-service'
import { db } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

export default async function BackupPage() {
  const stats = await getBackupOverviewStats(db)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <Link href="/" className="hover:text-foreground transition-colors">
                Kho đề
              </Link>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Sao lưu & Khôi phục</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2.5">
              <DatabaseBackupIcon
                className="text-muted-foreground size-6 shrink-0"
                aria-hidden="true"
              />
              <h1 className="text-2xl font-semibold tracking-tight lg:text-3xl">
                Sao lưu & Khôi phục
              </h1>
            </div>
            <p className="text-muted-foreground max-w-2xl text-sm">
              Tải bản sao lưu toàn bộ cơ sở dữ liệu (cây thư mục, bộ đề, Tag và lịch sử làm bài)
              hoặc khôi phục an toàn từ tệp <span className="font-mono">.json</span> đã sao lưu.
            </p>
          </div>

          <Button variant="outline" size="sm" render={<Link href="/import" />} nativeButton={false}>
            <FileUpIcon data-icon="inline-start" aria-hidden="true" />
            Import đề lẻ / nhánh thư mục
          </Button>
        </div>
      </div>

      <Separator />

      {!stats.ok ? (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertTitle>Chưa kết nối được PostgreSQL</AlertTitle>
          <AlertDescription>
            {stats.error ??
              'Hãy kiểm tra container PostgreSQL local (cổng 15433) và DATABASE_URL trước khi sao lưu hoặc khôi phục.'}
          </AlertDescription>
        </Alert>
      ) : (
        <BackupWorkspace stats={stats} />
      )}
    </div>
  )
}
