import { useId } from 'react'
import { Button } from '@/components/base/buttons/button'
import { FormAlert } from '@/components/shared/form-alert.jsx'
import { Modal } from '@/components/shared/modal.jsx'

export function FormModal({
  isOpen,
  onOpenChange,
  title,
  description,
  size,
  submit,
  alert = submit.alert,
  onSubmit,
  submitLabel,
  pendingLabel,
  canSubmit = true,
  extraActions,
  children
}) {
  const id = useId()
  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title={title}
      description={description}
      size={size}
      footer={
        <>
          {extraActions}
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form={id} disabled={submit.pending || !canSubmit}>
            {submit.pending ? pendingLabel : submitLabel}
          </Button>
        </>
      }
    >
      <form
        id={id}
        onSubmit={(event) => {
          event.preventDefault()
          onSubmit()
        }}
        className="flex flex-col gap-4"
        noValidate
      >
        <FormAlert error={alert} />
        {children}
      </form>
    </Modal>
  )
}
