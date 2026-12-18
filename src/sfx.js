// Tiny synthesized sound effects (WebAudio, no audio files). TV browsers only allow sound
// after one tap/remote-OK, so the TV shows an "enable sound" button until unlocked.
let ctx = null, master = null
const ls = typeof localStorage !== 'undefined' ? localStorage : { getItem: () => null, setItem: () => {} }
let muted = ls.getItem('ph_mute') === '1'
export const isMuted = () => muted
export function setMuted(m) {
  muted = m
  ls.setItem('ph_mute', m ? '1' : '0')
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
  bgm.resume()
}
export const soundOn = () => !!ctx && ctx.state === 'running'

function tone(freq, dur, { type = 'sine', vol = 0.25, at = 0, to = null, dest = null } = {}) {
  if (!soundOn()) return
  const t = ctx.currentTime + at
  const o = ctx.createOscillator(), g = ctx.createGain()
  o.type = type
  o.frequency.setValueAtTime(freq, t)
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g); g.connect(dest || master)
  o.start(t); o.stop(t + dur + 0.02)
}
function noise(dur, { vol = 0.3, at = 0, from = 2000, to = 2000, q = 1, kind = 'bandpass', dest = null } = {}) {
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
  src.connect(f); f.connect(g); g.connect(dest || master)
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
  pop: () => { tone(520, 0.09, { type: 'sine', vol: 0.2, to: 900 }); tone(1040, 0.05, { type: 'triangle', vol: 0.08, at: 0.02 }) },
  chime: (i = 0) => { const f = [523, 587, 659, 784, 880, 1047, 1175][((i % 7) + 7) % 7]; tone(f, 0.7, { type: 'sine', vol: 0.15 }); tone(f * 2, 0.5, { type: 'sine', vol: 0.05, at: 0.01 }); tone(f * 3, 0.3, { type: 'triangle', vol: 0.025, at: 0.02 }) },
  join: () => { [659, 880, 1175].forEach((f, i) => tone(f, 0.22, { type: 'triangle', vol: 0.18, at: i * 0.08 })); tone(1568, 0.35, { type: 'sine', vol: 0.1, at: 0.24 }) },
  flip: () => { noise(0.07, { vol: 0.25, from: 6000, to: 2500, q: 0.6, kind: 'highpass' }); tone(300, 0.08, { type: 'triangle', vol: 0.12, at: 0.05, to: 500 }) },
  drumroll: () => { for (let i = 0; i < 18; i++) noise(0.07, { vol: 0.12 + i * 0.012, at: i * 0.075, from: 500, to: 300, q: 1.2, kind: 'lowpass' }) },
  click: () => { tone(1700, 0.025, { type: 'square', vol: 0.18 }); noise(0.03, { vol: 0.2, at: 0.01, from: 5000, to: 2500, q: 0.8, kind: 'highpass' }) },
  bang: () => { noise(0.12, { vol: 0.8, from: 6000, to: 800, q: 0.5, kind: 'highpass' }); noise(0.6, { vol: 0.5, at: 0.02, from: 900, to: 90, q: 0.6, kind: 'lowpass' }); tone(95, 0.5, { type: 'sine', vol: 0.5, to: 40 }) },
  thud: () => { tone(90, 0.22, { type: 'sine', vol: 0.5, to: 45 }); noise(0.12, { vol: 0.3, from: 600, to: 150, q: 0.7, kind: 'lowpass' }) },
  clink: () => { clink(0, 2600); clink(0.07, 3100); clink(0.14, 2300) },
  tick: () => tone(1800, 0.04, { type: 'square', vol: 0.12 }),
  pop: () => tone(520, 0.09, { type: 'sine', vol: 0.22, to: 880 }),
  good: () => { tone(784, 0.14, { type: 'triangle', vol: 0.3 }); tone(1175, 0.22, { type: 'triangle', vol: 0.3, at: 0.1 }); tone(1568, 0.3, { type: 'sine', vol: 0.15, at: 0.18 }) },
  bad: () => { tone(220, 0.25, { type: 'sawtooth', vol: 0.22, to: 110 }); tone(165, 0.3, { type: 'sawtooth', vol: 0.2, at: 0.12, to: 80 }) },
  laser: () => { tone(1800, 0.22, { type: 'square', vol: 0.12, to: 300 }); noise(0.18, { vol: 0.15, from: 4000, to: 800, q: 1 }) },
  reveal: () => { noise(0.3, { vol: 0.2, from: 500, to: 3500, q: 1.2 }); tone(660, 0.2, { type: 'triangle', vol: 0.18, at: 0.28 }); tone(990, 0.3, { type: 'triangle', vol: 0.18, at: 0.36 }) },
  fanfare: () => { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, 0.28, { type: 'triangle', vol: 0.24, at: i * 0.1 })); tone(1047, 0.9, { type: 'square', vol: 0.06, at: 0.7 }) },
  lose: () => { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, { type: 'sawtooth', vol: 0.16, at: i * 0.22, to: f * 0.8 })) },
  boom: () => { noise(0.5, { vol: 0.6, from: 700, to: 80, q: 0.6, kind: 'lowpass' }); tone(110, 0.5, { type: 'sine', vol: 0.5, to: 40 }) },
}

// ---- background music: tiny step sequencer, no audio files ----
const MOODS = {
  chill: { bpm: 92, root: 261.63, scale: [0, 2, 4, 7, 9, 7, 4, 2], chords: [0, -3, -5, -7], wave: 'triangle', mel: 0.07, hat: false },
  party: { bpm: 124, root: 293.66, scale: [0, 4, 7, 12, 7, 4, 9, 5], chords: [0, 5, 7, 5], wave: 'triangle', mel: 0.075, hat: true },
  tense: { bpm: 112, root: 146.83, scale: [0, 3, 0, 6, 0, 3, 7, 3], chords: [0, 0, -2, -4], wave: 'square', mel: 0.035, hat: true },
  mystery: { bpm: 66, root: 196, scale: [0, 3, 7, 10, 12, 10, 7, 3], chords: [0, -2, -5, -2], wave: 'sine', mel: 0.09, hat: false, sparse: true },
}
let bgmGain = null, bgmTimer = null, bgmStep = 0, bgmNext = 0, want = null, tempo = 1, running = null
const hz = (root, semi) => root * Math.pow(2, semi / 12)
function bgmPump() {
  if (!soundOn() || !running) return
  const m = MOODS[running]
  const dur = 60 / (m.bpm * tempo) / 2
  if (bgmNext < ctx.currentTime) bgmNext = ctx.currentTime + 0.05
  while (bgmNext < ctx.currentTime + 0.4) {
    const i = bgmStep, at = bgmNext - ctx.currentTime, bar = Math.floor(i / 8) % 4, chord = m.chords[bar]
    const opts = { dest: bgmGain }
    if (i % 8 === 0) tone(hz(m.root / 2, chord), dur * 3.5, { ...opts, type: running === 'tense' ? 'sawtooth' : 'sine', vol: running === 'tense' ? 0.08 : 0.16, at })
    if (running === 'tense' && i % 2 === 0) tone(hz(m.root / 2, chord), dur * 0.6, { ...opts, type: 'square', vol: 0.07, at })
    if (!(m.sparse && i % 2)) tone(hz(m.root, m.scale[i % 8] + chord), dur * (m.sparse ? 3 : 1.4), { ...opts, type: m.wave, vol: m.mel, at })
    if (m.hat && i % 2 === 1) noise(0.04, { ...opts, vol: 0.05, at, from: 7000, to: 6000, q: 0.5, kind: 'highpass' })
    if (running === 'party' && i % 4 === 0) tone(120, 0.1, { ...opts, type: 'sine', vol: 0.18, at, to: 50 })
    bgmStep++; bgmNext += dur
  }
}
export const bgm = {
  set(mood, t = 1) { want = mood; tempo = t; if (soundOn()) this.resume() },
  resume() {
    if (!want || !soundOn()) return
    if (!bgmGain) { bgmGain = ctx.createGain(); bgmGain.gain.value = 0.55; bgmGain.connect(master) }
    if (running !== want) { running = want; bgmStep = 0; bgmNext = 0 }
    if (!bgmTimer) bgmTimer = setInterval(bgmPump, 120)
  },
  stop() { want = null; running = null; if (bgmTimer) { clearInterval(bgmTimer); bgmTimer = null } },
}
