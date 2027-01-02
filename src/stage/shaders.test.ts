import { describe, expect, it } from 'vitest'
import * as shaders from './shaders'

/** What is left once the card has dropped the parts switched off by #define. */
function live(src: string) {
  const on = new Set<string>(), stack: boolean[] = [], out: string[] = []
  for (const line of src.split('\n')) {
    const [, word, rest = ''] = /^\s*#\s*(\w+)\s*(.*)$/.exec(line) ?? []
    if (word === 'ifdef') stack.push(on.has(rest.trim()))
    else if (word === 'ifndef') stack.push(!on.has(rest.trim()))
    else if (word === 'if') stack.push([...rest.matchAll(/defined\((\w+)\)/g)].some(m => on.has(m[1])))
    else if (word === 'elif') stack.push(!stack.pop()! && [...rest.matchAll(/defined\((\w+)\)/g)].some(m => on.has(m[1])))
    else if (word === 'else') stack.push(!stack.pop())
    else if (word === 'endif') stack.pop()
    else if (stack.every(Boolean)) { if (word === 'define') on.add(rest.split(/[\s(]/)[0]); out.push(line) }
  }
  return out.join('\n')
}

describe('shaders', () => {
  it.each(Object.entries(shaders).filter(([, v]) => typeof v === 'string'))('%s reads at most 16 textures, the least every graphics card allows', (_n, src) => {
    const count = [...live(src as string).matchAll(/uniform (?:highp |lowp )?sampler\w+ ([^;]+);/g)].reduce((n, m) => n + m[1].split(',').length, 0)
    expect(count).toBeLessThanOrEqual(16)
  })
})
