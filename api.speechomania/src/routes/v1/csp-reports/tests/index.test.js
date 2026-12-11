import { describe, expect, test } from 'bun:test'
import { app } from '../../../../app.js'
import { cspViolation } from '../utils/index.js'

describe('csp reports', () => {
  test('a report-uri report is trimmed to the directive, the blocked address and the page path', () => {
    expect(
      cspViolation({
        'csp-report': {
          'document-uri': 'https://speechomania.com/children/abc?q=Asha',
          'effective-directive': 'img-src',
          'blocked-uri': 'https://tracker.example/pixel.gif?id=123',
          'source-file': 'https://speechomania.com/assets/index.js',
          'line-number': 12,
          disposition: 'report'
        }
      })
    ).toEqual({
      directive: 'img-src',
      blocked: 'https://tracker.example/pixel.gif',
      page: '/children/abc',
      source: 'https://speechomania.com/assets/index.js',
      line: 12,
      enforced: false
    })
  })

  test('a Reporting API report is read too, and junk is ignored', () => {
    const found = cspViolation([
      {
        type: 'csp-violation',
        body: {
          effectiveDirective: 'media-src',
          blockedURL: 'inline',
          documentURL: 'https://speechomania.com/learn'
        }
      }
    ])
    expect(found).toMatchObject({ directive: 'media-src', blocked: 'inline', page: '/learn' })
    expect(cspViolation(null)).toBeNull()
    expect(cspViolation({ nope: true })).toBeNull()
  })

  test('anyone can send a report without signing in, and gets 204', async () => {
    const response = await app.request('/v1/csp-reports', {
      method: 'POST',
      headers: { 'content-type': 'application/csp-report' },
      body: JSON.stringify({ 'csp-report': { 'effective-directive': 'img-src' } })
    })
    expect(response.status).toBe(204)
    const tooBig = await app.request('/v1/csp-reports', {
      method: 'POST',
      headers: { 'content-type': 'application/csp-report' },
      body: 'x'.repeat(9000)
    })
    expect(tooBig.status).toBe(413)
  })
})
