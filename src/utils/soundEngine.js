// Sound engine facade. All audio is synthesized with the Web Audio API (zero external files) – see ../sfx.js.
// The AudioContext unlocks on the very first tap/key/touch (required by iOS Safari).
import { sfx, bgm, unlock, soundOn, isMuted, setMuted } from '../sfx'
export { sfx, bgm, unlock, soundOn, isMuted, setMuted }
export const play = (name, ...a) => { try { sfx[name]?.(...a) } catch { /* audio is best-effort */ } }
export const haptic = (ms = 10) => { try { navigator.vibrate?.(ms) } catch { /* unsupported */ } }
let installed = false
export function installAutoUnlock() {
  if (installed || typeof window === 'undefined') return; installed = true
  const u = () => unlock(); ['pointerdown', 'touchstart', 'keydown', 'click'].forEach((e) => addEventListener(e, u, { passive: true }))
}
