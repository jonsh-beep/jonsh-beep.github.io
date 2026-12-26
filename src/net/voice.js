// Voice call between phones. Every pair has its own direct WebRTC call (through a relay if one is set up);
// the TV only keeps the list of who is in, and no audio goes through it.
const MIC = { audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }

// a phone without a microphone (or that refused it) still joins to listen: calls need something to send
function silence() {
  const ctx = new (window.AudioContext || window.webkitAudioContext)()
  return ctx.createMediaStreamDestination().stream
}
export function playStream(remote) {
  const a = document.createElement('audio')
  a.autoplay = true; a.playsInline = true; a.srcObject = remote
  document.body.appendChild(a)
  a.play?.()?.catch(() => addEventListener('pointerdown', () => a.play().catch(() => {}), { once: true }))
  return () => { a.srcObject = null; a.remove() }
}

export class VoiceCall {
  constructor(client, onState, { mic = () => navigator.mediaDevices.getUserMedia(MIC), quiet = silence, play = playStream } = {}) {
    this.client = client; this.onState = onState; this.mic = mic; this.quiet = quiet; this.play = play
    this.on = false; this.muted = false; this.listenOnly = false; this.stream = null
    this.calls = new Map() // remote peer id -> { call, stop }
    this.members = {}
  }
  state() { this.onState({ on: this.on, muted: this.muted, listenOnly: this.listenOnly }) }
  announce() {
    const id = this.client.peer?.id
    if (this.on && id) this.client.send({ type: 'voice', on: true, id, muted: this.muted || this.listenOnly })
  }
  async join() {
    if (this.on || this.joining) return
    this.joining = true
    try { this.stream = await this.mic(); this.listenOnly = false } catch { this.stream = this.quiet(); this.listenOnly = true }
    this.joining = false
    this.on = true; this.muted = false
    this.announce(); this.state()
  }
  leave() {
    if (!this.on) return
    this.on = false
    this.client.send({ type: 'voice', on: false })
    this.hangUp()
    this.stream?.getTracks().forEach((t) => t.stop()); this.stream = null
    this.state()
  }
  setMuted(m) {
    this.muted = m
    this.stream?.getAudioTracks().forEach((t) => { t.enabled = !m })
    this.announce(); this.state()
  }
  hangUp(only) {
    for (const [id, c] of this.calls) if (!only || only(id)) { this.calls.delete(id); c.stop?.(); c.call.close() }
  }
  // a new connection to the room means a new address: drop the old calls and say where we are now
  reconnected() { this.hangUp(); this.announce() }
  keep(call) {
    this.calls.get(call.peer)?.call.close()
    const entry = { call, stop: null }
    this.calls.set(call.peer, entry)
    call.on('stream', (remote) => { if (this.calls.get(call.peer) === entry && !entry.stop) entry.stop = this.play(remote) })
    const gone = () => { if (this.calls.get(call.peer) === entry) { this.calls.delete(call.peer); entry.stop?.() } }
    call.on('close', gone); call.on('error', gone)
  }
  answer(call) {
    if (!this.on) { call.close(); return }
    call.answer(this.stream)
    this.keep(call)
  }
  // members: { pid: { id, muted } } as the TV shares it. Of each pair, the one with the smaller pid places the call.
  sync(members = this.members, me = this.me) {
    this.members = members; this.me = me
    if (!this.on) return
    if (!members[me] || members[me].id !== this.client.peer?.id) this.announce()
    const ids = new Set(Object.entries(members).filter(([pid]) => pid !== me).map(([, m]) => m.id))
    this.hangUp((id) => !ids.has(id))
    for (const [pid, m] of Object.entries(members)) {
      if (pid === me || me > pid || this.calls.has(m.id)) continue
      const call = this.client.peer?.call(m.id, this.stream)
      if (call) this.keep(call)
    }
  }
}
