// What to do when a screen has crashed. Nobody is standing at the TV, so it has to get itself back:
// reload first (the room is saved, so the game carries on); if it crashes again straight away, drop the
// game and go back to the lobby; if even that fails, stop and say so instead of reloading for ever.
const CRASHES = 'ph_crashes'
export const WINDOW_MS = 60000

export function planRecovery(earlier, now = Date.now()) {
  const times = [...earlier.filter((t) => now - t < WINDOW_MS), now]
  return { times, step: times.length === 1 ? 'reload' : times.length === 2 ? 'lobby' : 'stop' }
}

export function recordCrash() {
  let earlier = []
  try { earlier = JSON.parse(sessionStorage.getItem(CRASHES)) || [] } catch {}
  const { times, step } = planRecovery(earlier)
  // if the crash cannot be remembered, never reload: that could loop
  try { sessionStorage.setItem(CRASHES, JSON.stringify(times)) } catch { return 'stop' }
  return step
}

// the saved room with its game put away: same code, same players, back in the lobby
export function dropSavedGame(storage = localStorage) {
  try {
    const saved = JSON.parse(storage.getItem('ph_tv_state'))
    if (saved) storage.setItem('ph_tv_state', JSON.stringify({ ...saved, stage: 'lobby', mg: null, uc: null, tr: null }))
  } catch { storage.removeItem('ph_tv_state') }
}
