'use client'

import { BellRingIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { toast } from '@/components/ui/toast'

export function WelcomeToastDemo() {
  const handleShowToast = () => {
    toast.add({
      title: 'Base UI Toast hoạt động ổn định',
      description: 'Thông báo sử dụng @base-ui/react (không dùng sonner).',
      type: 'success',
    })
  }

  return (
    <Button variant="outline" onClick={handleShowToast}>
      <BellRingIcon data-icon="inline-start" />
      Thử thông báo Toast
    </Button>
  )
}
