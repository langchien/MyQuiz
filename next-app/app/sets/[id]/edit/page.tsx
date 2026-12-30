import * as React from 'react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'
import { QuizSetEditorWorkspace } from '@/features/editor/components/quiz-set-editor-workspace'
import { getEditableQuizSet } from '@/features/editor/queries'
import { getSidebarTags } from '@/features/tags/queries'

export const dynamic = 'force-dynamic'

export default async function QuizSetEditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const [data, tagData] = await Promise.all([getEditableQuizSet(id), getSidebarTags()])

  if (!data) {
    notFound()
  }

  return (
    <div className="flex flex-col gap-6">
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <Link href="/" className="hover:text-foreground transition-colors">
              Kho đề
            </Link>
          </BreadcrumbItem>
          {data.ancestors.map((item) => (
            <React.Fragment key={item.id}>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <Link
                  href={`/folders/${item.id}`}
                  className="hover:text-foreground transition-colors"
                >
                  {item.name}
                </Link>
              </BreadcrumbItem>
            </React.Fragment>
          ))}
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <Link
              href={`/sets/${data.quizSet.id}`}
              className="hover:text-foreground transition-colors"
            >
              {data.quizSet.title}
            </Link>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>Chỉnh sửa</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <QuizSetEditorWorkspace initialData={data} availableTags={tagData.tags} />
    </div>
  )
}
