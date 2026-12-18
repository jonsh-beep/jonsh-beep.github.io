// Tiny synthesized sound effects (WebAudio, no audio files). TV browsers only allow sound
// after one tap/remote-OK, so the TV shows an "enable sound" button until unlocked.
let ctx = null, master = null
let muted = localStorage.getItem('ph_mute') === '1'
export const isMuted = () => muted
export function setMuted(m) {
  muted = m
  localStorage.setItem('ph_mute', m ? '1' : '0')
  if (master) master.gain.value = m ? 0 : 0.9
}
export function unlock() {
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)()
      master = ctx.createGain()
      master.gain.value = muted ? 0 : 0.9
      master.connect(ctx.destination)
    }
    if (ctx.state !== 'running') ctx.resume()
  } catch {}
}
export const soundOn = () => !!ctx && ctx.state === 'running'

function tone(freq, dur, { type = 'sine', vol = 0.25, at = 0, to = null } = {}) {
  if (!soundOn()) return
  const t = ctx.currentTime + at
  const o = ctx.createOscillator(), g = ctx.createGain()
  o.type = type
  o.frequency.setValueAtTime(freq, t)
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g); g.connect(master)
  o.start(t); o.stop(t + dur + 0.02)
}
function noise(dur, { vol = 0.3, at = 0, from = 2000, to = 2000, q = 1, kind = 'bandpass' } = {}) {
  if (!soundOn()) return
  const t = ctx.currentTime + at
  const buf = ctx.createBuffer(1, Math.max(1, Math.floor(ctx.sampleRate * dur)), ctx.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  const src = ctx.createBufferSource(); src.buffer = buf
  const f = ctx.createBiquadFilter(); f.type = kind; f.Q.value = q
  f.frequency.setValueAtTime(from, t)
  f.frequency.exponentialRampToValueAtTime(Math.max(40, to), t + dur)
  const g = ctx.createGain()
  g.gain.setValueAtTime(vol, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  src.connect(f); f.connect(g); g.connect(master)
  src.start(t)
}
const clink = (at = 0, f = 2400) => { tone(f, 0.12, { type: 'triangle', vol: 0.18, at }); tone(f * 1.5, 0.08, { type: 'sine', vol: 0.1, at }) }

export const sfx = {
  check: () => { tone(160, 0.09, { type: 'triangle', vol: 0.4, to: 90 }); tone(160, 0.09, { type: 'triangle', vol: 0.4, at: 0.13, to: 90 }) },
  call: () => { clink(0, 2200); clink(0.06, 2600) },
  raise: () => { for (let i = 0; i < 5; i++) clink(i * 0.055, 2000 + i * 280); tone(520, 0.25, { type: 'sine', vol: 0.12, at: 0.2, to: 780 }) },
  allin: () => { for (let i = 0; i < 9; i++) clink(i * 0.05, 1800 + (i % 4) * 350); [392, 523, 659, 784].forEach((f, i) => tone(f, 0.3, { type: 'square', vol: 0.08, at: 0.1 + i * 0.09 })) },
  fold: () => { noise(0.35, { vol: 0.35, from: 3500, to: 500, q: 0.8 }); tone(300, 0.2, { type: 'sine', vol: 0.12, to: 150 }) },
  deal: (n = 1) => { for (let i = 0; i < n; i++) noise(0.06, { vol: 0.45, at: i * 0.12, from: 5000, to: 2500, q: 0.6, kind: 'highpass' }) },
  shuffle: () => { for (let i = 0; i < 10; i++) noise(0.05, { vol: 0.3, at: i * 0.07, from: 4000, to: 2000, q: 0.5, kind: 'highpass' }) },
  turn: () => { tone(880, 0.25, { vol: 0.12 }); tone(1320, 0.3, { vol: 0.07, at: 0.04 }) },
  win: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.35, { type: 'triangle', vol: 0.2, at: i * 0.11 })); tone(1047, 0.7, { type: 'triangle', vol: 0.18, at: 0.5 }) },
  egg: () => {
    noise(0.55, { vol: 0.25, from: 400, to: 2600, q: 1.5 }) // whoosh while it flies (0.7s)
    noise(0.22, { vol: 0.6, at: 0.68, from: 900, to: 200, q: 0.7 }) // splat
    tone(220, 0.25, { type: 'sine', vol: 0.35, at: 0.68, to: 70 })
    tone(90, 0.3, { type: 'sine', vol: 0.3, at: 0.7, to: 50 })
  },
  vote: () => { tone(660, 0.12, { type: 'triangle', vol: 0.2 }); tone(990, 0.16, { type: 'triangle', vol: 0.2, at: 0.1 }) },
  boom: () => { noise(0.5, { vol: 0.6, from: 700, to: 80, q: 0.6, kind: 'lowpass' }); tone(110, 0.5, { type: 'sine', vol: 0.5, to: 40 }) },
}
