// TV-only background music manager. Real tracks live in public/assets/bgm/<category>.mp3; if a file is missing we fall back
// to a gentle pentatonic Web Audio ambient loop. Crossfades 1.2 s between tracks and ducks to 35 % for 1.5 s under big SFX.
export const GAME_BGM_MAP = {
  lobby: 'lobby',
  // Tavern / Betting
  poker: 'tavern', liarsBar: 'tavern', liarsDice: 'tavern', auction: 'tavern',
  // Strategy / Board
  territory: 'strategy', monopoly: 'strategy', codenames: 'strategy',
  // Casual / Party / Word
  gartic: 'party', fakeArtist: 'party', wavelength: 'party', fibbage: 'party', mostLikely: 'party', justOne: 'party', idiomChain: 'party',
  // Deduction / Night
  werewolf: 'mystery', undercover: 'mystery',
  // Action / Reflex
  arenaBrawl: 'action', stacker: 'action', bombDefusal: 'action', quickTap: 'action',
}
// our internal game ids -> the keys above (anything else falls back through OWN_MAP, then 'party')
const ALIAS = { liars: 'liarsBar', telephone: 'gartic', fakeartist: 'fakeArtist', trivia: 'fibbage', likely: 'mostLikely', justone: 'justOne', idiom: 'idiomChain', brawl: 'arenaBrawl', bomb: 'bombDefusal', quicktap: 'quickTap' }
const OWN_MAP = { kitten: 'party', guessnum: 'party', stack: 'action', battleship: 'strategy', ducks: 'action', mahjong: 'strategy', doudizhu: 'party', cashguns: 'tavern', coup: 'mystery', avalon: 'mystery', thief: 'mystery', mirror: 'mystery', stock: 'strategy', take5: 'strategy', wits: 'strategy', incan: 'strategy', camel: 'action', chaos: 'action', quiplash: 'party' }
export const bgmFor = (game, stage) => (stage === 'game' && game ? GAME_BGM_MAP[ALIAS[game] || game] || OWN_MAP[game] || 'party' : 'lobby')

const BASE = (typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL) || './'
const LEGACY = { strategy: 'monopoly', party: 'monopoly', action: 'arena', mystery: 'tension' } // earlier naming of the same tracks
const FADE = 1.2, DUCK_TO = 0.35, DUCK_MS = 1500
// Procedural Chinese pentatonic (宫商角徵羽 = 0 2 4 7 9) – bamboo flute + guzheng pluck + soft drum, all generated in JS.
// per category: root note, mode (rotation of the pentatonic scale), tempo, and how busy each instrument is
const SYNTH = {
  lobby:    { root: 261.63, mode: 0, bpm: 78,  flute: 1,   zheng: 1,   drum: 0,   wood: 0 },
  tavern:   { root: 196,    mode: 4, bpm: 96,  flute: 0.6, zheng: 1,   drum: 0.6, wood: 0 },
  strategy: { root: 220,    mode: 1, bpm: 88,  flute: 0.8, zheng: 1,   drum: 0.3, wood: 0.5 },
  party:    { root: 293.66, mode: 0, bpm: 112, flute: 0.7, zheng: 1,   drum: 0.5, wood: 1 },
  mystery:  { root: 164.81, mode: 3, bpm: 64,  flute: 1,   zheng: 0.5, drum: 0.25, wood: 0 },
  action:   { root: 246.94, mode: 2, bpm: 132, flute: 0.4, zheng: 1,   drum: 1,   wood: 0.5 },
}
const PENT = [0, 2, 4, 7, 9]
const degree = (mode, i) => { const n = PENT.length, k = mode + i, o = Math.floor(k / n); return PENT[((k % n) + n) % n] + 12 * o - PENT[mode] }
const ls = typeof localStorage !== 'undefined' ? localStorage : { getItem: () => null, setItem: () => {} }
let ctx = null, master = null, duck = null
let want = null, cur = null
let vol = +(ls.getItem('ph_bgm_vol') ?? 0.5), muted = ls.getItem('ph_bgm_mute') === '1'
const subs = new Set()
const emit = () => subs.forEach((f) => f())
export const bgmState = () => ({ vol, muted, unlocked: !!ctx && ctx.state === 'running', cat: want })
export const onBgm = (f) => { subs.add(f); return () => subs.delete(f) }

function ensure() {
  if (ctx) return ctx
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)()
    master = ctx.createGain(); duck = ctx.createGain(); master.gain.value = muted ? 0 : vol; duck.gain.value = 1
    master.connect(duck); duck.connect(ctx.destination)
  } catch { ctx = null }
  return ctx
}
export function unlockBgm() {
  if (!ensure()) return
  if (ctx.state !== 'running') ctx.resume().then(() => { start(); emit() }).catch(() => {})
  else start()
  emit()
}
export function setBgmVolume(v) { vol = Math.max(0, Math.min(1, v)); ls.setItem('ph_bgm_vol', String(vol)); if (master) master.gain.setTargetAtTime(muted ? 0 : vol, ctx.currentTime, 0.05); emit() }
export function setBgmMuted(m) { muted = m; ls.setItem('ph_bgm_mute', m ? '1' : '0'); if (master) master.gain.setTargetAtTime(m ? 0 : vol, ctx.currentTime, 0.05); emit() }

let duckTimer = null
export function duckBgm() {
  if (!ctx || !duck) return
  const t = ctx.currentTime
  duck.gain.cancelScheduledValues(t); duck.gain.setTargetAtTime(DUCK_TO, t, 0.05)
  clearTimeout(duckTimer)
  duckTimer = setTimeout(() => { duck.gain.cancelScheduledValues(ctx.currentTime); duck.gain.setTargetAtTime(1, ctx.currentTime, 0.45) }, DUCK_MS)
}
// sustained duck while the TV voice moderator is talking (25%)
export function holdDuck(on) {
  if (!ctx || !duck) return
  const t = ctx.currentTime
  clearTimeout(duckTimer); duck.gain.cancelScheduledValues(t)
  duck.gain.setTargetAtTime(on ? 0.25 : 1, t, on ? 0.08 : 0.5)
}
// make the big SFX duck the music (works on the shared `sfx` object)
export function installDuck(sfx, names = ['boom', 'bang', 'fanfare', 'win', 'lose', 'allin', 'ko']) {
  if (sfx.__ducked) return
  sfx.__ducked = true
  names.forEach((n) => { const f = sfx[n]; if (typeof f === 'function') sfx[n] = (...a) => { duckBgm(); return f(...a) } })
}

// ---- tracks ----
function makeSynth(cat) {
  const c = SYNTH[cat] || SYNTH.lobby, g = ctx.createGain(); g.gain.value = 0; g.connect(master)
  let step = 0, timer = null, next = 0, phrase = []
  const beat = 60 / c.bpm / 2 // eighth-note grid
  const freq = (i) => c.root * Math.pow(2, degree(c.mode, i) / 12)
  const noiseBuf = (() => { const b = ctx.createBuffer(1, ctx.sampleRate * 0.3, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b })()
  const pluck = (f, at, vol) => { // guzheng: bright triangle with a tiny pitch dip and quick decay
    const o = ctx.createOscillator(), e = ctx.createGain(), fl = ctx.createBiquadFilter(); o.type = 'triangle'; o.frequency.setValueAtTime(f * 1.012, at); o.frequency.exponentialRampToValueAtTime(f, at + 0.05)
    fl.type = 'lowpass'; fl.frequency.setValueAtTime(5200, at); fl.frequency.exponentialRampToValueAtTime(900, at + 0.9)
    e.gain.setValueAtTime(0.0001, at); e.gain.exponentialRampToValueAtTime(vol, at + 0.006); e.gain.exponentialRampToValueAtTime(0.0001, at + 1.1)
    o.connect(fl); fl.connect(e); e.connect(g); o.start(at); o.stop(at + 1.2)
  }
  const flute = (f, at, dur, vol) => { // bamboo flute: sine + soft breath noise + gentle vibrato
    const o = ctx.createOscillator(), e = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain()
    o.type = 'sine'; o.frequency.value = f; lfo.frequency.value = 5; lg.gain.value = f * 0.006; lfo.connect(lg); lg.connect(o.frequency)
    e.gain.setValueAtTime(0.0001, at); e.gain.linearRampToValueAtTime(vol, at + 0.12); e.gain.setValueAtTime(vol, at + dur - 0.25); e.gain.linearRampToValueAtTime(0.0001, at + dur)
    o.connect(e); e.connect(g); o.start(at); lfo.start(at); o.stop(at + dur + 0.05); lfo.stop(at + dur + 0.05)
    const n = ctx.createBufferSource(), nf = ctx.createBiquadFilter(), ne = ctx.createGain(); n.buffer = noiseBuf; nf.type = 'bandpass'; nf.frequency.value = f * 2; nf.Q.value = 3
    ne.gain.setValueAtTime(vol * 0.35, at); ne.gain.exponentialRampToValueAtTime(0.0001, at + 0.25); n.connect(nf); nf.connect(ne); ne.connect(g); n.start(at)
  }
  const drum = (at, vol, low = true) => { // soft taiko-ish thump (or a higher tom)
    const o = ctx.createOscillator(), e = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(low ? 120 : 190, at); o.frequency.exponentialRampToValueAtTime(low ? 48 : 90, at + 0.22)
    e.gain.setValueAtTime(vol, at); e.gain.exponentialRampToValueAtTime(0.0001, at + 0.3); o.connect(e); e.connect(g); o.start(at); o.stop(at + 0.35)
  }
  const wood = (at, vol) => { const o = ctx.createOscillator(), e = ctx.createGain(); o.type = 'square'; o.frequency.value = 880; e.gain.setValueAtTime(vol, at); e.gain.exponentialRampToValueAtTime(0.0001, at + 0.05); o.connect(e); e.connect(g); o.start(at); o.stop(at + 0.07) }
  const newPhrase = () => { let d = 5 + Math.floor(Math.random() * 3); phrase = Array.from({ length: 4 }, () => { d = Math.max(3, Math.min(11, d + [-2, -1, 0, 1, 2][Math.floor(Math.random() * 5)])); return d }) }
  newPhrase()
  const pump = () => {
    if (next < ctx.currentTime) next = ctx.currentTime + 0.05
    while (next < ctx.currentTime + 0.7) {
      const bar = Math.floor(step / 16), pos = step % 16, arp = [0, 2, 4, 2, 1, 3, 4, 3][(step + bar) % 8] + (bar % 2 ? 1 : 0) - 5 + 5
      if (step % 2 === 0) pluck(freq(arp), next, 0.1 * c.zheng)
      if (pos === 0) pluck(freq(-5), next, 0.12 * c.zheng) // low root pluck on the bar
      if (c.flute && pos % 8 === 0 && bar % 2 === 1) { if (pos === 0 && step % 64 === 16) newPhrase(); flute(freq(phrase[(step >> 3) % 4]), next, beat * 7, 0.075 * c.flute) }
      if (c.drum && pos % 8 === 0) drum(next, 0.22 * c.drum)
      if (c.drum > 0.5 && pos % 4 === 2) drum(next, 0.1 * c.drum, false)
      if (c.wood && pos % 4 === 0 && pos % 8 !== 0) wood(next, 0.05 * c.wood)
      next += beat; step++
    }
  }
  return { gain: g, start() { pump(); timer = setInterval(pump, 150) }, stop() { clearInterval(timer) } }
}
function makeFile(cat) {
  const urls = [`${BASE}assets/bgm/${cat}.mp3`]; if (LEGACY[cat]) urls.push(`${BASE}assets/bgm/${LEGACY[cat]}.mp3`)
  const el = new Audio(); el.loop = true; el.crossOrigin = 'anonymous'; el.preload = 'auto'
  const g = ctx.createGain(); g.gain.value = 0
  let src = null, i = 0, dead = false, ok = false
  const t = { gain: g, el, failed: false, onFail: null,
    start() { try { src = ctx.createMediaElementSource(el); src.connect(g); g.connect(master) } catch { this.fail(); return } el.src = urls[0]; el.play().catch(() => {}) },
    stop() { try { el.pause(); el.removeAttribute('src'); el.load() } catch { /* ignore */ } try { src?.disconnect() } catch { /* ignore */ } },
    fail() { if (dead) return; dead = true; t.failed = true; t.onFail?.() } }
  el.addEventListener('playing', () => { ok = true })
  el.addEventListener('error', () => { if (ok) return; i++; if (i < urls.length) { el.src = urls[i]; el.play().catch(() => {}) } else t.fail() })
  // a dev server / SPA host may answer a missing file with HTML: bail if nothing plays shortly
  setTimeout(() => { if (!ok && !dead && el.readyState === 0 && el.networkState !== 2) t.fail() }, 4000)
  return t
}
function fade(track, to) {
  const t = ctx.currentTime
  track.gain.gain.cancelScheduledValues(t); track.gain.gain.setValueAtTime(track.gain.gain.value, t); track.gain.gain.linearRampToValueAtTime(to, t + FADE)
}
function start() {
  if (!ctx || ctx.state !== 'running' || !want || (cur && cur.cat === want)) return
  const cat = want, old = cur
  const tr = makeFile(cat)
  const entry = { cat, tr, synth: null }
  const fallback = () => { if (entry.synth || cur !== entry) return; entry.synth = makeSynth(cat); entry.synth.start(); fade(entry.synth, 1); tr.stop() }
  tr.onFail = fallback
  tr.start(); fade(tr, 1)
  cur = entry
  if (old) { [old.tr, old.synth].forEach((x) => x && fade(x, 0)); setTimeout(() => { old.tr.stop(); old.synth?.stop(); try { old.tr.gain.disconnect(); old.synth?.gain.disconnect() } catch { /* ignore */ } }, FADE * 1000 + 200) }
}
export function setBgm(cat) {
  if (want === cat) return
  want = cat; emit(); start()
}
export function stopBgm() { want = null; if (cur && ctx) { const o = cur; cur = null; [o.tr, o.synth].forEach((x) => x && fade(x, 0)); setTimeout(() => { o.tr.stop(); o.synth?.stop() }, FADE * 1000 + 200) } emit() }
