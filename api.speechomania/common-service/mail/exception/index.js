import { HttpError } from '../../http/exception/index.js'

export const mailNotConfigured = () => new HttpError(503, 'Email is not set up on this server')

export const unknownMailTemplate = (name) => new Error(`No mail template named ${name}`)

export const missingMailData = (name, fields) =>
  new Error(`Mail template ${name} needs ${fields.join(', ')}`)
