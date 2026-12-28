import { useEffect, useRef } from 'react'
import { Avatar } from '../../components/art/Avatars'
import { secs, byIdOf, Spectator, Who, R, TVPanel } from '../ui'
import { say } from '../../utils/voiceModerator'
import * as E from './engine'
import { Tile, Picture, TINT } from './art'

export const id = 'crew', icon = '⛵', zh = '云舟寻宝', en = 'Cloud Ship Treasure', min = 2, max = 5
export { defaults } from './engine'
export const create = E.create, handle = E.handle, onTimer = E.onTimer, pub = E.pub, priv = E.priv

// what each crew member does, in a line
export const DOES = {
  mapper: ['上船时拿走藏宝图（别人手里的也拿过来）', 'On arrival: takes the treasure map, even from another captain'],
  stargazer: [`上船时：你船上每位画舆师 +${E.PER_MAPPER}`, `On arrival: +${E.PER_MAPPER} for each Mapmaker aboard`],
  cook: ['上船时：同一横排每位船员 +1（自己也算）', 'On arrival: +1 for each crew in the same row, the cook included'],
  fox: [`上船时 +${E.COIN.fox}，并且必须翻开旁边一名船员`, `On arrival: +${E.COIN.fox}, then must flip a crew member next to it`],
  crane: [`上船时再抽一张；终局每只 ${E.CRANE}`, `On arrival: draw one more tile; ${E.CRANE} each at the end`],
  firework: [`上船时 +${E.COIN.firework}；终局有 ${E.BOMBS} 个就出局`, `On arrival: +${E.COIN.firework}; ${E.BOMBS} or more at the end and you are out`],
  carpenter: [`终局：同排同列都没有爆竹匠，+${E.CARPENTER}`, `At the end: +${E.CARPENTER} if no Firework Maker shares its row or column`],
  lookout: [`终局：头顶没有别人，+${E.LOOKOUT}`, `At the end: +${E.LOOKOUT} if nobody is above`],
  rower: [`终局：有桨手的列数 ${E.ROWERS.slice(1).join('/')}`, `At the end: ${E.ROWERS.slice(1).join('/')} for 1–5 columns with a Rower`],
}
// the prize for filling each column, short enough to sit under it
export function prize(board, c, claimed, t) {
  if (board === 'cloud') return c === E.CLOUD.map ? t('图', 'map') : E.CLOUD.coins[c] ? `+${E.CLOUD.coins[c]}` : '—'
  if (board === 'whale') return claimed?.[c] === undefined ? `+${E.WHALE.first[c]}/${E.WHALE.later[c]}` : `+${E.WHALE.later[c]}`
  if (board === 'raft') return c === E.RAFT.map ? t('图', 'map') : c === E.RAFT.same.col ? t(`同${E.RAFT.same.coins}`, `same ${E.RAFT.same.coins}`) : c === E.RAFT.differ.col ? t(`异${E.RAFT.differ.coins}`, `mix ${E.RAFT.differ.coins}`) : '—'
  return c === E.ISLE.flat.col ? `+${E.ISLE.flat.coins}` : c === E.ISLE.perFull.col ? t('满列×2', 'full×2') : c === E.ISLE.perKind.col ? t('每种1', '1/kind') : c === E.ISLE.pay.col ? t('付1', 'pay 1') : '—'
}
export const BOARD_RULES = {
  cloud: [`第 2 列拿藏宝图；第 3 列 +${E.CLOUD.coins[2]}；第 5 列 +${E.CLOUD.coins[4]}`, `Column 2 takes the map; column 3 +${E.CLOUD.coins[2]}; column 5 +${E.CLOUD.coins[4]}`],
  whale: [`先填满某一列的人拿 ${E.WHALE.first.join('/')}，后来的人拿 ${E.WHALE.later.join('/')}（按 1–5 列）`, `First to fill a column takes ${E.WHALE.first.join('/')}, later ones ${E.WHALE.later.join('/')} (columns 1–5)`],
  raft: [`第 1 列拿藏宝图；终局第 2 列满且全是同一种 +${E.RAFT.same.coins}；第 4 列满且全不同 +${E.RAFT.differ.coins}`, `Column 1 takes the map; at the end a full column 2 of one kind +${E.RAFT.same.coins}, a full column 4 all different +${E.RAFT.differ.coins}`],
  isle: [`第 1 列 +${E.ISLE.flat.coins}；第 2 列每有一满列 +${E.ISLE.perFull.coins}；第 3 列每种船员 +${E.ISLE.perKind.coins}；第 5 列放入前付 ${E.ISLE.pay.coins}`, `Column 1 +${E.ISLE.flat.coins}; column 2 +${E.ISLE.perFull.coins} per full column; column 3 +${E.ISLE.perKind.coins} per kind in it; column 5 costs ${E.ISLE.pay.coins} to enter`],
}

export function Settings({ settings, set }) {
  const s = { ...E.defaults, ...settings }
  const Pick = ({ on, onClick, children }) => <button type="button" onClick={onClick} className={`flex-1 rounded-xl py-2 px-1 font-black ${on ? 'bg-amber-400 text-[#24292e]' : 'bg-white/15'}`}>{children}</button>
  return (
    <div className="flex flex-col gap-1">
      <div className="font-bold">船 / Ship</div>
      <div className="flex gap-2">{Object.entries(E.BOARDS).map(([k, b]) => <Pick key={k} on={s.board === k} onClick={() => set({ board: k })}>{b.zh} {b.en}</Pick>)}</div>
      <div className="font-bold">回合时间 / Turn timer</div>
      <div className="flex gap-2">{[25, 40, 60].map((n) => <Pick key={n} on={s.secs === n} onClick={() => set({ secs: n })}>{n}s</Pick>)}</div>
    </div>
  )
}

export function Rules({ big }) {
  return (
    <div className={`flex flex-col ${big ? 'text-xl gap-3' : 'text-base gap-3'}`}>
      <R k="目标 Goal">终局铜钱最多的船长获胜。 / Most coins at the end wins.</R>
      <R k="回合 Turn">抽一张双面船员。直接上船，或翻一次换另一面（翻了就不能反悔）。选一列，从下往上放。 / Draw a two-sided crew tile. Place it as it is, or flip it once (no going back). Pick a column; tiles stack from the bottom.</R>
      <R k="结束 End">有人填满 4 列，打完这一轮就结束。 / When someone fills 4 columns, finish the round.</R>
      <R k="爆竹 Fireworks">{`终局船上有 ${E.BOMBS} 个爆竹匠，整船出局。 / Three Firework Makers showing at the end sinks your ship.`}</R>
      {!big && E.KEYS.map((k) => (
        <div key={k} className="flex gap-2 items-center"><Tile k={k} w={40} t={(z) => z} /><R k={`${E.CREW[k].zh} ${E.CREW[k].en}`}>{`${DOES[k][0]} / ${DOES[k][1]}`}</R></div>
      ))}
    </div>
  )
}

// a ship: columns of places, bottom up, each column starting at its own height, with its prize underneath
export function Ship({ u, pid, w, t, pick, targets, onCol, onTile }) {
  const cols = E.BOARDS[u.board].cols, gap = Math.max(2, Math.round(w * 0.07))
  const top = Math.max(...cols.map(([lo, h]) => lo + h))
  return (
    <div className="flex justify-center" style={{ gap }}>
      {cols.map(([lo, h], c) => {
        const col = u.ships[pid][c], open = pick?.includes(c)
        const body = (
          <>
            <div className="flex flex-col-reverse" style={{ gap, height: top * w + (top - 1) * gap }}>
              {Array.from({ length: top }, (_, row) => {
                const i = row - lo
                if (i < 0 || i >= h) return <div key={row} style={{ width: w, height: w, flexShrink: 0 }} />
                if (col[i]) {
                  const hit = targets?.some((x) => x.c === c && x.i === i)
                  return hit
                    ? <button key={row} type="button" aria-label={`flip ${c + 1}-${i + 1}`} onClick={() => onTile(c, i)} style={{ height: w }}><Tile k={col[i]} w={w} t={t} glow /></button>
                    : <Tile key={row} k={col[i]} w={w} t={t} />
                }
                return <div key={row} style={{ width: w, height: w, flexShrink: 0, borderRadius: w * 0.18, border: `2px dashed ${open && i === col.length ? '#ffd166' : 'rgba(255,246,218,.45)'}`, background: open && i === col.length ? 'rgba(255,209,102,.3)' : 'rgba(0,0,0,.22)' }} />
              })}
            </div>
            <div className="font-black whitespace-nowrap text-center" style={{ fontSize: Math.max(9, w * 0.22), color: col.length >= h ? '#8ef0b0' : '#ffe39a', marginTop: 2 }}>{col.length >= h ? '✓' : prize(u.board, c, u.claimed, t)}</div>
          </>
        )
        return open
          ? <button key={c} type="button" aria-label={`column ${c + 1}`} onClick={() => onCol(c)} className="flex flex-col items-center">{body}</button>
          : <div key={c} className="flex flex-col items-center">{body}</div>
      })}
    </div>
  )
}

const WHY = { cook: ['掌勺', 'cook'], stargazer: ['观星', 'stars'], firework: ['爆竹', 'firework'], fox: ['灵狐', 'fox'], column: ['满列', 'column'], map: ['藏宝图', 'map'], toll: ['过路', 'toll'] }
const gains = (list, t) => list.map((g) => `${t(...WHY[g.why])} ${g.n > 0 ? '+' : ''}${g.n}`).join(' · ')
const lastTurn = (u) => [...u.events].reverse().find((e) => e.k === 'turn')

const PARTS = [['coins', '铜钱', 'Coins'], ['rowers', '桨手', 'Rowers'], ['carpenter', '木匠', 'Carpenter'], ['lookout', '瞭望', 'Lookout'], ['crane', '纸鹤', 'Crane'], ['raft', '竹筏', 'Raft']]
function Result({ u, by, t, big }) {
  const rows = u.order.slice().sort((a, b) => u.result[a].out - u.result[b].out || u.result[b].total - u.result[a].total)
  return (
    <div className={`flex flex-col gap-1 ${big ? 'text-xl' : 'text-sm'}`}>
      {rows.map((p) => {
        const r = u.result[p]
        return (
          <div key={p} className="rounded-2xl px-3 py-1.5" style={{ background: u.winner.includes(p) ? '#ffe39a' : '#faf6ec', color: '#24292e', border: '2px solid #24292e', textShadow: 'none' }}>
            <div className="flex justify-between gap-2 font-black"><span className="truncate">{u.winner.includes(p) && '🏆 '}<Who p={by[p]} /></span><span>{r.out ? t('💥 船炸了', '💥 Ship blew up') : r.total}</span></div>
            <div className="flex flex-wrap gap-x-3 opacity-80" style={{ fontSize: big ? 15 : 12 }}>{PARTS.filter(([k]) => r[k]).map(([k, z, e]) => <span key={k}>{t(z, e)} {r[k]}</span>)}{u.map === p && <span>🗺️</span>}</div>
          </div>
        )
      })}
    </div>
  )
}

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  if (!m) return <Spectator t={t} />
  const by = byIdOf(pub.players), mine = me.pid, last = lastTurn(u)
  const w = 52
  return (
    <div className="flex-1 flex flex-col p-3 gap-2 overflow-auto">
      <div className="flex justify-between items-center font-black text-sm">
        <span>{t(`第 ${u.round} 轮`, `Round ${u.round}`)} · {t(`剩 ${u.bag} 张`, `${u.bag} tiles left`)}</span>
        <span className="text-amber-300">{u.deadline ? `⏱ ${secs(u.deadline)}s` : ''}</span>
        <span>🪙 {u.coins[mine]} {u.map === mine && '🗺️'}</span>
      </div>
      {u.final && u.phase !== 'over' && <div className="rounded-xl px-2 py-1 text-center text-sm font-black" style={{ background: '#ffd166', color: '#24292e', textShadow: 'none' }}>⚑ {t('最后一轮！', 'Last round!')}</div>}

      {u.phase === 'over' ? <Result u={u} by={by} t={t} /> : m.mine ? (
        u.phase === 'fox' ? <div className="text-center cute text-xl text-amber-300">{t('灵狐：点一名发光的船员，把它翻面', 'Spirit Fox: tap a glowing crew member to flip it')}</div> : u.hand && (
          <div className="rounded-2xl bg-white/10 p-2 flex items-center gap-3 pop" key={`${u.turnNo}-${u.hand.face}`}>
            <Tile k={u.hand.face} w={76} t={t} />
            <div className="flex-1 min-w-0 flex flex-col gap-1">
              <div className="text-sm font-bold leading-tight">{t(...DOES[u.hand.face])}</div>
              {m.canFlip
                ? <button type="button" onClick={() => send({ a: 'flip' })} className="btn bg-violet-500 !py-2">🔄 {t('翻一次看另一面', 'Flip to the other side')}</button>
                : <div className="text-xs font-black text-amber-300">{t('翻过了，就用这一面', 'Flipped: this face it is')}</div>}
              <div className="text-xs opacity-80">{t('点下面的一列放进去', 'Tap a column below to place it')}</div>
            </div>
          </div>
        )
      ) : (
        <div className="rounded-2xl bg-white/10 p-2 flex items-center gap-3 justify-center">
          {u.hand && <Tile k={u.hand.face} w={54} t={t} />}
          <div className="font-black">{t('等待', 'Waiting for')} <Who p={by[u.turn]} />…</div>
        </div>
      )}

      <Ship u={u} pid={mine} w={w} t={t} pick={m.cols} targets={m.targets} onCol={(c) => send({ a: 'place', c })} onTile={(c, i) => send({ a: 'turn', c, i })} />
      {last?.gain?.length > 0 && u.phase !== 'over' && <div className="text-center text-xs font-bold opacity-80"><Who p={by[last.pid]} />: {gains(last.gain, t)}</div>}

      <div className="rounded-2xl bg-white/10 p-2 text-sm">
        {u.order.map((p) => <div key={p} className="flex justify-between gap-2"><span className="truncate"><Who p={by[p]} /></span><b className="whitespace-nowrap">{u.map === p && '🗺️ '}🧨{u.ships[p].flat().filter((k) => k === 'firework').length} · 🪙{u.coins[p]}</b></div>)}
      </div>
      <div className="rounded-2xl p-2 text-xs" style={{ background: '#faf6ec', color: '#24292e', border: '2px solid #24292e', textShadow: 'none' }}>
        <div className="font-black">{t(E.BOARDS[u.board].zh, E.BOARDS[u.board].en)}: {t(...BOARD_RULES[u.board])}</div>
        {E.KEYS.map((k) => <div key={k} className="flex gap-1.5 items-center py-0.5"><span className="rounded-md shrink-0" style={{ background: TINT[k], lineHeight: 0 }}><Picture k={k} size={22} /></span><span><b>{t(E.CREW[k].zh, E.CREW[k].en)}</b> {t(...DOES[k])}</span></div>)}
      </div>
    </div>
  )
}

// ---- TV ----
function useCalls(u, name) {
  const last = useRef(u.events.at(-1)?.seq || 0)
  useEffect(() => {
    for (const e of u.events) {
      if (e.seq <= last.current) continue
      last.current = e.seq
      const who = e.pid ? name(e.pid) : ''
      if (e.k === 'map' && e.from) say(`${who}抢走了藏宝图！`, `${who} grabs the treasure map!`, { priority: 1 })
      else if (e.k === 'map') say(`${who}拿到藏宝图`, `${who} takes the treasure map`)
      else if (e.k === 'danger') say(`小心！${who}船上第三个爆竹匠了！`, `Careful! A third firework maker on ${who}'s ship!`, { priority: 2 })
      else if (e.k === 'final') say(`${who}填满四列，最后一轮！`, `${who} has filled four columns: last round!`, { priority: 2 })
    }
  }, [u.events, name])
}

export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players), n = u.order.length, last = lastTurn(u)
  useCalls(u, name)
  // four or five captains sit in two rows, so the crew stay big enough to make out
  const two = n > 3, per = two ? 3 : n
  const each = Math.floor((902 - (per - 1) * 8) / per)
  const w = two ? 46 : Math.min(64, Math.floor((each - 16) / 5.5))
  return (
    <>
      {u.phase === 'over' ? (
        <div className="tvpanel absolute p-4 overflow-hidden" style={{ left: 16, top: 64, width: 902, height: 640 }}><div className="cute text-3xl mb-2">🏆 {t('终局结算', 'Final count')}</div><Result u={u} by={by} t={t} big /></div>
      ) : u.order.map((p, i) => {
        const fireworks = u.ships[p].flat().filter((k) => k === 'firework').length
        const stats = <><span className="cute text-3xl whitespace-nowrap">🪙{u.coins[p]} {u.map === p && '🗺️'}</span><span className="text-sm font-bold whitespace-nowrap">🧨 {fireworks}/{E.BOMBS}</span></>
        return (
          <div key={p} className="tvpanel absolute flex flex-col items-center gap-1 overflow-hidden" style={{ left: 16 + (i % per) * (each + 8), top: 64 + (two ? Math.floor(i / per) * 324 : 0), width: each, height: two ? 316 : 640, paddingTop: two ? 4 : 8, boxSizing: 'border-box', outline: u.turn === p ? '6px solid #f2a93a' : 'none' }}>
            {two ? <div className="flex items-center justify-center gap-2 w-full px-2"><Avatar a={by[p]?.avatar} size={36} /><span className="font-black text-lg truncate min-w-0">{by[p]?.name}</span>{stats}</div> : <>
              <Avatar a={by[p]?.avatar} size={54} />
              <div className="font-black text-lg truncate max-w-full px-1">{by[p]?.name}</div>
              {stats}
            </>}
            <div className="flex-1 flex items-end"><div className="rounded-2xl p-1.5" style={{ background: '#2b4a63' }}><Ship u={u} pid={p} w={w} t={t} /></div></div>
            {/* in two rows there is no room under the ship: the last turn is told in the side panel instead */}
            {!two && <div className="text-xs font-bold text-center px-1" style={{ minHeight: 32 }}>{last?.pid === p ? gains(last.gain, t) : ''}</div>}
          </div>
        )
      })}
      <TVPanel tall>
        <div className="flex flex-col items-center gap-2 text-center h-full">
          <div className="cute text-2xl">⛵ {t(E.BOARDS[u.board].zh, E.BOARDS[u.board].en)}</div>
          <div className="text-sm font-bold">{t(...BOARD_RULES[u.board])}</div>
          {u.phase !== 'over' && <>
            <div className="cute text-xl">{t('轮到', 'Turn:')} {name(u.turn)} ⏱ {secs(u.deadline)}</div>
            {u.hand ? <div key={`${u.turnNo}-${u.hand.face}`} className="die-toss flex flex-col items-center gap-1">
              <Tile k={u.hand.face} w={120} t={t} />
              <div className="text-sm font-bold">{t(...DOES[u.hand.face])}</div>
              {u.hand.flipped && <div className="text-sm font-black" style={{ color: '#c0392b' }}>🔄 {t('翻过了', 'Flipped')}</div>}
            </div> : <div className="cute text-xl">{u.phase === 'fox' ? t('🦊 灵狐在翻人…', '🦊 The fox is flipping…') : ''}</div>}
            {u.final && <div className="rounded-xl px-3 py-1 font-black" style={{ background: '#ffd166', color: '#24292e', textShadow: 'none' }}>⚑ {t('最后一轮！', 'Last round!')}</div>}
          </>}
          {two && u.phase !== 'over' && last?.gain.length > 0 && <div className="text-sm font-bold">{name(last.pid)}: {gains(last.gain, t)}</div>}
          <div className="mt-auto text-sm font-black">{t(`第 ${u.round} 轮 · 袋里 ${u.bag} 张`, `Round ${u.round} · ${u.bag} tiles in the bag`)}</div>
          <div className="text-xs font-bold">{t(`有图的人每回合末 +${E.MAP_COIN}`, `The map holder gets +${E.MAP_COIN} at the end of their turn`)}</div>
        </div>
      </TVPanel>
    </>
  )
}
