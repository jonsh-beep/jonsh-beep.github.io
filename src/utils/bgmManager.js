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
const OWN_MAP = { cashguns: 'tavern', coup: 'mystery', avalon: 'mystery', thief: 'mystery', stock: 'strategy', take5: 'strategy', wits: 'strategy', incan: 'strategy', camel: 'action', chaos: 'action', quiplash: 'party' }
export const bgmFor = (game, stage) => (stage === 'game' && game ? GAME_BGM_MAP[ALIAS[game] || game] || OWN_MAP[game] || 'party' : 'lobby')

const BASE = (typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL) || './'
const LEGACY = { strategy: 'monopoly', party: 'monopoly', action: 'arena', mystery: 'tension' } // earlier naming of the same tracks
const FADE = 1.2, DUCK_TO = 0.35, DUCK_MS = 1500
const SYNTH = { // pentatonic ambience per category: root Hz, scale (semitones), seconds per beat, wave
  lobby: { root: 261.63, sc: [0, 2, 4, 7, 9, 12], bpm: 84, w: 'sine' }, tavern: { root: 196, sc: [0, 3, 5, 7, 10, 12], bpm: 100, w: 'triangle' },
  strategy: { root: 220, sc: [0, 2, 4, 7, 9, 12], bpm: 92, w: 'triangle' }, party: { root: 293.66, sc: [0, 2, 4, 7, 9, 12, 14], bpm: 116, w: 'sine' },
  mystery: { root: 164.81, sc: [0, 3, 5, 7, 10, 12], bpm: 70, w: 'sine' }, action: { root: 246.94, sc: [0, 2, 4, 7, 9, 12], bpm: 132, w: 'triangle' },
}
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
// make the big SFX duck the music (works on the shared `sfx` object)
export function installDuck(sfx, names = ['boom', 'bang', 'fanfare', 'win', 'lose', 'allin', 'ko']) {
  if (sfx.__ducked) return
  sfx.__ducked = true
  names.forEach((n) => { const f = sfx[n]; if (typeof f === 'function') sfx[n] = (...a) => { duckBgm(); return f(...a) } })
}

// ---- tracks ----
function makeSynth(cat) {
  const c = SYNTH[cat] || SYNTH.lobby, g = ctx.createGain(); g.gain.value = 0; g.connect(master)
  let step = 0, timer = null, next = 0
  const beat = 60 / c.bpm
  const note = (f, at, dur, vol) => { const o = ctx.createOscillator(), e = ctx.createGain(); o.type = c.w; o.frequency.value = f; e.gain.setValueAtTime(0.0001, at); e.gain.exponentialRampToValueAtTime(vol, at + 0.03); e.gain.exponentialRampToValueAtTime(0.0001, at + dur); o.connect(e); e.connect(g); o.start(at); o.stop(at + dur + 0.05) }
  const pump = () => {
    if (next < ctx.currentTime) next = ctx.currentTime + 0.05
    while (next < ctx.currentTime + 0.6) {
      const deg = c.sc[(step * 3 + (step >> 2) * 2) % c.sc.length], f = c.root * Math.pow(2, deg / 12)
      if (step % 2 === 0) note(f, next, beat * 1.8, 0.09)
      if (step % 8 === 0) note(c.root / 2, next, beat * 6, 0.1)
      if (step % 4 === 3) note(f * 2, next + beat * 0.5, beat, 0.04)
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
