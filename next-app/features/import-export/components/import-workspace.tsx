'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { CheckIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { toast } from '@/components/ui/toast'
import { FlashcardImportPreviewStep } from '@/features/flashcards/public-client'
import type {
  FlatFolderRow,
  FolderMutationData,
  FolderTreeNode,
  SidebarFolderData,
  SidebarQuizSetItem,
} from '@/features/folders/schemas'
import { buildFolderTree } from '@/features/folders/tree'
import { expandFolderInStorage } from '@/features/folders/use-expanded-folders'
import type { SidebarTagItem } from '@/features/tags/public-client'
import {
  detectExportPackageKind,
  validateFolderBranchJson,
  type FolderBranchValidationResult,
} from '@/lib/export-json-schema'
import {
  validateFlashcardImportJson,
  type FlashcardImportValidationResult,
} from '@/lib/flashcard-json-schema'
import { normalizeTagNameForCompare } from '@/lib/tag-utils'
import { cn } from '@/lib/utils'
import { importQuizSetAction } from '../actions'
import { buildImportPreview } from '../preview'
import type { QuizImportPreviewReport } from '../schemas'
import { FolderBranchPreviewStep } from './folder-branch-preview-step'
import { ImportPackageNotice } from './import-package-notice'
import { ImportPreviewStep } from './import-preview-step'
import { JsonInputStep, type ImportInputTab } from './json-input-step'
import { SamplePromptBar, type SamplePromptDomain } from './sample-prompt-bar'

export interface ImportWorkspaceProps {
  sidebarData: SidebarFolderData
  availableTags?: readonly SidebarTagItem[]
  initialFolderId: string | null
  requestedFolderId?: string | null
  initialPromptDomain?: SamplePromptDomain
}

function collectQuizSetsFromTree(nodes: readonly FolderTreeNode[]): SidebarQuizSetItem[] {
  const result: SidebarQuizSetItem[] = []
  const walk = (items: readonly FolderTreeNode[]) => {
    for (const item of items) {
      result.push(...item.quizSets)
      walk(item.children)
    }
  }
  walk(nodes)
  return result
}

function splitSuggestedTags(
  suggestedTags: readonly string[],
  availableTags: readonly SidebarTagItem[],
) {
  const tagByNormalized = new Map(availableTags.map((tag) => [tag.normalizedName, tag]))
  const matchedIds: string[] = []
  const unmatchedNames: string[] = []
  const seenMatchedIds = new Set<string>()
  const seenPendingNorm = new Set<string>()

  for (const suggestedName of suggestedTags) {
    const norm = normalizeTagNameForCompare(suggestedName)
    const existing = tagByNormalized.get(norm)
    if (existing) {
      if (!seenMatchedIds.has(existing.id)) {
        seenMatchedIds.add(existing.id)
        matchedIds.push(existing.id)
      }
    } else if (!seenPendingNorm.has(norm)) {
      seenPendingNorm.add(norm)
      unmatchedNames.push(suggestedName)
    }
  }

  return { matchedIds, unmatchedNames }
}

type PreviewKind = 'quiz_set' | 'flashcard_deck' | 'folder_branch' | 'full_backup' | 'unsupported_type'

export function ImportWorkspace({
  sidebarData,
  availableTags = [],
  initialFolderId,
  requestedFolderId = null,
  initialPromptDomain = 'quiz',
}: ImportWorkspaceProps) {
  const router = useRouter()

  const [step, setStep] = React.useState<'input' | 'preview'>('input')
  const [previewKind, setPreviewKind] = React.useState<PreviewKind>('quiz_set')
  const [unsupportedMessage, setUnsupportedMessage] = React.useState<string | null>(null)
  const [activeTab, setActiveTab] = React.useState<ImportInputTab>('paste')
  const [rawJson, setRawJson] = React.useState('')
  const [sourceFileName, setSourceFileName] = React.useState<string | null>(null)
  const [report, setReport] = React.useState<QuizImportPreviewReport | null>(null)
  const [flashcardValidation, setFlashcardValidation] =
    React.useState<FlashcardImportValidationResult | null>(null)
  const [branchValidation, setBranchValidation] =
    React.useState<FolderBranchValidationResult | null>(null)
  const [previewSeq, setPreviewSeq] = React.useState(0)

  const [selectedFolderId, setSelectedFolderId] = React.useState<string | null>(initialFolderId)
  const [prevInitialFolderId, setPrevInitialFolderId] = React.useState<string | null>(
    initialFolderId,
  )
  const [title, setTitle] = React.useState('')
  if (initialFolderId !== prevInitialFolderId) {
    setPrevInitialFolderId(initialFolderId)
    if (initialFolderId) setSelectedFolderId(initialFolderId)
  }

  const [description, setDescription] = React.useState('')
  const [selectedTagIds, setSelectedTagIds] = React.useState<string[]>([])
  const [pendingNewTagNames, setPendingNewTagNames] = React.useState<string[]>([])
  const [submitError, setSubmitError] = React.useState<string | null>(null)
  const [createdFolders, setCreatedFolders] = React.useState<FlatFolderRow[]>([])
  const [isPending, startTransition] = React.useTransition()

  const { effectiveTree, validFolderIds } = React.useMemo(() => {
    const existingIds = new Set(sidebarData.flatFolders.map((f) => f.id))
    const mergedFolders: FlatFolderRow[] =
      createdFolders.length === 0
        ? sidebarData.flatFolders
        : [...sidebarData.flatFolders, ...createdFolders.filter((f) => !existingIds.has(f.id))]
    const ids = new Set(mergedFolders.map((f) => f.id))
    const tree =
      createdFolders.length === 0
        ? sidebarData.tree
        : buildFolderTree(mergedFolders, collectQuizSetsFromTree(sidebarData.tree))
    return { effectiveTree: tree, validFolderIds: ids }
  }, [createdFolders, sidebarData.flatFolders, sidebarData.tree])

  const validTagIds = React.useMemo(
    () => new Set(availableTags.map((tag) => tag.id)),
    [availableTags],
  )
  const effectiveSelectedTagIds = React.useMemo(
    () => selectedTagIds.filter((id) => validTagIds.has(id)),
    [selectedTagIds, validTagIds],
  )
  const resolvedSelectedFolderId = React.useMemo(() => {
    if (selectedFolderId && validFolderIds.has(selectedFolderId)) return selectedFolderId
    if (initialFolderId && validFolderIds.has(initialFolderId)) return initialFolderId
    return null
  }, [initialFolderId, selectedFolderId, validFolderIds])

  const openPreviewWithJson = (jsonContent: string) => {
    const detected = detectExportPackageKind(jsonContent)
    setPreviewSeq((prev) => prev + 1)
    setSubmitError(null)
    setUnsupportedMessage(null)

    if (detected.kind === 'flashcard_deck') {
      setPreviewKind('flashcard_deck')
      setFlashcardValidation(validateFlashcardImportJson(jsonContent))
      setBranchValidation(null)
      setReport(null)
      setStep('preview')
      return
    }

    if (detected.kind === 'folder_branch') {
      setPreviewKind('folder_branch')
      setBranchValidation(validateFolderBranchJson(jsonContent))
      setFlashcardValidation(null)
      setReport(null)
      setStep('preview')
      return
    }

    if (detected.kind === 'full_backup' || detected.kind === 'unsupported_type') {
      setPreviewKind(detected.kind)
      if (detected.kind === 'unsupported_type') setUnsupportedMessage(detected.message)
      setBranchValidation(null)
      setFlashcardValidation(null)
      setReport(null)
      setStep('preview')
      return
    }

    const nextReport = buildImportPreview(jsonContent)
    setPreviewKind('quiz_set')
    setBranchValidation(null)
    setFlashcardValidation(null)
    setReport(nextReport)
    setTitle(nextReport.suggestedTitle)
    setDescription(nextReport.suggestedDescription)

    const { matchedIds, unmatchedNames } = splitSuggestedTags(
      nextReport.suggestedTags,
      availableTags,
    )
    setSelectedTagIds(matchedIds)
    setPendingNewTagNames(unmatchedNames)
    setStep('preview')
  }

  const handleClear = () => {
    setRawJson('')
    setSourceFileName(null)
    setReport(null)
    setFlashcardValidation(null)
    setBranchValidation(null)
    setPreviewKind('quiz_set')
    setUnsupportedMessage(null)
    setTitle('')
    setDescription('')
    setSelectedTagIds([])
    setPendingNewTagNames([])
    setSubmitError(null)
  }

  const handleFolderCreated = (created: FolderMutationData) => {
    setCreatedFolders((prev) => [
      ...prev,
      { id: created.id, name: created.name, parentId: created.parentId, position: created.position },
    ])
    setSelectedFolderId(created.id)
    if (created.parentId) expandFolderInStorage(created.parentId)
    router.refresh()
  }

  const handleSave = () => {
    if (!report || !report.validation.valid || !resolvedSelectedFolderId) return
    const trimmedTitle = title.trim()
    if (trimmedTitle.length === 0) {
      setSubmitError('Tên bộ đề không được để trống.')
      return
    }

    setSubmitError(null)
    startTransition(async () => {
      try {
        const result = await importQuizSetAction({
          folderId: resolvedSelectedFolderId,
          rawJson,
          titleOverride: trimmedTitle,
          descriptionOverride: description.trim().length > 0 ? description.trim() : null,
          tagIds: effectiveSelectedTagIds,
          newTagNames: pendingNewTagNames,
        })

        if (!result.ok) {
          setSubmitError(result.error)
          toast.add({ type: 'error', title: 'Lưu bộ đề thất bại', description: result.error })
          return
        }

        const saved = result.data
        expandFolderInStorage(saved.folderId)
        toast.add({
          type: 'success',
          title: 'Đã lưu bộ đề thành công',
          description: `"${saved.title}" (${saved.questionCount} câu hỏi) đã được thêm vào "${saved.folderName}".`,
        })
        router.push(`/sets/${saved.quizSetId}`)
        router.refresh()
      } catch {
        const fallbackError =
          'Không thể gửi yêu cầu lưu bộ đề (có thể nội dung vượt giới hạn 2 MB hoặc kết nối gián đoạn). Vui lòng thử lại.'
        setSubmitError(fallbackError)
        toast.add({ type: 'error', title: 'Lưu bộ đề thất bại', description: fallbackError })
      }
    })
  }

  return (
    <div className="flex flex-col gap-6">
      <SamplePromptBar initialDomain={initialPromptDomain} />

      <div className="flex flex-wrap items-center gap-2 text-sm" aria-label="Tiến trình Import">
        <Badge
          variant={step === 'input' ? 'default' : 'secondary'}
          className={cn('gap-1.5 px-2.5 py-1', step === 'preview' && 'text-success')}
        >
          {step === 'preview' ? <CheckIcon aria-hidden="true" /> : <span>1</span>}
          <span>Nhập JSON</span>
        </Badge>
        <span className="text-muted-foreground" aria-hidden="true">
          /
        </span>
        <Badge variant={step === 'preview' ? 'default' : 'outline'} className="gap-1.5 px-2.5 py-1">
          <span>2</span>
          <span>Xem trước &amp; Lưu</span>
        </Badge>
      </div>

      {step === 'input' ? (
        <JsonInputStep
          rawJson={rawJson}
          sourceFileName={sourceFileName}
          activeTab={activeTab}
          onActiveTabChange={setActiveTab}
          onRawJsonChange={(value) => {
            setRawJson(value)
            if (sourceFileName && value.trim().length === 0) setSourceFileName(null)
          }}
          onFileLoaded={(content, fileName) => {
            setRawJson(content)
            setSourceFileName(fileName)
            openPreviewWithJson(content)
          }}
          onProceedToPreview={() => openPreviewWithJson(rawJson)}
          onClear={handleClear}
        />
      ) : previewKind === 'flashcard_deck' && flashcardValidation ? (
        <FlashcardImportPreviewStep
          key={`flashcard-${previewSeq}`}
          rawJson={rawJson}
          validation={flashcardValidation}
          sourceFileName={sourceFileName}
          tree={effectiveTree}
          initialFolderId={resolvedSelectedFolderId}
          availableTags={availableTags}
          onBackToInput={() => {
            setActiveTab('paste')
            setStep('input')
          }}
        />
      ) : previewKind === 'folder_branch' && branchValidation ? (
        <FolderBranchPreviewStep
          key={`branch-${previewSeq}`}
          rawJson={rawJson}
          validation={branchValidation}
          sourceFileName={sourceFileName}
          tree={effectiveTree}
          initialParentFolderId={requestedFolderId}
          onBackToInput={() => {
            setActiveTab('paste')
            setStep('input')
          }}
        />
      ) : previewKind === 'full_backup' || previewKind === 'unsupported_type' ? (
        <ImportPackageNotice
          kind={previewKind}
          message={unsupportedMessage}
          onBackToInput={() => {
            setActiveTab('paste')
            setStep('input')
          }}
        />
      ) : report ? (
        <ImportPreviewStep
          report={report}
          previewSeq={previewSeq}
          sourceFileName={sourceFileName}
          tree={effectiveTree}
          selectedFolderId={resolvedSelectedFolderId}
          availableTags={availableTags}
          selectedTagIds={effectiveSelectedTagIds}
          pendingNewTagNames={pendingNewTagNames}
          title={title}
          description={description}
          submitError={submitError}
          isPending={isPending}
          onSelectedFolderChange={setSelectedFolderId}
          onSelectedTagIdsChange={setSelectedTagIds}
          onPendingNewTagNamesChange={setPendingNewTagNames}
          onTitleChange={setTitle}
          onDescriptionChange={setDescription}
          onFolderCreated={handleFolderCreated}
          onBackToInput={() => {
            setActiveTab('paste')
            setStep('input')
          }}
          onSave={handleSave}
        />
      ) : null}
    </div>
  )
}
