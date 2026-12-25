import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

const files = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? files(p) : p.endsWith('.jsx') && !p.includes('.test.') ? [p] : [] })

describe('player pictures', () => {
  it('never prints the raw emoji avatar as text', () => {
    const bad = []
    for (const f of files('src')) readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
      if (/\?\.avatar\)\.join|\.avatar \+|\?\.avatar \+|\$\{[^}]*\.avatar|\{[a-zA-Z_.[\]()?]*\?\.avatar\}(?!.*a=)/.test(line.replace(/a=\{[^}]*\}/g, ''))) bad.push(`${f}:${i + 1}`)
    })
    expect(bad).toEqual([])
  })
})
