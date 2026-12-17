import { RiCameraLine } from '@remixicon/react'
import { useRef, useState } from 'react'
import { Avatar } from '@/components/base/avatar/avatar'
import { useToast } from '@/components/shared/toast.jsx'
import { api } from '@/services/api.js'
import { initials } from '@/utils/format'
import { squarePhoto } from '@/utils/photo.js'

export function useChildPhoto(child, onChanged) {
  const notify = useToast()
  const input = useRef(null)
  const [busy, setBusy] = useState(false)

  async function change(run, message) {
    setBusy(true)
    try {
      onChanged(await run())
      notify(message)
    } catch (error) {
      notify(error.message ?? 'The photo could not be saved', { status: 'error' })
    } finally {
      setBusy(false)
    }
  }

  function picked(event) {
    const [file] = event.target.files
    event.target.value = ''
    if (!file) return
    change(
      async () =>
        api(`/children/${child.id}/photo`, {
          method: 'PUT',
          body: { image_base64: await squarePhoto(file) }
        }),
      'Photo saved'
    )
  }

  return {
    busy,
    input,
    picked,
    choose: () => input.current?.click(),
    remove: () =>
      change(() => api(`/children/${child.id}/photo`, { method: 'DELETE' }), 'Photo removed')
  }
}

export function ChildPhoto({ child, photo }) {
  const avatar = (
    <Avatar
      size="lg"
      color="blue"
      src={child.photo_url ?? undefined}
      alt={`${child.display_name}'s photo`}
      initials={initials(child.display_name)}
      className="size-16 text-title-2-semibold"
    />
  )
  if (!photo) return avatar
  return (
    <>
      <input
        ref={photo.input}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        onChange={photo.picked}
        aria-hidden="true"
      />
      <button
        type="button"
        onClick={photo.choose}
        disabled={photo.busy}
        title={child.photo_url ? 'Change photo' : 'Add a photo'}
        aria-label={child.photo_url ? 'Change photo' : 'Add a photo'}
        className="relative shrink-0 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring disabled:opacity-60"
      >
        {avatar}
        <span className="absolute -right-0.5 -bottom-0.5 grid size-6 place-items-center rounded-full border border-border-button-default bg-background-primary-default text-text-secondary">
          <RiCameraLine className="size-3.5" aria-hidden />
        </span>
      </button>
    </>
  )
}
