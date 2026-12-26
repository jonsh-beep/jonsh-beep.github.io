import { describe, it, expect } from 'vitest'
import { CATEGORIES } from './categories'
import { allGames } from './registry'

describe('game categories', () => {
  it('has four shelves that together hold every game exactly once', () => {
    const listed = CATEGORIES.flatMap((c) => c.games)
    expect(CATEGORIES).toHaveLength(4)
    expect(listed.slice().sort()).toEqual(allGames().map((g) => g.id).sort())
  })
})
