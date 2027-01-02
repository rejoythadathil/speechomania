import { describe, expect, test } from 'bun:test'
import { fromPostgres } from '../exception/index.js'
import { makeUser } from '../../../test/helpers.js'
import { db, serial } from '../service/index.js'
import { isSerialClash, pgCode } from '../utils/index.js'

describe('db', () => {
  test('connects and round-trips jsonb', async () => {
    const value = { steps: [{ text: 'can’t' }], n: 2 }
    const { id } = await db.audit_logs.create({
      data: {
        action: 'test.json',
        entity_type: 'test',
        entity_id: crypto.randomUUID(),
        diff: value
      },
      select: { id: true }
    })
    const row = await db.audit_logs.findUnique({ where: { id }, select: { diff: true } })
    expect(row.diff).toEqual(value)
  })

  test('maps known Postgres errors to HTTP errors', async () => {
    const wrap = (code) => ({ meta: { driverAdapterError: { cause: { originalCode: code } } } })
    expect(fromPostgres(wrap('23505'))).toMatchObject({ status: 409 })
    expect(fromPostgres(wrap('42501'))).toMatchObject({ status: 403 })
    expect(fromPostgres({ code: 'P2034' })).toMatchObject({ status: 409 })
    const missing = await db.users
      .update({ where: { id: crypto.randomUUID() }, data: { full_name: 'Nobody' } })
      .catch((caught) => caught)
    expect(fromPostgres(missing)).toMatchObject({ status: 404 })
    expect(fromPostgres(wrap('99999'))).toBeNull()
    const error = await db.users
      .findUnique({ where: { id: 'not-a-uuid' } })
      .catch((caught) => caught)
    expect(fromPostgres(error)).toMatchObject({ status: 400 })
  })

  test('serializable writes that clash are retried instead of failing', async () => {
    const { id } = await makeUser('mentor')
    const bump = () =>
      serial(async (tx) => {
        const row = await tx.users.findUnique({ where: { id }, select: { metadata: true } })
        await Bun.sleep(50)
        await tx.users.update({
          where: { id },
          data: { metadata: { n: (row.metadata.n ?? 0) + 1 } }
        })
      })
    await Promise.all([bump(), bump(), bump()])
    const row = await db.users.findUnique({ where: { id }, select: { metadata: true } })
    expect(row.metadata.n).toBe(3)
  })
})

describe('postgres error codes', () => {
  test('direct adapter conflicts retry the whole transaction and map to 409', async () => {
    const conflict = Object.assign(new Error('TransactionWriteConflict'), {
      name: 'DriverAdapterError',
      cause: { originalCode: '40001' }
    })
    expect(fromPostgres(conflict)).toMatchObject({ status: 409 })
    let runs = 0
    await serial(async (tx) => {
      runs += 1
      await tx.users.count()
      if (runs === 1) throw conflict
    })
    expect(runs).toBe(2)
    expect(isSerialClash({ cause: { originalCode: '23505' } })).toBe(false)
  })

  test('the driver code wins, and Prisma codes map to the ones we handle', () => {
    expect(pgCode({ meta: { driverAdapterError: { cause: { originalCode: '23505' } } } })).toBe(
      '23505'
    )
    expect(pgCode({ code: 'P2034' })).toBe('40001')
    expect(pgCode({ code: 'P2025' })).toBe('P2025')
    expect(pgCode({ code: 'P2002' })).toBeUndefined()
    expect(pgCode(null)).toBeUndefined()
    expect(isSerialClash({ code: 'P2034' })).toBe(true)
    expect(isSerialClash(new Error('x'))).toBe(false)
  })
})
