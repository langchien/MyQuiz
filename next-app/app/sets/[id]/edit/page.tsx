import * as React from 'react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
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
            <BreadcrumbLink render={<Link href="/" />}>Kho đề</BreadcrumbLink>
          </BreadcrumbItem>
          {data.ancestors.map((item) => (
            <React.Fragment key={item.id}>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbLink render={<Link href={`/folders/${item.id}`} />}>
                  {item.name}
                </BreadcrumbLink>
              </BreadcrumbItem>
            </React.Fragment>
          ))}
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink render={<Link href={`/sets/${data.quizSet.id}`} />}>
              {data.quizSet.title}
            </BreadcrumbLink>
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
