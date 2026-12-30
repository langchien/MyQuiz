'use client'

import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeftIcon, CheckCircle2Icon, PlayIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { toast } from '@/components/ui/toast'
import { recordFlashcardReviewAction } from '../actions'
import type { FlashcardRating, FlashcardStudyCard, FlashcardStudySessionData } from '../schemas'
import {
  applyStudyRating,
  computeStudySummaryStats,
  createStudySessionState,
  getCurrentStudyCard,
  patchCardInStudySession,
  previewNextIntervalLabels,
  type StudySessionState,
} from '../srs'
import { useFlashcardStudyKeyboard } from '../use-flashcard-study-keyboard'
import { FlashcardCardFormDialog } from './flashcard-card-form-dialog'
import { FlashcardFlipCard } from './flashcard-flip-card'
import { FlashcardRatingBar } from './flashcard-rating-bar'
import { FlashcardStudyHeader } from './flashcard-study-header'
import { FlashcardStudySummary } from './flashcard-study-summary'

export interface FlashcardStudyWorkspaceProps {
  session: FlashcardStudySessionData
}

const dueDateFormatter = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'medium',
})

export function FlashcardStudyWorkspace({ session }: FlashcardStudyWorkspaceProps) {
  const router = useRouter()

  const [shuffleEnabled, setShuffleEnabled] = React.useState(session.sourceKind !== 'deck')
  const [updateSrsEnabled, setUpdateSrsEnabled] = React.useState(session.mode === 'due')
  const [state, setState] = React.useState<StudySessionState>(() =>
    createStudySessionState(session.cards, { shuffle: session.sourceKind !== 'deck' }),
  )
  const [quickEditCard, setQuickEditCard] = React.useState<FlashcardStudyCard | null>(null)
  const [isSavingRating, setIsSavingRating] = React.useState(false)

  const currentCard = getCurrentStudyCard(state)
  const isFinished = state.initialCardIds.length > 0 && state.queue.length === 0
  const isEmptySession = state.initialCardIds.length === 0

  const currentHadAgain = currentCard ? state.hadAgainIds.includes(currentCard.id) : false
  const intervalLabels = React.useMemo(
    () => previewNextIntervalLabels(currentCard?.progress, currentHadAgain),
    [currentCard?.progress, currentHadAgain],
  )

  const handleFlip = React.useCallback(() => {
    setState((prev) => ({ ...prev, isFlipped: !prev.isFlipped }))
  }, [])

  const handleToggleHint = React.useCallback(() => {
    setState((prev) => ({ ...prev, hintVisible: !prev.hintVisible }))
  }, [])

  const handleToggleChoices = React.useCallback(() => {
    setState((prev) => ({ ...prev, choicesVisible: !prev.choicesVisible }))
  }, [])

  const handleRate = React.useCallback(
    async (rating: FlashcardRating) => {
      if (!currentCard || !state.isFlipped || isSavingRating) return

      const cardId = currentCard.id
      const cardKind = currentCard.cardKind ?? 'standalone'
      const hadAgain = state.hadAgainIds.includes(cardId)

      if (!updateSrsEnabled) {
        setState((prev) => applyStudyRating(prev, rating))
        return
      }

      setIsSavingRating(true)
      try {
        const result = await recordFlashcardReviewAction({
          cardId,
          cardKind,
          rating,
          hadAgainInSession: hadAgain,
        })
        if (!result.ok) {
          toast.add({
            type: 'error',
            title: 'Lưu tiến độ SRS thất bại',
            description: result.error,
          })
          return
        }
        setState((prev) => applyStudyRating(prev, rating, result.data.progress))
      } catch {
        toast.add({
          type: 'error',
          title: 'Không thể kết nối máy chủ',
          description: 'Vui lòng thử đánh giá lại thẻ này.',
        })
      } finally {
        setIsSavingRating(false)
      }
    },
    [currentCard, isSavingRating, state.hadAgainIds, state.isFlipped, updateSrsEnabled],
  )

  const handleOpenQuickEdit = React.useCallback(() => {
    if (currentCard && currentCard.cardKind !== 'quiz_question') {
      setQuickEditCard(currentCard)
    }
  }, [currentCard])

  useFlashcardStudyKeyboard({
    enabled: !isFinished && !isEmptySession && !isSavingRating && quickEditCard === null,
    isFlipped: state.isFlipped,
    hasHint: Boolean(currentCard?.hint && currentCard.hint.trim().length > 0),
    hasChoices: Boolean(currentCard?.choiceOptions && currentCard.choiceOptions.length > 0),
    canQuickEdit: Boolean(currentCard && currentCard.cardKind !== 'quiz_question'),
    onFlip: handleFlip,
    onToggleHint: handleToggleHint,
    onToggleChoices: handleToggleChoices,
    onRate: (rating) => {
      void handleRate(rating)
    },
    onQuickEdit: handleOpenQuickEdit,
  })

  const restartWithCards = (cards: FlashcardStudyCard[], nextShuffle: boolean) => {
    setState(createStudySessionState(cards, { shuffle: nextShuffle }))
  }

  const handleToggleShuffle = () => {
    const nextShuffle = !shuffleEnabled
    setShuffleEnabled(nextShuffle)
    const cardsList = state.initialCardIds
      .map((id) => state.cardsById[id])
      .filter((c): c is FlashcardStudyCard => Boolean(c))
    restartWithCards(cardsList, nextShuffle)
    toast.add({
      type: 'info',
      title: nextShuffle ? 'Đã bật đảo thứ tự thẻ' : 'Đã tắt đảo thứ tự thẻ',
      description: 'Phiên học đã được sắp xếp lại từ đầu.',
    })
  }

  const handleRestartAll = () => {
    const cardsList = state.initialCardIds
      .map((id) => state.cardsById[id])
      .filter((c): c is FlashcardStudyCard => Boolean(c))
    restartWithCards(cardsList, shuffleEnabled)
  }

  const handleRetryAgainOnly = () => {
    const summary = computeStudySummaryStats(state)
    const subset = summary.againCardIds
      .map((id) => state.cardsById[id])
      .filter((c): c is FlashcardStudyCard => Boolean(c))
    if (subset.length === 0) return
    restartWithCards(subset, shuffleEnabled)
  }

  const completedCount = state.completedIds.length
  const totalCount = state.initialCardIds.length
  const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0
  const formattedNextDue = session.nextDueAt ? dueDateFormatter.format(new Date(session.nextDueAt)) : null

  return (
    <div className="bg-background text-foreground flex min-h-screen flex-col">
      <FlashcardStudyHeader
        title={session.title}
        subtitle={session.subtitle}
        backHref={session.backHref}
        backLabel={session.backLabel}
        mode={session.mode}
        isFinished={isFinished || isEmptySession}
        shuffleCards={shuffleEnabled}
        updateSrsEnabled={updateSrsEnabled}
        onToggleShuffle={handleToggleShuffle}
        onToggleUpdateSrs={() => setUpdateSrsEnabled((prev) => !prev)}
        onRestart={handleRestartAll}
      />

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-6 px-4 py-6 sm:px-6 sm:py-10">
        {isEmptySession ? (
          <Empty className="border-border bg-card border p-10">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <CheckCircle2Icon className="text-success" />
              </EmptyMedia>
              <EmptyTitle>
                {session.totalDeckCards === 0
                  ? 'Chưa có thẻ Flashcard nào để học'
                  : 'Bạn đã ôn xong toàn bộ thẻ đến hạn hôm nay!'}
              </EmptyTitle>
              <EmptyDescription>
                {session.totalDeckCards === 0
                  ? 'Hãy thêm thẻ mới hoặc Import JSON từ Gemini trước khi bắt đầu.'
                  : formattedNextDue
                    ? `Lượt ôn theo lịch SRS gần nhất tiếp theo dự kiến vào ${formattedNextDue}. Bạn vẫn có thể ôn tự do toàn bộ bộ thẻ ngay bây giờ.`
                    : 'Không còn thẻ nào đến hạn ôn trong phạm vi này.'}
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent className="flex flex-wrap items-center justify-center gap-2">
              <Button variant="outline" render={<Link href={session.backHref} />} nativeButton={false}>
                <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
                {session.backLabel}
              </Button>
              {(session.freeStudyHref || session.deckId) && session.totalDeckCards > 0 ? (
                <Button
                  render={
                    <Link
                      href={session.freeStudyHref ?? `/flashcards/${session.deckId}/study?mode=free`}
                    />
                  }
                  nativeButton={false}
                >
                  <PlayIcon data-icon="inline-start" aria-hidden="true" />
                  Ôn tự do toàn bộ ({session.totalDeckCards} thẻ)
                </Button>
              ) : null}
            </EmptyContent>
          </Empty>
        ) : isFinished ? (
          <FlashcardStudySummary
            title={session.title}
            stats={computeStudySummaryStats(state)}
            updateSrsEnabled={updateSrsEnabled}
            backHref={session.backHref}
            backLabel={session.backLabel}
            onRetryAgainOnly={handleRetryAgainOnly}
            onRestartAll={handleRestartAll}
          />
        ) : currentCard ? (
          <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-medium tabular-nums">
                  Đã qua {completedCount} / {totalCount} thẻ
                </span>
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="text-xs tabular-nums">
                    Còn lại: {state.queue.length}
                  </Badge>
                  <span className="text-muted-foreground tabular-nums">{progressPercent}%</span>
                </div>
              </div>
              <div
                className="bg-muted h-2 w-full overflow-hidden rounded-full"
                role="progressbar"
                aria-valuenow={progressPercent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Tiến độ phiên học Flashcard"
              >
                <div
                  className="bg-primary h-full rounded-full transition-all duration-200"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>

            <FlashcardFlipCard
              card={currentCard}
              showDeckTitle={session.sourceKind !== 'deck'}
              isFlipped={state.isFlipped}
              hintVisible={state.hintVisible}
              choicesVisible={state.choicesVisible}
              isRequeued={currentHadAgain}
              onFlip={handleFlip}
              onToggleHint={handleToggleHint}
              onToggleChoices={handleToggleChoices}
              onQuickEdit={handleOpenQuickEdit}
            />

            {state.isFlipped ? (
              <FlashcardRatingBar
                intervalLabels={intervalLabels}
                updateSrsEnabled={updateSrsEnabled}
                disabled={isSavingRating}
                onRate={(rating) => {
                  void handleRate(rating)
                }}
              />
            ) : null}
          </div>
        ) : null}
      </main>

      {quickEditCard ? (
        <FlashcardCardFormDialog
          open={true}
          onOpenChange={(open) => {
            if (!open) setQuickEditCard(null)
          }}
          deckId={quickEditCard.deckId}
          mode="edit"
          card={quickEditCard}
          onSaved={(saved) => {
            setState((prev) => patchCardInStudySession(prev, saved))
            router.refresh()
          }}
        />
      ) : null}
    </div>
  )
}
