'use client'

import { ImageUploadField, type ImageUploadFieldProps } from '@/components/image-upload-field'

export type QuestionImageFieldProps = Omit<ImageUploadFieldProps, 'saveHintText'>

export function QuestionImageField(props: QuestionImageFieldProps) {
  return <ImageUploadField {...props} saveHintText="Bấm Lưu để gắn vào câu hỏi." />
}
