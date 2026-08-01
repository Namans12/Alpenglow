// Dev-only deterministic screenshot harness. Renders the production build
// at fixed times/weathers and aspect ratios so the scene can be judged as
// an illustration across dayparts and crops. Not part of the test suite.
//
// The build is served over HTTP by `vite preview` rather than opened from
// disk: Vite emits an ES module, and `<script type="module">` is blocked by
// CORS on the file:// scheme, so a file:// load renders a blank page.
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const PORT = 4173
const ORIGIN = `http://localhost:${PORT}`

const SCENES = [
  { name: 'noon-clear', q: 't=720&lat=28&clouds=0&rain=0&wind=0.1&storm=0' },
  { name: 'sunset-golden', q: 't=1140&lat=28&clouds=0.15&rain=0&wind=0.2&storm=0' },
  { name: 'dawn', q: 't=330&lat=28&clouds=0.1&rain=0&wind=0.1&storm=0' },
  { name: 'night-clear', q: 't=0&lat=28&clouds=0&rain=0&wind=0.1&storm=0' },
  { name: 'overcast-rain', q: 't=720&lat=28&clouds=0.9&rain=0.7&wind=0.6&storm=0' },
  { name: 'storm', q: 't=720&lat=28&clouds=1&rain=1&wind=1&storm=1' },
]

const SIZES = [
  { name: 'desktop', w: 1600, h: 900 },
  { name: 'portrait', w: 390, h: 844 },
  { name: 'mobile-landscape', w: 844, h: 390 },
  { name: 'ultrawide', w: 2560, h: 1080 },
]

// `vite preview` serves dist/ over HTTP. Inherit stdio only for errors so the
// screenshot log stays readable.
const server = spawn(
  'npx',
  ['vite', 'preview', '--port', String(PORT), '--strictPort'],
  { cwd: root, shell: true, stdio: ['ignore', 'ignore', 'inherit'] },
)

async function waitForServer(timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    try {
      const res = await fetch(ORIGIN, { signal: AbortSignal.timeout(1000) })
      if (res.ok) return
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error(`vite preview did not start on ${ORIGIN} within ${timeoutMs}ms`)
}

const out = join(root, 'docs', 'snapshots')
mkdirSync(out, { recursive: true })

let browser
try {
  await waitForServer()
  browser = await chromium.launch()

  for (const scene of SCENES) {
    for (const size of SIZES) {
      const page = await browser.newPage({
        viewport: { width: size.w, height: size.h },
        deviceScaleFactor: 1,
      })
      const failures = []
      page.on('pageerror', (e) => failures.push(String(e)))
      page.on('console', (m) => m.type() === 'error' && failures.push(m.text()))

      await page.goto(`${ORIGIN}/?${scene.q}`, { waitUntil: 'networkidle' })
      // Fail loudly instead of silently writing a blank PNG.
      await page.waitForSelector('.rtl-root svg', { timeout: 10_000 })
      // Let ambient motion settle and fonts/colors resolve.
      await page.waitForTimeout(600)

      const file = join(out, `${scene.name}--${size.name}.png`)
      await page.screenshot({ path: file })
      console.log('shot', file, failures.length ? `(${failures.length} page errors)` : '')
      if (failures.length) console.error(failures.join('\n'))
      await page.close()
    }
  }
  console.log('done')
} finally {
  await browser?.close()
  server.kill()
}
