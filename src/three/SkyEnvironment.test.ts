import { expect, it } from 'vitest'
import { environmentNeedsUpdate } from './SkyEnvironment'
it('retains the filtered sky for tiny clock changes, but updates meaningful weather changes',()=>{
  expect(environmentNeedsUpdate([],['#708090'])).toBe(true)
  expect(environmentNeedsUpdate(['#708090'],['#728293'])).toBe(false)
  expect(environmentNeedsUpdate(['#708090'],['#788090'])).toBe(true)
  expect(environmentNeedsUpdate(['#708090'],['#708098'])).toBe(true)
})
