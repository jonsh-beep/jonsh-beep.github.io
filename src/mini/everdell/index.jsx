import { useState } from 'react'
import { Avatar } from '../../components/art/Avatars'
import { Sprite } from '../../components/art/Art'
import { byIdOf, Spectator, R, RulesBox } from '../ui'
import { INK, useModerator, Panel, Ranking, Feed, PhoneHead, Note } from '../sixui'
import { secs } from '../ui'
import * as E from './engine'

export const id = 'everdell', icon = '🌳', zh = '妖灵幽谷', en = 'Spirit Glade', min = 2, max = 10
export { defaults } from './engine'
export function Settings({ settings, set }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="font-bold">版本 / Edition</div>
      <div className="flex gap-2">{[['standard', '标准版', 'Standard', '约 20 分钟'], ['abyss', '深渊版', 'Abyss', '约 45 分钟']].map(([k, zh, en, len]) => <button key={k} onClick={() => set({ mode: k })} aria-pressed={(settings.mode || 'standard') === k} className={`flex-1 rounded-xl py-2 font-black leading-tight ${(settings.mode || 'standard') === k ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{zh} {en}<br /><span className="text-xs opacity-80">{len}</span></button>)}</div>
    </div>
  )
}
export const create = E.create, handle = E.handle, onTimer = E.onTimer, pub = E.pub, priv = E.priv

// painted art exists for the base cards; the deep ones show their sign until theirs is drawn
const Art = ({ k, w, h }) => (E.CARD[k].deep ? <span className="flex items-center justify-center rounded-lg" style={{ width: w, height: h, fontSize: h * 0.72, background: 'linear-gradient(160deg, #1f3b73, #4b2a6b)' }}>{E.CARD[k].icon}</span> : <Sprite name={`gl-${k}`} w={w} h={h} />)

const chip = (r, n) => <span key={r} className="inline-flex items-center font-black whitespace-nowrap">{E.RES_INFO[r][2]}{n}</span>

export function WoodCard({ k, t, w = 100, free, dim }) {
  const c = E.CARD[k], critter = c.type === 'critter'
  return (
    <span className="no-outline inline-flex shrink-0 flex-col items-center justify-between font-black py-1" style={{ width: w, height: w * 1.25, borderRadius: w * 0.1, background: critter ? '#ffe9d2' : '#e9f2d8', border: `3px solid ${free ? '#E8833A' : INK}`, color: INK, textShadow: 'none', opacity: dim ? 0.55 : 1, fontSize: Math.max(10, w * 0.12), boxShadow: '0 3px 5px rgba(0,0,0,.3)' }}>
      <Art k={k} w={w * 0.9} h={w * 0.56} />
      <span className="text-center leading-tight px-0.5">{t(c.zh, c.en)}</span>
      <span className="flex gap-1">{free ? t('免费入住', 'FREE') : Object.entries(c.cost).map(([r, n]) => chip(r, n))}</span>
      <span className="flex gap-1 items-center"><span className="rounded-full px-1.5" style={{ background: '#ffd166' }}>★{c.vp}</span>{c.prod && <span className="rounded-full px-1" style={{ background: '#a8dc9c' }}>♻{Object.entries(c.prod).map(([r, n]) => `${E.RES_INFO[r][2]}${n}`)}</span>}</span>
    </span>
  )
}

export function Rules({ big }) {
  return <RulesBox big={big}>
    <R k="目标 Goal">建起分数最高的林间小城（标准版最多 10 张，深渊版 15 张）。 / Build the most valuable woodland city (10 cards; 15 in the Abyss edition).</R>
    <R k="回合 Turn">三选一：派 1 名工人采集、打出 1 张牌、或进入下一季节。 / One of: send a worker to gather, play a card, or move to the next season.</R>
    <R k="出牌 Cards">手牌或公共林地的牌都能打。建筑用木材、琥珀、卵石；居民用浆果。 / Play from hand or the Meadow. Buildings cost timber, amber, pebble; critters cost berries.</R>
    <R k="配对 Pair">有了对应建筑，它的居民可免费入住一次。 / Own a building and its matching critter moves in free, once.</R>
    <R k="人数 Players">2–10 人，各玩各的。5 人起：牌堆更大，公共林地 8 张，每个采集点可站人数一半（向上取整），限时缩短（5–6 人 40 秒，7–10 人 30 秒）。 / 2–10 players, everyone for themselves. From 5: a bigger deck, an 8-card Meadow, each spot holds half the table (rounded up), and a shorter turn (40s with 5–6, 30s with 7–10).</R>
    <R k="季节 Season">春→夏→秋：收回工人、多 1 名工人、绿色♻牌生产、摸 2 张。秋季再「结束」即收工。 / Spring→Summer→Autumn: workers return, +1 worker, ♻ cards produce, draw 2. After autumn you finish.</R>
    <R k="深渊版 Abyss">多两季：冬、深渊（工人最多 5 名，每季摸 3 张）。第一个人入冬时深渊裂开：出现「结晶」采集点和深渊牌，入冬后才能建。 / Two more seasons, Winter and Abyss (5 workers at most, draw 3). When the first player reaches Winter the rift opens: a crystal spot and deep cards, buildable from Winter on.</R>
    <R k="深渊牌 Deep cards">灯塔：每有一座别的建筑 +1★。灯笼鱼：每有一位别的居民 +1★。海龟长老：每有一张别的深渊牌 +1★。深渊之门值 16★。 / Lighthouse +1★ per other building. Lantern Fish +1★ per other critter. Elder Turtle +1★ per other deep card. The Gate of the Deep is worth 16★.</R>
    <R k="大奖 Awards">深渊版结束时：居民最多、建筑最多、♻生产牌最多，各 +6★（并列都得）。 / At the end of the Abyss edition: most critters, most buildings, most ♻ producers, +6★ each (ties all score).</R>
    <R k="亚军奖 Runner-up">只在 5 人及以上的深渊版：每项大奖第二多的人 +3★（并列都得）。 / Abyss edition with 5 or more: second place in each award also scores +3★ (ties all score).</R>
  </RulesBox>
}

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  const [sel, setSel] = useState(null)
  const big = E.bigTable(u.order.length)
  // at a big table the wait is long, so a card picked ahead of time stays picked until your turn
  const key = `${big ? !!m?.mine : u.turn}-${u.res[me.pid]?.berry}-${u.city[me.pid]?.length}`
  const [k0, setK0] = useState(key)
  if (k0 !== key) { setK0(key); setSel(null) }
  if (!m) return <Spectator t={t} />
  const by = byIdOf(pub.players), season = u.season[me.pid]
  const picked = sel && [...m.meadow, ...m.hand].find((c) => c.uid === sel.uid) // it may have been taken since
  const wait = big && !u.done[me.pid] ? turnsUntil(u, me.pid) : 0
  const row = (list, from) => (
    <div className="grid grid-cols-3 gap-2 justify-items-center">
      {list.map((c) => <button key={c.uid} onClick={() => setSel({ ...c, from })} className="rounded-xl p-0.5" style={{ background: sel?.uid === c.uid ? '#E8833A' : 'transparent' }}><WoodCard k={c.k} t={t} w={96} free={c.free} dim={m.mine && !c.can} /></button>)}
    </div>
  )
  return (
    <div className="flex-1 flex flex-col p-3 gap-2 overflow-auto">
      <PhoneHead left={t(`${E.SEASONS[season][0]}季 · 工人 ${u.workers[me.pid] - u.placed[me.pid].length}/${u.workers[me.pid]}`, `${E.SEASONS[season][1]} · workers ${u.workers[me.pid] - u.placed[me.pid].length}/${u.workers[me.pid]}`)} right={<>★ {u.scores[me.pid]}</>} deadline={u.deadline} />
      <div className="rounded-2xl bg-white/10 p-2 flex justify-around text-xl">{E.resOf(u.mode).map((r) => chip(r, u.res[me.pid][r]))}<span className="text-base font-black">🏘 {u.city[me.pid].length}/{u.cityMax}</span></div>
      {u.phase === 'turn' && <Note hot={m.mine}>{m.mine ? t('轮到你了', 'Your turn') : u.done[me.pid] ? t('你已收工', 'You are finished') : t(`${by[u.turn]?.name} 的回合`, `${by[u.turn]?.name}'s turn`)}{wait > 0 && !m.mine && t(`，再过 ${wait} 手到你`, `, you are ${wait} ${wait === 1 ? 'turn' : 'turns'} away`)}</Note>}
      {m.mine && <>
        <div className={`grid gap-1.5 ${u.mode === 'abyss' ? 'grid-cols-5' : 'grid-cols-4'}`}>
          {Object.entries(E.spotsOf(u.mode)).map(([s, n]) => <button key={s} disabled={!m.spots.includes(s)} onClick={() => send({ a: 'work', spot: s })} className="rounded-xl bg-white/15 py-2 font-black disabled:opacity-35"><span className="text-2xl">{E.RES_INFO[s][2]}</span><br />+{n}</button>)}
        </div>
        <button onClick={() => send({ a: 'season' })} className="btn bg-amber-400 !py-2">{season >= E.MODES[u.mode].seasons - 1 ? t('收工（结束我的游戏）', 'Finish') : t(`进入${E.SEASONS[season + 1][0]}季`, `On to ${E.SEASONS[season + 1][1]}`)}</button>
        {picked && <button disabled={!picked.can} onClick={() => { send({ a: 'play', from: sel.from, uid: picked.uid }); setSel(null) }} className="btn bg-emerald-500 sticky top-0 z-10 disabled:opacity-40">{picked.can ? t(`打出 ${E.CARD[picked.k].zh}`, `Play ${E.CARD[picked.k].en}`)
          : u.city[me.pid].length >= u.cityMax ? t('小城已满', 'Your city is full')
            : E.CARD[picked.k].deep && season < E.DEEP_FROM ? t(`${E.SEASONS[E.DEEP_FROM][0]}季起才能建`, `Opens in ${E.SEASONS[E.DEEP_FROM][1]}`) : t('资源不足', 'Cannot afford')}</button>}
      </>}
      {u.phase === 'over' && <div className="rounded-2xl bg-white/10 p-3 text-center cute text-3xl">★ {u.scores[me.pid]}{(u.awards || []).filter((a) => E.awardPoints(a, me.pid)).map((a) => <div key={a.key} className="text-lg">🏅 {t(a.zh, a.en)} +{E.awardPoints(a, me.pid)}</div>)}</div>}
      <b className="text-sm">🌿 {t('公共林地', 'Meadow')}</b>
      {row(m.meadow, 'meadow')}
      <b className="text-sm">✋ {t('手牌', 'Your hand')}（{m.hand.length}）</b>
      {row(m.hand, 'hand')}
    </div>
  )
}

// how many other players move before pid does (players who have finished are skipped)
function turnsUntil(u, pid) {
  const open = u.order.filter((p) => !u.done[p] || p === u.turn)
  return (open.indexOf(pid) - open.indexOf(u.turn) + open.length) % open.length
}

// 5-10 players: two columns of compact towns under the meadow, all inside 1280x720
function BigTowns({ u, by, t, name }) {
  const rows = Math.ceil(u.order.length / 2)
  const h = Math.min(120, Math.floor((452 - (rows - 1) * 6) / rows)), tallSlot = h > 100
  const slim = u.cityMax > 10, gap = slim ? 2 : 3, w = slim ? 29 : 44, sh = tallSlot ? 66 : 40
  return (
    <div className="absolute grid grid-cols-2" style={{ left: 15, width: 995, top: 260, columnGap: 8, rowGap: 6 }}>
      {u.order.map((p) => {
        const turn = u.turn === p && u.phase === 'turn'
        return (
          <div key={p} className="tvpanel flex flex-col justify-center gap-0.5 px-2 min-w-0" style={{ height: h, borderRadius: 18, boxShadow: turn ? '0 0 0 4px #f6a81f' : undefined }}>
            <div className="flex items-center gap-2">
              <Avatar a={by[p]?.avatar} size={34} />
              <span className="min-w-0 flex-1">
                <span className="flex gap-2 leading-4"><b className="truncate text-sm">{name(p)}</b><b className="text-sm whitespace-nowrap">{u.done[p] ? t('收工', 'done') : t(E.SEASONS[u.season[p]][0], E.SEASONS[u.season[p]][1])}{turn && <span className="text-amber-300"> ⏱{secs(u.deadline)}</span>}</b></span>
                <span className="flex gap-2 text-sm leading-4 font-bold whitespace-nowrap">{E.resOf(u.mode).map((r) => chip(r, u.res[p][r]))}<span className="ml-auto">👷{u.workers[p] - u.placed[p].length} 🎴{u.handCount[p]} ★{u.scores[p]}</span></span>
              </span>
            </div>
            <div className="flex" style={{ gap }}>
              {Array.from({ length: u.cityMax }, (_, i) => {
                const c = u.city[p][i], d = c && E.CARD[c.k]
                return <span key={i} className={`no-outline flex flex-col items-center justify-center font-black shrink-0 ${c ? 'pop' : ''}`} style={{ width: w, height: sh, borderRadius: 7, background: c ? (d.deep ? '#d9d2f5' : d.type === 'critter' ? '#ffe9d2' : '#e9f2d8') : 'transparent', border: `2px ${c ? 'solid' : 'dashed'} ${c ? INK : 'rgba(36,41,46,.3)'}`, color: INK, textShadow: 'none', fontSize: 10, lineHeight: '11px' }}>{c && <><Art k={c.k} w={w - 5} h={sh - 16} /><span>★{d.vp}</span></>}</span>
              })}
            </div>
          </div>
        )
      })}
    </div>
  )
}

export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players), tall = u.order.length <= 2, big = E.bigTable(u.order.length)
  const after = big && u.phase === 'turn' ? u.order.filter((p) => !u.done[p] && turnsUntil(u, p) === 1)[0] : null
  const faces = (ids) => (ids.length ? ids.map((p) => <Avatar key={p} a={by[p]?.avatar} size={20} />) : '—')
  useModerator(u.events, name)
  return (
    <>
      <div className="absolute flex justify-center gap-3" style={{ left: 5, width: 1010, top: 62 }}>
        {u.meadow.map((c) => <span key={c.uid} className="pop"><WoodCard k={c.k} t={t} w={big ? 100 : 112} /></span>)}
      </div>
      <div className="absolute flex justify-center gap-3" style={{ left: 5, width: 1010, top: big ? 192 : 210 }}>
        {Object.entries(E.spotsOf(u.mode)).map(([s, n]) => (
          <div key={s} className={`tvpanel flex items-center justify-center px-2 ${big ? 'flex-col' : 'gap-2'}`} style={{ width: u.mode === 'abyss' ? 190 : 232, height: 62 }}>
            {big ? <b className="leading-6 whitespace-nowrap"><span style={{ fontSize: 20, textShadow: 'none' }}>{E.RES_INFO[s][2]}</span> {t(...E.RES_INFO[s].slice(0, 2))} +{n} <span className="text-sm opacity-70">{u.order.filter((p) => u.placed[p].includes(s)).length}/{E.spotCap(u.order.length)}</span></b> : <>
              <span style={{ fontSize: 40, textShadow: 'none' }}>{E.RES_INFO[s][2]}</span>
              <b>{t(...E.RES_INFO[s].slice(0, 2))} +{n}</b>
            </>}
            <span className="flex" style={big ? { height: 28 } : undefined}>{u.order.filter((p) => u.placed[p].includes(s)).map((p) => <span key={p} className="pop"><Avatar a={by[p]?.avatar} size={big ? 28 : 34} /></span>)}</span>
          </div>
        ))}
      </div>
      {big ? <BigTowns u={u} by={by} t={t} name={name} /> : <div className="absolute flex flex-col gap-2" style={{ left: 15, width: 995, top: 280 }}>
        {u.order.map((p) => {
          const turn = u.turn === p && u.phase === 'turn'
          return (
            <div key={p} className="tvpanel flex items-center gap-2 px-2" style={{ height: tall ? 140 : 84, borderRadius: 22, boxShadow: turn ? '0 0 0 5px #f6a81f' : undefined }}>
              <div className="flex items-center gap-2" style={{ width: 280 }}>
                <Avatar a={by[p]?.avatar} size={tall ? 66 : 52} />
                <span className="min-w-0 flex-1">
                  <b className="block truncate leading-5">{name(p)} · {u.done[p] ? t('收工', 'done') : t(E.SEASONS[u.season[p]][0], E.SEASONS[u.season[p]][1])}{turn && <span className="text-amber-300"> ⏱{secs(u.deadline)}</span>}</b>
                  <span className="flex gap-2 text-base">{E.resOf(u.mode).map((r) => chip(r, u.res[p][r]))}</span>
                  <span className="text-sm font-bold">👷{u.workers[p] - u.placed[p].length} · 🎴{u.handCount[p]} · ★{u.scores[p]}</span>
                </span>
              </div>
              <div className="flex flex-1" style={{ gap: u.cityMax > 10 ? 2 : 4 }}>
                {Array.from({ length: u.cityMax }, (_, i) => {
                  const c = u.city[p][i], d = c && E.CARD[c.k], slim = u.cityMax > 10, w = slim ? 44 : 65
                  return <span key={i} className={`no-outline flex flex-col items-center justify-center font-black ${c ? 'pop' : ''}`} style={{ width: w, height: tall ? 100 : 70, borderRadius: 10, background: c ? (d.deep ? '#d9d2f5' : d.type === 'critter' ? '#ffe9d2' : '#e9f2d8') : 'transparent', border: `2px ${c ? 'solid' : 'dashed'} ${c ? INK : 'rgba(36,41,46,.3)'}`, color: INK, textShadow: 'none', fontSize: 11 }}>{c && <><Art k={c.k} w={w - 5} h={tall ? 54 : 38} />{!slim && <span className="text-center leading-tight">{t(d.zh, d.en)}</span>}<span>★{d.vp}</span></>}</span>
                })}
              </div>
            </div>
          )
        })}
      </div>}
      <Panel id="everdell" icon="🌳" title={t('妖灵幽谷', 'Spirit Glade')}>
        <div className="text-sm font-bold">{u.phase === 'over' ? t('🏆 最终得分', '🏆 Final score') : t(`轮到 ${name(u.turn)}`, `${name(u.turn)}'s turn`)}</div>
        {after && after !== u.turn && <div className="text-sm font-bold opacity-70 truncate">{t(`下一位 ${name(after)}`, `Next: ${name(after)}`)}</div>}
        <Ranking order={u.order} scores={u.scores} by={by} unit=" ★" />
        {u.mode === 'abyss' && <div className="text-sm font-bold mt-1">🌀 {t('深渊版', 'Abyss')}{u.deepOpen ? t(' · 裂隙已开', ' · rift open') : ''}{(u.awards || []).map((a) => (big
          ? <div key={a.key} className="flex flex-wrap items-center">🏅 {t(a.zh, a.en)} +{E.AWARD} {faces(a.who)}<span className="ml-1">+{E.AWARD_2} {faces(a.second || [])}</span></div>
          : <div key={a.key}>🏅 {t(a.zh, a.en)}: {a.who.map(name).join('、') || '—'}</div>))}</div>}
        {!(big && u.awards) && <Feed events={u.events} name={name} t={t} n={big ? (u.mode === 'abyss' ? 2 : 3) : 5} />}
      </Panel>
    </>
  )
}
