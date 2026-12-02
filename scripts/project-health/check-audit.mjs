import { readFileSync } from 'node:fs'
import { parseNpmAudit } from './lib/npmAudit.mjs'

const raw = readFileSync('project-health/npm-audit.json', 'utf8')
let counts
try {
  counts = parseNpmAudit(JSON.parse(raw))
} catch {
  // A registry outage may produce incomplete JSON. Keep the metric unavailable.
}
if (!counts) {
  console.warn('::warning::npm audit returned no valid advisory counts. See the npm output above.')
} else if (counts.high + counts.critical > 0) {
  console.error(`::error::npm audit found ${counts.high} high and ${counts.critical} critical vulnerabilities (including development dependencies).`)
  process.exitCode = 1
} else {
  console.log(`npm audit: 0 high or critical vulnerabilities (${counts.total} total).`)
}
