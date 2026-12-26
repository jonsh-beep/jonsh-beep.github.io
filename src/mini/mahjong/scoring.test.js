import { describe, it, expect } from 'vitest'
import { score, isWinning, waitsOf } from './scoring'
import { stdShanten } from './shanten'
import { countsOf } from './tiles'

// "123m 456p 789s EEE CC" style: m万 p筒 s条, z = 1东 2南 3西 4北 5中 6发 7白
const T = (str) => str.split(/\s+/).flatMap((g) => { const s = g.slice(-1), base = { m: 0, p: 9, s: 18, z: 27 }[s]; return [...g.slice(0, -1)].map((d) => base + Number(d) - 1) })
const hand = (str, win, extra = {}) => ({ concealed: T(str), melds: [], win: T(win)[0], selfDraw: false, seatWind: 0, roundWind: 0, flowers: [], ...extra })
const names = (r) => r.fans.map((f) => f[0])

describe('winning shapes', () => {
  it('recognises standard, seven pairs and orphans', () => {
    expect(isWinning(T('123m 456m 789m 123p 55s'), 0, 'hk')).toBe(true)
    expect(isWinning(T('123m 456m 789m 124p 55s'), 0, 'hk')).toBe(false)
    expect(isWinning(T('11m 33m 55p 77p 99s 22z 44z'), 0, 'mcr')).toBe(true)
    expect(isWinning(T('11m 33m 55p 77p 99s 22z 44z'), 0, 'hk')).toBe(false)
    expect(isWinning(T('19m 19p 19s 12345677z'), 0, 'hk')).toBe(true)
    expect(isWinning(T('147m 258p 369s 123s 55z'), 0, 'mcr')).toBe(true)
  })
  it('finds waits and shanten', () => {
    expect(waitsOf(T('123m 456m 789m 23p 55s'), 0, 'hk')).toEqual(T('14p'))
    expect(stdShanten(countsOf(T('123m 456m 789m 23p 55s')))).toBe(0)
    expect(stdShanten(countsOf(T('123m 456m 789m 123p 55s')))).toBe(-1)
    expect(stdShanten(countsOf(T('147m 258p 369s 1234z')))).toBeGreaterThanOrEqual(6)
  })
})

describe('Hong Kong faan', () => {
  it('scores all pungs with dragons', () => {
    const r = score(hand('111m 333p 555s 555z 99m', '5s', { flowers: [38 + 1] }), 'hk')
    expect(names(r)).toEqual(expect.arrayContaining(['对对胡', '红中', '门前清']))
  })
  it('scores a mixed flush and common hand', () => {
    expect(names(score(hand('123m 456m 789m 111z 99m', '9m'), 'hk'))).toEqual(expect.arrayContaining(['混一色', '圈风', '门风', '无花']))
    expect(names(score(hand('123m 456p 789s 234s 55p', '5p', { selfDraw: true }), 'hk'))).toEqual(expect.arrayContaining(['平胡', '自摸']))
  })
  it('caps limit hands at 13', () => { expect(score(hand('19m 19p 19s 12345677z', '7z'), 'hk').total).toBe(13) })
})

describe('Chinese Official fan', () => {
  it('pure straight', () => {
    const r = score(hand('123m 456m 789m 234p 55s', '2p'), 'mcr')
    expect(names(r)).toContain('清龙')
    expect(names(r)).not.toContain('连六')
  })
  it('big three dragons excludes the small dragon fans', () => {
    const r = score(hand('555z 666z 777z 123m 99p', '9p'), 'mcr')
    expect(names(r)).toContain('大三元')
    expect(names(r).some((n) => n.startsWith('箭刻') || n === '双箭刻')).toBe(false)
  })
  it('full flush, seven pairs, thirteen orphans, nine gates', () => {
    expect(names(score(hand('123m 345m 456m 678m 99m', '9m'), 'mcr'))).toContain('清一色')
    expect(names(score(hand('11m 33m 55p 77p 99s 22z 44z', '4z'), 'mcr'))).toContain('七对')
    expect(score(hand('19m 19p 19s 12345677z', '7z'), 'mcr').fans[0]).toEqual(['十三幺', 88])
    expect(names(score(hand('11123456789995m', '5m'), 'mcr'))).toContain('九莲宝灯')
  })
  it('a discard completing a pung leaves it exposed', () => {
    const open = score(hand('111m 333p 555s 789s 99m', '5s'), 'mcr')
    expect(names(open)).toContain('双暗刻')
    const drawn = score(hand('111m 333p 555s 789s 99m', '5s', { selfDraw: true }), 'mcr')
    expect(names(drawn)).toContain('三暗刻')
  })
  it('small combos and the 8-point base', () => {
    const r = score(hand('123m 123p 456s 789s 22p', '2p'), 'mcr')
    expect(r.base).toBeGreaterThan(0)
    expect(names(r)).toContain('喜相逢')
  })
})

describe('international fans found by the audit', () => {
  const fans = (str, win, extra) => names(score(hand(str, win, extra), 'mcr'))
  it('keeps 自摸 when 不求人 is dropped by a bigger hand', () => {
    expect(fans('11m 33m 55p 77p 99s 22z 44z', '4z', { selfDraw: true })).toContain('自摸')
    expect(fans('222m 444p 666s 888m 55p', '5p', { selfDraw: true })).toContain('自摸')
  })
  it('scores the fourth set beside a knitted straight', () => { expect(fans('147m 258p 369s 555z 22m', '2m')).toContain('箭刻') })
  it('counts both double pungs', () => { expect(fans('222m 222p 555m 555p 88s', '8s')).toContain('双同刻×2') })
})
