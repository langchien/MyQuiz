'use client'

import { useRouter } from 'next/navigation'
import { useCallback, useMemo, useReducer, useState } from 'react'
import { toast } from '@/components/ui/toast'
import { type EditableQuestion, QuickEditQuestionSheet } from '@/features/editor/public-client'
import {
  buildSummaryReviewItems,
  computeSessionSummary,
  createInitialQuizSessionState,
  getHighestReachableIndex,
  getRetryQuestions,
  hasQuestionHint,
  quizSessionReducer,
  resolveQuestionFeedback,
} from '../engine'
import type {
  AnswerRecord,
  PracticeQuestion,
  PracticeQuizData,
  QuizSessionSummary,
} from '../schemas'
import { useAttemptHistorySaver } from '../use-attempt-history-saver'
import { useQuizKeyboard } from '../use-quiz-keyboard'
import { useQuizPreferences } from '../use-quiz-preferences'
import { QuizFocusHeader } from './quiz-focus-header'
import { QuizProgressBar } from './quiz-progress-bar'
import { QuizQuestionCard } from './quiz-question-card'
import { type PendingAction, QuizSessionConfirmDialog } from './quiz-session-confirm-dialog'
import { QuizSetupView } from './quiz-setup-view'
import { QuizSummaryView } from './quiz-summary-view'

export interface QuizPracticeWorkspaceProps {
  data: PracticeQuizData
  onSessionCompleted?: (payload: { summary: QuizSessionSummary; answers: AnswerRecord[] }) => void
}

type EditingTarget = {
  question: PracticeQuestion
  context: 'in_progress' | 'summary'
} | null

function toPracticeQuestion(saved: EditableQuestion): PracticeQuestion {
  return {
    id: saved.id,
    type: saved.type,
    content: saved.content,
    hint: saved.hint,
    explanation: saved.explanation,
    imageUrl: saved.imageUrl,
    explanationImageUrl: saved.explanationImageUrl,
    position: saved.position,
    options: saved.options.map((opt) => ({ ...opt })),
  }
}

function getQuickEditToast(
  editContext: 'in_progress' | 'summary',
  patched: PracticeQuestion,
  existingAnswer: AnswerRecord | undefined,
): { type: 'success' | 'info'; title: string; description: string } {
  if (editContext === 'in_progress' && existingAnswer) {
    const matched = patched.options.find((opt) => opt.id === existingAnswer.selectedOptionId)
    if (!matched) {
      return {
        type: 'info',
        title: 'Đã lưu chỉnh sửa & mở khóa câu hỏi',
        description:
          'Phương án bạn vừa chọn đã bị xóa nên câu hỏi được mở khóa để bạn chọn lại đáp án.',
      }
    }
    if (matched.isCorrect !== existingAnswer.isCorrect) {
      return {
        type: 'success',
        title: 'Đã lưu chỉnh sửa & tính lại kết quả',
        description: matched.isCorrect
          ? 'Trạng thái câu này đã cập nhật thành Đúng theo đáp án mới.'
          : 'Trạng thái câu này đã cập nhật thành Chưa chính xác theo đáp án mới.',
      }
    }
  }
  if (editContext === 'summary') {
    return {
      type: 'success',
      title: 'Đã cập nhật câu hỏi',
      description:
        'Đề gốc, danh sách xem lại và nguồn làm lại đã được cập nhật. Điểm lịch sử đã lưu vẫn giữ nguyên.',
    }
  }
  return {
    type: 'success',
    title: 'Đã lưu chỉnh sửa câu hỏi',
    description: 'Nội dung mới đã được cập nhật ngay trong phiên luyện tập.',
  }
}

export function QuizPracticeWorkspace({ data, onSessionCompleted }: QuizPracticeWorkspaceProps) {
  const router = useRouter()
  const { shuffleQuestions, setShuffleQuestions } = useQuizPreferences()
  const [sourceQuestions, setSourceQuestions] = useState<PracticeQuestion[]>(() => data.questions)
  const [state, dispatch] = useReducer(
    quizSessionReducer,
    { shuffleQuestions: false },
    createInitialQuizSessionState,
  )
  const [pendingAction, setPendingAction] = useState<PendingAction>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [editingTarget, setEditingTarget] = useState<EditingTarget>(null)

  const setupData = useMemo(
    () => ({ ...data, questions: sourceQuestions }),
    [data, sourceQuestions],
  )

  const summary = useMemo(
    () => computeSessionSummary(state.questions, state.answersByQuestionId),
    [state.questions, state.answersByQuestionId],
  )
  const highestReachableIndex = useMemo(
    () => getHighestReachableIndex(state.questions, state.answersByQuestionId),
    [state.questions, state.answersByQuestionId],
  )
  const currentQuestion = state.questions[state.currentIndex]
  const currentAnswer = currentQuestion ? state.answersByQuestionId[currentQuestion.id] : undefined
  const currentFeedback = useMemo(
    () =>
      currentQuestion && currentAnswer
        ? resolveQuestionFeedback(currentQuestion, currentAnswer)
        : null,
    [currentQuestion, currentAnswer],
  )
  const completedData = useMemo(() => {
    if (state.phase !== 'completed') {
      return { wrongRetry: [], wrongAndHintRetry: [], reviewItems: [] }
    }
    return {
      wrongRetry: getRetryQuestions(
        state.questions,
        state.answersByQuestionId,
        'wrong_only',
        sourceQuestions,
      ),
      wrongAndHintRetry: getRetryQuestions(
        state.questions,
        state.answersByQuestionId,
        'wrong_and_hint',
        sourceQuestions,
      ),
      reviewItems: buildSummaryReviewItems(state.questions, state.answersByQuestionId),
    }
  }, [state.phase, state.questions, state.answersByQuestionId, sourceQuestions])

  const { saveStatus, saveError, retrySave } = useAttemptHistorySaver({
    phase: state.phase,
    attemptId: state.attemptId,
    quizSetId: data.quizSetId,
    sourceType: data.sourceType,
    sourceTitle: data.title,
    questions: state.questions,
    answersByQuestionId: state.answersByQuestionId,
    summary,
    onSessionCompleted,
  })

  const hasUnfinishedProgress = state.phase === 'in_progress' && summary.answeredCount > 0

  const restartActiveNow = (nextShuffle: boolean) => {
    setMenuOpen(false)
    setShuffleQuestions(nextShuffle)
    dispatch({
      type: 'RESTART_SESSION',
      sourceQuestions:
        state.activeSourceQuestions.length > 0 ? state.activeSourceQuestions : sourceQuestions,
      shuffleQuestions: nextShuffle,
      mode: state.mode,
    })
  }

  const restartFullNow = () => {
    setMenuOpen(false)
    dispatch({
      type: 'RESTART_SESSION',
      sourceQuestions,
      shuffleQuestions: state.config.shuffleQuestions,
      mode: 'full',
    })
  }

  const startRetryNow = (
    retryMode: 'wrong_only' | 'wrong_and_hint',
    retrySourceQuestions: typeof completedData.wrongRetry,
  ) => {
    if (retrySourceQuestions.length === 0) return
    setMenuOpen(false)
    dispatch({
      type: 'RESTART_SESSION',
      sourceQuestions: retrySourceQuestions,
      shuffleQuestions: state.config.shuffleQuestions,
      mode: retryMode,
    })
  }

  const runOrConfirm = (action: Exclude<PendingAction, null>, immediate: () => void) => {
    setMenuOpen(false)
    if (hasUnfinishedProgress) {
      setPendingAction(action)
      return
    }
    immediate()
  }

  const handleConfirmPendingAction = () => {
    if (!pendingAction) return
    const action = pendingAction
    setPendingAction(null)
    if (action.kind === 'exit') router.push(data.backHref)
    else if (action.kind === 'restart-full') restartFullNow()
    else if (action.kind === 'restart' || action.kind === 'toggle-shuffle')
      restartActiveNow(action.nextShuffle)
    else dispatch({ type: 'RETURN_TO_SETUP', shuffleQuestions: state.config.shuffleQuestions })
  }

  const handleSelectOptionIndex = useCallback(
    (index: number) => {
      const option = currentQuestion?.options[index]
      if (option) dispatch({ type: 'SELECT_OPTION', optionId: option.id })
    },
    [currentQuestion],
  )
  const handleToggleHint = useCallback(() => dispatch({ type: 'TOGGLE_HINT' }), [])
  const handleGoNext = useCallback(() => dispatch({ type: 'GO_NEXT' }), [])
  const handleGoPrev = useCallback(() => dispatch({ type: 'GO_PREV' }), [])
  const handleOpenCurrentQuickEdit = useCallback(() => {
    if (currentQuestion) setEditingTarget({ question: currentQuestion, context: 'in_progress' })
  }, [currentQuestion])

  const handleQuickEditSaved = (saved: EditableQuestion) => {
    const patched = toPracticeQuestion(saved)
    const editContext =
      editingTarget?.context ?? (state.phase === 'completed' ? 'summary' : 'in_progress')
    const existingAnswer = state.answersByQuestionId[patched.id]

    setSourceQuestions((prev) => prev.map((q) => (q.id === patched.id ? patched : q)))
    dispatch({
      type: 'PATCH_QUESTION',
      question: patched,
      regradeAnswered: editContext === 'in_progress',
    })
    toast.add(getQuickEditToast(editContext, patched, existingAnswer))
  }

  useQuizKeyboard({
    enabled:
      state.phase === 'in_progress' &&
      pendingAction === null &&
      !menuOpen &&
      editingTarget === null,
    optionCount: currentQuestion?.options.length ?? 0,
    canSelectOption: Boolean(currentQuestion && !currentAnswer),
    hasHint: Boolean(currentQuestion && hasQuestionHint(currentQuestion)),
    canGoNext: Boolean(currentAnswer),
    canGoPrev: state.currentIndex > 0,
    onSelectOptionIndex: handleSelectOptionIndex,
    onToggleHint: handleToggleHint,
    onGoNext: handleGoNext,
    onGoPrev: handleGoPrev,
    onQuickEdit: handleOpenCurrentQuickEdit,
  })

  return (
    <div className="bg-background flex min-h-svh flex-col">
      <QuizFocusHeader
        title={data.title}
        folderName={data.folderName}
        backHref={data.backHref}
        phase={state.phase}
        sessionMode={state.mode}
        shuffleQuestions={state.config.shuffleQuestions}
        onMenuOpenChange={setMenuOpen}
        onRequestExit={() => runOrConfirm({ kind: 'exit' }, () => router.push(data.backHref))}
        onRequestToggleShuffle={() => {
          const nextShuffle = !state.config.shuffleQuestions
          runOrConfirm({ kind: 'toggle-shuffle', nextShuffle }, () => restartActiveNow(nextShuffle))
        }}
        onRequestRestart={() =>
          runOrConfirm({ kind: 'restart', nextShuffle: state.config.shuffleQuestions }, () =>
            restartActiveNow(state.config.shuffleQuestions),
          )
        }
        onRequestRestartFull={() => runOrConfirm({ kind: 'restart-full' }, restartFullNow)}
        onRequestReturnToSetup={() =>
          runOrConfirm({ kind: 'setup' }, () =>
            dispatch({ type: 'RETURN_TO_SETUP', shuffleQuestions: state.config.shuffleQuestions }),
          )
        }
      />

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
        {state.phase === 'setup' ? (
          <div className="flex flex-1 items-center">
            <QuizSetupView
              data={setupData}
              shuffleQuestions={shuffleQuestions}
              onShuffleQuestionsChange={setShuffleQuestions}
              onStart={() =>
                dispatch({
                  type: 'START_SESSION',
                  sourceQuestions,
                  shuffleQuestions,
                })
              }
            />
          </div>
        ) : null}

        {state.phase === 'in_progress' && currentQuestion ? (
          <>
            <QuizProgressBar
              questions={state.questions}
              currentIndex={state.currentIndex}
              highestReachableIndex={highestReachableIndex}
              answersByQuestionId={state.answersByQuestionId}
              onSelectQuestion={(index) => dispatch({ type: 'JUMP_TO_QUESTION', index })}
              onJumpToActive={() => dispatch({ type: 'JUMP_TO_ACTIVE_QUESTION' })}
            />
            <QuizQuestionCard
              question={currentQuestion}
              questionNumber={state.currentIndex + 1}
              answer={currentAnswer}
              feedback={currentFeedback}
              isHintOpen={state.activeHintOpen}
              isHintRecorded={state.revealedHintIds.includes(currentQuestion.id)}
              isLastQuestion={state.currentIndex === state.questions.length - 1}
              canGoPrev={state.currentIndex > 0}
              onToggleHint={handleToggleHint}
              onSelectOption={(optionId) => dispatch({ type: 'SELECT_OPTION', optionId })}
              onPrev={handleGoPrev}
              onNext={handleGoNext}
              onQuickEdit={handleOpenCurrentQuickEdit}
            />
          </>
        ) : null}

        {state.phase === 'completed' ? (
          <QuizSummaryView
            title={data.title}
            mode={state.mode}
            summary={summary}
            reviewItems={completedData.reviewItems}
            wrongRetryCount={completedData.wrongRetry.length}
            wrongAndHintRetryCount={completedData.wrongAndHintRetry.length}
            totalSetQuestionCount={sourceQuestions.length}
            backHref={data.backHref}
            saveStatus={saveStatus}
            saveError={saveError}
            onRetrySave={retrySave}
            onRetryWrong={() => startRetryNow('wrong_only', completedData.wrongRetry)}
            onRetryWrongAndHint={() =>
              startRetryNow('wrong_and_hint', completedData.wrongAndHintRetry)
            }
            onRestartFull={restartFullNow}
            onEditQuestion={(question) => setEditingTarget({ question, context: 'summary' })}
          />
        ) : null}
      </main>

      <QuickEditQuestionSheet
        open={editingTarget !== null}
        onOpenChange={(open) => {
          if (!open) setEditingTarget(null)
        }}
        question={editingTarget?.question ?? null}
        context={editingTarget?.context ?? 'in_progress'}
        isCurrentQuestionAnswered={Boolean(
          editingTarget?.context === 'in_progress' &&
          state.answersByQuestionId[editingTarget.question.id],
        )}
        suppressSuccessToast
        onSaved={handleQuickEditSaved}
      />

      <QuizSessionConfirmDialog
        pendingAction={pendingAction}
        answeredCount={summary.answeredCount}
        totalQuestions={summary.totalQuestions}
        onCancel={() => setPendingAction(null)}
        onConfirm={handleConfirmPendingAction}
      />
    </div>
  )
}
