import { describe, expect, it } from 'vitest'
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
