'use client'

import { AlertTriangleIcon } from 'lucide-react'
import * as React from 'react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import type { FolderTreeNode } from '@/features/folders/schemas'
import type { SidebarTagItem } from '@/features/tags/schemas'
import { previewCustomPracticeAction } from '../actions'
import { resolveCustomPracticeLimit, type LimitChoice } from '../custom-practice'
import { buildCustomPracticeConfigUrl, buildCustomPracticeSessionUrl } from '../search-params'
import {
  CUSTOM_PRACTICE_LIMIT_PRESETS,
  type CustomPracticeFilter,
  type CustomPracticePreviewData,
} from '../schemas'
import { CustomPracticeFilterCard } from './custom-practice-filter-card'
import { CustomPracticeOptionsCard } from './custom-practice-options-card'
import { CustomPracticePreviewPanel } from './custom-practice-preview-panel'

export interface CustomPracticeBuilderProps {
  tree: readonly FolderTreeNode[]
  tags: readonly SidebarTagItem[]
  initialFilter: CustomPracticeFilter
  initialPreview: CustomPracticePreviewData
  /** `null` = tất cả. */
  initialLimit: number | null
  initialShuffle: boolean
  notices: readonly string[]
}

interface FormState {
  filter: CustomPracticeFilter
  limitChoice: LimitChoice
  customLimitText: string
  shuffleQuestions: boolean
}

function deriveInitialLimit(
  limit: number | null,
): Pick<FormState, 'limitChoice' | 'customLimitText'> {
  if (limit === null) return { limitChoice: 'all', customLimitText: '' }
  if ((CUSTOM_PRACTICE_LIMIT_PRESETS as readonly number[]).includes(limit)) {
    return { limitChoice: String(limit) as LimitChoice, customLimitText: '' }
  }
  return { limitChoice: 'custom', customLimitText: String(limit) }
}

export function CustomPracticeBuilder({
  tree,
  tags,
  initialFilter,
  initialPreview,
  initialLimit,
  initialShuffle,
  notices,
}: CustomPracticeBuilderProps) {
  const [form, setForm] = React.useState<FormState>(() => ({
    filter: initialFilter,
    ...deriveInitialLimit(initialLimit),
    shuffleQuestions: initialShuffle,
  }))
  const [preview, setPreview] = React.useState(initialPreview)
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [showInitialNotices, setShowInitialNotices] = React.useState(true)
  const requestIdRef = React.useRef(0)

  const resolvedLimit = resolveCustomPracticeLimit(
    form.limitChoice,
    form.customLimitText,
    preview.totalValidQuestionCount,
  )

  const refreshPreview = async (filter: CustomPracticeFilter) => {
    requestIdRef.current += 1
    const requestId = requestIdRef.current
    setLoading(true)
    setError(null)
    try {
      const result = await previewCustomPracticeAction(filter)
      if (requestId !== requestIdRef.current) return
      if (result.ok) {
        setPreview(result.data)
      } else {
        setError(result.error)
      }
    } catch {
      if (requestId !== requestIdRef.current) return
      setError('Không thể kết nối máy chủ để tính số câu khớp. Vui lòng thử lại.')
    } finally {
      if (requestId === requestIdRef.current) setLoading(false)
    }
  }

  const syncUrl = (next: FormState) => {
    const limit = resolveCustomPracticeLimit(next.limitChoice, next.customLimitText, 0)
    const url = buildCustomPracticeConfigUrl(next.filter, {
      limit: limit.valid ? (limit.limit ?? 'all') : undefined,
      shuffleQuestions: next.shuffleQuestions,
    })
    window.history.replaceState(null, '', url)
  }

  const updateForm = (patch: Partial<FormState>) => {
    const next = { ...form, ...patch }
    setForm(next)
    syncUrl(next)
    if (patch.filter) {
      setShowInitialNotices(false)
      void refreshPreview(patch.filter)
    }
  }

  const canStart =
    !loading &&
    !error &&
    resolvedLimit.valid &&
    resolvedLimit.sessionCount > 0 &&
    !preview.folderMissing
  const startHref = canStart
    ? buildCustomPracticeSessionUrl(form.filter, {
        limit: resolvedLimit.limit ?? 'all',
        shuffleQuestions: form.shuffleQuestions,
      })
    : null

  return (
    <div className="flex flex-col gap-4">
      {showInitialNotices
        ? notices.map((notice) => (
            <Alert key={notice} className="border-warning/40 bg-warning/10">
              <AlertTriangleIcon className="text-warning" />
              <AlertTitle>Bộ lọc đã được điều chỉnh</AlertTitle>
              <AlertDescription>{notice}</AlertDescription>
            </Alert>
          ))
        : null}

      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        <div className="flex flex-col gap-4">
          <CustomPracticeFilterCard
            tree={tree}
            tags={tags}
            filter={form.filter}
            onFilterChange={(filter) => updateForm({ filter })}
          />
          <CustomPracticeOptionsCard
            limitChoice={form.limitChoice}
            customLimitText={form.customLimitText}
            customLimitInvalid={form.limitChoice === 'custom' && !resolvedLimit.valid}
            shuffleQuestions={form.shuffleQuestions}
            onLimitChoiceChange={(limitChoice) => updateForm({ limitChoice })}
            onCustomLimitTextChange={(customLimitText) => updateForm({ customLimitText })}
            onShuffleQuestionsChange={(shuffleQuestions) => updateForm({ shuffleQuestions })}
          />
        </div>

        <CustomPracticePreviewPanel
          preview={preview}
          loading={loading}
          error={error}
          resolvedLimit={resolvedLimit}
          startHref={startHref}
        />
      </div>
    </div>
  )
}
