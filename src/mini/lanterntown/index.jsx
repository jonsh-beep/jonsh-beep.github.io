import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Avatar } from '../../components/art/Avatars'
import { secs, byIdOf, Spectator, Who, R, TVPanel, PhoneTabs, ActionDock } from '../ui'
import { say } from '../../utils/voiceModerator'
import { useT } from '../../i18n'
import * as E from './engine'
import { GOODS, GOOD, BUILDS, BUILD_KEYS, TARGET, BIG, BIG_TARGET, BIG_T, targetFor, ROUND_CAP, STORE, OFFERS, ROAD, ROAD_BONUS, STALL, total, count, shareGood, overflow } from './engine'
import FullRules from '../../rules/FullRules'

export const id = 'lanterntown', icon = '🏘️', zh = '灯镇', en = 'Lantern Town', min = 2, max = 10
export { defaults } from './engine'
export const rulesInGame = true // the rules button sits in this game's own top bar
export const create = E.create, handle = E.handle, onTimer = E.onTimer, resume = E.resume, pub = E.pub, priv = E.priv

// ---- art ----
const ART = { wood: '🪵', brick: '🧱', rice: '🌾', cloth: '🧵', stone: '🪨', gold: '🪙', path: '🛤️', house: '🏠', pavilion: '🏯', lantern: '🏮', bridge: '🌉', trade: '🤝' }
const PAINTED = true
export const Art = ({ k, size = 40 }) => (PAINTED
  ? <img src={`${import.meta.env?.BASE_URL || './'}assets/lanterntown/${k}.webp`} alt="" aria-hidden draggable={false} style={{ width: size, height: size, objectFit: 'contain', maxWidth: 'none', display: 'inline-block', flexShrink: 0 }} />
  : <span aria-hidden style={{ display: 'inline-block', width: size, height: size, fontSize: size * 0.82, lineHeight: `${size}px`, textAlign: 'center', flexShrink: 0 }}>{ART[k]}</span>)

const INK = '#24292e'
const PAPER = { background: '#faf6ec', color: INK, border: `3px solid ${INK}`, textShadow: 'none' }
const TINT = { wood: '#ecd9bd', brick: '#f8cfc2', rice: '#fdf0b8', cloth: '#dcd3f6', stone: '#d5dde2', gold: '#ffd76a' }

const name1 = (g, t) => t(GOOD[g].zh, GOOD[g].en)
const bname = (k, t) => t(BUILDS[k].zh, BUILDS[k].en)
const bag = (x, t) => Object.entries(x).filter(([, n]) => n).map(([g, n]) => `${name1(g, t)}×${n}`).join(t('、', ', '))
const signed = (d, t) => Object.entries(d).filter(([, n]) => n).map(([g, n]) => `${name1(g, t)}${n > 0 ? '+' : '−'}${Math.abs(n)}`).join(' ')

function Die({ face, size = 64, sel, onClick, label }) {
  const { t } = useT()
  const El = onClick ? 'button' : 'div'
  return (
    <El onClick={onClick} {...(onClick ? { type: 'button', 'aria-pressed': !!sel } : {})} className="no-outline rounded-2xl flex flex-col items-center justify-center leading-none shrink-0" style={{ width: size, height: size + 6, background: TINT[face], color: INK, border: `3px solid ${sel ? '#d9372b' : INK}`, boxShadow: sel ? '0 0 0 4px #ff9c8f' : '0 4px 0 rgba(36,41,46,.4)', transform: sel ? 'translateY(-6px)' : 'none', textShadow: 'none' }}>
      <Art k={face} size={Math.round(size * 0.55)} />
      <b style={{ fontSize: Math.max(14, size * 0.2) }}>{label ?? name1(face, t)}</b>
    </El>
  )
}

// ---- rules: every die face, build and number, read from the game's own numbers ----
export function Rules({ big }) {
  const { t } = useT()
  const card = { ...PAPER, border: `2px solid ${INK}` }
  const cost = (k) => Object.entries(BUILDS[k].cost).map(([g, n]) => `${name1(g, t)}×${n}`).join(' + ')
  return (
    <div className={big ? 'grid grid-cols-2 gap-x-6 gap-y-2 text-lg' : 'flex flex-col gap-3 text-base'}>
      <div className="flex flex-col gap-2">
        <R k="目标 Goal">{`盖起灯镇，最先冲到 ${TARGET} 分。有人到 ${TARGET} 分后，把这一轮走完（大家回合数一样），分最高的人赢。 / Build the town and reach ${TARGET} points. Once someone has ${TARGET}, the round is finished so everyone has had the same number of turns, and the highest score wins.`}</R>
        <R k="大桌 Big table">{`${BIG}–10 人：目标改为 ${BIG_TARGET} 分，时间更短（掷骰 ${BIG_T.roll / 1000} 秒、选骰 ${BIG_T.dice / 1000} 秒、选金 ${BIG_T.gold / 1000} 秒、建造和换货 ${BIG_T.build / 1000} 秒），石桥照样是“人数减 1”座。 / ${BIG}–10 players: the goal is ${BIG_TARGET} points and the clocks are shorter (roll ${BIG_T.roll / 1000}s, pick dice ${BIG_T.dice / 1000}s, gold ${BIG_T.gold / 1000}s, build and trade ${BIG_T.build / 1000}s). Bridges are still (players - 1).`}</R>
        <R k="开局 Start">大家的仓库都是空的，每一轮重新抽出手顺序，屏幕会写下一个是谁。 / Every store starts empty. The turn order is drawn afresh every round; the screen shows who is next.</R>
        <R k="掷骰 Roll">轮到你时掷 5 颗货物骰子。之后可以点选任意几颗重掷 1 次（每盏花灯再加 1 次）。次数用完，骰子自动收下。 / On your turn roll 5 goods dice. You may then pick any of them and re-roll once (each Lantern adds one more). When re-rolls run out the dice are collected.</R>
        <R k="货物 Faces">六个面：木、砖、米、布、石、金。金是万能面：收货时由掷骰的人决定它变成哪一种货（木、砖、米、布、石）。 / Six faces: Wood, Brick, Rice, Cloth, Stone, Gold. Gold is wild: the roller decides which good each gold die becomes.</R>
        <R k="三同 Three alike">最后的骰子里，同一种货掷出 3 颗或以上时，其他每位玩家各得 1 个这种货。金不算在内（变成什么都不算）。 / If 3 or more final dice show the same good, every other player also gets 1 of it. Gold dice never count towards this.</R>
        <R k="仓库 Store">{`每人最多存 ${STORE} 个货。超出时马上从最多的那一堆丢掉（一样多时按木、砖、米、布、石的顺序）。 / You keep at most ${STORE} goods. Anything over is thrown away at once from your biggest pile (ties go Wood, Brick, Rice, Cloth, Stone).`}</R>
        <R k="喊价换货 Trade">{`收货后，当前玩家可以发请求“我给 1–3 个某货，换 1–3 个另一种货”。大家可以当面讨价还价，想成交的人在手机上点“成交”，先点的人得。不换的点“不换”或不理。请求可以撤回，每回合最多发 ${OFFERS} 次。 / After collecting, the active player may post “I give 1–3 of one good for 1–3 of another”. Haggle out loud; anyone else may tap Deal (first tap wins), tap No, or ignore it. An offer can be withdrawn. ${OFFERS} offers a turn at most.`}</R>
        <R k="村口杂货摊 Village Stall">{`当前玩家收完骰子后可以拿 ${STALL} 个同样的货，换任意 1 个另一种货，不限次数。 / On your turn, once the dice are collected, swap ${STALL} of one good for any 1 other good, as often as you like.`}</R>
      </div>
      <div className="flex flex-col gap-2">
        <div className="cute text-xl" style={{ color: '#fdeec4' }}>{t('五种建筑（自己回合想建几个都行）', 'The five builds (as many as you can pay for on your turn)')}</div>
        {BUILD_KEYS.map((k) => (
          <div key={k} className="rounded-2xl p-2 flex gap-2 items-center" style={card}>
            <Art k={k} size={34} />
            <div className="flex-1 leading-tight">
              <div className="font-black">{bname(k, t)} · {BUILDS[k].pts} {t('分', BUILDS[k].pts > 1 ? 'points' : 'point')}</div>
              <div className="font-bold">{t('花费', 'Cost')}: {cost(k)}</div>
              <div className="text-sm">{t(BUILDS[k].zhd, BUILDS[k].end)}</div>
            </div>
          </div>
        ))}
        <R k="长路奖 Long road">{`第一个铺满 ${ROAD} 条石板路的人额外得 ${ROAD_BONUS} 分，整局只发一次。 / The first builder to ${ROAD} Stone Paths gets ${ROAD_BONUS} extra points, once a game.`}</R>
        <R k="结束 End">{`最多 ${ROUND_CAP} 轮。平分时依次比：楼阁和石桥总数多、仓库货多、本轮顺序靠后。 / ${ROUND_CAP} rounds at most. Ties: more Pavilions plus Stone Bridges, then more goods, then later in this round's order.`}</R>
        <R k="超时 Timeouts">{`掷骰 ${E.T.roll / 1000} 秒、选骰 ${E.T.dice / 1000} 秒、选金 ${E.T.gold / 1000} 秒、建造和换货 ${E.T.build / 1000} 秒。时间到系统代打：掷骰、收下、替金挑货、把建得起的都建了，然后结束回合。 / Roll ${E.T.roll / 1000}s, pick dice ${E.T.dice / 1000}s, gold ${E.T.gold / 1000}s, build and trade ${E.T.build / 1000}s. When time runs out the game rolls, keeps, picks for gold, builds what it can and ends the turn.`}</R>
      </div>
    </div>
  )
}

// ---- words for what happened ----
function why(row, by, t) {
  const who = (p) => by[p]?.name || '?'
  if (row.k === 'roll') return t('自己掷骰收货', 'your dice')
  if (row.k === 'share') return t(`${who(row.by)}掷出三同，分给你`, `shared from ${who(row.by)}'s three alike`)
  if (row.k === 'trim') return t(`仓库超过 ${STORE}，丢弃`, `thrown away (over ${STORE})`)
  if (row.k === 'build') return t(`建${BUILDS[row.key].zh}，得 ${row.pts} 分`, `built ${BUILDS[row.key].en}, +${row.pts} pts`)
  if (row.k === 'road') return t(`长路奖，得 ${row.pts} 分`, `long road bonus, +${row.pts} pts`)
  if (row.k === 'swap') return t('和村口杂货摊换货', 'village stall swap')
  return t(`和${who(row.with)}换货`, `traded with ${who(row.with)}`)
}

function eventText(e, by, t, players) {
  const who = (p) => by[p]?.name || '?'
  if (e.k === 'haul') {
    const full = Object.entries(e.lost)
    // at a big table a long list of full stores would run off the TV's banner
    const lost = players >= BIG && full.length > 3 ? [t(`${full.length} 人仓库满，丢了货`, `${full.length} players had full stores and threw goods away`)]
      : full.map(([p, x]) => t(`${who(p)}仓库满，丢了${bag(x, t)}`, `${who(p)} threw away ${bag(x, t)}`))
    return [t(`${who(e.pid)}收到 ${bag(e.got, t)}`, `${who(e.pid)} got ${bag(e.got, t)}`), e.share && t(`三个${GOOD[e.share].zh}：其他人各得 1 个${GOOD[e.share].zh}`, `three ${GOOD[e.share].en}: everyone else gets 1`), ...lost].filter(Boolean).join(t('；', '; '))
  }
  if (e.k === 'build') return t(`${who(e.pid)}建了${BUILDS[e.key].zh}（+${e.pts} 分）`, `${who(e.pid)} built a ${BUILDS[e.key].en} (+${e.pts})`)
  if (e.k === 'road') return t(`${who(e.pid)}先铺满 ${ROAD} 条石板路（+${ROAD_BONUS} 分）`, `${who(e.pid)} has the first ${ROAD} paths (+${ROAD_BONUS})`)
  if (e.k === 'trade') return t(`${who(e.with)}给${who(e.pid)} ${e.n} 个${GOOD[e.give].zh}，换到 ${e.m} 个${GOOD[e.want].zh}`, `${who(e.with)} gave ${who(e.pid)} ${e.n} ${GOOD[e.give].en} for ${e.m} ${GOOD[e.want].en}`)
  if (e.k === 'swap') return t(`${who(e.pid)}拿 ${STALL} 个${GOOD[e.give].zh}在杂货摊换了 1 个${GOOD[e.want].zh}`, `${who(e.pid)} swapped ${STALL} ${GOOD[e.give].en} for 1 ${GOOD[e.want].en} at the stall`)
  if (e.k === 'refused') return t(`没人接${who(e.pid)}的换货请求`, `nobody took ${who(e.pid)}'s offer`)
  if (e.k === 'final') return t(`${who(e.pid)}到了 ${targetFor(players)} 分！这一轮走完就结束`, `${who(e.pid)} has ${targetFor(players)}! The game ends after this round`)
  if (e.k === 'draw') return t('新的一轮：出手顺序重新抽', 'New round: a new turn order is drawn')
  if (e.k === 'win') return t(`${who(e.pid)}赢了！`, `${who(e.pid)} wins!`)
  return null
}

// ---- phone ----
const card = { ...PAPER, border: `2px solid ${INK}` }
const Chip = ({ on, disabled, onClick, children }) => (
  <button type="button" disabled={disabled} aria-pressed={!!on} onClick={onClick} className="rounded-xl py-1.5 px-1 flex flex-col items-center leading-tight font-black text-sm min-w-0" style={{ background: on ? '#ffd166' : '#efe7d4', color: INK, border: `3px solid ${on ? '#e07b00' : INK}`, opacity: disabled ? 0.4 : 1, textShadow: 'none' }}>{children}</button>
)

// what stands in the way, said in words
function blockWords(b, t) {
  if (!b) return ''
  if (b.why === 'max') return t('花灯每人最多 2 盏，你已经满了', 'You already have 2 lanterns, the limit')
  if (b.why === 'taken') return t('全镇的石桥都建完了', 'Every bridge in town has been built')
  if (b.why === 'paths') return t(`石板路要比民居多：先再铺 ${b.n} 条石板路`, `Lay ${b.n} more path first: paths must outnumber houses`)
  if (b.why === 'nohouse') return t('要先有一座还没升级的民居', 'You need a house that is not upgraded yet')
  return t(`还差 ${bag(b.short, t)}`, `Still need ${bag(b.short, t)}`)
}

function Offer({ u, me, by, t, send }) {
  const o = u.offer
  if (!o) return null
  if (u.turn === me) {
    return (
      <div className="rounded-2xl p-2 flex flex-col gap-1 pop" style={card}>
        <div className="font-black flex items-center gap-1"><Art k="trade" size={24} />{t(`你喊价：给 ${o.n} 个${GOOD[o.give].zh}，换 ${o.m} 个${GOOD[o.want].zh}`, `You offer ${o.n} ${GOOD[o.give].en} for ${o.m} ${GOOD[o.want].en}`)}</div>
        <div className="text-sm">{o.no.length ? t(`不换：${o.no.map((p) => by[p]?.name).join('、')}`, `Said no: ${o.no.map((p) => by[p]?.name).join(', ')}`) : t('等别人在手机上回应…', 'Waiting for the others to answer…')}</div>
        <button onClick={() => send({ a: 'withdraw' })} className="btn bg-rose-500 !py-2 !text-base">{t('撤回这个请求', 'Withdraw this offer')}</button>
      </div>
    )
  }
  const mine = u.goods[me], can = mine[o.want] >= o.m, said = o.no.includes(me)
  const after = { ...mine, [o.want]: mine[o.want] - o.m, [o.give]: mine[o.give] + o.n }
  const lost = can ? overflow(after) : {}
  return (
    <div className="rounded-2xl p-3 flex flex-col gap-2 pop" style={{ ...PAPER, background: '#fff1c4' }}>
      <div className="font-black flex items-center gap-2"><Art k="trade" size={30} /><Who p={by[u.turn]} /> {t('想换货', 'wants to trade')}</div>
      <div className="font-black text-lg leading-snug">{t(`你给出 ${o.m} 个${GOOD[o.want].zh}，得到 ${o.n} 个${GOOD[o.give].zh}`, `You give ${o.m} ${GOOD[o.want].en} and get ${o.n} ${GOOD[o.give].en}`)}</div>
      <div className="text-sm">{can
        ? t(`成交后：${GOOD[o.want].zh} ${mine[o.want]}→${after[o.want]}，${GOOD[o.give].zh} ${mine[o.give]}→${after[o.give]}`, `After: ${GOOD[o.want].en} ${mine[o.want]}→${after[o.want]}, ${GOOD[o.give].en} ${mine[o.give]}→${after[o.give]}`)
        : t(`你只有 ${mine[o.want]} 个${GOOD[o.want].zh}，换不了`, `You only have ${mine[o.want]} ${GOOD[o.want].en}`)}
        {total(lost) > 0 && <b className="block" style={{ color: '#c0392b' }}>{t(`仓库会超过 ${STORE}，要丢掉 ${bag(lost, t)}`, `Over ${STORE}: you would lose ${bag(lost, t)}`)}</b>}</div>
      {said ? <div className="font-black text-center">{t('你已经说了不换', 'You said no')}</div> : <div className="grid grid-cols-2 gap-2">
        <button disabled={!can} onClick={() => send({ a: 'accept', id: o.id })} className="btn bg-emerald-500 !py-3">{t('成交！', 'Deal!')}</button>
        <button onClick={() => send({ a: 'no', id: o.id })} className="btn bg-white/20 !py-3" style={{ background: '#e4ded0' }}>{t('不换', 'No thanks')}</button>
      </div>}
    </div>
  )
}

function Trading({ u, me, t, send }) {
  const [d, setD] = useState({ give: null, n: 1, want: null, m: 1 })
  const mine = u.goods[me], left = u.offersLeft
  const ready = d.give && d.want && d.give !== d.want && mine[d.give] >= d.n && left > 0
  const nums = (key) => <div className="grid grid-cols-3 gap-1">{[1, 2, 3].map((n) => <Chip key={n} on={d[key] === n} onClick={() => setD({ ...d, [key]: n })}>{t(`${n} 个`, `${n}`)}</Chip>)}</div>
  return (
    <div className="rounded-2xl p-2 flex flex-col gap-1.5 shrink-0" style={card}>
      <div className="font-black flex items-center gap-1"><Art k="trade" size={24} />{t(`向朋友喊价换货（还能发 ${left} 次）`, `Offer a trade to friends (${left} left)`)}</div>
      <div className="text-sm">{u.offer ? t('已经喊出去了，回应显示在上面。再喊一次会换掉它。', 'Your offer is out (see the top). A new one replaces it.') : t('先点的人成交。一边喊一边换最好玩。', 'First to tap Deal gets it. Shout your price!')}</div>
      <div className="font-black text-sm">{t('我给出', 'I give')}</div>
      <div className="grid grid-cols-5 gap-1">{GOODS.map((g) => <Chip key={g} on={d.give === g} disabled={!mine[g]} onClick={() => setD({ ...d, give: g })}><Art k={g} size={22} />{name1(g, t)}</Chip>)}</div>
      {nums('n')}
      <div className="font-black text-sm">{t('我想要', 'I want')}</div>
      <div className="grid grid-cols-5 gap-1">{GOODS.map((g) => <Chip key={g} on={d.want === g} disabled={d.give === g} onClick={() => setD({ ...d, want: g })}><Art k={g} size={22} />{name1(g, t)}</Chip>)}</div>
      {nums('m')}
      <button disabled={!ready} onClick={() => send({ a: 'offer', ...d })} className="btn bg-amber-400 !py-2 !text-base">
        {!left ? t('这回合的喊价次数用完了', 'No offers left this turn')
          : !d.give || !d.want || d.give === d.want ? t('先选给什么、要什么', 'Pick what to give and want')
            : mine[d.give] < d.n ? t(`你的${GOOD[d.give].zh}不够 ${d.n} 个`, `You do not have ${d.n} ${GOOD[d.give].en}`)
              : t(`喊价：给 ${d.n} 个${GOOD[d.give].zh}，换 ${d.m} 个${GOOD[d.want].zh}`, `Offer ${d.n} ${GOOD[d.give].en} for ${d.m} ${GOOD[d.want].en}`)}
      </button>
    </div>
  )
}

function Stall({ u, me, t, send }) {
  const [give, setGive] = useState(null)
  const [want, setWant] = useState(null)
  const mine = u.goods[me]
  const from = give && mine[give] >= STALL ? give : null
  const ready = from && want && want !== from
  return (
    <div className="rounded-2xl p-2 flex flex-col gap-1.5 shrink-0" style={card}>
      <div className="font-black">🧺 {t(`村口杂货摊：${STALL} 个同样的货换 1 个别的`, `Village stall: ${STALL} of one good for 1 other`)}</div>
      <div className="font-black text-sm">{t(`交出 ${STALL} 个`, `Hand in ${STALL}`)}</div>
      <div className="grid grid-cols-5 gap-1">{GOODS.map((g) => <Chip key={g} on={from === g} disabled={mine[g] < STALL} onClick={() => setGive(g)}><Art k={g} size={22} />{name1(g, t)}</Chip>)}</div>
      <div className="font-black text-sm">{t('换回 1 个', 'Take 1')}</div>
      <div className="grid grid-cols-5 gap-1">{GOODS.map((g) => <Chip key={g} on={want === g} disabled={from === g} onClick={() => setWant(g)}><Art k={g} size={22} />{name1(g, t)}</Chip>)}</div>
      <button disabled={!ready} onClick={() => { send({ a: 'swap', give: from, want }); setGive(null); setWant(null) }} className="btn bg-emerald-500 !py-2 !text-base">
        {ready ? t(`交 ${STALL} 个${GOOD[from].zh}，换 1 个${GOOD[want].zh}`, `Swap ${STALL} ${GOOD[from].en} for 1 ${GOOD[want].en}`)
          : GOODS.some((g) => mine[g] >= STALL) ? t('先选交什么、换什么', 'Pick what to hand in and take') : t(`没有哪种货攒够 ${STALL} 个`, `No good has ${STALL} yet`)}
      </button>
    </div>
  )
}

// every gain and spend of mine for the last 3 rounds, newest first
function MyHistory({ u, me, by, t }) {
  const rows = u.ledger.filter((x) => x.p === me).reverse()
  return (
    <div className="rounded-2xl p-2 text-sm shrink-0" style={card}>
      <div className="font-black">📒 {t('我的收支（最近 3 轮）', 'My gains and spends, last 3 rounds')}</div>
      <div>
        {rows.map((x, i) => (
          <div key={i} className="flex gap-2 justify-between items-start leading-5 py-0.5" style={{ borderTop: '1px solid rgba(36,41,46,.15)' }}>
            <span className="min-w-0"><span className="opacity-60">{t(`第${x.r}轮`, `R${x.r}`)} · </span>{why(x, by, t)}</span>
            <span className="font-black text-right shrink-0 max-w-[45%]" style={{ color: Object.values(x.d).some((n) => n > 0) ? '#1f7a4d' : '#c0392b' }}>{signed(x.d, t) || `+${x.pts}★`}</span>
          </div>
        ))}
        {!rows.length && <div className="opacity-60">{t('还没有收支', 'Nothing yet')}</div>}
      </div>
    </div>
  )
}

function Builds({ u, m, me, t, send, canAct }) {
  const mine = u.goods[me]
  return (
    <div className="flex flex-col gap-1.5 shrink-0">
      <div className="font-black text-sm">{canAct ? t('建造（点按钮就花货建好）', 'Build (the button pays and builds)') : t('可以建什么（轮到你时再建）', 'What you can build (on your turn)')}</div>
      {BUILD_KEYS.map((k) => {
        const s = BUILDS[k], b = m.blockers[k], have = u.built[me][k]
        return (
          <div key={k} className="rounded-2xl p-2 flex flex-col gap-1" style={{ ...card, background: !b ? '#e2f4e4' : '#faf6ec' }}>
            <div className="flex gap-2 items-center">
              <Art k={k} size={36} />
              <div className="flex-1 min-w-0 leading-tight">
                <div className="font-black">{bname(k, t)} <span className="whitespace-nowrap" style={{ color: '#a8620f' }}>+{s.pts} {t('分', s.pts > 1 ? 'points' : 'point')}</span> <span className="text-sm opacity-60 whitespace-nowrap">{t(`已有 ${have}`, `own ${have}`)}</span></div>
                <div className="text-xs font-bold">{t(s.zhd, s.end)}{k === 'bridge' && t(`（还剩 ${u.bridgesLeft} 座）`, ` (${u.bridgesLeft} left)`)}</div>
              </div>
            </div>
            <div className="flex flex-wrap gap-1">
              {Object.entries(s.cost).map(([g, n]) => <span key={g} className="rounded-lg px-1.5 text-sm font-black flex items-center gap-0.5" style={{ background: mine[g] >= n ? '#bfe8c9' : '#fbd3cb' }}><Art k={g} size={18} />{name1(g, t)} {Math.min(mine[g], n)}/{n}</span>)}
            </div>
            {canAct && !b ? <button onClick={() => send({ a: 'build', k })} className="btn bg-emerald-500 !py-2 !text-base">{t(`建${s.zh}（花 ${bag(s.cost, t)}，得 ${s.pts} 分）`, `Build ${s.en} (pay ${bag(s.cost, t)}, +${s.pts})`)}</button>
              : <div className="text-sm font-black" style={{ color: b ? '#9a3a2c' : '#1f7a4d' }}>{b ? blockWords(b, t) : t('货够了！', 'You have the goods!')}</div>}
          </div>
        )
      })}
    </div>
  )
}

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  const [picked, setPicked] = useState([])
  const [rollNo, setRollNo] = useState(u.rollNo)
  const [help, setHelp] = useState(false)
  const [tab, setTab] = useState('build')
  if (rollNo !== u.rollNo) { setRollNo(u.rollNo); setPicked([]) }
  if (!m) return <Spectator t={t} />
  const by = byIdOf(pub.players), mine = m.mine, p = me.pid, goods = u.goods[p]
  const goal = targetFor(u.order.length)
  const choosing = mine && u.phase === 'dice', gilding = mine && u.phase === 'gold', building = mine && u.phase === 'build'
  const share = u.dice && shareGood(u.dice)
  const toggle = (i) => setPicked(picked.includes(i) ? picked.filter((x) => x !== i) : [...picked, i])
  const onDice = u.dice ? count([...u.dice, ...u.golds]) : {}
  const golds = u.dice ? u.dice.filter((d) => d === 'gold').length : 0
  const goldsLeft = golds - u.golds.length
  const sheet = help && createPortal(
    <div className="fixed inset-0 z-[100] bg-black/70 flex items-center justify-center p-3" style={{ paddingTop: 'max(12px, env(safe-area-inset-top))', paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }} onClick={() => setHelp(false)}>
      <div className="neon-card w-full max-w-md max-h-full flex flex-col text-[#fdf6e3]" style={{ background: '#1d3f3b' }} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2 p-4 pb-2"><div className="flex-1 cute text-2xl">🏘️ {t('灯镇 · 完整规则', 'Lantern Town: full rules')}</div><button onClick={() => setHelp(false)} aria-label="close" className="w-9 h-9 rounded-full bg-white/15 font-black">✕</button></div>
        <div className="flex-1 min-h-0 overflow-auto px-4 pb-4"><FullRules game="lanterntown"><Rules /></FullRules></div>
      </div>
    </div>, document.body)
  const dice = u.dice && u.phase !== 'over' && <div key={u.rollNo} className="flex justify-center gap-1.5 die-toss pt-1.5 shrink-0">
    {u.dice.map((d, i) => <Die key={i} face={d} size={choosing ? 56 : 44} sel={picked.includes(i)} onClick={choosing ? () => toggle(i) : undefined} />)}
  </div>
  const shareLine = share && (u.phase === 'dice' || u.phase === 'gold') && <div className="text-center text-xs font-black leading-tight">{t(`现在有 3 个以上的${GOOD[share].zh}：收下的话，别人每人也得 1 个`, `3+ ${GOOD[share].en}: keep these and everyone else gets 1 too`)}</div>
  const asked = u.phase !== 'over' && u.offer && u.turn !== p && !u.offer.no.includes(p)
  // what this player can do right now pops up at the bottom
  const actions = mine && u.phase === 'roll' ? <ActionDock key="roll">
    <div className="cute text-lg text-center leading-tight">{t('轮到你了！', 'Your turn!')}</div>
    <button onClick={() => send({ a: 'roll' })} className="btn bg-rose-500 !py-4 !text-xl">🎲 {t('掷 5 颗货物骰子', 'Roll the 5 goods dice')}</button>
  </ActionDock>
    : choosing ? <ActionDock key="dice">
      <div className="text-sm font-black text-center">{t(`点骰子选中要重掷的。还能重掷 ${u.rerolls} 次。`, `Tap dice to re-roll them. ${u.rerolls} re-roll(s) left.`)}</div>
      {dice}
      {shareLine}
      <button disabled={!picked.length} onClick={() => send({ a: 'reroll', i: picked })} className="btn bg-amber-400 !py-2 !text-base">🎲 {picked.length ? t(`重掷选中的 ${picked.length} 颗`, `Re-roll the ${picked.length} picked`) : t('先点要重掷的骰子', 'Pick dice to re-roll')}</button>
      <button onClick={() => send({ a: 'keep' })} className="btn bg-emerald-500 !py-2 !text-base">{t('收下这些：', 'Keep: ')}{[bag(onDice, t), golds && t(`金×${golds}（下一步选变成什么）`, `${golds} gold (pick next)`)].filter(Boolean).join(t('、', ', '))}</button>
    </ActionDock>
      : gilding ? <ActionDock key="gold">
        <div className="font-black flex items-center gap-1"><Art k="gold" size={26} />{t(`金骰子变成什么货？还有 ${goldsLeft} 颗要选`, `What should the gold become? ${goldsLeft} to pick`)}</div>
        <div className="grid grid-cols-5 gap-1">
          {GOODS.map((g) => <Chip key={g} onClick={() => send({ a: 'gold', g })}><Art k={g} size={28} />{name1(g, t)}<span className="text-xs font-bold">{t('共', 'to ')}{goods[g] + (onDice[g] || 0) + 1}</span></Chip>)}
        </div>
        <div className="text-xs font-bold">{t('“共”＝收下骰子后，这种货你一共有几个。', 'The number is how many you will hold after collecting.')}</div>
      </ActionDock>
        : building ? <ActionDock key="build">
          <button onClick={() => send({ a: 'end' })} className="btn bg-rose-500 !py-2 !text-base">{t('结束我的回合', 'End my turn')}</button>
        </ActionDock>
          : asked ? <ActionDock key={`offer${u.offer.id}`}><Offer u={u} me={p} by={by} t={t} send={send} /></ActionDock>
            : null
  return (
    <div className="flex-1 min-h-0 flex flex-col">
      {sheet}
      <div className="shrink-0 px-2 py-1.5 flex flex-col gap-1 text-white" style={{ background: '#1d4d52', boxShadow: '0 4px 8px rgba(0,0,0,.3)' }}>
        <div className="flex justify-between items-center gap-1 font-black">
          <span className="rounded-full px-3 text-lg whitespace-nowrap" style={{ background: '#ffe39a', color: INK, border: `2px solid ${INK}`, textShadow: 'none' }}>⭐ {u.points[p]}/{goal} {t('分', 'pts')}</span>
          <span className="text-sm whitespace-nowrap">{t(`第 ${u.round} 轮`, `Round ${u.round}`)}</span>
          <span className="text-amber-300 whitespace-nowrap">{u.deadline ? `⏱ ${secs(u.deadline)}s` : ''}</span>
          <button onClick={() => setHelp(true)} className="rounded-full px-3 py-1 text-sm font-black whitespace-nowrap" style={{ ...card }}>📖 {t('规则', 'Rules')}</button>
        </div>
        <div className="grid grid-cols-5 gap-1">
          {GOODS.map((g) => <div key={g} className="rounded-xl flex items-center justify-center gap-0.5 leading-none py-0.5" style={{ background: TINT[g], color: INK, border: `2px solid ${INK}`, textShadow: 'none' }}><Art k={g} size={18} /><span className="text-xs font-black">{name1(g, t)}</span><b className="text-lg">{goods[g]}</b></div>)}
        </div>
        <div className="text-center text-xs font-black">{t(`仓库 ${total(goods)}/${STORE}`, `Store ${total(goods)}/${STORE}`)}{total(goods) >= STORE && t(' · 满了！', ' · full!')}</div>
      </div>
      <div className="flex-1 min-h-0 overflow-auto p-2 flex flex-col gap-2">
        {u.phase === 'over' ? <div className="rounded-2xl bg-amber-400/20 p-3 text-center cute text-2xl pop shrink-0">🏆 <Who p={by[u.winner]} /> {t(`赢了！${u.points[u.winner]} 分`, `wins with ${u.points[u.winner]}!`)}</div>
          : !mine && <div className="text-center text-sm font-black opacity-90">{t('轮到', 'Now playing:')} <Who p={by[u.turn]} />{u.next && u.next !== u.turn && <span className="opacity-80"> · {u.next === p ? t('下一个是你', 'you are next') : <>{t('下一个', 'next')} <Who p={by[u.next]} /></>}</span>}</div>}
        {u.final && u.phase !== 'over' && <div className="rounded-xl text-center font-black text-sm py-1 shrink-0" style={{ ...card, background: '#ffd166' }}>{t(`有人到 ${goal} 分了：这一轮走完就结束！`, `Someone has ${goal}: the game ends after this round!`)}</div>}

        {u.phase !== 'over' && !asked && <Offer u={u} me={p} by={by} t={t} send={send} />}
        {!choosing && dice}
        {u.golds.length > 0 && u.phase !== 'over' && <div className="text-center text-sm font-black">{t('金变成了：', 'Gold became: ')}{u.golds.map((g) => name1(g, t)).join(t('、', ', '))}</div>}
        {!choosing && shareLine}
        {u.haul && u.phase === 'build' && <div className="rounded-2xl p-2 text-sm font-black pop shrink-0" style={{ ...card, background: '#fff1c4' }}>
          {eventText({ k: 'haul', pid: u.haul.by, ...u.haul }, by, t, u.order.length)}
        </div>}

        <PhoneTabs value={tab} onChange={setTab} tabs={[['build', t('🏗️ 建造', '🏗️ Build')], ['trade', t('🤝 换货', '🤝 Trade')], ['town', t('🏆 全镇', '🏆 Town')], ['log', t('📒 记录', '📒 Log')]]} />

        {tab === 'build' && <Builds u={u} m={m} me={p} t={t} send={send} canAct={building} />}
        {tab === 'trade' && (building ? <>
          <Trading u={u} me={p} t={t} send={send} />
          <Stall u={u} me={p} t={t} send={send} />
        </> : <div className="text-center text-sm font-black opacity-80 p-3">{t('轮到你、掷完骰子以后，才能换货。', 'You can trade on your turn, after the dice.')}</div>)}
        {tab === 'town' && <div className="rounded-2xl p-2 text-sm shrink-0 flex flex-col gap-1" style={card}>
          {u.order.map((q) => (
            <div key={q} style={{ borderTop: '1px solid rgba(36,41,46,.15)' }}>
              <div className="flex justify-between gap-2 font-black"><span className="truncate"><Who p={by[q]} /></span><span className="whitespace-nowrap">⭐{u.points[q]} {t('分', 'pts')}{u.road === q && t(' · 长路奖', ' · long road')}</span></div>
              <div className="text-xs">{t('货', 'Goods')}: {bag(u.goods[q], t) || t('空', 'none')}</div>
              <div className="text-xs">{t('建筑', 'Built')}: {BUILD_KEYS.filter((k) => u.built[q][k]).map((k) => `${bname(k, t)}×${u.built[q][k]}`).join(t('、', ', ')) || t('还没有', 'nothing')}</div>
            </div>
          ))}
        </div>}
        {tab === 'log' && <MyHistory u={u} me={p} by={by} t={t} />}
      </div>
      {actions}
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
      if (e.k === 'haul') {
        if (e.share) say(`三个${GOOD[e.share].zh}！大家各得一个`, `Three ${GOOD[e.share].en}! Everyone gets one`, { priority: 1 })
        else say(`${who}收货了`, `${who} collects`)
      } else if (e.k === 'build') say(`${who}建成了${BUILDS[e.key].zh}`, `${who} built a ${BUILDS[e.key].en}`, { priority: 1 })
      else if (e.k === 'road') say(`${who}拿到长路奖`, `${who} takes the long road bonus`, { priority: 1 })
      else if (e.k === 'offer') say(`${who}喊价：${e.n}个${GOOD[e.give].zh}换${e.m}个${GOOD[e.want].zh}`, `${who} offers ${e.n} ${GOOD[e.give].en} for ${e.m} ${GOOD[e.want].en}`, { priority: 1 })
      else if (e.k === 'trade') say(`成交！${who}和${name(e.with)}换了货`, `Deal! ${who} trades with ${name(e.with)}`, { priority: 1 })
      else if (e.k === 'final') say(`${who}到了${targetFor(u.order.length)}分！这一轮走完就结束`, `${who} has ${targetFor(u.order.length)}! Last round`, { priority: 2 })
      else if (e.k === 'turn') say(`轮到${who}`, `${who}'s turn`)
      else if (e.k === 'win') say(`${who}赢了！灯镇张灯结彩`, `${who} wins Lantern Town!`, { priority: 2 })
    }
  }, [u.events, name, u.order.length])
}

const LEFT = 16, WIDE = 902
export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players), n = u.order.length
  useCalls(u, name)
  // 2-5 players: one row of tall boards. 6-10: two rows of compact ones in the same space
  const big = n >= BIG, per = big ? Math.ceil(n / 2) : n
  const bw = (WIDE - 8 * (per - 1)) / per
  const goal = targetFor(n)
  const o = u.offer
  const share = u.dice && shareGood(u.dice)
  const doing = { roll: t('掷骰子', 'rolling'), dice: t(`挑骰子重掷（还能 ${u.rerolls} 次）`, `re-rolling (${u.rerolls} left)`), gold: t('给金骰子选货', 'picking for gold'), build: t('建造和换货', 'building and trading') }[u.phase]
  const log = [...u.events].reverse().map((e) => ({ e, text: eventText(e, by, t, n) })).filter((x) => x.text)
  const ranked = [...u.order].sort((a, b) => u.points[b] - u.points[a])
  return (
    <>
      {/* whose turn */}
      <div className="no-outline absolute flex items-center justify-center gap-3 rounded-2xl" style={{ left: LEFT, top: 64, width: WIDE, height: 48, background: '#24365a', color: '#fff', border: '3px solid #f4c95d', textShadow: 'none' }}>
        {u.phase === 'over' ? <b className="cute text-2xl">{t('游戏结束', 'Game over')}</b> : <>
          <Avatar a={by[u.turn]?.avatar} size={38} />
          <span className="cute text-2xl truncate">{t(`轮到 ${name(u.turn)}`, `${name(u.turn)}'s turn`)}</span>
          <span className="text-lg font-black whitespace-nowrap">{doing}</span>
          <span className="text-lg font-black text-amber-300 whitespace-nowrap">⏱ {secs(u.deadline)}</span>
          {u.next && <span className="text-base font-bold whitespace-nowrap opacity-80">{u.next === u.turn ? t('新一轮还是 TA 先走', 'also starts the next round') : t(`下一个 ${name(u.next)}`, `Next: ${name(u.next)}`)}</span>}
          {u.final && <span className="rounded-full px-3 text-base font-black whitespace-nowrap" style={{ background: '#ffd166', color: INK }}>{t('最后一轮', 'Last round')}</span>}
        </>}
      </div>

      {/* the dice */}
      <div className="absolute flex items-center justify-center gap-4" style={{ left: LEFT, top: 120, width: WIDE, height: 118 }}>
        {u.phase === 'over' ? <div className="tvpanel px-8 py-4 pop flex items-center gap-3"><Avatar a={by[u.winner]?.avatar} size={64} /><span className="cute text-4xl">🏆 {t(`${name(u.winner)} 赢了！${u.points[u.winner]} 分`, `${name(u.winner)} wins with ${u.points[u.winner]}!`)}</span></div>
          : u.dice ? <div key={u.rollNo} className="die-toss flex items-center gap-4">
            {u.dice.map((d, i) => {
              const g = d === 'gold' ? u.golds[u.dice.slice(0, i).filter((x) => x === 'gold').length] : null
              return <Die key={i} face={d} size={104} label={g ? `${t('金', 'Gold')}→${name1(g, t)}` : undefined} />
            })}
          </div> : <div className="cute text-5xl">🎲 {t('掷骰子！', 'Roll!')}</div>}
      </div>

      {/* what just happened, or the price being shouted */}
      <div className="absolute flex items-center justify-center" style={{ left: LEFT, top: 246, width: WIDE, height: 68 }}>
        {o ? (
          <div key={o.id} className="no-outline rounded-2xl px-4 flex items-center gap-3 pop w-full h-full" style={{ ...PAPER, background: '#fff1c4' }}>
            <Art k="trade" size={46} />
            <div className="flex-1 min-w-0 leading-tight">
              <div className={`cute ${big ? 'text-xl' : 'text-2xl'} truncate`}>{name(u.turn)}：{t(`给 ${o.n} 个${GOOD[o.give].zh}，换 ${o.m} 个${GOOD[o.want].zh}！`, `${o.n} ${GOOD[o.give].en} for ${o.m} ${GOOD[o.want].en}!`)}</div>
              <div className="text-base font-bold">{t('想换的人在手机上点“成交”', 'Tap Deal on your phone to take it')}</div>
            </div>
            {o.no.length > 0 && <div className="flex items-center gap-1 text-sm font-black">{t('不换', 'No')}: {o.no.map((p) => <Avatar key={p} a={by[p]?.avatar} size={big ? 24 : 30} />)}</div>}
          </div>
        ) : log[0] && u.phase !== 'over' ? (
          <div key={log[0].e.seq} className={`no-outline rounded-2xl px-4 flex items-center justify-center text-center pop w-full h-full font-black ${log[0].text.length > 90 ? 'text-sm' : 'text-lg'} leading-snug overflow-hidden`} style={PAPER}>{log[0].text}</div>
        ) : share ? <div className="cute text-2xl">{t(`三个${GOOD[share].zh}！`, `Three ${GOOD[share].en}!`)}</div> : null}
      </div>

      {/* price list */}
      <div className="absolute grid grid-cols-5 gap-2" style={{ left: LEFT, top: 322, width: WIDE }}>
        {BUILD_KEYS.map((k) => (
          <div key={k} className="no-outline rounded-2xl flex flex-col items-center justify-center leading-tight" style={{ ...PAPER, height: 104, background: '#ffefc4' }}>
            <div className="flex items-center gap-1"><Art k={k} size={34} /><b className="text-base whitespace-nowrap">{bname(k, t)}</b></div>
            <div className="flex gap-1 my-0.5">{Object.entries(BUILDS[k].cost).map(([g, c]) => <span key={g} className="flex items-center text-sm font-black rounded-md px-0.5" style={{ background: TINT[g] }}><Art k={g} size={18} />{c}</span>)}</div>
            <div className="text-sm font-black">+{BUILDS[k].pts} {t('分', BUILDS[k].pts > 1 ? 'pts' : 'pt')}{k === 'bridge' && t(` · 剩 ${u.bridgesLeft} 座`, ` · ${u.bridgesLeft} left`)}{k === 'lantern' && t(' · 重掷+1', ' · re-roll+1')}</div>
          </div>
        ))}
      </div>

      {/* one board a player */}
      {big ? u.order.map((p, i) => (
        <div key={p} className="tvpanel absolute px-2 py-1.5 flex flex-col gap-1 overflow-hidden" style={{ left: LEFT + (i % per) * (bw + 8), top: 434 + Math.floor(i / per) * 143, width: bw, height: 135, borderRadius: 18, outline: u.turn === p && u.phase !== 'over' ? '4px solid #f2a93a' : 'none' }}>
          <div className="flex items-center gap-1 shrink-0" style={{ height: 30 }}><Avatar a={by[p]?.avatar} size={28} /><b className="flex-1 min-w-0 truncate text-base">{by[p]?.name}</b>{u.road === p && <span className="text-xs">🛤️</span>}<span className="cute text-2xl whitespace-nowrap">⭐{u.points[p]}</span></div>
          <div className="grid grid-cols-3 gap-0.5 shrink-0">
            {GOODS.map((g) => <span key={g} className="flex items-center justify-center gap-0.5 rounded-lg text-xs font-black whitespace-nowrap" style={{ background: TINT[g], opacity: u.goods[p][g] ? 1 : 0.45, height: 22 }}><Art k={g} size={16} />{bw < 200 ? t(GOOD[g].zh, '') : name1(g, t)} {u.goods[p][g]}</span>)}
            <span className="flex items-center justify-center rounded-lg text-xs font-black whitespace-nowrap" style={{ height: 22, border: `2px solid ${INK}` }}>{total(u.goods[p])}/{STORE}</span>
          </div>
          <div className="grid grid-cols-5 shrink-0">
            {BUILD_KEYS.map((k) => <span key={k} className="flex items-center justify-center text-sm font-black whitespace-nowrap" style={{ opacity: u.built[p][k] ? 1 : 0.35, height: 22 }}><Art k={k} size={18} />{u.built[p][k]}</span>)}
          </div>
        </div>
      )) : u.order.map((p, i) => (
        <div key={p} className="tvpanel absolute px-2 py-1.5 flex flex-col gap-1 overflow-hidden" style={{ left: LEFT + i * (bw + 8), top: 434, width: bw, height: 278, outline: u.turn === p && u.phase !== 'over' ? '6px solid #f2a93a' : 'none' }}>
          <div className="flex items-center gap-1"><Avatar a={by[p]?.avatar} size={36} /><b className="flex-1 truncate text-lg">{by[p]?.name}</b></div>
          <div className="flex items-baseline justify-between gap-1 leading-none"><span className="cute text-3xl whitespace-nowrap">⭐{u.points[p]}<span className="text-base"> {t('分', 'pts')}</span></span>{u.road === p && <span className="text-sm font-black whitespace-nowrap">🛤️+{ROAD_BONUS}</span>}</div>
          <div className="grid grid-cols-2 gap-1">
            {GOODS.map((g) => <span key={g} className="flex items-center gap-1 rounded-lg px-1 text-sm font-black whitespace-nowrap" style={{ background: TINT[g], opacity: u.goods[p][g] ? 1 : 0.45, height: 22 }}><Art k={g} size={16} />{name1(g, t)} {u.goods[p][g]}</span>)}
            <span className="flex items-center justify-center rounded-lg text-sm font-black whitespace-nowrap" style={{ height: 22, border: `2px solid ${INK}` }}>{t('共', '')} {total(u.goods[p])}/{STORE}</span>
          </div>
          <div className={n <= 2 ? 'grid grid-cols-2 gap-x-3' : 'flex flex-col'}>
            {BUILD_KEYS.map((k) => <span key={k} className="flex items-center gap-1 text-sm font-black whitespace-nowrap" style={{ opacity: u.built[p][k] ? 1 : 0.35, height: 20 }}><Art k={k} size={18} />{bname(k, t)} ×{u.built[p][k]}</span>)}
          </div>
        </div>
      ))}

      <TVPanel tall>
        <div className="cute text-2xl">🏘️ {t('灯镇', 'Lantern Town')}</div>
        <div className="text-base mb-2">{t(`先到 ${goal} 分 · 第 ${u.round}/${ROUND_CAP} 轮`, `First to ${goal} · round ${u.round}/${ROUND_CAP}`)}</div>
        <div className={big ? 'grid grid-cols-2 gap-x-2' : ''}>
          {ranked.map((p) => <div key={p} className={`flex items-center mb-1 min-w-0 ${big ? 'gap-1 text-sm' : 'gap-2 text-xl'}`}><Avatar a={by[p]?.avatar} size={big ? 26 : 34} /><b className="flex-1 truncate">{by[p]?.name}</b><b className="whitespace-nowrap">⭐{u.points[p]}{!big && ` ${t('分', 'pts')}`}</b></div>)}
        </div>
        <div className="text-sm font-black">🌉 {t(`石桥还剩 ${u.bridgesLeft} 座`, `${u.bridgesLeft} bridge(s) left`)} · 🛤️ {u.road ? t(`长路奖：${name(u.road)}`, `Long road: ${name(u.road)}`) : t(`长路奖待领（${ROAD} 条）`, `Long road open (${ROAD})`)}</div>
        <div className="mt-2 mb-1 font-black text-base">{t('刚刚发生', 'What happened')}</div>
        <div className="flex flex-col gap-1 overflow-hidden" style={{ textShadow: 'none' }}>
          {log.slice(0, n >= 4 ? 6 : 8).map(({ e, text }) => <div key={e.seq} className="text-sm leading-5 flex gap-1" style={{ borderTop: '1px solid rgba(36,41,46,.18)' }}><Avatar a={by[e.k === 'trade' ? e.with : e.pid]?.avatar} size={18} /><span className="min-w-0"><span className="opacity-60">{t(`第${e.r}轮 `, `R${e.r} `)}</span>{text}</span></div>)}
          {!log.length && <div className="text-base opacity-60">{t('开镇啦！', 'The town is open!')}</div>}
        </div>
      </TVPanel>
    </>
  )
}
