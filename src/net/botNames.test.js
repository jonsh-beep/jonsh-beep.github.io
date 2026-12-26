import { describe, it, expect } from 'vitest'
import { botIdentity } from './botNames'
import { AVATAR_KEYS, CHARS, charSrc, normAvatar } from '../components/art/Avatars'
import { existsSync } from 'node:fs'

describe('characters', () => {
  it('has a picture on disk for all twenty', () => {
    expect(CHARS).toHaveLength(20)
    expect(new Set(AVATAR_KEYS).size).toBe(20)
    AVATAR_KEYS.forEach((k, i) => {
      expect(normAvatar(k)).toBe(k)
      expect(charSrc(k)).toMatch(new RegExp(`char-${i + 1}\\.png$`))
      expect(existsSync(`public/assets/char-${i + 1}.png`)).toBe(true)
    })
  })
  it('gives computer players distinct characters and names, the new ones by their own name', () => {
    const players = []
    for (let i = 0; i < 20; i++) players.push(botIdentity(players))
    expect(new Set(players.map((p) => p.avatar)).size).toBe(20)
    expect(new Set(players.map((p) => p.name)).size).toBe(20)
    expect(botIdentity([], () => 0.99)).toEqual({ avatar: '🎀', name: '布丁(AI)' })
  })
  it('keeps the character of a profile saved before the cats arrived', () => {
    for (const old of ['😎', '👻', '🦊', '🐯', '🐼', '🐸']) expect(AVATAR_KEYS.indexOf(normAvatar(old))).toBeLessThan(12)
  })
})
