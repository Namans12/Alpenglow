import { chromium } from 'playwright'
import { join } from 'node:path'
const ORIGIN = 'http://localhost:5199'
const out = 'C:/Users/naman/AppData/Local/Temp/claude/C--Users-naman-Desktop-Alpenglow/709b7e44-c971-44d2-9b38-81b9d507f0ea/scratchpad/shots'
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 2 })
const errors = []
page.on('pageerror', e => errors.push(e.message))
await page.goto(`${ORIGIN}/?t=720&lat=28&clouds=0.1&wind=0.1&renderer=webgl&scene3D=1`, { waitUntil: 'networkidle' })
await page.waitForSelector('.rtl-root svg', { timeout: 10000 })
await page.waitForTimeout(1200)
await page.screenshot({ path: join(out, 'forest-trunks-full.png') })
await page.screenshot({ path: join(out, 'forest-trunks-zoom.png'), clip: { x: 100, y: 560, width: 700, height: 160 } })
if (errors.length) console.log('ERRORS', errors)
await page.close()
await browser.close()
