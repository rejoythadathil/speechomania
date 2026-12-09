import { HttpError, notFound } from '../../../../../common-service/http/exception/index.js'

export const userNotFound = () => notFound('User')

export const emailTaken = () => new HttpError(409, 'Someone already uses this email')

export const emailInBackup = () =>
  new HttpError(409, 'This person was removed and is in Backup. Restore them there instead.')

export const cannotDisableSelf = () => new HttpError(400, 'You cannot disable your own account')

export const cannotRemoveSelf = () => new HttpError(400, 'You cannot remove your own account')

export const noDeletionRequest = () =>
  new HttpError(409, 'This parent has not asked for their account to be deleted')

export const parentHasChildren = () => new HttpError(409, "Remove this parent's children first")
