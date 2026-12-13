import { describe, expect, test } from 'bun:test'
import nodemailer from 'nodemailer'
import { TEMPLATES } from '../constants/index.js'
import { renderMail, sendMail } from '../service/index.js'
import { fromAddress, missingFields, smtpOptions } from '../utils/index.js'

const samples = {
  'otp-code': { code: '482913', minutes: 10 },
  invite: { name: 'Rahul', role: 'a mentor', link: 'https://speechomania.com/invite?x=1&y=2' },
  welcome: { name: 'Priya', child_name: "Anvi's", link: 'https://speechomania.com/learn' },
  'deletion-requested': { name: 'Priya' },
  'deletion-declined': { name: 'Priya', reason: 'Your child has an open report this week.' }
}

describe('mail templates', () => {
  test('every template renders a subject, an HTML page and a plain text version', () => {
    for (const name of Object.keys(TEMPLATES)) {
      const mail = renderMail(name, samples[name])
      expect(mail.subject.length).toBeGreaterThan(5)
      expect(mail.html).toStartWith('<!doctype html>')
      expect(mail.html).toContain(mail.subject)
      expect(mail.text).not.toMatch(/<[a-z]/i)
      expect(mail.text).toContain('Speechomania is a product of Autism Synergies.')
    }
  })

  test('data is escaped in HTML and left as written in plain text', () => {
    const mail = renderMail('deletion-declined', { name: '<b>Priya</b>', reason: "It's open" })
    expect(mail.html).toContain('&lt;b&gt;Priya&lt;/b&gt;')
    expect(mail.html).not.toContain('<b>Priya</b>')
    expect(mail.text).toContain("It's open")
  })

  test('the code shows in the email and links keep their query', () => {
    expect(renderMail('otp-code', samples['otp-code']).text).toContain('482913')
    const invite = renderMail('invite', samples.invite)
    expect(invite.text).toContain('https://speechomania.com/invite?x=1&y=2')
    expect(invite.html).toContain('href="https://speechomania.com/invite?x=1&amp;y=2"')
  })

  test('an unknown template or missing data is refused', () => {
    expect(() => renderMail('nope', {})).toThrow('No mail template named nope')
    expect(() => renderMail('invite', { name: 'Rahul' })).toThrow('needs role, link')
    expect(missingFields({ a: '', b: 0 }, ['a', 'b', 'c'])).toEqual(['a', 'c'])
  })
})

describe('sending', () => {
  test('without SMTP settings sending is refused', async () => {
    await expect(
      sendMail({ to: 'x@example.com', template: 'welcome', data: samples.welcome }, null)
    ).rejects.toThrow('Email is not set up on this server')
  })

  test('a transport receives the rendered mail', async () => {
    const transport = nodemailer.createTransport({ jsonTransport: true })
    const sent = await sendMail(
      { to: 'priya@example.com', template: 'otp-code', data: samples['otp-code'] },
      transport
    )
    expect(sent.message_id).toBeString()
  })

  test('SMTP settings come from one URL, with TLS for smtps', () => {
    expect(
      smtpOptions({ SMTP_URL: 'smtps://smtp.gmail.com:465', SMTP_USER: 'a', SMTP_PASSWORD: 'b' })
    ).toEqual({ host: 'smtp.gmail.com', port: 465, secure: true, auth: { user: 'a', pass: 'b' } })
    expect(smtpOptions({ SMTP_URL: 'smtp://localhost' })).toMatchObject({
      port: 587,
      secure: false
    })
    expect(fromAddress({ SMTP_FROM: 'hello@speechomania.com' })).toBe(
      '"Speechomania" <hello@speechomania.com>'
    )
  })
})
