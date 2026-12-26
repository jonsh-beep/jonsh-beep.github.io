import { describe, expect, it } from 'vitest'
import { bundleOf } from './version'

describe('published version', () => {
  it('reads the built script name out of a page', () => {
    expect(bundleOf('<script type="module" crossorigin src="./assets/index-Ab_9-x.js"></script>')).toBe('assets/index-Ab_9-x.js')
    expect(bundleOf('<script type="module" src="/src/main.jsx"></script>')).toBe(null)
  })
})
