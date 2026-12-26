import { describe, it, expect } from 'vitest'
import { newCallers } from './CallDanmaku'

describe('join the call 弹幕', () => {
  it('announces only people who have just arrived, not yourself, and not twice in a row', () => {
    const told = new Map()
    expect(newCallers(new Set(['a']), ['a', 'b'], told, 1000, null)).toEqual(['b'])
    expect(newCallers(new Set(['a']), ['a', 'b'], told, 1000, 'b')).toEqual([])
    told.set('b', 1000)
    expect(newCallers(new Set(['a']), ['a', 'b'], told, 5000, null)).toEqual([])
    expect(newCallers(new Set(['a']), ['a', 'b'], told, 40000, null)).toEqual(['b'])
  })
})
