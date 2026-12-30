'use client'

import { useRouter } from 'next/navigation'
import { useCallback, useMemo, useReducer, useState } from 'react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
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
import type { AnswerRecord, PracticeQuizData, QuizSessionSummary } from '../schemas'
import { useAttemptHistorySaver } from '../use-attempt-history-saver'
import { useQuizKeyboard } from '../use-quiz-keyboard'
import { useQuizPreferences } from '../use-quiz-preferences'
import { QuizFocusHeader } from './quiz-focus-header'
import { QuizProgressBar } from './quiz-progress-bar'
import { QuizQuestionCard } from './quiz-question-card'
import { QuizSetupView } from './quiz-setup-view'
import { QuizSummaryView } from './quiz-summary-view'

export interface QuizPracticeWorkspaceProps {
  data: PracticeQuizData
  onSessionCompleted?: (payload: { summary: QuizSessionSummary; answers: AnswerRecord[] }) => void
}

type PendingAction =
  | null
  | { kind: 'exit' }
  | { kind: 'restart'; nextShuffle: boolean }
  | { kind: 'restart-full' }
  | { kind: 'toggle-shuffle'; nextShuffle: boolean }
  | { kind: 'setup' }

function getConfirmDialogCopy(action: PendingAction, answered: number, total: number) {
  const progress = `${answered}/${total} câu`
  switch (action?.kind) {
    case 'exit':
      return {
        title: 'Thoát phiên làm bài?',
        description: `Bạn đã trả lời ${progress}. Nếu rời đi lúc này, tiến độ của phiên làm bài tạm thời sẽ không được lưu.`,
        confirmLabel: 'Thoát về bộ đề',
      }
    case 'setup':
      return {
        title: 'Về màn hình thiết lập?',
        description: `Bạn đã trả lời ${progress}. Quay lại màn hình thiết lập sẽ hủy tiến độ phiên làm bài hiện tại.`,
        confirmLabel: 'Về màn hình thiết lập',
      }
    case 'restart-full':
      return {
        title: 'Làm lại toàn bộ bộ đề?',
        description: `Bạn đã trả lời ${progress}. Chuyển sang làm lại toàn bộ bộ đề sẽ xóa tiến độ phiên rút gọn hiện tại.`,
        confirmLabel: 'Làm lại toàn bộ',
      }
    case 'toggle-shuffle':
      return {
        title: action.nextShuffle
          ? 'Bật đảo thứ tự câu hỏi và bắt đầu lại?'
          : 'Tắt đảo thứ tự câu hỏi và bắt đầu lại?',
        description: `Bạn đã trả lời ${progress}. Đổi chế độ đảo thứ tự câu hỏi sẽ hủy tiến độ hiện tại để tạo phiên mới.`,
        confirmLabel: action.nextShuffle ? 'Bật & làm lại' : 'Tắt & làm lại',
      }
    default:
      return {
        title: 'Bắt đầu lại phiên làm bài?',
        description: `Bạn đã trả lời ${progress}. Bắt đầu lại sẽ xóa tiến độ hiện tại và trộn lại phương án cho phiên mới.`,
        confirmLabel: 'Bắt đầu lại',
      }
  }
}

export function QuizPracticeWorkspace({ data, onSessionCompleted }: QuizPracticeWorkspaceProps) {
  const router = useRouter()
  const { shuffleQuestions, setShuffleQuestions } = useQuizPreferences()
  const [state, dispatch] = useReducer(
    quizSessionReducer,
    { shuffleQuestions: false },
    createInitialQuizSessionState,
  )
  const [pendingAction, setPendingAction] = useState<PendingAction>(null)
  const [menuOpen, setMenuOpen] = useState(false)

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
        data.questions,
      ),
      wrongAndHintRetry: getRetryQuestions(
        state.questions,
        state.answersByQuestionId,
        'wrong_and_hint',
        data.questions,
      ),
      reviewItems: buildSummaryReviewItems(state.questions, state.answersByQuestionId),
    }
  }, [state.phase, state.questions, state.answersByQuestionId, data.questions])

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
        state.activeSourceQuestions.length > 0 ? state.activeSourceQuestions : data.questions,
      shuffleQuestions: nextShuffle,
      mode: state.mode,
    })
  }

  const restartFullNow = () => {
    setMenuOpen(false)
    dispatch({
      type: 'RESTART_SESSION',
      sourceQuestions: data.questions,
      shuffleQuestions: state.config.shuffleQuestions,
      mode: 'full',
    })
  }

  const startRetryNow = (
    retryMode: 'wrong_only' | 'wrong_and_hint',
    sourceQuestions: typeof completedData.wrongRetry,
  ) => {
    if (sourceQuestions.length === 0) return
    setMenuOpen(false)
    dispatch({
      type: 'RESTART_SESSION',
      sourceQuestions,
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

  useQuizKeyboard({
    enabled: state.phase === 'in_progress' && pendingAction === null && !menuOpen,
    optionCount: currentQuestion?.options.length ?? 0,
    canSelectOption: Boolean(currentQuestion && !currentAnswer),
    hasHint: Boolean(currentQuestion && hasQuestionHint(currentQuestion)),
    canGoNext: Boolean(currentAnswer),
    canGoPrev: state.currentIndex > 0,
    onSelectOptionIndex: handleSelectOptionIndex,
    onToggleHint: handleToggleHint,
    onGoNext: handleGoNext,
    onGoPrev: handleGoPrev,
  })

  const dialogCopy = getConfirmDialogCopy(
    pendingAction,
    summary.answeredCount,
    summary.totalQuestions,
  )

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
              data={data}
              shuffleQuestions={shuffleQuestions}
              onShuffleQuestionsChange={setShuffleQuestions}
              onStart={() =>
                dispatch({
                  type: 'START_SESSION',
                  sourceQuestions: data.questions,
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
            totalSetQuestionCount={data.questions.length}
            backHref={data.backHref}
            saveStatus={saveStatus}
            saveError={saveError}
            onRetrySave={retrySave}
            onRetryWrong={() => startRetryNow('wrong_only', completedData.wrongRetry)}
            onRetryWrongAndHint={() =>
              startRetryNow('wrong_and_hint', completedData.wrongAndHintRetry)
            }
            onRestartFull={restartFullNow}
          />
        ) : null}
      </main>

      <AlertDialog
        open={pendingAction !== null}
        onOpenChange={(open) => {
          if (!open) {
            setPendingAction(null)
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{dialogCopy.title}</AlertDialogTitle>
            <AlertDialogDescription>{dialogCopy.description}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Tiếp tục làm bài</AlertDialogCancel>
            <AlertDialogAction
              variant={pendingAction?.kind === 'exit' ? 'destructive' : 'default'}
              onClick={handleConfirmPendingAction}
            >
              {dialogCopy.confirmLabel}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
