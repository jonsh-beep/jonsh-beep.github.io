import { describe, it, expect } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { ART, artFor } from './art'

const FILES = ['harem/index.jsx', 'harem/engine.js', 'harem/cards.js', 'court/index.jsx', 'court/engine.js']
const ANY = /\p{Extended_Pictographic}|[\u2B06\u2B07\u2714]/gu

describe('pictures instead of emoji', () => {
  it('covers every emoji the two games use', () => {
    const missing = FILES.flatMap((f) => (readFileSync(`src/mini/${f}`, 'utf8').match(ANY) || []).filter((e) => !artFor(e)))
    expect([...new Set(missing)]).toEqual([])
  })
  it('has the picture file for each', () => {
    expect([...new Set(Object.values(ART))].filter((name) => !existsSync(`public/assets/${name}.webp`))).toEqual([])
  })
})
