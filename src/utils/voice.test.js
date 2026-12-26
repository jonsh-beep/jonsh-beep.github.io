import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { scoreVoice } from './voiceModerator'

const v = (name, localService = false) => ({ name, voiceURI: name, localService, lang: 'zh-CN' })
const best = (...list) => list.sort((a, b) => scoreVoice(b) - scoreVoice(a))[0].name

describe('narrator voice choice', () => {
  it('prefers natural voices over the basic built-in one', () => {
    expect(best(v('Tingting', true), v('Google 普通话（中国大陆）'))).toBe('Google 普通话（中国大陆）')
    expect(best(v('Microsoft Xiaoxiao Online (Natural)'), v('Google 普通话（中国大陆）'), v('Tingting', true))).toBe('Microsoft Xiaoxiao Online (Natural)')
    expect(best(v('Tingting', true), v('Tingting (Enhanced)', true))).toBe('Tingting (Enhanced)')
  })
  it('keeps the robotic novelty voices for last', () => {
    expect(best(v('Flo (Chinese (China mainland))', true), v('Tingting', true))).toBe('Tingting')
  })
})

// a stand-in speech engine: lines "play" until the test ends them
const engine = () => {
  const said = []
  globalThis.SpeechSynthesisUtterance = class { constructor(text) { this.text = text } }
  globalThis.window = { speechSynthesis: { speaking: false, getVoices: () => [], cancel() {}, resume() {}, speak(u) { if (u.text) said.push(u) } } }
  return said
}
const fresh = async () => { vi.resetModules(); const said = engine(); const m = await import('./voiceModerator'); m.unlockVoice(); return { m, said } }
const start = (u) => u.onstart()
const end = (u) => u.onend()

describe('narration keeps up with fast play', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => { vi.useRealTimers(); delete globalThis.window; delete globalThis.SpeechSynthesisUtterance })
  const texts = (said) => said.map((u) => u.text)

  it('keeps only the newest minor line waiting', async () => {
    const { m, said } = await fresh()
    for (const t of ['one', 'two', 'three', 'four']) m.speak(t)
    start(said[0]); end(said[0])
    expect(texts(said)).toEqual(['one', 'four'])
  })
  it('never drops phase lines and speaks them first', async () => {
    const { m, said } = await fresh()
    m.speak('move'); m.speak('vote now', { priority: 2 }); m.speak('winner', { priority: 2 })
    expect(texts(said)).toEqual(['move', 'vote now']) // the more important line cut in
    start(said[1]); end(said[1])
    expect(texts(said)).toEqual(['move', 'vote now', 'winner'])
  })
  it('forgets a minor line that waited too long, but not a scripted one', async () => {
    const { m, said } = await fresh()
    const done = vi.fn()
    m.speak('long line', { priority: 2 }); m.speak('old move'); m.speak('script', { onDone: done })
    start(said[0]); vi.advanceTimersByTime(5000); end(said[0])
    expect(texts(said)).toEqual(['long line', 'script'])
    start(said[1]); end(said[1])
    expect(done).toHaveBeenCalled()
  })
  it('talks faster when a line is waiting', async () => {
    const { m, said } = await fresh()
    m.speak('a', { priority: 2 }); m.speak('b', { priority: 2 }); m.speak('c', { priority: 2 })
    start(said[0]); end(said[0])
    expect(said[1].rate).toBeGreaterThan(1)
  })
  it('gives up quickly on a browser that never starts speaking', async () => {
    const { m, said } = await fresh()
    const done = vi.fn()
    m.speak('silence', { onDone: done })
    vi.advanceTimersByTime(4100)
    expect(m.voiceHealth()).toBe('none') // already pressed, still mute
    vi.advanceTimersByTime(2500)
    expect(done).toHaveBeenCalled()
  })
  it('reports that a press is needed when the browser refuses', async () => {
    vi.resetModules(); const said = engine()
    const m = await import('./voiceModerator')
    m.speak('hello')
    said[0].onerror({ error: 'not-allowed' })
    expect(m.voiceHealth()).toBe('blocked')
    expect(m.subtitle().text).toBe('hello')
    m.unlockVoice()
    expect(m.voiceHealth()).toBe('unknown')
  })
})
