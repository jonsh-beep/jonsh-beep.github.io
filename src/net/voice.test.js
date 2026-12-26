import { describe, expect, it, vi } from 'vitest'
import { VoiceCall } from './voice'

const track = () => ({ enabled: true, stop: vi.fn() })
const stream = () => { const t = track(); return { track: t, getTracks: () => [t], getAudioTracks: () => [t] } }
const fakeCall = (peer) => { const on = {}; return { peer, on: (k, f) => { on[k] = f }, fire: (k, v) => on[k]?.(v), answer: vi.fn(), close: vi.fn() } }
const setup = (mic = async () => stream()) => {
  const sent = [], made = []
  const client = { send: (m) => sent.push(m), peer: { id: 'me-peer', call: (id) => { const c = fakeCall(id); made.push(c); return c } } }
  const stopped = vi.fn()
  const v = new VoiceCall(client, () => {}, { mic, quiet: stream, play: () => stopped })
  return { v, sent, made, stopped, client }
}
const members = { b: { id: 'me-peer' }, a: { id: 'a-peer' }, c: { id: 'c-peer' } }

describe('voice call', () => {
  it('announces itself and calls only those after it, once', async () => {
    const { v, sent, made } = setup()
    await v.join()
    expect(sent[0]).toEqual({ type: 'voice', on: true, id: 'me-peer', muted: false })
    v.sync(members, 'b'); v.sync(members, 'b')
    expect(made.map((c) => c.peer)).toEqual(['c-peer']) // "a" places the call to "b"
  })
  it('answers, hears, and hangs up on someone who left', async () => {
    const { v, stopped } = setup()
    await v.join()
    const inc = fakeCall('a-peer')
    v.answer(inc); inc.fire('stream', {})
    expect(inc.answer).toHaveBeenCalled()
    v.sync({ b: members.b }, 'b')
    expect(inc.close).toHaveBeenCalled()
    expect(stopped).toHaveBeenCalled()
  })
  it('refuses a call when not in voice', () => {
    const { v } = setup()
    const inc = fakeCall('a-peer')
    v.answer(inc)
    expect(inc.close).toHaveBeenCalled()
    expect(inc.answer).not.toHaveBeenCalled()
  })
  it('listens when the microphone is refused, and mutes and leaves cleanly', async () => {
    const no = setup(async () => { throw new Error('denied') })
    await no.v.join()
    expect(no.v.listenOnly).toBe(true)
    expect(no.sent[0].muted).toBe(true)
    const yes = setup()
    await yes.v.join()
    const t = yes.v.stream.track
    yes.v.setMuted(true)
    expect(t.enabled).toBe(false)
    yes.v.leave()
    expect(t.stop).toHaveBeenCalled()
    expect(yes.sent.at(-1)).toEqual({ type: 'voice', on: false })
  })
})
