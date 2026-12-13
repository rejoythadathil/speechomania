import { readFileSync } from 'node:fs'
import ejs from 'ejs'
import nodemailer from 'nodemailer'
import { config } from '../../../config/index.js'
import { BRAND, TEMPLATES } from '../constants/index.js'
import { mailNotConfigured, missingMailData, unknownMailTemplate } from '../exception/index.js'
import { fromAddress, missingFields, smtpOptions } from '../utils/index.js'

export const mailer = config.SMTP_URL ? nodemailer.createTransport(smtpOptions(config)) : null

const compiled = new Map()

function template(file) {
  if (!compiled.has(file)) {
    const filename = new URL(`../templates/${file}`, import.meta.url).pathname
    compiled.set(file, ejs.compile(readFileSync(filename, 'utf8'), { filename }))
  }
  return compiled.get(file)
}

export function renderMail(name, data) {
  const spec = TEMPLATES[name]
  if (!spec) throw unknownMailTemplate(name)
  const missing = missingFields(data, spec.needs)
  if (missing.length) throw missingMailData(name, missing)
  const subject = spec.subject(data)
  const body = template(`${name}.html.ejs`)({ ...data, brand: BRAND })
  return {
    subject,
    html: template('layout.html.ejs')({ subject, body, brand: BRAND }),
    text: `${template(`${name}.text.ejs`)(data).trim()}\n\n${template('layout.text.ejs')({}).trim()}\n`
  }
}

export async function sendMail({ to, template: name, data }, transport = mailer) {
  if (!transport) throw mailNotConfigured()
  const { subject, html, text } = renderMail(name, data)
  const info = await transport.sendMail({ from: fromAddress(config), to, subject, html, text })
  return { message_id: info.messageId }
}
