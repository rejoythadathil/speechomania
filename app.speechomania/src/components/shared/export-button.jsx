import { RiFileExcel2Line } from '@remixicon/react'
import { Button } from '@/components/base/buttons/button'
import { useToast } from '@/components/shared/toast.jsx'
import { useSubmit } from '@/hooks/use-submit.js'
import { download } from '@/services/api.js'

export function ExportButton({
  path,
  query,
  label = 'Export to Excel',
  icon = RiFileExcel2Line,
  size = 'small',
  iconOnly = false
}) {
  const notify = useToast()
  const exporting = useSubmit(async () => {
    try {
      notify(`Downloaded ${await download(path, { query })}`)
    } catch (error) {
      notify(error.message, { status: 'error' })
    }
  })

  return (
    <Button
      variant="secondary"
      size={size}
      leadingIcon={icon}
      iconOnly={iconOnly}
      aria-label={iconOnly ? label : undefined}
      title={iconOnly ? label : undefined}
      onClick={() => exporting.run()}
      disabled={exporting.pending}
    >
      {exporting.pending ? 'Preparing…' : label}
    </Button>
  )
}
