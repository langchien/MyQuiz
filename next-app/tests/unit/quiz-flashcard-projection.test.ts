import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  isQuestionFlashcardEligible,
  projectQuestionToFlashcard,
  type ProjectableQuizQuestion,
} from '../../features/flashcards/quiz-projection'
import { applyStudyRating, createStudySessionState, toProgressView } from '../../features/flashcards/srs'

const BASE_ID = '0195d000-0000-7000-8000-000000000001'

function makeQuestion(overrides: Partial<ProjectableQuizQuestion> = {}): ProjectableQuizQuestion {
  return {
    id: BASE_ID,
    type: 'SINGLE_CHOICE',
    content: 'Cách đọc đúng của **出発** là gì?',
    hint: 'Xuất + Phát (có biến âm っ)',
    explanation: 'Từ ghép 出発 đọc là しゅっぱつ.',
    imageUrl: '/api/uploads/0195d000-0000-7000-8000-000000000091.png',
    explanationImageUrl: '/api/uploads/0195d000-0000-7000-8000-000000000092.png',
    caseSensitive: false,
    position: 0,
    options: [
      { id: 'o1', text: 'しゅっぱつ', isCorrect: true, explanation: 'Âm ngắt っ + ぱ.', position: 0 },
      { id: 'o2', text: 'しゅつはつ', isCorrect: false, explanation: 'Không biến âm là sai.', position: 1 },
    ],
    ...overrides,
  }
}

describe('quiz-projection — Hybrid QuizSet to Flashcard projection', () => {
  it('projects SINGLE_CHOICE hiding choices on front while supplying plain choiceOptions for optional reveal', () => {
    const projected = projectQuestionToFlashcard(makeQuestion())
    assert.ok(projected)

    // Front contains ONLY the question stem — options are strictly hidden
    assert.equal(projected.front, 'Cách đọc đúng của **出発** là gì?')
    assert.equal(projected.front.includes('しゅっぱつ'), false)
    assert.equal(projected.front.includes('しゅつはつ'), false)

    // Optional choice reveal list carries plain text without correctness flags
    assert.deepEqual(projected.choiceOptions, ['しゅっぱつ', 'しゅつはつ'])
    assert.equal(projected.shuffleChoiceOptions, true)

    // Back shows correct answer + option explanation + distinct general explanation
    assert.ok(projected.back.includes('**Đáp án đúng:** しゅっぱつ'))
    assert.ok(projected.back.includes('Âm ngắt っ + ぱ.'))
    assert.ok(projected.back.includes('**Giải thích chung:**'))
    assert.ok(projected.back.includes('Từ ghép 出発 đọc là しゅっぱつ.'))
    assert.equal(projected.hint, 'Xuất + Phát (có biến âm っ)')
    assert.equal(projected.frontImageUrl, '/api/uploads/0195d000-0000-7000-8000-000000000091.png')
    assert.equal(projected.backImageUrl, '/api/uploads/0195d000-0000-7000-8000-000000000092.png')
  })

  it('deduplicates identical option explanation and general explanation on SINGLE_CHOICE', () => {
    const projected = projectQuestionToFlashcard(
      makeQuestion({
        explanation: '  Âm ngắt っ + ぱ.  ',
      }),
    )
    assert.ok(projected)
    assert.equal(projected.back.includes('Giải thích chung'), false)
    assert.equal(projected.back.match(/Âm ngắt っ \+ ぱ\./g)?.length, 1)
  })

  it('projects MULTIPLE_CHOICE with all correct options as bullet points and shuffles choices', () => {
    const projected = projectQuestionToFlashcard(
      makeQuestion({
        type: 'MULTIPLE_CHOICE',
        content: 'Chọn các phương thức HTTP idempotent.',
        explanation: 'POST không idempotent.',
        options: [
          { id: 'o1', text: 'GET', isCorrect: true, explanation: 'Chỉ đọc.', position: 0 },
          { id: 'o2', text: 'PUT', isCorrect: true, explanation: 'Ghi đè toàn bộ.', position: 1 },
          { id: 'o3', text: 'POST', isCorrect: false, explanation: 'Tạo mới mỗi lần.', position: 2 },
        ],
      }),
    )
    assert.ok(projected)
    assert.deepEqual(projected.choiceOptions, ['GET', 'PUT', 'POST'])
    assert.equal(projected.shuffleChoiceOptions, true)
    assert.ok(projected.back.includes('**Các đáp án đúng:**'))
    assert.ok(projected.back.includes('- **GET** — Chỉ đọc.'))
    assert.ok(projected.back.includes('- **PUT** — Ghi đè toàn bộ.'))
    assert.equal(projected.back.includes('- **POST**'), false)
    assert.ok(projected.back.includes('POST không idempotent.'))
  })

  it('projects TRUE_FALSE keeping canonical option order without shuffling', () => {
    const projected = projectQuestionToFlashcard(
      makeQuestion({
        type: 'TRUE_FALSE',
        content: '401 và 403 có nghĩa giống nhau.',
        explanation: null,
        options: [
          { id: 'o1', text: 'Đúng', isCorrect: false, explanation: null, position: 0 },
          { id: 'o2', text: 'Sai', isCorrect: true, explanation: '401 AuthN, 403 AuthZ.', position: 1 },
        ],
      }),
    )
    assert.ok(projected)
    assert.deepEqual(projected.choiceOptions, ['Đúng', 'Sai'])
    assert.equal(projected.shuffleChoiceOptions, false)
    assert.ok(projected.back.includes('**Đáp án đúng:** Sai'))
    assert.ok(projected.back.includes('401 AuthN, 403 AuthZ.'))
  })

  it('projects FILL_BLANK with empty choiceOptions (never leaks accepted answers) and supports caseSensitive note', () => {
    const singleBlank = projectQuestionToFlashcard(
      makeQuestion({
        type: 'FILL_BLANK',
        content: 'Header chỉ URI tài nguyên mới là ____.',
        caseSensitive: true,
        explanation: 'Dùng cùng mã 201 Created.',
        options: [{ id: 'o1', text: 'Location', isCorrect: true, explanation: null, position: 0 }],
      }),
    )
    assert.ok(singleBlank)
    assert.deepEqual(singleBlank.choiceOptions, [])
    assert.equal(singleBlank.shuffleChoiceOptions, false)
    assert.ok(singleBlank.back.includes('**Đáp án:** Location'))
    assert.ok(singleBlank.back.includes('Phân biệt chữ HOA / thường'))
    assert.ok(singleBlank.back.includes('Dùng cùng mã 201 Created.'))

    const multiBlank = projectQuestionToFlashcard(
      makeQuestion({
        type: 'FILL_BLANK',
        content: 'Nhập từ khóa đồng nghĩa: ____.',
        caseSensitive: false,
        explanation: null,
        options: [
          { id: 'o1', text: 'TCP', isCorrect: true, explanation: null, position: 0 },
          { id: 'o2', text: 'Transmission Control Protocol', isCorrect: true, explanation: null, position: 1 },
        ],
      }),
    )
    assert.ok(multiBlank)
    assert.deepEqual(multiBlank.choiceOptions, [])
    assert.ok(multiBlank.back.includes('**Các đáp án chấp nhận:**'))
    assert.ok(multiBlank.back.includes('- TCP'))
    assert.ok(multiBlank.back.includes('- Transmission Control Protocol'))
  })

  it('rejects ineligible questions (blank content or 0 correct options)', () => {
    assert.equal(isQuestionFlashcardEligible(makeQuestion({ content: '   ' })), false)
    assert.equal(
      projectQuestionToFlashcard(
        makeQuestion({
          options: [{ id: 'o1', text: 'A', isCorrect: false, explanation: null, position: 0 }],
        }),
      ),
      null,
    )
  })

  it('shuffles choiceOptions deterministically in study session and resets choicesVisible after rating', () => {
    const projected = projectQuestionToFlashcard(
      makeQuestion({
        options: [
          { id: 'o1', text: 'Opt 1', isCorrect: true, explanation: null, position: 0 },
          { id: 'o2', text: 'Opt 2', isCorrect: false, explanation: null, position: 1 },
          { id: 'o3', text: 'Opt 3', isCorrect: false, explanation: null, position: 2 },
        ],
      }),
    )!

    let session = createStudySessionState(
      [
        {
          id: BASE_ID,
          cardKind: 'quiz_question',
          deckId: '0195d000-0000-7000-8000-000000000010',
          deckTitle: 'Quiz Deck',
          front: projected.front,
          back: projected.back,
          hint: projected.hint,
          frontImageUrl: null,
          backImageUrl: null,
          choiceOptions: projected.choiceOptions,
          shuffleChoiceOptions: projected.shuffleChoiceOptions,
          position: 0,
          progress: toProgressView(null),
        },
      ],
      { shuffle: false, rng: () => 0 },
    )

    assert.equal(session.choicesVisible, false)
    // With rng() = 0, Fisher-Yates rotates ['Opt 1', 'Opt 2', 'Opt 3'] -> ['Opt 2', 'Opt 3', 'Opt 1']
    assert.deepEqual(session.cardsById[BASE_ID]?.choiceOptions, ['Opt 2', 'Opt 3', 'Opt 1'])

    session = { ...session, choicesVisible: true, isFlipped: true }
    session = applyStudyRating(session, 'GOOD')
    assert.equal(session.choicesVisible, false)
    assert.equal(session.isFlipped, false)
  })
})
