// Voice moderator for the TV (and a phone that asks for narration): browser speechSynthesis (zh-CN / en-US) + subtitle + music ducking.
// Works with no network/keys. If no voice exists (or voice is "off") lines still show as subtitles and onDone still fires.
import { holdDuck } from './bgmManager'

const LS = typeof localStorage !== 'undefined' ? localStorage : { getItem: () => null, setItem() {} }
const synth = typeof window !== 'undefined' ? window.speechSynthesis : null
let mode = LS.getItem('ph_voice') || 'auto'      // auto | zh-f | zh-m | en | off
let hubLang = 'zh'
let voices = []
let queue = [], cur = null, unlocked = false, timer = null, startTimer = null
let utterance = null // held so Chrome does not garbage-collect it and drop its onend
let health = synth ? 'unknown' : 'none' // unknown | ok | blocked (needs a press on this device) | none (cannot speak)
const bad = new Set() // voices that failed to start; skipped from then on
const lineSubs = new Set()
const subs = new Set()
let sub = { text: '', n: 0 }
const emit = () => subs.forEach((f) => f())

const FEMALE = /tingting|ting-ting|meijia|mei-jia|sinji|sin-ji|xiaoxiao|xiaoyi|huihui|yaoyao|hanhan|yating|xiaohan|samantha|karen|moira|tessa|zira|aria|jenny|female|普通话|婷|佳|晓/i
const MALE = /yunxi|yunyang|yunjian|kangkang|danny|daniel|alex|fred|david|mark|guy|male|男/i

function load() { if (!synth) return; voices = synth.getVoices() || [] }
if (synth) { load(); synth.onvoiceschanged = load }

// how human a voice sounds matters most: neural voices, then Google / Siri-quality ones, then basic built-ins, novelty voices last
export function scoreVoice(v, gender = 'f') {
  const n = `${v.name} ${v.voiceURI || ''}`
  const quality = /natural|neural|online/i.test(n) ? 30 : /premium|enhanced|siri/i.test(n) ? 25 : /google/i.test(n) ? 20
    : /^(eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley|albert|zarvox|bubbles)\b/i.test(v.name) ? -20 : /compact/i.test(n) ? -5 : 0
  const match = gender === 'm' ? (MALE.test(v.name) ? 4 : FEMALE.test(v.name) ? -3 : 0) : (FEMALE.test(v.name) ? 4 : MALE.test(v.name) ? -3 : 0)
  return quality + match + (v.localService ? 1 : 0)
}

function pickVoice(lang, gender) {
  if (!voices.length) load()
  const L = lang === 'zh' ? /^zh(-|_)?(CN|Hans)?/i : /^en(-|_)?(US|GB)?/i
  let list = voices.filter((v) => L.test(v.lang) || (lang === 'zh' && /^zh/i.test(v.lang)))
  if (lang === 'zh') { const cn = list.filter((v) => /CN|Hans/i.test(v.lang)); if (cn.length) list = cn }
  const good = list.filter((v) => !bad.has(v.name))
  if (good.length) list = good
  if (!list.length) return null
  return list.slice().sort((a, b) => scoreVoice(b, gender) - scoreVoice(a, gender))[0]
}

export const voiceMode = () => mode
export function setVoiceMode(m) { mode = m; LS.setItem('ph_voice', m); if (m === 'off') cancelAll(); emit() }
export const setLang = (l) => { hubLang = l === 'en' ? 'en' : 'zh' }
// the host picked a language on their phone: drop any TV-side voice language so the voice follows it
export function followLang(l) {
  if (mode !== 'off' && mode !== 'auto') setVoiceMode('auto')
  setLang(l)
}
export const subtitle = () => sub
export const onVoice = (f) => { subs.add(f); return () => subs.delete(f) }
export const voiceSupported = () => !!synth
export const voiceHealth = () => health
function setHealth(h) { if (health !== h) { health = h; emit() } }
// every line as it is written, so it can be passed to a phone that narrates
export const onLine = (f) => { lineSubs.add(f); return () => lineSubs.delete(f) }
// the language a line must be written in right now
export const speakLang = () => (mode === 'en' ? 'en' : mode === 'zh-f' || mode === 'zh-m' ? 'zh' : hubLang)

export function unlockVoice() {
  if (unlocked || !synth) return
  unlocked = true
  if (health === 'blocked') setHealth('unknown')
  try { const u = new SpeechSynthesisUtterance(''); u.volume = 0; synth.speak(u); synth.resume?.() } catch {}
}

// Fast players write lines faster than they can be read. A minor line (move commentary) is only worth saying while it is fresh;
// phase changes, winners and scripted lines (priority 2+, or with onDone) are always spoken.
const STALE_MS = 4000, START_CHECK_MS = 1500, GIVE_UP_MS = 4000
const droppable = (i) => i.priority < 2 && !i.onDone
const stopTimers = () => { clearTimeout(timer); clearTimeout(startTimer); timer = startTimer = null }

function finish(item) {
  stopTimers()
  cur = null; holdDuck(false)
  try { item.onDone?.() } catch {}
  setTimeout(() => { if (!cur && !queue.length) { sub = { text: '', n: sub.n + 1 }; emit() } }, 1300)
  pump()
}
function pump() {
  if (cur) return
  const now = Date.now()
  queue = queue.filter((i) => !droppable(i) || now - i.at <= STALE_MS)
  if (!queue.length) return
  const item = queue.shift(); cur = item
  sub = { text: item.text, n: sub.n + 1 }; emit()
  const rate = queue.length || now - item.at > 1200 ? 1.25 : 1 // behind: talk a little faster
  const est = Math.max(1800, item.text.length * (item.lang === 'zh' ? 260 : 75)) / rate
  const done = () => { if (cur === item) finish(item) }
  // this browser will not speak the line: keep it on screen as a subtitle and move on
  const silent = () => { if (cur !== item) return; stopTimers(); holdDuck(false); timer = setTimeout(done, est) }
  if (!synth || mode === 'off') { timer = setTimeout(done, est); return }
  try {
    const u = new SpeechSynthesisUtterance(item.text)
    utterance = u
    const v = pickVoice(item.lang, mode === 'zh-m' ? 'm' : 'f')
    if (v) { u.voice = v; u.lang = v.lang } else u.lang = item.lang === 'zh' ? 'zh-CN' : 'en-US'
    u.rate = rate; u.pitch = 1
    let started = false
    u.onstart = () => { started = true; setHealth('ok') }
    u.onend = done
    u.onerror = (e) => {
      if (cur !== item || utterance !== u) return
      if (e?.error === 'not-allowed') { setHealth(unlocked ? 'none' : 'blocked'); silent() } else done()
    }
    timer = setTimeout(done, est + 6000) // safety: some browsers never fire onend
    holdDuck(true) // only when something is really spoken, not for subtitle-only lines
    synth.speak(u)
    startTimer = setTimeout(() => {
      if (cur !== item || started || synth.speaking) return
      synth.resume?.() // Chrome sometimes sits paused
      startTimer = setTimeout(() => {
        if (cur !== item || started || synth.speaking) return
        if (v) bad.add(v.name)
        setHealth(unlocked ? 'none' : 'blocked')
        silent()
        try { synth.cancel() } catch {}
      }, GIVE_UP_MS - START_CHECK_MS)
    }, START_CHECK_MS)
  } catch { silent() }
}

// speak a line already written in the current speech language
export function speak(text, { priority = 0, onDone, lang } = {}) {
  if (!text) { onDone?.(); return }
  const item = { text, priority, onDone, lang: lang || (/[\u4e00-\u9fff]/.test(text) ? 'zh' : 'en'), at: Date.now() }
  lineSubs.forEach((f) => f({ text: item.text, lang: item.lang, priority }))
  if (cur && priority > cur.priority) { const c = cur; cur = null; utterance = null; stopTimers(); try { synth?.cancel(); synth?.resume?.() } catch {}; c.onDone = null }
  if (droppable(item)) queue = queue.filter((i) => !droppable(i) || i.priority > priority) // only the newest minor line waits
  queue.push(item); queue.sort((a, b) => b.priority - a.priority)
  pump()
}
// bilingual helper: pass both versions, the one matching the voice/hub language is used
export const say = (zh, en, opts) => speak(speakLang() === 'en' ? en : zh, { ...opts, lang: speakLang() === 'en' ? 'en' : 'zh' })

export function cancelAll() {
  queue = []; stopTimers()
  const c = cur; cur = null; utterance = null
  try { synth?.cancel() } catch {}
  holdDuck(false)
  if (c) c.onDone = null
  sub = { text: '', n: sub.n + 1 }; emit()
}
