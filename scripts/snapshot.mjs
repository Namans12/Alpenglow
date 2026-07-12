// Dev-only deterministic screenshot harness. Renders the production build
// at fixed times/weathers and aspect ratios so the scene can be judged as
// an illustration across dayparts and crops. Not part of the test suite.
import { chromium } from 'playwright'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const root = dirname(fileURLToPath(import.meta.url))
const dist = join(root, '..', 'dist', 'index.html')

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

const browser = await chromium.launch()
const out = join(root, '..', 'docs', 'snapshots')
import { mkdirSync } from 'node:fs'
mkdirSync(out, { recursive: true })

for (const scene of SCENES) {
  for (const size of SIZES) {
    const page = await browser.newPage({
      viewport: { width: size.w, height: size.h },
      deviceScaleFactor: 1,
    })
    const url = `file://${dist}?${scene.q}`
    await page.goto(url, { waitUntil: 'networkidle' })
    // Let ambient motion settle and fonts/colors resolve.
    await page.waitForTimeout(600)
    const file = join(out, `${scene.name}--${size.name}.png`)
    await page.screenshot({ path: file })
    console.log('shot', file)
    await page.close()
  }
}
await browser.close()
console.log('done')
