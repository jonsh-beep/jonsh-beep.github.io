// Adding a word, question or name without its English would put Chinese on English screens.
import { describe, it, expect } from 'vitest'
import { WORD_EN, CATEGORY_EN, UC_EN, word, isWord, clashes } from './words'
import { TEXT_EN, UNIT_EN } from './prompts'
import { FACT_EN } from './trivia'
import { CODE_WORDS } from '../codenamesWords'
import { DRAW_WORDS } from '../drawWords'
import { WORD_PAIRS, CATEGORIES } from '../undercoverWords'
import { FACTS } from '../triviaFacts'
import { QS as LIKELY } from '../../mini/likely/index.jsx'
import { PROMPTS as QUIPS } from '../../mini/quiplash/index.jsx'
import { PROMPTS as IDEAS } from '../../mini/telephone/index.jsx'
import { ITEMS, ART } from '../../mini/auction/index.jsx'
import { SPECTRA } from '../../mini/wavelength/engine'
import { TAGS } from '../../mini/dixit/engine'
import { CITIES } from '../../mini/wonders/engine'
import { QS as NUMBERS } from '../../mini/wits/index.jsx'
import { TILES, CHANCE, FATE } from '../../mini/monopoly/engine'

const without = (list, map) => list.filter((x) => !(x in map))

describe('English for game content', () => {
  it('covers the board and drawing words, with no two board words alike', () => {
    expect(without([...CODE_WORDS, ...DRAW_WORDS.flatMap((r) => r.slice(1))], WORD_EN)).toEqual([])
    expect(without([...DRAW_WORDS.map((r) => r[0]), ...CATEGORIES], CATEGORY_EN)).toEqual([])
    const english = CODE_WORDS.map((w) => WORD_EN[w].toLowerCase())
    expect(english.filter((w, i) => english.indexOf(w) !== i)).toEqual([])
  })
  it('gives each undercover pair two different words', () => {
    expect(without(WORD_PAIRS.flatMap((p) => [p.a, p.b]), UC_EN)).toEqual([])
    expect(WORD_PAIRS.filter((p) => UC_EN[p.a] === UC_EN[p.b] && p.a !== p.b).map((p) => p.a)).toEqual([])
  })
  it('covers every trivia question and its answer', () => {
    expect(FACTS.map((f) => f[0]).filter((q) => !(FACT_EN[q]?.length >= 2))).toEqual([])
  })
  it('covers prompts, item names, spectrums, tags, cities and units', () => {
    expect(without([...LIKELY, ...QUIPS, ...IDEAS, ...ITEMS.map((i) => i[1]), ...ART.map((i) => i[1]), ...SPECTRA.flat(), ...TAGS, ...CITIES], TEXT_EN)).toEqual([])
    expect(without(NUMBERS.map((q) => q[2]), UNIT_EN)).toEqual([])
  })
  it('covers the monopoly board and cards', () => {
    expect([...TILES, ...CHANCE, ...FATE].filter((x) => !x.en).map((x) => x.zh)).toEqual([])
  })
  it('shows a word in the screen language and accepts it in either', () => {
    const en = (zh, e) => e, zh = (z) => z
    expect([word(en, '苹果'), word(zh, '苹果'), word(en, 'my own clue'), word(en, '朋友3')]).toEqual(['Apple', '苹果', 'my own clue', 'Friend 3'])
    expect([isWord('apple', '苹果'), isWord('苹果', '苹果'), isWord(' Ice Cream ', '冰淇淋'), isWord('pear', '苹果'), isWord('', '苹果')]).toEqual([true, true, true, false, false])
    expect([clashes('fire', '烟花'), clashes('Star', '星星'), clashes('火', '火车'), clashes('火车站', '火车'), clashes('a', '苹果')]).toEqual([true, true, false, true, false])
  })
})
