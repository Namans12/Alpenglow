import { chromium } from 'playwright'
import { readFileSync } from 'node:fs'
const dir = 'C:/Users/naman/AppData/Local/Temp/claude/C--Users-naman-Desktop-Alpenglow/709b7e44-c971-44d2-9b38-81b9d507f0ea/scratchpad/shots'
const browser = await chromium.launch()

async function loadImageData(file) {
  const page = await browser.newPage()
  const b64 = readFileSync(`${dir}/${file}`).toString('base64')
  await page.setContent(`<img id="i" src="data:image/png;base64,${b64}">`)
  await page.waitForFunction(() => document.getElementById('i').complete)
  const data = await page.evaluate(() => {
    const img = document.getElementById('i')
    const c = document.createElement('canvas')
    c.width = img.naturalWidth; c.height = img.naturalHeight
    const ctx = c.getContext('2d')
    ctx.drawImage(img, 0, 0)
    return [...ctx.getImageData(0, 0, c.width, c.height).data]
  })
  await page.close()
  return { data: Uint8ClampedArray.from(data), width: 1600, height: 900 }
}

const on = await loadImageData('alpenglow-fixed.png')
const off = await loadImageData('alpenglow-OFF.png')

// Scan the ridge crest band (y 280-400) for the pixel with the biggest color
// difference between ON and OFF.
let best = { diff: 0 }
for (let y = 280; y < 420; y += 2) {
  for (let x = 0; x < 1600; x += 2) {
    const i = (y * 1600 + x) * 4
    const dr = on.data[i] - off.data[i]
    const dg = on.data[i+1] - off.data[i+1]
    const db = on.data[i+2] - off.data[i+2]
    const diff = Math.abs(dr) + Math.abs(dg) + Math.abs(db)
    if (diff > best.diff) best = { diff, x, y, on: [on.data[i],on.data[i+1],on.data[i+2]], off: [off.data[i],off.data[i+1],off.data[i+2]] }
  }
}
console.log(JSON.stringify(best))
await browser.close()
