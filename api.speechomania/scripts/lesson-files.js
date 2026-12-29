import { writeCatalogs } from '../src/routes/v1/lessons/service/index.js'

const { written, failed } = await writeCatalogs()
console.log(
  `${written} lesson files written to asset/lessons/${failed ? `, ${failed} failed` : ''}`
)
process.exit(failed ? 1 : 0)
