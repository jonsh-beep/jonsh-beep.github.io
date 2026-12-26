import { describe, expect, it, vi } from 'vitest'

// a PeerJS stand-in: like the real one it reports "disconnected" when destroyed. The room is missing for
// a while, and once it is back a connection still takes `slow` ms to open
const net = { back: 0, slow: 0 }
vi.mock('peerjs', () => ({
  default: class {
    constructor() { this.on_ = {}; setTimeout(() => this.emit('open'), 100) }
    on(k, f) { this.on_[k] = f }
    emit(k, a) { if (!this.destroyed || k === 'disconnected') this.on_[k]?.(a) }
    destroy() { if (this.destroyed) return; this.destroyed = true; this.emit('disconnected') }
    connect() {
      const on = {}, link = { open: false, on: (k, f) => { on[k] = f }, send() {} }
      if (Date.now() >= net.back) setTimeout(() => { if (!this.destroyed) { link.open = true; on.open?.() } }, net.slow)
      else setTimeout(() => this.emit('error', { type: 'peer-unavailable' }), 300) // the server has no such room yet
      return link
    }
  },
}))
globalThis.location = { hash: '' }
const { Client } = await import('./client')

describe('client', () => {
  it.each([[3000, 800], [12000, 1200], [12000, 2500], [30000, 4000]])('gets back after the TV is away %i ms (link takes %i ms)', (away, slow) => {
    vi.useFakeTimers()
    globalThis.document = { addEventListener() {}, removeEventListener() {}, visibilityState: 'visible' }
    globalThis.window = { addEventListener() {}, removeEventListener() {} }
    net.back = Date.now() + away; net.slow = slow
    const client = new Client('ABCD', null, () => {})
    vi.advanceTimersByTime(away + 40000)
    expect(client.data.conn).toBe('online')
    client.destroy(); vi.useRealTimers(); delete globalThis.document; delete globalThis.window
  })
})
