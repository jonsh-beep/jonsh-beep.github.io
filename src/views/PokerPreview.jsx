// Dev/QA only, reached through #/pv?g=poker — the poker TV and the phone's seat picker from a local table (no network).
//   &n=10 players · &s=12 calls after the cut · &phase=cut · &allin=1 everyone all-in (side pots) · &z=0.5 zoom
import { useState } from 'react'
import TVScreen, { TVHeader } from './TVScreen.jsx'
import { Lobby } from './Play.jsx'
import * as P from '../poker/engine'

const AV = ['🐈‍⬛', '👴', '👧', '🐇', '🧣', '🌱', '🧑‍🌾', '☁️', '🐼', '🦊']
const NAMES = ['小黑', '师父', '丸子', '兔兔', '围巾', '嫩芽', '阿农', '云朵', '团子', '狐狸']
const t = (zh) => zh

function deal(q) {
  const n = Math.max(2, Math.min(P.MAX_SEATS, Number(q.get('n') || P.MAX_SEATS)))
  const table = P.createTable({ sb: 1, bb: 2 })
  for (let i = 0; i < n; i++) {
    P.addPlayer(table, { id: 'p' + i, name: NAMES[i], avatar: AV[i] })
    P.sit(table, 'p' + i, i, 200 + i * 40)
  }
  P.startHand(table)
  if (q.get('phase') === 'cut') return table
  P.cutDeck(table, 20)
  if (q.get('allin')) for (let i = 0; i < n * 2 && table.toAct; i++) { if (P.act(table, table.toAct, 'allin')) P.act(table, table.toAct, 'call') }
  else for (let i = 0; i < Number(q.get('s') || 0) && table.toAct; i++) P.act(table, table.toAct, 'call')
  return table
}

export default function PokerPreview({ q }) {
  const [table] = useState(() => deal(q))
  const players = Object.values(table.players).map((p) => ({ ...p, connected: true, hasCards: p.hole.length > 0, hole: table.results?.revealed?.[p.id]?.hole || null }))
  const v = { ...table, players, stage: 'game', game: 'poker', room: 'TEST', pot: P.potTotal(table), cutDeadline: Date.now() + 20000 }
  // the last player has just arrived and is picking a seat
  const last = players[players.length - 1]
  const lobby = { ...v, stage: 'lobby', players: players.map((p) => (p === last ? { ...p, seat: null } : p)), seats: table.seats.map((id) => (id === last.id ? null : id)), canStart: true, votes: {} }
  return (
    <div className="min-h-screen p-4 flex gap-5 items-start" style={{ width: 'max-content', zoom: Number(q.get('z') || 0.5) }}>
      <div style={{ width: 1280, height: 720, position: 'relative', overflow: 'hidden', borderRadius: 18, border: '4px solid #24292e' }} className="tvroot"><TVScreen v={v} t={t} lang="zh" header={<TVHeader v={v} t={t} />} eggs={[]} /></div>
      <div style={{ width: 390, height: 780, position: 'relative', overflow: 'hidden', borderRadius: 28, border: '4px solid #24292e' }} className="phone-shell"><div className="h-full flex flex-col phone-theme"><Lobby pub={lobby} me={{ pid: last.id, isHost: false }} send={() => {}} panel /></div></div>
    </div>
  )
}
