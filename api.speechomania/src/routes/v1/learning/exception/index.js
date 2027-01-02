import { HttpError, notFound } from '../../../../../common-service/http/exception/index.js'

export const learnerNotFound = () => notFound('Child')

export const lessonNotFound = () => notFound('Lesson')

export const attemptNotFound = () => notFound('Attempt')

export const assessmentNotFound = () => notFound('Assessment')

const FINISHED = [{ field: 'attempt', message: 'finished' }]

export const alreadyDone = () => new HttpError(409, 'This assessment is already done', FINISHED)

export const attemptFinished = () =>
  new HttpError(409, 'This attempt is already finished', FINISHED)

export const tooManyEvents = () => new HttpError(422, 'This attempt has too many events')

export const lessonLocked = () => new HttpError(403, 'Finish the part before this one first')

export const wrongPin = () => new HttpError(400, 'That PIN is not right')

export const pinLocked = () =>
  new HttpError(429, 'Too many wrong PINs. Wait 15 minutes and try again.')

export const completionBusy = () => new HttpError(503, 'Saving is busy. Please try again.')
