// Bundle budget guard — fails the build if the initial download grows past a
// fixed ceiling, preventing silent performance regressions over time.
//
// "Initial download" = the JS/CSS the browser fetches to render the landing
// route (`/`): the HTML entry chunk plus the chunks it statically imports
// (e.g. vendor-react) and their CSS. Lazy routes (StatsPage, and with it the
// heavy vendor-charts/Recharts chunk) are loaded on demand and are NOT counted
// here — that is the whole point of the code splitting done alongside this.
//
// Sizes are measured gzipped, which is what the browser actually downloads.
// No external dependencies: reads Vite's manifest and gzips with node:zlib.
//
// Override the limit when intentionally raising the budget:
//   BUNDLE_BUDGET_KB=130 node scripts/check-bundle-size.mjs

import { readFileSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'

const __dirname = dirname(fileURLToPath(import.meta.url))
const distDir = join(__dirname, '..', 'dist')
const manifestPath = join(distDir, '.vite', 'manifest.json')

// Budget in kilobytes (gzipped). Baseline after lazy-loading + vendor split was
// ~84 kB gzip (entry + vendor-react + css); 110 leaves room for normal growth
// while still catching a regression like Recharts leaking into the entry.
const BUDGET_KB = Number(process.env.BUNDLE_BUDGET_KB ?? 110)

function fail(msg) {
  console.error(`\n✗ bundle-budget: ${msg}\n`)
  process.exit(1)
}

if (!existsSync(manifestPath)) {
  fail(
    `manifest not found at ${manifestPath}. ` +
      `Ensure \`build.manifest: true\` in vite.config.ts and that \`vite build\` ran first.`,
  )
}

const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))

// Find the HTML entry (isEntry). Vite keys it by source path (e.g. index.html).
const entry = Object.values(manifest).find((c) => c.isEntry)
if (!entry) fail('no entry chunk (isEntry) found in manifest.')

// Collect the entry chunk and everything it STATICALLY imports (transitively),
// plus the CSS emitted by each. dynamicImports are intentionally excluded —
// those are the lazy routes we split off.
const seen = new Set()
const files = new Set()

function walk(key) {
  if (seen.has(key)) return
  seen.add(key)
  const chunk = manifest[key]
  if (!chunk) return
  if (chunk.file) files.add(chunk.file)
  for (const css of chunk.css ?? []) files.add(css)
  for (const imp of chunk.imports ?? []) walk(imp)
}

// Resolve the entry's manifest key by matching its emitted file.
const entryKey = Object.keys(manifest).find((k) => manifest[k] === entry)
walk(entryKey)

let totalGzip = 0
const rows = []
for (const rel of files) {
  const abs = join(distDir, rel)
  if (!existsSync(abs)) fail(`manifest references missing file: ${rel}`)
  const raw = readFileSync(abs)
  const gz = gzipSync(raw).length
  totalGzip += gz
  rows.push({ rel, gz })
}

rows.sort((a, b) => b.gz - a.gz)
const kb = (n) => (n / 1024).toFixed(2)

console.log('\nInitial download (entry + static imports), gzipped:')
for (const { rel, gz } of rows) {
  console.log(`  ${kb(gz).padStart(8)} kB  ${rel}`)
}
console.log(`  ${'-'.repeat(8)}`)
console.log(`  ${kb(totalGzip).padStart(8)} kB  total   (budget: ${BUDGET_KB.toFixed(2)} kB)`)

if (totalGzip > BUDGET_KB * 1024) {
  fail(
    `initial bundle is ${kb(totalGzip)} kB gzip, over the ${BUDGET_KB} kB budget. ` +
      `Trim the initial route, lazy-load more, or raise BUNDLE_BUDGET_KB deliberately.`,
  )
}

console.log(`\n✓ bundle-budget: ${kb(totalGzip)} kB within ${BUDGET_KB} kB budget.\n`)
