import { app } from '../src/app.js'

const seen = new Set()
const rows = app.routes
  .filter((route) => route.method !== 'ALL')
  .map((route) => `${route.method.padEnd(7)} ${route.path}`)
  .filter((row) => !seen.has(row) && seen.add(row))
  .sort((a, b) => a.slice(8).localeCompare(b.slice(8)) || a.localeCompare(b))

console.log(rows.join('\n'))
console.log(`\n${rows.length} endpoints`)
process.exit(0)
