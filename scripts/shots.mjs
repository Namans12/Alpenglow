// Renders a grid of moments from the running dev server: node scripts/shots.mjs <outDir> [name-filter] [WxH] [extra query, e.g. scene=nordic-fjord&day=20]
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright'

const [out = 'shots', filter = '', size = '1280x720', extra = ''] = process.argv.slice(2)
const [width, height] = size.split('x').map(Number)
const M = {
  dawn: 't=405&clouds=0.2', sunrise: 't=430&clouds=0.3', morning: 't=540&clouds=0.35', noon: 't=750&clouds=0.4&wind=0.3', clear: 't=780&clouds=0.03&cirrus=0.3',
  afternoon: 't=930&clouds=0.45&wind=0.35', golden: 't=1000&clouds=0.3', sunset: 't=1036&clouds=0.4', dusk: 't=1080&clouds=0.35', night: 't=1290&clouds=0.05', moonset: 't=300&clouds=0.2', moonless: 't=1290&clouds=0&day=10',
  overcast: 't=780&clouds=0.95&directFrac=0.05', rain: 't=930&clouds=0.95&rain=0.6&directFrac=0&wind=0.4', rainnight: 't=1140&clouds=0.95&rain=0.7&directFrac=0&wind=0.4', storm: 't=1000&clouds=1&rain=1&storm=1&directFrac=0&wind=0.9',
  snow: 't=780&clouds=0.9&snowIntensity=0.7&snowCover=0.9&kind=snow&directFrac=0.05&snowLineFrac=0&temp=-3', snowclear: 't=960&clouds=0.15&snowCover=1&snowLineFrac=0&temp=-5', snownight: 't=1230&clouds=0.2&snowCover=1&snowLineFrac=0&temp=-5', fog: 't=480&clouds=0.7&fog=0.55&directFrac=0.2&wind=0.05', haze: 't=990&clouds=0.2&haze=0.8',
}
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] })
const jobs = Object.entries(M).filter(([n]) => !filter || filter.split(',').includes(n))
const one = async ([name, q]) => {
  const page = await browser.newPage({ viewport: { width, height } })
  page.on('console', m => { if (m.type() === 'error' || m.text().includes('[stage]')) console.log(name, m.text()) })
  await page.goto(`http://localhost:5199/?${extra}&lat=28&${q}`)
  await page.waitForSelector('.stage[data-status=ready]', { timeout: 40000 }).catch(() => console.log(name, 'NOT READY'))
  await page.waitForTimeout(2600)
  await page.screenshot({ path: `${out}/${name}.png` })
  await page.close()
}
await Promise.all([0, 1, 2].map(async () => { while (jobs.length) await one(jobs.shift()) }))
await browser.close()
