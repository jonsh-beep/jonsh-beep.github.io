import { describe, it, expect } from 'vitest'
import { fitScale } from './fit'

describe('fitScale', () => {
  it('leaves content that already fits', () => {
    expect(fitScale(() => 400, 500)).toBe(1)
    expect(fitScale(() => 900, 0)).toBe(1) // not on screen yet
  })
  it('shrinks tall content until it fits', () => {
    const k = fitScale(() => 1000, 500)
    expect(1000 * k).toBeLessThanOrEqual(500)
    expect(k).toBeGreaterThan(0.49)
  })
  it('ends on text whose height jumps as lines re-wrap', () => {
    const height = (k) => Math.ceil(30 * k) * 45 // whole lines only
    const k = fitScale(height, 500)
    expect(height(k) * k).toBeLessThanOrEqual(500)
    expect(k).toBeGreaterThan(0.5)
  })
})
