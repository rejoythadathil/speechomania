import { HttpError } from '../../http/exception/index.js'

export const authUnavailable = () =>
  new HttpError(503, 'We could not check your sign-in right now. Try again in a minute.')
