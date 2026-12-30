import type { EditableQuestion } from '@/features/editor/public-client'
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
    position: saved.position,
    options: saved.options.map((opt) => ({ ...opt })),
  }
}

export function getQuickEditToast(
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
