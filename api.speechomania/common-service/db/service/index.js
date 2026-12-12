import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../../../node_modules/.prisma-client/client.ts'
import { config } from '../../../config/index.js'
import { SERIAL, SERIAL_RETRIES } from '../constants/index.js'
import { isSerialClash } from '../utils/index.js'

export const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: config.DATABASE_URL, max: config.DATABASE_POOL_MAX }),
  log: config.DB_QUERY_EVENTS ? [{ emit: 'event', level: 'query' }] : undefined
})

export async function serial(run, options = SERIAL) {
  for (let tries = 0; ; tries += 1) {
    try {
      return await db.$transaction(run, options)
    } catch (error) {
      if (tries >= SERIAL_RETRIES || !isSerialClash(error)) throw error
      await Bun.sleep(Math.random() * 50 * 2 ** tries)
    }
  }
}
