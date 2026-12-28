// Dev/QA route: #/pv?g=<gameId>&s=<steps>  — renders a game's TV + two phones from a locally stepped state (no network).
import { GameRules, FitBox } from '../components'
import { useMemo } from 'react'
import { MINI } from '../mini/registry'
import { BOTS } from '../mini/bots'
import MapStage from '../mini/MapStage.jsx'
import { TVHeader, gameBg } from './TVScreen.jsx'
import PokerPreview from './PokerPreview.jsx'
import NeonBackdrop from '../components/ui/NeonBackdrop'

const AV = ['🐈‍⬛', '👴', '👧', '🐇', '🧣', '🌱', '🧑‍🌾', '☁️', '🐼', '🦊']
const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j']
const all = ids.map((id, i) => ({ id, name: ['小黑', '师父', '丸子', '兔兔', '围巾', '嫩芽', '阿农', '云朵', '团子', '狐狸'][i], avatar: AV[i], connected: true }))
const name = (id) => all.find((p) => p.id === id)?.name || id
const t = (zh) => zh

export default function GamePreview() {
  const q = new URLSearchParams(location.hash.split('?')[1] || '')
  return q.get('g') === 'poker' ? <PokerPreview q={q} /> : <MiniPreview q={q} />
}

function MiniPreview({ q }) {
  const g = q.get('g') || 'bomb', steps = Number(q.get('s') || 0), who = q.get('p') || 'b'
  const G = MINI[g]
  const players = all.slice(0, Number(q.get('n') || 6)) // &n=10 seats ten
  const { st, errs } = useMemo(() => {
    const ctx = { isHost: true, now: Date.now(), timer() {}, pid: 'a' }
    const st = G.create(ids.slice(0, Number(q.get('n') || 6)), { ...G.defaults, ...(q.get('mode') ? { mode: q.get('mode') } : {}), ...(q.get('edition') ? { edition: q.get('edition') } : {}) }, ctx)
    if (g === 'monopoly') { // play real turns so the board has owners, buildings and tokens spread out
      const cur = () => st.order[st.turn]
      for (let i = 0; i < steps * 6 && st.phase !== 'over'; i++) {
        const p = cur(), ph = st.phase
        if (ph === 'roll') G.handle(st, p, { a: 'roll' }, ctx); else if (ph === 'buy') G.handle(st, p, { a: 'buy' }, ctx); else if (ph === 'upgrade') G.handle(st, p, { a: 'upgrade' }, ctx)
        else if (ph === 'auction') { st.auction.by = 'b'; st.auction.bid = 40; G.onTimer(st, 'tm', ctx) } else G.onTimer(st, 'tm', ctx)
      }
      while (st.phase !== 'roll' && st.phase !== 'buy' && st.phase !== 'over') G.onTimer(st, 'tm', ctx)
    } else if (q.get('bots')) { // let the computer players make this many rounds of moves
      for (let i = 0; st.phase !== 'over' && (i < steps || (q.get('until') && st.phase !== q.get('until') && i < steps + 40)); i++) { // &until=<phase> runs on to that screen
        let acted = false
        for (const id of st.order || ids.slice(0, Number(q.get('n') || 6))) { const m = BOTS[g]?.(st, id); if (m) { G.handle(st, id, { type: 'mg', ...m }, { ...ctx, pid: id }); acted = true } }
        if (!acted) G.onTimer?.(st, 'tm', ctx)
      }
    } else for (let i = 0; i < steps && st.phase !== 'over'; i++) G.handle(st, 'a', { a: 'next' }, ctx)
    return { st, errs: [] }
  }, [g, steps]) // eslint-disable-line
  const pub = G.pub(st)
  const v = { players, mg: pub, stage: 'game', game: g, hostId: 'a', room: 'TEST' }
  const phone = (pid) => <div key={pid} style={{ width: 390, height: 780, position: 'relative', overflow: 'hidden', borderRadius: 28, border: '4px solid #24292e' }} className="phone-shell"><div className="h-full flex flex-col phone-theme"><G.Phone pub={{ players, mg: pub, game: g, stage: 'game' }} me={{ pid, mg: G.priv(st, pid), isHost: pid === 'a' }} send={() => {}} t={t} /></div></div>
  if (q.get('rules')) return (
    <div className="p-4" style={{ zoom: Number(q.get('z') || 0.7) }}>
      <div className="relative overflow-hidden" style={{ width: 1280, height: 720 }}>
        <div className="relative z-[1] h-full pt-16 px-10 pb-6 flex gap-8">
          <div className="neon-card flex-1 p-7 overflow-hidden flex flex-col"><div className="mb-4"><span className="ribbon"><span className="cute text-4xl">📖 How to Play</span></span></div><FitBox className="flex-1 min-h-0"><GameRules game={g} big /></FitBox></div>
          <div className="neon-card w-80 p-5" />
        </div>
      </div>
    </div>
  )
  return (
    <div className="min-h-screen p-4 flex gap-5 items-start" style={{ width: 'max-content', zoom: Number(q.get('z') || 0.5) }}>
      <div style={{ width: 1280, height: 720, position: 'relative', overflow: 'hidden', borderRadius: 18, border: '4px solid #24292e' }}><NeonBackdrop count={8} /><div className="tvroot tv-stage" style={{ position: 'absolute', inset: 0 }}>{gameBg(g, v.mg) && <MapStage src={gameBg(g, v.mg)} />}<TVHeader v={v} t={t} /><G.TV v={v} t={t} name={name} /></div></div>
      {phone('a')}{phone(who)}
    </div>
  )
}
