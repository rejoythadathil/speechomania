import { useState } from 'react'
import { fieldErrors } from '@/services/api.js'
import { alertError } from '@/utils/form.js'

export function useSubmit(action) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState(null)

  async function run(...args) {
    setPending(true)
    setError(null)
    try {
      return await action(...args)
    } catch (caught) {
      setError(caught)
      return undefined
    } finally {
      setPending(false)
    }
  }

  const errors = fieldErrors(error)
  return { run, pending, error, setError, errors, alert: alertError(error, errors) }
}
