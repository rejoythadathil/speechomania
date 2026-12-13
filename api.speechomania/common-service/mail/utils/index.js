import { FROM_NAME } from '../constants/index.js'

export function smtpOptions({ SMTP_URL, SMTP_USER, SMTP_PASSWORD }) {
  const url = new URL(SMTP_URL)
  const secure = url.protocol === 'smtps:'
  return {
    host: url.hostname,
    port: Number(url.port) || (secure ? 465 : 587),
    secure,
    auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASSWORD } : undefined
  }
}

export const fromAddress = ({ SMTP_FROM, SMTP_USER }) =>
  `"${FROM_NAME}" <${SMTP_FROM || SMTP_USER}>`

export const missingFields = (data, needs) =>
  needs.filter((field) => data?.[field] === undefined || data[field] === null || data[field] === '')
