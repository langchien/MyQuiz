import type { EditableQuestion } from '@/features/editor/public-client'
import { evaluateFillBlankAnswer, evaluateMultipleChoiceAnswer } from '@/lib/question-types'
import type { AnswerRecord, PracticeQuestion } from './schemas'

export function toPracticeQuestion(saved: EditableQuestion): PracticeQuestion {
  return {
    id: saved.id,
    type: saved.type,
    content: saved.content,
    hint: saved.hint,
    explanation: saved.explanation,
    imageUrl: saved.imageUrl,
    explanationImageUrl: saved.explanationImageUrl,
    caseSensitive: saved.caseSensitive,
    position: saved.position,
    options: saved.options.map((opt) => ({ ...opt })),
  }
}

export function getQuickEditToast(
  editContext: 'in_progress' | 'summary',
  patched: PracticeQuestion,
  existingAnswer: AnswerRecord | undefined,
  previousType?: PracticeQuestion['type'],
): { type: 'success' | 'info'; title: string; description: string } {
  if (editContext === 'in_progress' && existingAnswer) {
    if (previousType && previousType !== patched.type) {
      return {
        type: 'info',
        title: 'Đã đổi dạng câu hỏi & mở khóa trả lời',
        description:
          'Dạng câu hỏi đã thay đổi nên câu này được mở khóa để bạn trả lời lại theo định dạng mới.',
      }
    }

    if (patched.type === 'SINGLE_CHOICE' || patched.type === 'TRUE_FALSE') {
      const selectedId = existingAnswer.selectedOptionIds[0]
      const matched = selectedId ? patched.options.find((opt) => opt.id === selectedId) : undefined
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
    } else if (patched.type === 'MULTIPLE_CHOICE') {
      const availableIds = new Set(patched.options.map((opt) => opt.id))
      const allStillExist =
        existingAnswer.selectedOptionIds.length > 0 &&
        existingAnswer.selectedOptionIds.every((id) => availableIds.has(id))
      if (!allStillExist) {
        return {
          type: 'info',
          title: 'Đã lưu chỉnh sửa & mở khóa câu hỏi',
          description:
            'Một phương án bạn từng chọn đã bị xóa nên câu hỏi được mở khóa để bạn chọn lại.',
        }
      }
      const nextCorrect = evaluateMultipleChoiceAnswer(
        existingAnswer.selectedOptionIds,
        patched.options,
      )
      if (nextCorrect !== existingAnswer.isCorrect) {
        return {
          type: 'success',
          title: 'Đã lưu chỉnh sửa & tính lại kết quả',
          description: nextCorrect
            ? 'Trạng thái câu này đã cập nhật thành Đúng theo đáp án mới.'
            : 'Trạng thái câu này đã cập nhật thành Chưa chính xác theo đáp án mới.',
        }
      }
    } else if (patched.type === 'FILL_BLANK') {
      const submitted = existingAnswer.submittedText ?? ''
      const nextEval = evaluateFillBlankAnswer(submitted, patched.options, patched.caseSensitive)
      if (nextEval.isCorrect !== existingAnswer.isCorrect) {
        return {
          type: 'success',
          title: 'Đã lưu chỉnh sửa & tính lại kết quả',
          description: nextEval.isCorrect
            ? 'Câu trả lời bạn đã điền hiện khớp với danh sách đáp án mới (Đúng).'
            : 'Câu trả lời bạn đã điền không còn khớp với danh sách đáp án mới (Chưa chính xác).',
        }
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
