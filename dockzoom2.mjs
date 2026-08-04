import { chromium } from 'playwright'
import { join } from 'node:path'
const ORIGIN = 'http://localhost:5199'
const out = 'C:/Users/naman/AppData/Local/Temp/claude/C--Users-naman-Desktop-Alpenglow/709b7e44-c971-44d2-9b38-81b9d507f0ea/scratchpad/shots'
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 3 })
await page.goto(`${ORIGIN}/?t=720&lat=28&clouds=0.1&wind=0.1&renderer=webgl&scene3D=1`, { waitUntil: 'networkidle', timeout: 20000 })
await page.waitForSelector('.rtl-root svg', { timeout: 15000 })
await page.waitForTimeout(1200)
await page.screenshot({ path: join(out, 'dock-tight-zoom.png'), clip: { x: 570, y: 780, width: 160, height: 40 } })
await page.screenshot({ path: join(out, 'ground-bump-zoom.png'), clip: { x: 50, y: 800, width: 400, height: 100 } })
await page.close()
await browser.close()
