// @vitest-environment node
import { describe, it, expect, vi } from 'vitest'
import { renderToString } from 'react-dom/server'
vi.hoisted(() => { globalThis.location = { hash: '', pathname: '/', search: '', origin: '' }; globalThis.addEventListener = () => {}; globalThis.removeEventListener = () => {} })
import MiniLobby from './MiniLobby'
import { UCLobby } from './UCPhone'
import { TRLobby } from './TRPhone'
import CutDeck from './CutDeck'
import { Lobby, Rules } from './Play'
import { MeChip } from '../components'

const players = ['a', 'b', 'c'].map((id) => ({ id, name: 'P' + id, avatar: '🐇', seat: null, stack: 0, connected: true }))
const pub = (game) => ({ game, stage: 'lobby', players, ready: [], seats: Array(9).fill(null), sb: 1, bb: 2, bots: [], botSupport: 'full', canStart: false, hostId: 'a',
  mgSettings: {}, ucSettings: { spies: 1, white: false }, trSettings: { rounds: 7 }, mode: 'lobby' })
const me = { pid: 'a', isHost: true }
const send = () => {}

describe('pre-game phone screens render (catches missing imports)', () => {
  it('name chip', () => { expect(renderToString(<MeChip p={players[0]} host />)).toContain('Pa') })
  for (const [name, C, game] of [['poker lobby', Lobby, 'poker'], ['mini lobby', MiniLobby, 'mirror'], ['undercover lobby', UCLobby, 'undercover'], ['territory lobby', TRLobby, 'territory'], ['rules', Rules, 'mirror']]) {
    it(name, () => { expect(renderToString(<C pub={pub(game)} me={me} send={send} />)).toContain('Pa') })
  }
  it('the cut shows the whole deck, opened in the middle', () => {
    const html = renderToString(<CutDeck onCut={() => {}} />)
    expect(html.match(/<i /g)).toHaveLength(52)
    expect(html).toContain('拿起上面 26 张 · 下面 26 张')
  })
  it('only the host can step back from the rules to the lobby', () => {
    expect(renderToString(<Rules pub={pub('mirror')} me={me} send={send} />)).toContain('返回大厅')
    expect(renderToString(<Rules pub={pub('mirror')} me={{ pid: 'b', isHost: false }} send={send} />)).not.toContain('返回大厅')
  })
  // 👑 opens these: no game list in the way, controls already open
  for (const [name, C, game] of [['poker', Lobby, 'poker'], ['mini', MiniLobby, 'mirror'], ['undercover', UCLobby, 'undercover'], ['territory', TRLobby, 'territory']]) {
    it(`${name} host panel`, () => {
      const html = renderToString(<C pub={pub(game)} me={me} send={send} panel />)
      expect(html).toContain('踢出玩家')
      expect(html).not.toContain('点游戏看规则')
    })
  }
})
