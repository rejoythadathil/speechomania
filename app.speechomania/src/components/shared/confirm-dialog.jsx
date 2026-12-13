import { useState } from 'react'
import { Button } from '@/components/base/buttons/button'
import { useSubmit } from '@/hooks/use-submit.js'
import { FormAlert } from './form-alert.jsx'
import { Modal } from './modal.jsx'

export function ConfirmDialog({
  isOpen,
  onOpenChange,
  title,
  message,
  confirmLabel,
  onConfirm,
  tone = 'danger'
}) {
  const confirm = useSubmit(async () => {
    await onConfirm()
    onOpenChange(false)
  })
  const { pending } = confirm
  const [wasOpen, setWasOpen] = useState(isOpen)

  if (isOpen !== wasOpen) {
    setWasOpen(isOpen)
    if (isOpen) confirm.setError(null)
  }

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={(open) => !pending && onOpenChange(open)}
      title={title}
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={pending}>
            Cancel
          </Button>
          <Button
            variant={tone === 'danger' ? 'danger' : 'primary'}
            onClick={() => confirm.run()}
            disabled={pending}
          >
            {pending ? 'Working…' : confirmLabel}
          </Button>
        </>
      }
    >
      <p className="text-body-regular text-text-secondary">{message}</p>
      <FormAlert error={confirm.error} />
    </Modal>
  )
}
