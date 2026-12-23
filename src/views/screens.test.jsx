// @vitest-environment node
import { describe, it, expect, vi } from 'vitest'
import { renderToString } from 'react-dom/server'
vi.hoisted(() => { globalThis.location = { hash: '', pathname: '/', search: '', origin: '' }; globalThis.addEventListener = () => {}; globalThis.removeEventListener = () => {} })
import MiniLobby from './MiniLobby'
import { UCLobby } from './UCPhone'
import { TRLobby } from './TRPhone'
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
})
