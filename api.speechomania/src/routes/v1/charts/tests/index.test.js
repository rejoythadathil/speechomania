import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { db } from '../../../../../common-service/db/service/index.js'
import { call, makeChild, makeUser, publishFixture } from '../../../../../test/helpers.js'
import { cacheKey, fill, filterOptions, playSeries, remarkStats } from '../utils/index.js'

let admin, mentorA, mentorB, parent, childA, childB, violet, plain

const steps = Array.from({ length: 5 }, (_, index) => ({ text: `Step ${index + 1}` }))

async function lesson(level) {
  const created = await call(admin, 'POST', '/lessons', {
    slug: `chart-${crypto.randomUUID().slice(0, 8)}`,
    title: 'Chart lesson',
    content: level ? { steps, level } : { steps }
  })
  return publishFixture(admin, created.body.id)
}

async function play(child, played) {
  const started = await call(parent, 'POST', `/learning/children/${child.id}/attempts`, {
    lesson_id: played.id
  })
  const done = await call(parent, 'PATCH', `/learning/attempts/${started.body.id}`, {
    events: [],
    steps_completed: 5,
    completed: true
  })
  expect(done.status).toBe(200)
}

const learning = (user, query) =>
  call(user, 'GET', '/dashboard/charts/learning_by_week', null, query)

beforeAll(async () => {
  admin = await makeUser('admin')
  mentorA = await makeUser('mentor')
  mentorB = await makeUser('mentor')
  parent = await makeUser('parent')
  childA = await makeChild(parent, admin, mentorA)
  childB = await makeChild(parent, admin, mentorB)
  violet = await lesson('violet')
  plain = await lesson()
  for (const child of [childA, childB])
    await call(admin, 'PUT', `/children/${child.id}/lessons`, { slugs: [violet.slug, plain.slug] })
  await play(childA, violet)
  await play(childB, plain)
  await play(childB, plain)
})

afterAll(() =>
  db.dashboard_charts.update({
    where: { key: 'learning_by_week' },
    data: { title: 'Learning per week', roles: ['admin'], updated_at: new Date() }
  })
)

describe('chart list', () => {
  test('each role gets its charts with filter options resolved on the server', async () => {
    const forAdmin = await call(admin, 'GET', '/dashboard/charts')
    expect(forAdmin.status).toBe(200)
    const chart = forAdmin.body.items.find((item) => item.key === 'learning_by_week')
    expect(Object.keys(chart.filters)).toEqual(['period', 'level', 'mentor'])
    expect(chart.filters.mentor).toMatchObject({ type: 'person', role: 'mentor' })
    expect(chart.description).toContain('last 12 weeks')
    const forMentor = await call(mentorA, 'GET', '/dashboard/charts')
    expect(forMentor.body.items.map((item) => item.key)).toEqual(['remarks_by_week'])
    expect((await call(parent, 'GET', '/dashboard/charts')).status).toBe(403)
  })
})

describe('learning chart', () => {
  test('finished plays reach the chart, split by mentor and level', async () => {
    const a = await learning(admin, { mentor: mentorA.id })
    expect(a.status).toBe(200)
    expect(a.body.rows).toHaveLength(12)
    expect(a.body.table.rows.at(-1).slice(1)).toEqual([1, 1])
    expect(a.body.headline.value).toBe('1 of 1')
    const b = await learning(admin, { mentor: mentorB.id })
    expect(b.body.table.rows.at(-1).slice(1)).toEqual([1, 2])
    const violetOnly = await learning(admin, { mentor: mentorB.id, level: 'violet' })
    expect(violetOnly.body.table.rows.at(-1).slice(1)).toEqual([0, 0])
    const wide = await learning(admin, { mentor: mentorA.id, period: 26, level: 'violet' })
    expect(wide.body.rows).toHaveLength(26)
    expect(wide.body.description).toContain('last 26 weeks')
    expect(wide.body.rows.at(-1).values).toEqual({ children: 1 })
  })

  test('children who are not active drop out of the count, so it never exceeds the total', async () => {
    await db.children.update({ where: { id: childB.id }, data: { status: 'inactive' } })
    const paused = await learning(admin, { mentor: mentorB.id, period: 4 })
    await db.children.update({ where: { id: childB.id }, data: { status: 'active' } })
    expect(paused.body.headline.value).toBe('0 of 0')
  })

  test('mentors see only their own remarks per week', async () => {
    await call(mentorA, 'POST', `/children/${childA.id}/remarks`, { body: 'Good week' })
    await call(mentorB, 'POST', `/children/${childB.id}/remarks`, { body: 'Good week' })
    await call(mentorB, 'POST', `/children/${childB.id}/remarks`, { body: 'Again' })
    const mine = await call(mentorA, 'GET', '/dashboard/charts/remarks_by_week', null, {
      period: 4
    })
    expect(mine.status).toBe(200)
    expect(mine.body.rows.at(-1).values).toMatchObject({ internal: 1 })
  })

  test('filters outside the config, or the role, are refused', async () => {
    expect((await learning(admin, { period: 7 })).status).toBe(400)
    expect((await learning(admin, { level: 'pink' })).status).toBe(400)
    expect((await learning(admin, { colour: 'red' })).status).toBe(400)
    expect((await learning(mentorA, {})).status).toBe(404)
    expect(
      (
        await call(mentorA, 'GET', '/dashboard/charts/remarks_by_week', null, {
          mentor: mentorB.id
        })
      ).status
    ).toBe(400)
    expect((await call(admin, 'GET', '/dashboard/charts/nothing_here')).status).toBe(404)
  })

  test('a config change shows straight away and a broken config is left out', async () => {
    await db.dashboard_charts.update({
      where: { key: 'learning_by_week' },
      data: { title: 'Games per week', updated_at: new Date() }
    })
    expect((await learning(admin, { mentor: mentorA.id })).body.title).toBe('Games per week')
    await db.dashboard_charts.update({
      where: { key: 'learning_by_week' },
      data: { roles: [], updated_at: new Date() }
    })
    expect((await learning(admin, {})).status).toBe(404)
  })
})

describe('chart helpers', () => {
  const config = {
    key: 'k',
    filters: { period: { options: [4, 12], default: 12 }, level: { default: 'all' } }
  }

  test('templates fill known values and keep unknown ones', () => {
    expect(
      fill('{last.children} of {children} ({nope})', { last: { children: 2 }, children: 5 })
    ).toBe('2 of 5 ({nope})')
    expect(fill(null, {})).toBeNull()
  })

  test('filter options follow the config and the role', () => {
    const options = filterOptions(config, 'admin')
    expect(options.period.options).toEqual([
      { value: 4, label: '4 weeks' },
      { value: 12, label: '12 weeks' }
    ])
    expect(options.level.options[0]).toEqual({ value: 'all', label: 'All levels' })
    expect(options.mentor).toBeUndefined()
  })

  test('series fill empty weeks and stats add up', () => {
    expect(playSeries(['a', 'b'], [{ week: 'b', children: 2, games: 3 }])).toEqual([
      { week: 'a', children: 0, games: 0 },
      { week: 'b', children: 2, games: 3 }
    ])
    expect(remarkStats([{ shared: 3, internal: 1 }])).toEqual({
      shared: 3,
      total: 4,
      shared_percent: 75
    })
  })

  test('the cache key is per mentor, shared by admins, and stable for filter order', () => {
    expect(cacheKey(config, { role: 'mentor', id: 'm1' }, { period: 12, level: 'all' })).toBe(
      'chart:k:m1:level=all&period=12'
    )
    expect(cacheKey(config, { role: 'admin', id: 'a1' }, { level: 'all', period: 12 })).toBe(
      'chart:k:all:level=all&period=12'
    )
  })
})
