import { describe, expect, test } from 'bun:test'
import { RENDER_QUEUE, RENDER_SLOTS } from '../constants/index.js'
import { limitExports, withRenderSlot } from '../service/index.js'
import { CODE_PATTERN } from '../constants/index.js'
import {
  ageOn,
  aiNotice,
  documentCode,
  everyRow,
  longDate,
  microtext,
  reportFileName,
  sheetOf,
  wordsOf
} from '../utils/index.js'
import { sha256Hex } from '../../storage/utils/index.js'

describe('reports', () => {
  test('files are named speechomania_<what>_<filters>_<date>.<extension>', () => {
    const day = new Date('2026-11-23T06:00:00Z')
    expect(reportFileName('children', [], 'xlsx', day)).toBe(
      'speechomania_children_2026-11-23.xlsx'
    )
    expect(reportFileName('progress', ['Atharv K.', null], 'pdf', day)).toBe(
      'speechomania_progress_atharv-k_2026-11-23.pdf'
    )
    expect(reportFileName('children', [], 'xlsx', new Date('2026-11-23T20:00:00Z'))).toBe(
      'speechomania_children_2026-11-24.xlsx'
    )
  })

  test('helpers read as plain words and ages', () => {
    expect(wordsOf('not_started')).toBe('Not started')
    expect(ageOn('2020-12-01', new Date(2026, 10, 23))).toBe(5)
    expect(sheetOf('S', [{ label: 'A', value: (row) => row.a }], [{ a: 1 }]).data).toEqual([
      [{ value: 'A', fontWeight: 'bold' }],
      [1]
    ])
  })

  test('report dates are the day where the child lives, India by default', () => {
    const at = new Date('2026-12-06T20:00:00Z')
    expect(longDate(at)).toBe('7 Dec 2026')
    expect(longDate(at, 'America/New_York')).toBe('6 Dec 2026')
  })

  test('every page is read, and an export over the row limit is refused', async () => {
    const pages = { 1: [1, 2], 2: [3] }
    expect(
      await everyRow(async (page) => ({ items: pages[page], total: 3, total_pages: 2 }))
    ).toEqual([1, 2, 3])
    await expect(
      everyRow(async () => ({ items: [], total: 9000, total_pages: 90 }), 5000)
    ).rejects.toMatchObject({ status: 400 })
  })

  test('only a few files render at once; past the queue the server says busy', async () => {
    let live = 0
    let most = 0
    const release = []
    const slow = () =>
      new Promise((resolve) => {
        live += 1
        most = Math.max(most, live)
        release.push(() => {
          live -= 1
          resolve()
        })
      })
    const jobs = Array.from({ length: RENDER_SLOTS + RENDER_QUEUE + 2 }, () =>
      withRenderSlot(slow).then(
        () => 'done',
        (error) => error.status
      )
    )
    await Bun.sleep(10)
    while (release.length) {
      release.shift()()
      await Bun.sleep(1)
    }
    const outcomes = await Promise.all(jobs)
    expect(most).toBe(RENDER_SLOTS)
    expect(outcomes.filter((outcome) => outcome === 503)).toHaveLength(2)
    expect(outcomes.filter((outcome) => outcome === 'done')).toHaveLength(
      RENDER_SLOTS + RENDER_QUEUE
    )
  })

  test('one person gets ten exports a minute', async () => {
    const user = { id: crypto.randomUUID() }
    for (let index = 0; index < 10; index += 1) await limitExports(user)
    await expect(limitExports(user)).rejects.toMatchObject({ status: 429 })
  })
})

describe('templates', () => {
  const report = (extra = {}) => ({
    child: { name: 'Riya' },
    parent: { name: 'Priya' },
    today: '23 Nov 2026',
    watermark: 'Prepared for Priya · 23 Nov 2026',
    stars: 4,
    played: 1,
    total: 2,
    trophies: 1,
    levels: [],
    groups: [],
    assessments: [],
    remarks: [],
    ...extra
  })
  const group = (games) => ({ name: 'Green', colour: '#3f9a5b', games })
  const game = (title) => ({ title, times: '2 times', stars: '3 of 3', bar: 90 })

  test('the EJS template fills values, repeats rows and leaves out empty sections', async () => {
    const { renderTemplate } = await import('../service/index.js')
    const document = renderTemplate(
      'progress-report',
      report({ groups: [group([game('A or an')])] })
    )
    const text = JSON.stringify(document)
    expect(document.info.title).toBe('Riya’s learning report')
    expect(document.watermark.text).toBe('Prepared for Priya · 23 Nov 2026')
    expect(text).toContain('"A or an"')
    expect(text).toContain('"Games"')
    expect(text).not.toContain('Check-ins')
    expect(text).not.toContain('Notes from the mentor')
  })

  test('quotes and brackets in names stay text and cannot change the document', async () => {
    const { renderTemplate } = await import('../service/index.js')
    const name = 'Riya", "pageSize": "A0", "x": [{'
    const document = renderTemplate(
      'progress-report',
      report({
        child: { name },
        remarks: [{ date: '1 Nov 2026', author: '<%= 7*7 %>', body: '}]' }]
      })
    )
    expect(document.pageSize).toBe('A4')
    expect(document.content[2].text).toBe(`${name}’s learning report`)
    expect(JSON.stringify(document)).toContain('<%= 7*7 %>')
  })

  test('a filled report renders to a small PDF quickly without reaching files or the network', async () => {
    const { pdfFile, renderTemplate } = await import('../service/index.js')
    const stamp = { code: 'SPM-ABCD-EFGH', owner: 'Priya' }
    const started = performance.now()
    const pdf = await pdfFile(
      renderTemplate(
        'progress-report',
        report({
          groups: [group(Array.from({ length: 60 }, (_, index) => game(`Game ${index}`)))]
        })
      ),
      stamp
    )
    expect(performance.now() - started).toBeLessThan(1000)
    expect(pdf.length).toBeLessThan(150_000)
    await expect(pdfFile({ content: [{ image: '/etc/passwd' }] }, stamp)).rejects.toThrow()
    await expect(
      pdfFile({ content: [{ image: 'https://example.com/x.png' }] }, stamp)
    ).rejects.toThrow()
  })

  test('issued PDFs are locked against editing and carry no readable code in their bytes', async () => {
    const { pdfFile } = await import('../service/index.js')
    const pdf = await pdfFile({ content: ['Hello'] }, { code: 'SPM-ABCD-EFGH', owner: 'Priya' })
    const raw = pdf.toString('latin1')
    expect(raw).toContain('/Encrypt')
    expect(raw).not.toContain('SPM-ABCD-EFGH')
    const again = await pdfFile({ content: ['Hello'] }, { code: 'SPM-ABCD-EFGH', owner: 'Priya' })
    expect(sha256Hex(again)).not.toBe(sha256Hex(pdf))
  })

  test('lesson pictures load only by plain name from the art folder', async () => {
    const { artImages } = await import('../service/index.js')
    const images = artImages(['cat', 'cat', '../fonts/x', 'no-such-picture', null])
    expect(Object.keys(images)).toEqual(['cat'])
    expect(images.cat).toStartWith('data:image/png;base64,')
  })
})

describe('protection', () => {
  test('document codes are random, unambiguous and match the public pattern', () => {
    const codes = new Set(Array.from({ length: 200 }, () => documentCode()))
    expect(codes.size).toBe(200)
    for (const code of codes) expect(code).toMatch(CODE_PATTERN)
    expect(documentCode(new Uint8Array([0, 1, 2, 3, 31, 32, 63, 255]))).toBe('SPM-ABCD-9A99')
  })

  test('the hidden notice and edge text name the code and where to check it', () => {
    expect(aiNotice('SPM-ABCD-EFGH')).toContain('speechomania.com/verify/SPM-ABCD-EFGH')
    expect(microtext('SPM-ABCD-EFGH', 'Priya')).toStartWith('SPEECHOMANIA SPM-ABCD-EFGH Priya · ')
    expect(microtext('SPM-ABCD-EFGH', 'Priya')).toHaveLength(360)
  })
})
