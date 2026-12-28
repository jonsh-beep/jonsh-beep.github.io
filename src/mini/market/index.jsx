import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Avatar } from '../../components/art/Avatars'
import { secs, byIdOf, Spectator, Who, R, TVPanel, PhoneTabs, ActionDock } from '../ui'
import { say } from '../../utils/voiceModerator'
import { useT } from '../../i18n'
import { Sprite } from '../../components/art/Art'
import * as E from './engine'
import { NIGHT_PAY, ALMS, BIG, BIG_T, BIG_MARKS, TAKES, isBig, HARBOUR_DRY, DISASTER, TAX_CAP, TAX_OFF, WATCH_MIN, LATE, RESTOCK, RELIEF, reliefCoins, reliefLap, MARKS, ALL_SHOPS as SHOPS, NIGHT_MARKS, MODES, EVENTS, BEACONS, WATCH_LIMIT, isNight, isLate, shopKeys, markKeys, markInfo, costOf, total } from './engine'
import FullRules from '../../rules/FullRules'

export const id = 'market', icon = '🏮', zh = '妖灵夜市', en = 'Spirit Night Market', min = 2, max = 10
export { defaults } from './engine'
export const rulesInGame = true // the rules button sits in this game's own top bar
export const create = E.create, handle = E.handle, onTimer = E.onTimer, pub = E.pub, priv = E.priv

export function Settings({ settings, set }) {
  const s = { ...E.defaults, ...settings }
  const Btn = ({ on, onClick, children }) => <button onClick={onClick} className={`flex-1 rounded-xl py-2 px-1 font-black text-sm ${on ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{children}</button>
  return (
    <div className="flex flex-col gap-1">
      <div className="font-bold">玩法 / Mode</div>
      <div className="flex gap-2"><Btn on={s.mode === 'standard'} onClick={() => set({ mode: 'standard' })}>标准<br />Normal<br /><span className="text-xs">~20 分钟</span></Btn><Btn on={s.mode === 'long'} onClick={() => set({ mode: 'long' })}>长夜版<br />Long Night<br /><span className="text-xs">~45 分钟</span></Btn><Btn on={s.mode === 'super'} onClick={() => set({ mode: 'super' })}>深夜场<br />Late Night<br /><span className="text-xs">60+ 分钟</span></Btn></div>
      <div className="font-bold mt-1">起始铜钱 / Starting coins</div>
      <div className="flex gap-2"><Btn on={s.coins === 3} onClick={() => set({ coins: 3 })}>3 · 普通 Normal</Btn><Btn on={s.coins === 8} onClick={() => set({ coins: 8 })}>8 · 快速 Quick</Btn></div>
    </div>
  )
}

// every shop, landmark and night event spelled out, read from the game's own numbers
const GROUPS = [['all', '蓝铺：任何人掷到都收', 'Blue: pays on anyone\'s roll'], ['own', '绿铺：自己掷到才收', 'Green: your own roll only'], ['take', '红铺：别人掷到要付你', 'Red: the roller pays you'], ['grab', '紫铺：自己掷到向对手收（第 15 轮前每人限一座，税吏亭除外）', 'Purple: rivals pay you (one each before round 15, except the Tax Booth)']]
function Details() {
  const { t } = useT()
  const card = { background: '#faf6ec', color: '#24292e', border: '2px solid #24292e', textShadow: 'none' }
  const head = (zh, en) => <div className="cute text-xl mt-2" style={{ color: '#fdeec4' }}>{t(zh, en)}</div>
  const tags = (k) => (
    <>{SHOPS[k].stall && <span className="rounded px-1 text-xs font-black whitespace-nowrap" style={{ background: '#ffd166' }}>{t('小吃/商铺', 'stall')}</span>}
      {SHOPS[k].indoor && <span className="rounded px-1 text-xs font-black whitespace-nowrap" style={{ background: '#cfe6fb' }}>{t('室内', 'indoor')}</span>}
      {E.NIGHT_SHOPS[k] && <span className="rounded px-1 text-xs font-black whitespace-nowrap" style={{ background: '#e6dbf7' }}>{t('长夜版', 'long nights')}</span>}</>
  )
  const stalls = Object.keys(SHOPS).filter((k) => SHOPS[k].stall)
  return (
    <div className="flex flex-col gap-2 text-sm">
      {head('什么是「小吃/商铺」', 'What counts as a stall')}
      <div className="rounded-2xl p-2" style={card}>{t(`只有 ${stalls.map((k) => SHOPS[k].zh).join('、')} 这三种。灵门让它们每张多收 1；雨夜它们一分不收。`, `Only ${stalls.map((k) => SHOPS[k].en).join(', ')}. The Spirit Gate gives each +1; on a rainy night they earn nothing.`)}</div>

      {head('地标', 'Landmarks')}
      {Object.entries(NIGHT_MARKS).map(([k, m]) => (
        <div key={k} className="rounded-2xl p-2 flex gap-2 items-center" style={card}>
          <Art k={k} size={30} />
          <div className="flex-1 leading-tight">
            <div className="font-black">{t(m.zh, m.en)} <span className="font-bold opacity-70">{MARKS[k] ? t(`普通 ${MARKS[k].cost} · `, `normal ${MARKS[k].cost} · `) : ''}{t(`长夜 ${m.cost.long} · 深夜场 ${m.cost.super}`, `long ${m.cost.long} · super ${m.cost.super}`)}</span></div>
            <div>{t(m.zhd, m.end)}{k === 'bank' && t('（每轮一次：第一次要付钱的那一掷，挡掉其中最大的一笔，其他照付）', ' (once a round: on the first roll that charges you, the biggest charge is stopped; the rest are paid)')}{k === 'lantern' && t('（深夜场分 3 次付款点 3 盏）', ' (Late Night: paid in 3 lights)')}</div>
          </div>
        </div>
      ))}

      {head('店铺', 'Shops')}
      <div className="rounded-2xl p-2 font-black" style={card}>{t(`长夜版和深夜场：蓝铺和绿铺的收入 ×${NIGHT_PAY}（下面写的是普通版）。`, `Long modes: blue and green shops pay ×${NIGHT_PAY} (the figures below are Normal).`)}</div>
      {GROUPS.map(([type, zhg, eng]) => (
        <div key={type} className="rounded-2xl p-2 flex flex-col gap-1" style={{ ...card, background: TINT[type] }}>
          <div className="font-black">{t(zhg, eng)}</div>
          {inOrder(Object.keys(SHOPS)).filter((k) => SHOPS[k].type === type).map((k) => (
            <div key={k} className="flex gap-2 items-center rounded-xl px-1" style={{ background: 'rgba(255,255,255,.7)' }}>
              <Art k={k} size={26} />
              <div className="flex-1 leading-tight py-0.5">
                <div className="font-black">{t(SHOPS[k].zh, SHOPS[k].en)} <span className="font-bold">🎲{nums(k)} · 🪙{SHOPS[k].cost}</span> {tags(k)}</div>
                <div>{effect(k, t)}</div>
              </div>
            </div>
          ))}
        </div>
      ))}
      <div className="rounded-2xl p-2" style={card}><div className="font-black">{t('税吏亭怎么算', 'How the Tax Booth works')}</div>{t(`你掷到 8 时，铜钱比你多的对手给你“两人差额的一半”，每座最多 ${TAX_CAP}。例：你有 10，对手有 30，差 20，一半是 10：1 座收 ${TAX_CAP}，2 座收 10。对手一个一个付，你收了钱变多，下一家的差额就变小。比你穷的不用付。另外：有税吏亭的人，被红铺、紫铺、劫富收钱时，每座少付 ${TAX_OFF.each}（最多少 ${TAX_OFF.most}）。夜巡罚款照付。`, `When you roll an 8, each rival holding more coins than you pays half the gap, at most ${TAX_CAP} per booth. Example: you hold 10, a rival 30. The gap is 20, half is 10: one booth takes ${TAX_CAP}, two take 10. Rivals pay one at a time, so as your purse grows the next gap shrinks. Poorer rivals pay nothing. Also: a booth owner pays ${TAX_OFF.each} less per booth (at most ${TAX_OFF.most}) whenever a red or purple shop or a raid charges them. Watch fines are unchanged.`)}</div>
      <div className="rounded-2xl p-2" style={card}><div className="font-black">{t(`${BIG}–10 人大桌`, `Big tables (${BIG}–10 players)`)}</div>{t(`每种店按人数加量（6 人 8 张、8 人 10 张、10 人 12 张；紫铺每人 1 张）。地标打八折（上面写的是原价）。抢铺（15–16）最多挑 ${TAKES} 家各拿 1 张。掷骰 ${BIG_T.roll / 1000} 秒，购买 ${BIG_T.buy / 1000} 秒。`, `More copies of every shop (8 at 6 players, 10 at 8, 12 at 10; purple: one per player). Landmarks cost 80% of the prices above. A 15–16 takes from at most ${TAKES} rivals of your choice. ${BIG_T.roll / 1000}s to roll, ${BIG_T.buy / 1000}s to buy.`)}</div>
      <div className="rounded-2xl p-2" style={card}>{t(`每种店有限量（一般 6 张，紫铺 5 张）。第 ${RESTOCK.from} 轮起每 ${RESTOCK.every} 轮补货一次，每次往货架添货，最多添到每人 1 张（不一定补满）。税吏亭可以一人买多座，每座让每位对手最多多付 5（不超过差额一半）。第 ${LATE.from} 轮起不限购：店铺不会卖完，大戏场、传讯台也能买多座，每座都收钱。`, `Each shop is limited (usually 6 copies, purple 5). From round ${RESTOCK.from} they are restocked every ${RESTOCK.every} rounds, adding stock up to one per player (never a guaranteed full refill). You may own several Tax Booths; each raises the most a rival pays by 5 (never over half the gap). From round ${LATE.from} there is no limit: nothing sells out, and you may own several Stadiums and TV Stations, each one collecting.`)}</div>

      {head('夜象（长夜版和深夜场）', 'Night events (long modes)')}
      {[
        ['calm', '一切照常。', 'Nothing changes.'],
        ['rain', '包子铺、茶摊、酒楼这一轮一分不收；乳酪坊和当铺（室内）每张多收 1。', 'Bakery, Cafe and Restaurant earn nothing this round; Cheese Works and Pawn Shop (indoor) earn +1 each.'],
        ['fair', '所有蓝铺（麦田、灵木林、灵矿、花圃、渔船）收入翻倍。', 'Every blue shop (Wheat, Forest, Mine, Flower, Boat) pays double.'],
        ['watch', `这一轮开始时巡夜人清点钱袋：超过限额（长夜版 ${WATCH_LIMIT.long}、深夜场 ${WATCH_LIMIT.super}）的部分没收一半（进位）。例：长夜版手上 60，超出 20，罚 10，剩 50。有钱庄的人不罚。下一夜会提前显示，可以先花掉。有人建了灵门时：灵门主人按座位轮流当巡夜人，罚款归巡夜人（不再消失），而且其他每个人至少交 ${WATCH_MIN.long}（深夜场 ${WATCH_MIN.super}），手上不够就交全部。没有人建灵门时，和以前一样。`, `As the round starts the watch counts your purse: half of anything above the limit (Long ${WATCH_LIMIT.long}, Late Night ${WATCH_LIMIT.super}) is taken, rounded up. Example: holding 60 in Long, 20 over, you lose 10. The Bank protects you. The next night is shown ahead, so spend first. Once anyone owns the Spirit Gate, its owners take turns as watchman: fines go to them, and every other player pays at least ${WATCH_MIN.long} (Late Night ${WATCH_MIN.super}), or all they have.`],
        ['price', '这一轮每家店贵 1；还一张都没卖出的店反而便宜 1（最少 1）。地标价格不变。', 'Shops cost 1 more this round; shops nobody has bought cost 1 less (at least 1). Landmarks are unchanged.'],
        ['disaster', `第 ${DISASTER.from} 轮起才会出现，两次至少隔 ${DISASTER.gap} 轮，前一轮预告。最近 3 轮店铺收入最高的人中招：在他超过 ${DISASTER.keep} 张的店里，挑收入最多的一种，烧到剩 ${DISASTER.keep} 张（一次最多烧 ${DISASTER.most} 张），赔店价的一半。每种店都不超过 ${DISASTER.keep} 张就完全没事。`, `Only from round ${DISASTER.from}, at least ${DISASTER.gap} rounds apart, announced one round ahead. Whoever's shops earned the most in the last 3 rounds is hit: of the shops they own more than ${DISASTER.keep} of, the best earner burns down to ${DISASTER.keep} (at most ${DISASTER.most} at once), and they get half its price back. Owning ${DISASTER.keep} or fewer of every shop is completely safe.`],
      ].map(([k, zhd, end]) => (
        <div key={k} className="rounded-2xl p-2" style={card}><div className="font-black">{EVENTS[k].icon} {t(EVENTS[k].zh, EVENTS[k].en)}</div><div>{t(zhd, end)}</div></div>
      ))}
    </div>
  )
}

export function Rules({ big }) {
  return (
    <div className={`flex flex-col ${big ? 'text-xl gap-3' : 'text-base gap-3'}`}>
      <R k="目标 Goal">普通：建成 4 座地标（石桥、灵门、茶楼、钟楼）。有人达成后打完这一轮，几个人达成就比地标总价和铜钱。 / Normal: build all 4 landmarks. The round is then played out; if several get there, landmark value and coins decide.</R>
      <R k="回合 Turn">掷骰子，店铺按点数收钱，然后最多买 1 家店或 1 座地标。建了石桥可掷 2 颗。 / Roll, shops pay on their numbers, then buy one shop or landmark. The Bridge lets you roll two dice.</R>
      <R k="收入 Income">{`长夜版和深夜场：蓝铺、绿铺从银行收到的钱是 ${NIGHT_PAY} 倍。 / Long modes: blue and green shops earn ${NIGHT_PAY} times as much from the bank.`}</R>
      <R k="蓝铺 Blue">任何人掷到都向银行收钱。 / Pays you from the bank on anyone's roll.</R>
      <R k="绿铺 Green">只有自己掷到才收钱。 / Pays only on your own roll.</R>
      <R k="红铺 Red">别人掷到时，掷骰的人付钱给你（先结算）。 / Whoever rolls the number pays you, before anything else.</R>
      <R k="紫铺 Purple">自己掷到时，每位对手付你钱。第 15 轮前每人限一座（税吏亭除外），之后不限。 / On your roll every rival pays you. One per player before round 15 (except the Tax Booth), no limit after.</R>
      <R k="保底 Broke">{`自己掷完结算后身无分文就补钱：第 ${ALMS[1][0]} 轮前 ${ALMS[2][1]} 枚，第 ${ALMS[1][0]} 轮起 ${ALMS[1][1]} 枚，第 ${ALMS[0][0]} 轮起 ${ALMS[0][1]} 枚。 / End your roll with no coins and you get ${ALMS[2][1]}, from round ${ALMS[1][0]} ${ALMS[1][1]}, from round ${ALMS[0][0]} ${ALMS[0][1]}.`}</R>
      <R k="财神接济 Comeback">{`身家最少的人会得到财神接济：每 ${RELIEF.every} 轮发一次，在那一轮开始时发。普通版从第 ${RELIEF.from.standard} 轮起，每次 ${RELIEF.coins.standard} 铜钱。长夜版从第 ${RELIEF.from.long} 轮起，第一次 ${RELIEF.coins.long}，以后每次多 ${RELIEF.rise.long}。深夜场从第 ${RELIEF.from.super} 轮起，第一次 ${RELIEF.coins.super}，以后每次多 ${RELIEF.rise.super}。身家 = 手上铜钱 + 店铺原价 + 地标价，所以花光铜钱不算穷。并列最少的人各得一份；大家一样多就不发。 / Whoever is worth the least gets a gift every ${RELIEF.every} rounds, at the start of the round. Normal: from round ${RELIEF.from.standard}, ${RELIEF.coins.standard} coins each time. Long: from round ${RELIEF.from.long}, ${RELIEF.coins.long}, then ${RELIEF.rise.long} more each time. Late Night: from round ${RELIEF.from.super}, ${RELIEF.coins.super}, then ${RELIEF.rise.super} more each time. Worth = coins + shops at list price + landmarks, so spending everything does not make you poor. Players tied for least each get it; nobody does if all are level.`}</R>
      <R k="抢铺时间 Raid hours">{`第 ${LATE.from} 轮起人人可以掷 3 颗。掷出 13–14：劫走最有钱对手一半铜钱。掷出 15–16：向每一位对手各拿 1 张店（拿哪张由你挑）。掷出 17–18：抢对手一座你还没有的地标（天灯台除外；没有可抢的就改为抢店）。店铺不再限购。 / From round ${LATE.from} anyone may roll 3 dice. 13–14 takes half the coins of the richest rival; 15–16 takes one shop from every rival, your choice which; 17–18 takes a landmark you do not have (never the Sky Lantern; with none to take, a shop instead). Shops are no longer limited.`}</R>
      <R k="长夜版 Long Night">地标更贵，多 4 家店和码头、钱庄、天灯台。先建任意 5 座，再点亮天灯台获胜（深夜场要点 3 盏）。 / Dearer landmarks, four more shops. Build any 5 of 6, then light the Sky Lantern (3 lights in Late Night).</R>
      <R k="码头 Harbour">{`长夜版：渔船收入翻倍。自己掷完一枚铜钱都没进账、也没东西可抢，补你 ${HARBOUR_DRY.long}（深夜场 ${HARBOUR_DRY.super}）。 / Long nights: boats pay double. If your own roll brings no coin and nothing to take, you get ${HARBOUR_DRY.long} (Late Night ${HARBOUR_DRY.super}).`}</R>
      <R k="钱庄 Bank">长夜版：每轮挡掉你最大的一笔付款。收钱的人如果也有钱庄，就照样收到（由钱庄出）。 / Long nights: blocks your biggest charge once a round. A collector who also has a Bank is still paid, out of the bank.</R>
      <R k="税吏亭 Tax Booth">{`长夜版。掷到 8：钱比你多的对手给你差额的一半，每座最多 ${TAX_CAP}。平时你被收钱时每座少付 ${TAX_OFF.each}，最多少 ${TAX_OFF.most}。 / Long nights. On your 8, richer rivals pay half the gap, at most ${TAX_CAP} a booth. When you are charged you pay ${TAX_OFF.each} less per booth, at most ${TAX_OFF.most}.`}</R>
      <R k="石桥 Bridge">长夜版里掷 2 颗时，你的店对两颗骰子和总数都生效，每家店每次只收一次。 / Long nights: rolling two, your shops answer to each die and the total, once per roll.</R>
      <R k="巡夜人 Watchman">{`长夜版和深夜场的夜巡夜：有灵门的人轮流当巡夜人，其他人交钱给他（超过限额的罚一半，至少 ${WATCH_MIN.long}，深夜场 ${WATCH_MIN.super}）。有钱庄的人不用交。 / On watch nights Spirit Gate owners take turns as watchman and the others pay them (half of anything over the limit, at least ${WATCH_MIN.long}, Late Night ${WATCH_MIN.super}). The Bank is exempt.`}</R>
      <R k="夜象 Nights">每一轮有一个夜象，下一个会提前显示。 / Each round has a night event, and the next one is shown ahead.</R>
      <R k="大桌 Big table">{`${BIG}–10 人：店铺按人数加量，地标打八折，抢铺最多挑 ${TAKES} 家，时间更短（掷骰 ${BIG_T.roll / 1000} 秒、购买 ${BIG_T.buy / 1000} 秒）。 / ${BIG}–10 players: more copies of each shop, landmarks at ${BIG_MARKS * 100}% price, a 15–16 takes from at most ${TAKES} rivals, shorter clocks (${BIG_T.roll / 1000}s to roll, ${BIG_T.buy / 1000}s to buy).`}</R>
      {big ? <R k="完整说明 Full list">每家店、地标和夜象的细节，在手机上点 📖 规则。 / Every shop, landmark and night is listed under 📖 Rules on the phone.</R> : <Details />}
    </div>
  )
}

// ---- art ----
const INK = '#3a2321'
// painted picture of each card (mk-*)
const PIC = { candy: 'wheat', bun: 'bakery', tea: 'cafe', lotus: 'forest', sugar: 'cheese', jade: 'mine', hotpot: 'restaurant', bazaar: 'market', relay: 'relay', puppet: 'puppet', station: 'bridge', arch: 'gate', stage: 'teahouse', tower: 'tower', harbor: 'harbor', bank: 'bank', lantern: 'lantern', flower: 'flower', boat: 'boat', pawn: 'pawn', taxman: 'taxman' }
export const Art = ({ k, size = 40 }) => <Sprite name={`mk-${PIC[k]}`} w={Math.round(size * 1.6)} h={size} style={{ display: 'inline-block', flexShrink: 0, borderRadius: size / 8 }} />

const PIPS = { 1: [[20, 20]], 2: [[11, 11], [29, 29]], 3: [[11, 11], [20, 20], [29, 29]], 4: [[11, 11], [29, 11], [11, 29], [29, 29]], 5: [[11, 11], [29, 11], [20, 20], [11, 29], [29, 29]], 6: [[11, 10], [29, 10], [11, 20], [29, 20], [11, 30], [29, 30]] }
const Die = ({ n, size = 56 }) => <svg viewBox="0 0 40 40" width={size} height={size}><rect x="1.5" y="1.5" width="37" height="37" rx="9" fill="#fffdf5" stroke={INK} strokeWidth="2.6" />{PIPS[n].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={n === 1 ? 5.5 : 3.6} fill={n === 1 || n === 4 ? '#c8473a' : INK} />)}</svg>

const TINT = { all: '#cfe6f8', own: '#d7f0cd', take: '#fbd3cb', grab: '#e4d9f8' }
// `x` multiplies what the bank pays (blue and green shops) in the long modes
export function effect(k, t, x = 1) {
  const s = SHOPS[k], pay = s.pay * x
  if (k === 'boat') return t(`任何人掷出：得 ${pay}（有码头得 ${pay * 2}）`, `Any roll: +${pay} (${pay * 2} with Harbour)`)
  if (k === 'pawn') return t(`自己掷出：每座地标得 ${x}（没有地标按 1 座算）`, `Your roll: ${x} per landmark (at least one counted)`)
  if (k === 'taxman') return t(`收富者半差≤${TAX_CAP}；少付${TAX_OFF.each}/座`, `Richer pay half the gap ≤${TAX_CAP}; you pay ${TAX_OFF.each} less`)
  if (s.per) return t(`自己掷出：${s.per.map((x) => SHOPS[x].zh).join('、')}，每张得 ${pay}`, `Your roll: ${pay} for each ${s.per.map((x) => SHOPS[x].en).join(', ')}`)
  if (s.type === 'all') return t(`任何人掷出：得 ${pay}`, `Any roll: +${pay}`)
  if (s.type === 'own') return t(`自己掷出：得 ${pay}`, `Your roll: +${pay}`)
  if (s.type === 'take') return t(`别人掷出：付你 ${s.pay}`, `Roller pays you ${s.pay}`)
  return t(`自己掷出：每人付你 ${s.pay}（每座）`, `Your roll: ${s.pay} from each, per copy`)
}
// shops are always shown in the order of the numbers that pay them
const inOrder = (keys) => [...keys].sort((a, b) => SHOPS[a].on[0] - SHOPS[b].on[0] || SHOPS[a].on.at(-1) - SHOPS[b].on.at(-1))
const nums = (k) => (SHOPS[k].on.length > 1 ? `${SHOPS[k].on[0]}–${SHOPS[k].on.at(-1)}` : `${SHOPS[k].on[0]}`)

function ShopCard({ k, t, onClick, sel, dim, count, left, cost, x }) {
  const s = SHOPS[k]
  return (
    <button type="button" onClick={onClick} className="rounded-xl p-1 flex flex-col items-center text-center leading-tight w-full" style={{ background: TINT[s.type], color: '#24292e', textShadow: 'none', border: `3px solid ${sel ? '#e07b00' : '#24292e'}`, boxShadow: sel ? '0 0 0 3px #f6c667' : '0 2px 0 rgba(36,41,46,.35)', opacity: dim ? 0.55 : 1 }}>
      <div className="flex justify-between w-full font-black text-xs"><span className="rounded px-1" style={{ background: '#fffdf5' }}>🎲{nums(k)}</span><span>🪙{cost ?? s.cost}</span></div>
      <Art k={k} size={24} />
      <div className="font-black text-sm">{t(s.zh, s.en)}</div>
      <div className="text-[11px] font-bold">{effect(k, t, x)}</div>
      {(count > 0 || left !== undefined) && <div className="text-[11px] font-black opacity-70 mt-auto">{count > 0 && t(`有${count} `, `own ${count} `)}{left !== undefined && t(`余${left}`, `${left} left`)}</div>}
    </button>
  )
}

// why coins moved, in a few words
function reason(f, t, got) {
  if (f.k === 'buy') { const c = SHOPS[f.key] || NIGHT_MARKS[f.key] || MARKS[f.key]; return `${t('买', 'bought ')}${t(c.zh, c.en)}` }
  if (f.k === 'alms') return t('保底', 'alms')
  if (f.k === 'harbor') return t('码头补贴', 'harbour pay')
  if (f.k === 'disaster') return t(`天灾烧掉 ${SHOPS[f.key].zh} ×${f.count}`, `fire: ${f.count} ${SHOPS[f.key].en} lost`)
  if (f.k === 'insurance') return t('天灾赔款', 'fire payout')
  if (f.k === 'raid') return `${t('劫富', 'raid')}${f.covered ? t('·钱庄付', ' ·Bank paid') : ''}`
  if (f.k === 'steal') { const c = f.mark ? MARKS[f.key] || NIGHT_MARKS[f.key] : SHOPS[f.key]; return `${f.mark ? t('抢地标 ', 'took ') : t('抢铺 ', 'took ')}${t(c.zh, c.en)}` }
  if (f.k === 'interest') return t('钱庄利息', 'bank interest')
  if (f.k === 'relief') return t('财神接济', 'comeback gift')
  if (f.k === 'watch') return got ? t('巡夜收钱', 'watch takings') : t('夜巡罚款', 'watch fine')
  if (f.k === 'shield') return t('钱庄挡下', 'bank blocked')
  return `${t(SHOPS[f.k].zh, SHOPS[f.k].en)}${f.via ? t('·石桥', ' ·Bridge') : ''}${f.ev ? EVENTS[f.ev].icon : ''}${f.covered ? t('·钱庄付', ' ·Bank paid') : ''}${f.off ? t(`·税吏亭少${f.off}`, ` ·Tax Booth −${f.off}`) : ''}`
}
// what a row did to one player: +n, -n, or nothing
const change = (f, p) => (f.to === p ? f.n : f.from === p ? -f.n : null)
const Amount = ({ n, k }) => <b style={{ color: n > 0 ? '#1f7a4d' : n < 0 ? '#c0392b' : 'inherit' }}>{n > 0 ? `+${n}` : n < 0 ? `−${-n}` : k === 'steal' ? '🏪' : k === 'disaster' ? '🔥' : '🛡️'}</b>
const turns = (u) => [...(u.ledger || [])].reverse().filter((e) => e.rows.length)

// the TV's history: newest turn first, every change with its reason
function History({ u, by, t }) {
  const chip = 'inline-flex items-center gap-0.5 whitespace-nowrap rounded-md px-1'
  return (
    <div className="flex flex-col gap-1 overflow-hidden" style={{ textShadow: 'none' }}>
      {turns(u).map((e, i) => (
        <div key={`${e.lap}-${e.by}-${i}`} className="text-sm leading-5" style={{ borderTop: '1px solid rgba(36,41,46,.18)' }}>
          <span className="font-black opacity-70 mr-1">{t(`第${e.lap}轮`, `R${e.lap}`)} {by[e.by]?.name}{e.sum != null && ` 🎲${e.sum}`}</span>
          {e.rows.flatMap((f, j) => [f.to, f.from].filter(Boolean).filter((p) => f.k !== 'shield' || p === f.from).map((p) => (
            <span key={j + p} className={chip} style={{ background: change(f, p) > 0 ? '#e3f4e8' : change(f, p) < 0 ? '#fbe5e2' : '#eee' }}><Avatar a={by[p]?.avatar} size={16} /><Amount n={change(f, p)} k={f.k} /> {reason(f, t, f.to === p)}</span>
          )))}
        </div>
      ))}
      {!turns(u).length && <div className="text-base opacity-60">—</div>}
    </div>
  )
}

// the phone's history: only what changed my own coins
function MyHistory({ u, me, by, t }) {
  const rows = turns(u).flatMap((e, i) => e.rows.filter((f) => change(f, me) !== null).map((f, j) => ({ e, f, key: `${i}-${j}` })))
  return (
    <div className="rounded-2xl p-2 text-sm shrink-0" style={{ background: '#faf6ec', color: '#24292e', border: '2px solid #24292e', textShadow: 'none' }}>
      <div className="font-black">📒 {t('我的收支（最近 3 轮）', 'My coins, last 3 rounds')}</div>
      <div>
        {rows.map(({ e, f, key }) => {
          const other = f.to === me ? f.from : f.to
          return <div key={key} className="flex gap-2 justify-between leading-6"><span className="truncate"><span className="opacity-60">{t(`第${e.lap}轮`, `R${e.lap}`)} {by[e.by]?.name}{e.sum != null && ` 🎲${e.sum}`} · </span>{reason(f, t, f.to === me)}{other && <span className="opacity-60">（{f.to === me ? t('来自', 'from ') : t('给', 'to ')}{by[other]?.name}）</span>}</span><Amount n={change(f, me)} k={f.k} /></div>
        })}
        {!rows.length && <div className="opacity-60">{t('还没有收支', 'No coins moved yet')}</div>}
      </div>
    </div>
  )
}

// the newest thing that happened to my own coins or shops, one line; a tap opens the whole log
function Latest({ u, me, t, onClick }) {
  const e = turns(u).find((x) => x.rows.some((f) => change(f, me) !== null))
  if (!e) return null
  return (
    <button type="button" onClick={onClick} className="rounded-xl px-2 py-1 text-xs font-bold text-left leading-snug shrink-0" style={{ background: '#faf6ec', color: '#24292e', border: '2px solid #24292e', textShadow: 'none' }}>
      📒 {e.rows.filter((f) => change(f, me) !== null).map((f, i) => <span key={i} className="mr-2 whitespace-nowrap"><Amount n={change(f, me)} k={f.k} /> {reason(f, t, f.to === me)}</span>)}
    </button>
  )
}

// who the God of Wealth has just helped, or when the next gift comes
function ReliefLine({ u, by, t }) {
  if (u.phase === 'over') return null
  const just = u.relief?.lap === u.lap
  return (
    <div className="rounded-xl px-2 py-1 text-sm font-black text-center leading-tight" style={{ background: just ? '#ffd166' : '#ffefc4', color: '#24292e', border: '2px solid #24292e', textShadow: 'none', animation: just ? 'pop .4s ease-out' : 'none' }}>
      💰 {just ? t(`财神接济 ${u.relief.who.map((p) => by[p]?.name).join('、')}：+${u.relief.n}`, `Comeback gift for ${u.relief.who.map((p) => by[p]?.name).join(', ')}: +${u.relief.n}`)
        : t(`第 ${reliefLap(u.lap + 1, u.mode)} 轮：身家最少的人 +${reliefCoins(u.lap + 1, u.mode)}（现在第 ${u.lap} 轮）`, `Round ${reliefLap(u.lap + 1, u.mode)}: the poorest gets +${reliefCoins(u.lap + 1, u.mode)} (now ${u.lap})`)}
    </div>
  )
}

// the raid hours is open: said on the TV and every phone, so nobody is surprised by a 13
function LateLine({ u, t }) {
  if (u.phase === 'over' || u.lap < LATE.from) return null
  return <div className="rounded-xl px-2 py-1 text-sm font-black text-center leading-tight" style={{ background: '#24365a', color: '#fff', border: '2px solid #f4c95d', textShadow: 'none' }}>🌃 {t('抢铺时间：13–14 劫富 · 15–16 抢铺 · 17–18 抢地标 · 不限购', 'Raid hours: 13–14 raid · 15–16 take a shop · 17–18 take a landmark · no limits')}</div>
}

// someone has reached the goal: the rest of the round is still to be played
function FinalLine({ u, by, t }) {
  if (!u.closing?.length) return null
  const who = u.closing.map((p) => by[p]?.name).join('、')
  return <div className="rounded-xl px-2 py-1 text-sm font-black text-center leading-tight" style={{ background: '#c0392b', color: '#fff', border: '2px solid #f4c95d', textShadow: 'none', animation: 'pop .4s ease-out' }}>🏁 {t(`${who} 达成胜利条件！打完这一轮分胜负`, `${who} reached the goal! The round is played out`)}</div>
}

// tonight's event and the one announced for the next round
function Nights({ u, by, t, big }) {
  const now = EVENTS[u.night], next = EVENTS[u.nextNight]
  const limit = u.night === 'watch' || u.nextNight === 'watch' ? `（${t(`限额 ${WATCH_LIMIT[u.mode]}`, `limit ${WATCH_LIMIT[u.mode]}`)}）` : ''
  const fire = u.night === 'disaster' && u.disaster ? u.disaster.hits : null
  return (
    <div className="rounded-2xl px-3 py-1 leading-tight text-left" style={{ background: '#24365a', color: '#fff', border: '3px solid #f4c95d', textShadow: 'none' }}>
      <div className={`font-black ${big ? 'text-xl' : 'text-base'}`}>{now.icon} {t(`第 ${u.round} 夜 · ${now.zh}`, `Night ${u.round} · ${now.en}`)}</div>
      {/* with a watchman on duty his line stands in for the description, so the banner keeps its height */}
      {u.night === 'watch' && u.guard
        ? <div className={`font-black truncate ${big ? 'text-sm' : 'text-xs'}`} style={{ color: '#ffd166' }}>{t(`巡夜人 ${by[u.guard]?.name}：大家交钱给他，至少 ${WATCH_MIN[u.mode]}`, `Watchman ${by[u.guard]?.name}: all pay, at least ${WATCH_MIN[u.mode]}`)}</div>
        : fire ? <div className={`font-black truncate ${big ? 'text-sm' : 'text-xs'}`} style={{ color: '#ffd166' }}>{fire.length ? fire.map((h) => t(`${by[h.pid]?.name} 的${SHOPS[h.k].zh}烧掉 ${h.n} 张`, `${by[h.pid]?.name} loses ${h.n} ${SHOPS[h.k].en}`)).join(t('；', '; ')) : t('火没烧起来，没人中招', 'The fire catches nobody')}</div>
          : <div className={`font-bold ${big ? 'text-sm' : 'text-xs'}`}>{t(now.zhd, now.end)}{u.night === 'watch' && limit}</div>}
      <div className={`opacity-70 ${big ? 'text-sm' : 'text-xs'}`}>{t('下一夜', 'Next')}: {next.icon} {t(next.zh, next.en)}{u.nextNight === 'watch' && limit}</div>
    </div>
  )
}

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  const [sel, setSel] = useState(null)
  const [turnKey, setTurnKey] = useState(u.turnNo)
  const [help, setHelp] = useState(false)
  const [tab, setTab] = useState('shop')
  const [seen, setSeen] = useState('')
  const [rival, setRival] = useState(null)
  if (turnKey !== u.turnNo) { setTurnKey(u.turnNo); setSel(null) }
  if (!m) return <Spectator t={t} />
  const by = byIdOf(pub.players), mine = m.mine
  const buying = mine && u.phase === 'buy'
  // when it is time to buy, show something that can be bought
  const step = `${u.turnNo}:${u.phase}`
  if (seen !== step) { setSeen(step); if (buying && tab !== 'shop' && tab !== 'marks') setTab('shop') }
  const info = (k) => SHOPS[k] || markInfo(u, k)
  const ok = (k) => m.buyable.includes(k)
  const night = isNight(u), marks = markKeys(u), shops = inOrder(shopKeys(u))
  const dice = u.dice && <div key={u.rollNo} className="flex justify-center items-center gap-2 die-toss">{u.dice.map((d, i) => <Die key={i} n={d} size={38} />)}<b className="text-2xl">= {total(u)}</b></div>
  const choices = [[1, true], [2, m.canTwo], [3, m.canThree]].filter(([, can]) => can)
  const tint = ['bg-rose-500', 'bg-amber-400', 'bg-violet-500']
  const big = isBig(u), pickRival = big && u.stealKind === 'shop'
  const rivals = u.phase === 'steal' && m.stealable.length ? [...new Set(m.stealable.map((x) => x.from))] : []
  const chosen = rivals.includes(rival) ? rival : rivals[0]
  const sheet = help && createPortal(
    <div className="fixed inset-0 z-[100] bg-black/70 flex items-center justify-center p-3" style={{ paddingTop: 'max(12px, env(safe-area-inset-top))', paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }} onClick={() => setHelp(false)}>
      <div className="neon-card w-full max-w-md max-h-full flex flex-col text-[#fdf6e3]" style={{ background: '#1d3f3b' }} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2 p-4 pb-2"><div className="flex-1 cute text-2xl">🏮 {t('妖灵夜市 · 完整规则', 'Night Market: full rules')}</div><button onClick={() => setHelp(false)} aria-label="close" className="w-9 h-9 rounded-full bg-white/15 font-black">✕</button></div>
        <div className="flex-1 min-h-0 overflow-auto px-4 pb-4"><FullRules game="market"><Rules /></FullRules></div>
      </div>
    </div>, document.body)

  // what this player can do right now pops up at the bottom
  const actions = mine && (u.phase === 'roll' ? <ActionDock key="roll">
    <div className="cute text-lg text-center leading-tight">{t('轮到你了！掷几颗骰子？', 'Your turn! How many dice?')}</div>
    <div className="flex gap-2">
      {choices.map(([n]) => <button key={n} onClick={() => send({ a: 'roll', n })} className={`btn ${tint[n - 1]} flex-1 !px-1 !py-3 leading-tight`}><span className="block">{'🎲'.repeat(n)}</span><span className="block text-base">{t(`掷 ${n} 颗`, `Roll ${n}`)}</span></button>)}
    </div>
    {isLate(u) && <div className="text-xs font-bold text-center leading-tight">🌃 {t('13–14 劫富 · 15–16 抢铺 · 17–18 抢地标 · 不限购', '13–14 raid · 15–16 take a shop · 17–18 take a landmark · no limits')}</div>}
  </ActionDock>
    : u.phase === 'reroll' ? <ActionDock key="reroll">
      {dice}
      <button onClick={() => send({ a: 'keep' })} className="btn bg-emerald-500 !py-3">{t('就要这个点数', 'Keep this roll')}</button>
      <div className="flex gap-2">
        {choices.map(([n]) => <button key={n} onClick={() => send({ a: 'reroll', n })} className="btn bg-white flex-1 !px-1 !py-2 !text-base">{t(`重掷 ${n} 颗`, `Re-roll ${n}`)}</button>)}
      </div>
    </ActionDock>
    : u.phase === 'steal' ? <ActionDock key="steal">
      <div className="font-black text-center">{u.stealKind === 'mark' ? '🏯' : '🏪'} {u.stealKind === 'mark' ? t(`掷出 ${total(u)}！抢一座地标`, `A ${total(u)}! Take one landmark`) : pickRival ? t(`掷出 ${total(u)}！挑一家拿 1 张（还能拿 ${u.takes} 次）`, `A ${total(u)}! Pick a rival, take 1 shop (${u.takes} left)`) : t(`掷出 ${total(u)}！向每家各拿 1 张`, `A ${total(u)}! Take one shop from each rival`)}</div>
      {pickRival && <div className="grid grid-cols-3 gap-1">
        {rivals.map((q) => <button key={q} type="button" aria-pressed={q === chosen} onClick={() => setRival(q)} className="rounded-xl py-1 px-1 flex items-center justify-center gap-1 min-w-0 text-xs font-black" style={{ background: q === chosen ? '#ffd166' : '#efe7d4', border: `2px solid ${q === chosen ? '#e07b00' : '#24292e'}` }}><Avatar a={by[q]?.avatar} size={22} /><span className="truncate">{by[q]?.name}</span></button>)}
      </div>}
      {(u.stealKind === 'mark' ? [null] : pickRival ? [chosen].filter(Boolean) : rivals).map((rival) => <div key={rival || 'marks'} className="flex flex-col gap-1">
        {rival && <div className="font-black text-sm">{t(`从 ${by[rival]?.name} 拿 1 张`, `Take 1 from ${by[rival]?.name}`)}</div>}
        <div className="grid grid-cols-3 gap-1">
          {m.stealable.filter((x) => !rival || x.from === rival).map(({ from, k }) => {
            const mark = u.stealKind === 'mark', c = mark ? markInfo(u, k) : SHOPS[k]
            return (
              <button key={from + k} type="button" onClick={() => send({ a: 'steal', from, k })} className="rounded-xl p-1 flex flex-col items-center leading-tight" style={{ background: mark ? '#ffe39a' : TINT[c.type], border: '2px solid #24292e' }}>
                <Art k={k} size={24} />
                <div className="font-black text-xs">{t(c.zh, c.en)}{!mark && ` 🎲${nums(k)}`}</div>
                {mark && <div className="text-[11px] font-bold opacity-70">{t(`${by[from]?.name} 的`, `${by[from]?.name}'s`)}</div>}
              </button>
            )
          })}
        </div>
      </div>)}
    </ActionDock>
    : buying ? <ActionDock key="buy">
      {u.skip ? <div className="font-black text-center">{t('铜钱不够买任何东西，马上换人', 'Nothing you can afford: passing on')}</div> : <>
        {sel && <div className="text-xs font-bold text-center leading-tight">{SHOPS[sel] ? effect(sel, t, night ? NIGHT_PAY : 1) : t(markInfo(u, sel).zhd, markInfo(u, sel).end)}</div>}
        <div className="flex gap-2">
          <button disabled={!sel || !ok(sel)} onClick={() => { send({ a: 'buy', k: sel }); setSel(null) }} className="btn bg-emerald-500 flex-1 !py-3 !text-base">{sel && ok(sel) ? `${t('买下', 'Buy')} ${t(info(sel).zh, info(sel).en)} · 🪙${costOf(u, sel)}` : t('点一张店铺或地标', 'Tap a shop or landmark')}</button>
          <button onClick={() => send({ a: 'pass' })} className="btn bg-white !py-3 !text-base">{t('不买', 'Skip')}</button>
        </div>
      </>}
    </ActionDock>
    : null)

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      {sheet}
      <div className="shrink-0 px-3 py-1.5 flex justify-between items-center gap-1 font-black text-white" style={{ background: '#1d4d52', boxShadow: '0 4px 8px rgba(0,0,0,.3)' }}>
        <span className="rounded-full px-3 text-xl whitespace-nowrap" style={{ background: '#ffe39a', color: '#24292e', border: '2px solid #24292e', textShadow: 'none' }}>🪙 {u.coins[me.pid]}</span>
        <span className="text-sm whitespace-nowrap">{t('地标', 'Landmarks')} {u.marks[me.pid].length}/{marks.length}</span>
        <span className="text-amber-300 whitespace-nowrap">{u.deadline ? `⏱ ${secs(u.deadline)}s` : ''}</span>
        <button onClick={() => setHelp(true)} className="rounded-full px-3 py-1 text-sm font-black whitespace-nowrap" style={{ background: '#faf6ec', color: '#24292e', border: '2px solid #24292e', textShadow: 'none' }}>📖 {t('规则', 'Rules')}</button>
      </div>
      <div className="flex-1 min-h-0 overflow-auto p-2 flex flex-col gap-2">
        {u.phase === 'over' ? <div className="rounded-2xl bg-amber-400/20 p-3 text-center cute text-2xl pop shrink-0">🏆 <Who p={by[u.winner]} /> {t('赢了！', 'wins!')}</div>
          : !mine && <div className="text-center text-sm font-black opacity-90">{t('等待', 'Waiting for')} <Who p={by[u.turn]} />…</div>}
        {night && u.phase !== 'over' && <Nights u={u} by={by} t={t} />}
        <FinalLine u={u} by={by} t={t} />
        {u.relief?.lap === u.lap && <ReliefLine u={u} by={by} t={t} />}
        {!(mine && u.phase === 'reroll') && dice}
        {night && u.fired?.length > 1 && <div className="text-center text-xs font-black">🌉 {t('你的店看这些数字', 'Numbers that count for the roller')}: {u.fired.join(' · ')}</div>}

        {tab !== 'log' && <Latest u={u} me={me.pid} t={t} onClick={() => setTab('log')} />}

        <PhoneTabs value={tab} onChange={setTab} tabs={[['shop', t('🏪 店铺', '🏪 Shops')], ['marks', t('🏯 地标', '🏯 Goals')], ['mine', t('🎒 家当', '🎒 Mine')], ['log', t('📒 记录', '📒 Log')]]} />

        {tab === 'shop' && <div className="grid grid-cols-3 gap-1.5">
          {shops.map((k) => <ShopCard key={k} k={k} t={t} x={night ? NIGHT_PAY : 1} cost={costOf(u, k)} sel={sel === k} dim={(!isLate(u) && u.supply[k] <= 0) || (buying && !ok(k))} count={u.shops[me.pid][k] || 0} left={isLate(u) ? '∞' : u.supply[k]} onClick={() => setSel(k)} />)}
        </div>}

        {tab === 'marks' && <div className="grid grid-cols-2 gap-2">
          {marks.map((k) => {
            const built = u.marks[me.pid].includes(k), c = markInfo(u, k)
            const lights = k === 'lantern' && u.mode === 'super' && !built ? ` ${'🏮'.repeat(u.beacons[me.pid])}${'▫️'.repeat(BEACONS - u.beacons[me.pid])}` : ''
            return (
              <button key={k} type="button" onClick={() => setSel(k)} disabled={built} className="rounded-2xl p-1.5 flex flex-col items-center text-center leading-tight" style={{ background: built ? '#ffe39a' : '#efe7d4', color: '#24292e', textShadow: 'none', border: `3px solid ${sel === k ? '#e07b00' : '#24292e'}`, boxShadow: sel === k ? '0 0 0 3px #f6c667' : 'none', opacity: !built && buying && !ok(k) ? 0.55 : 1 }}>
                <Art k={k} size={30} />
                <div className="font-black text-sm">{t(c.zh, c.en)} {built ? '✅' : `🪙${c.cost}`}{lights}</div>
                <div className="text-[11px]">{t(c.zhd, c.end)}</div>
              </button>
            )
          })}
        </div>}

        {tab === 'mine' && <>
          <div className="font-black text-sm">{t('我的店铺', 'My shops')}</div>
          <div className="flex flex-wrap gap-1">
            {shops.filter((k) => u.shops[me.pid][k]).map((k) => <span key={k} className="rounded-xl px-2 py-0.5 text-sm font-black flex items-center gap-1" style={{ background: TINT[SHOPS[k].type], color: '#24292e', textShadow: 'none', border: '2px solid #24292e' }}><Art k={k} size={20} />{t(SHOPS[k].zh, SHOPS[k].en)} ×{u.shops[me.pid][k]} · {nums(k)}</span>)}
          </div>
          <div className="font-black text-sm">{t('大家的家当', 'Everyone')}</div>
          <div className="rounded-2xl bg-white/10 p-2 text-sm">
            {u.order.map((p) => <div key={p} className="flex justify-between gap-2"><span className="truncate"><Who p={by[p]} /></span><b className="whitespace-nowrap">🪙{u.coins[p]} · 🏯{u.marks[p].length}/{marks.length}</b></div>)}
          </div>
        </>}

        {tab === 'log' && <>
          <ReliefLine u={u} by={by} t={t} />
          <LateLine u={u} t={t} />
          <MyHistory u={u} me={me.pid} by={by} t={t} />
        </>}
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
      const mark = e.k === 'mark' && (NIGHT_MARKS[e.key] || MARKS[e.key])
      if (e.k === 'roll') { const s = e.dice.reduce((a, b) => a + b, 0); say(`${s}点`, `${s}`) }
      else if (mark) say(`${who}建成了${mark.zh}！`, `${who} built the ${mark.en}!`, { priority: 1 })
      else if (e.k === 'beacon') say(`${who}点亮了第${e.n}盏天灯！`, `${who} lit lantern ${e.n}!`, { priority: 2 })
      else if (e.k === 'night' && e.night === 'disaster') say(e.burned.length ? `天灾！${e.burned.map((h) => `${name(h.pid)}的${SHOPS[h.k].zh}烧掉${h.n}张`).join('，')}` : '天灾来了，没有人中招', e.burned.length ? `Disaster! ${e.burned.map((h) => `${name(h.pid)} loses ${h.n} ${SHOPS[h.k].en}`).join(', ')}` : 'A disaster passes, nobody is hit', { priority: 2 })
      else if (e.k === 'night') say(`新的一夜，${EVENTS[e.night].zh}。${e.guard ? `今晚的巡夜人是${name(e.guard)}，大家交钱` : EVENTS[e.night].zhd}`, `A new night: ${EVENTS[e.night].en}. ${e.guard ? `${name(e.guard)} is the watchman, pay up` : EVENTS[e.night].end}`, { priority: 2 })
      else if (e.k === 'buy') say(`${who}买下${SHOPS[e.key].zh}`, `${who} buys a ${SHOPS[e.key].en}`)
      else if (e.k === 'relief') say(`财神接济${e.who.map(name).join('、')}，得 ${e.n} 铜钱`, `A comeback gift of ${e.n} coins for ${e.who.map(name).join(' and ')}`, { priority: 2 })
      else if (e.k === 'raid') say(`${e.sum}点！${who}劫走${name(e.from)}${e.n}铜钱`, `${e.sum}! ${who} takes ${e.n} coins from ${name(e.from)}`, { priority: 2 })
      else if (e.k === 'steal') say(`${who}抢走了${name(e.from)}的${(e.mark ? MARKS[e.key] || NIGHT_MARKS[e.key] : SHOPS[e.key]).zh}`, `${who} takes ${name(e.from)}'s ${(e.mark ? MARKS[e.key] || NIGHT_MARKS[e.key] : SHOPS[e.key]).en}`, { priority: 2 })
      else if (e.k === 'late') say('抢铺时间到！可以掷三颗骰子，十三十四劫富，十五十六每家拿一张，十七十八抢地标，店铺不限购', 'Raid hours begin! Roll three dice: thirteen or fourteen raids, fifteen or sixteen takes one shop from everyone, seventeen or eighteen takes a landmark, and shops have no limit', { priority: 2 })
      else if (e.k === 'restock') say('店铺补货啦', 'The shops are restocked')
      else if (e.k === 'again') say(`对子！${who}再来一回合`, `Doubles! ${who} goes again`, { priority: 1 })
      else if (e.k === 'final') say(`${who}达成胜利条件！打完这一轮分胜负`, `${who} reached the goal! The round is played out`, { priority: 2 })
      else if (e.k === 'win') say(`${who}赢下了夜市！`, `${who} wins the night market!`, { priority: 2 })
    }
  }, [u.events, name])
}

const ROW_W = 902, BANK = [690, 462]
export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players), n = u.order.length
  useCalls(u, name)
  // 2-5 players: one row of boards. 6-10: two rows, and everything above gives up some height for them
  const big = isBig(u), per = big ? Math.ceil(n / 2) : n
  const gap = 8, bw = (ROW_W - gap * (per - 1)) / per, bh = big ? 112 : 172
  const seat = (i) => [16 + (i % per) * (bw + gap), big ? 482 + Math.floor(i / per) * (bh + 6) : 540]
  const home = (p) => (p ? [seat(u.order.indexOf(p))[0] + bw / 2, seat(u.order.indexOf(p))[1] + (big ? 56 : 50)] : big ? [690, 420] : BANK)
  const sum = u.dice ? total(u) : 0
  const night = isNight(u), marks = markKeys(u), shops = inOrder(shopKeys(u))
  // long nights: a shop lights up when its number is read out in turn
  const beat = (k) => (night ? Math.max(0, (u.fired || []).findIndex((v) => SHOPS[k].on.includes(v))) * 0.6 : 0)
  const paid = (k) => u.flows.some((f) => f.k === k)
  const icon = Math.min(22, Math.floor((bw - 20) / marks.length / 1.6))
  return (
    <>
      <style>{'@keyframes mkglow{from{box-shadow:0 3px 0 rgba(36,41,46,.35);transform:none}40%{box-shadow:0 0 22px 10px #f6c667;transform:scale(1.07)}to{box-shadow:0 0 16px 6px #f6c667;transform:none}}@keyframes mkpop{from{opacity:0;transform:scale(.3)}to{opacity:1;transform:none}}'}</style>
      <style>{'@keyframes mkcoin{0%{transform:translate(0,0) scale(.6);opacity:1}55%{transform:translate(calc(var(--dx)*.55),calc(var(--dy)*.55 - 60px)) scale(1.35);opacity:1}92%{opacity:1}100%{transform:translate(var(--dx),var(--dy)) scale(.9);opacity:0}}'}</style>
      <div className="absolute grid" style={{ left: 16, top: 66, width: ROW_W, gridTemplateColumns: `repeat(${night ? 7 : 5}, minmax(0, 1fr))`, gap: night || big ? 6 : 7 }}>
        {shops.map((k) => (
          <div key={k + (paid(k) ? u.rollNo : '')} className="no-outline rounded-2xl flex flex-col items-center text-center leading-tight p-1" style={{ height: big ? (night ? 124 : 144) : night ? 150 : 160, background: TINT[SHOPS[k].type], color: '#24292e', border: `3px solid ${paid(k) ? '#e07b00' : '#24292e'}`, boxShadow: '0 3px 0 rgba(36,41,46,.35)', animation: paid(k) ? `mkglow .7s ${beat(k)}s ease-out both` : 'none', opacity: u.supply[k] > 0 ? 1 : 0.45, textShadow: 'none' }}>
            <div className="flex justify-between w-full font-black text-base"><span className="rounded-md px-1" style={{ background: '#fffdf5' }}>{nums(k)}</span>{big && <span className="text-sm opacity-70">×{isLate(u) ? '∞' : u.supply[k]}</span>}<span>🪙{costOf(u, k)}</span></div>
            <Art k={k} size={big ? (night ? (k === 'pawn' || k === 'taxman' || SHOPS[k].per?.length > 1 ? 18 : 30) : SHOPS[k].per?.length > 1 ? 40 : 52) : SHOPS[k].per?.length > 1 ? (night ? 34 : 54) : night ? 46 : 70} />
            <div className="font-black text-base whitespace-nowrap">{t(SHOPS[k].zh, SHOPS[k].en)}</div>
            <div className="font-bold flex-1 overflow-hidden" style={{ fontSize: night ? 11 : 12 }}>{effect(k, t, night ? NIGHT_PAY : 1)}</div>
            {!big && <div className="text-xs font-black opacity-70">{isLate(u) ? t('不限', 'no limit') : t(`余 ${u.supply[k]}`, `${u.supply[k]} left`)}</div>}
          </div>
        ))}
      </div>

      {night ? <>
        <div className="absolute grid" style={{ left: 16, top: big ? 326 : 378, width: ROW_W, gridTemplateColumns: `repeat(${marks.length}, 1fr)`, gap: 6 }}>
          {marks.map((k) => { const c = markInfo(u, k); return (
            <div key={k} className="no-outline rounded-2xl flex flex-col items-center justify-center leading-tight" style={{ height: big ? 48 : 62, background: k === 'lantern' ? '#ffd166' : '#ffefc4', color: '#24292e', border: '3px solid #24292e', textShadow: 'none' }}>
              <Art k={k} size={big ? 22 : 30} />
              <div className="font-black text-sm whitespace-nowrap">{t(c.zh, c.en.split(' ').at(-1))} 🪙{c.cost}{k === 'lantern' && u.mode === 'super' && `×${BEACONS}`}</div>
            </div>) })}
        </div>
        <div className="absolute flex items-center justify-between gap-3" style={{ left: 16, top: big ? 382 : 446, width: ROW_W, height: big ? 94 : 88 }}>
          <div style={{ width: 340 }}><Nights u={u} by={by} t={t} big /></div>
          {u.phase === 'over' ? <div className="tvpanel flex-1 px-6 py-2 pop cute text-4xl text-center">🏆 {name(u.winner)}</div> : <div className="flex-1 self-stretch rounded-2xl flex flex-col items-center justify-center text-center leading-tight" style={{ background: '#24365a', color: '#fff', border: '3px solid #f4c95d' }}>
            <div className="cute text-xl">{t('轮到', 'Turn:')} {name(u.turn)} ⏱ {secs(u.deadline)} {u.phase === 'steal' ? (u.stealKind === 'mark' ? t('· 抢哪座地标？', '· Taking a landmark…') : big ? t(`· 挑 ${TAKES} 家各拿 1 张`, `· One from ${TAKES} rivals…`) : t('· 每家拿 1 张', '· One from each…')) : u.phase === 'reroll' ? t('· 要重掷吗？', '· Re-roll?') : u.phase === 'buy' ? (u.skip ? t('· 钱不够，过', '· Passing') : t('· 买点什么？', '· Shopping…')) : ''}</div>
            {u.dice ? <div key={u.rollNo} className="die-toss flex items-center gap-2">{u.dice.map((d, i) => <Die key={i} n={d} size={48} />)}<span className="cute text-4xl text-amber-300">{sum}</span>
              {u.fired?.length > 1 && u.fired.map((n, i) => <span key={n} className="rounded-full w-9 h-9 flex items-center justify-center font-black text-lg" style={{ background: '#ffd166', color: '#24292e', border: '3px solid #24292e', textShadow: 'none', animation: `mkpop .3s ${i * 0.6}s ease-out both` }}>{n}</span>)}</div>
              : <div className="cute text-3xl">🎲 {t('掷骰子！', 'Roll!')}</div>}
          </div>}
        </div>
      </> : <>
      <div className={`absolute grid grid-cols-2 ${big ? 'gap-1.5' : 'gap-2'}`} style={{ left: 16, top: big ? 366 : 392, width: 430 }}>
        {marks.map((k) => (
          <div key={k} className="no-outline rounded-2xl flex items-center gap-2 px-2 leading-tight" style={{ height: big ? 52 : 66, background: '#ffefc4', color: '#24292e', border: '3px solid #24292e', textShadow: 'none' }}>
            <Art k={k} size={big ? 30 : 40} />
            <div><div className={`font-black ${big ? 'text-sm leading-tight' : 'text-base'}`}>{t(MARKS[k].zh, MARKS[k].en)} 🪙{markInfo(u, k).cost}</div><div className={big ? 'font-bold leading-tight' : 'text-xs font-bold'} style={big ? { fontSize: 11 } : undefined}>{t(MARKS[k].zhd, MARKS[k].end)}</div></div>
          </div>
        ))}
      </div>

      <div className="absolute flex flex-col items-center justify-center text-center gap-1" style={{ left: 462, top: big ? 364 : 386, width: 456, height: big ? 114 : 144 }}>
        {u.phase === 'over' ? <div className="tvpanel px-6 py-3 pop cute text-4xl">🏆 {name(u.winner)}</div> : <>
          <div className={`cute ${big ? 'text-xl' : 'text-2xl'}`}>{t('轮到', 'Turn:')} {name(u.turn)} ⏱ {secs(u.deadline)}</div>
          {u.dice ? <div key={u.rollNo} className="die-toss flex items-center gap-3">{u.dice.map((d, i) => <Die key={i} n={d} size={big ? 48 : 72} />)}<span className={`cute ${big ? 'text-4xl' : 'text-5xl'} text-amber-300`}>{sum}</span></div>
            : <div className={`cute ${big ? 'text-3xl' : 'text-4xl'}`}>🎲 {t('掷骰子！', 'Roll!')}</div>}
          <div className={`cute ${big ? 'text-base' : 'text-xl'}`}>{u.phase === 'steal' ? (u.stealKind === 'mark' ? t('抢哪座地标？', 'Taking a landmark…') : big ? t(`挑 ${TAKES} 家各拿 1 张…`, `One from ${TAKES} rivals…`) : t('每家拿 1 张…', 'One from each…')) : u.phase === 'reroll' ? t('要重掷吗？', 'Re-roll?') : u.phase === 'buy' ? (u.skip ? t('钱不够，过', 'Passing') : t('买点什么？', 'Shopping…')) : ''}</div>
        </>}
      </div>
      </>}

      {big ? u.order.map((p, i) => (
        <div key={p} className="tvpanel absolute px-1.5 py-1 flex flex-col gap-0.5 overflow-hidden" style={{ left: seat(i)[0], top: seat(i)[1], width: bw, height: bh, borderRadius: 16, outline: u.turn === p && u.phase !== 'over' ? '4px solid #f2a93a' : 'none' }}>
          <div className="flex items-center gap-1 shrink-0" style={{ height: 28 }}><Avatar a={by[p]?.avatar} size={26} /><b className="flex-1 min-w-0 truncate text-base">{by[p]?.name}</b><span className="cute text-xl whitespace-nowrap">🪙{u.coins[p]}</span></div>
          <div className="flex justify-between shrink-0">{marks.map((k) => <span key={k} className="flex" style={u.marks[p].includes(k) ? undefined : { filter: 'grayscale(1)', opacity: 0.25 }}><Art k={k} size={night ? 13 : 18} /></span>)}</div>
          <div className="grid gap-0.5 content-start" style={{ gridTemplateColumns: `repeat(${night ? 7 : 5}, minmax(0, 1fr))` }}>
            {shops.filter((k) => u.shops[p][k]).map((k) => <span key={k} className={`flex items-center justify-center rounded-md font-black ${night ? 'flex-col' : ''}`} style={{ background: TINT[SHOPS[k].type], fontSize: 11, lineHeight: '12px', height: night ? 24 : 18 }}><Art k={k} size={12} />{u.shops[p][k]}</span>)}
          </div>
        </div>
      )) : u.order.map((p, i) => (
        <div key={p} className="tvpanel absolute px-2 py-1 flex flex-col gap-1 overflow-hidden" style={{ left: 16 + i * (bw + gap), top: 540, width: bw, height: 172, outline: u.turn === p && u.phase !== 'over' ? '6px solid #f2a93a' : 'none' }}>
          <div className="flex items-center gap-1"><Avatar a={by[p]?.avatar} size={34} /><b className="flex-1 truncate text-lg">{by[p]?.name}</b><span className="cute text-2xl">🪙{u.coins[p]}</span></div>
          <div className="flex justify-between">{marks.map((k) => <span key={k} style={u.marks[p].includes(k) ? undefined : { filter: 'grayscale(1)', opacity: 0.25 }}><Art k={k} size={night ? icon : 30} /></span>)}</div>
          <div className="flex flex-wrap content-start gap-x-1">
            {shops.filter((k) => u.shops[p][k]).map((k) => <span key={k} className="inline-flex items-center text-sm font-black rounded-lg pr-1" style={{ background: TINT[SHOPS[k].type] }}><Art k={k} size={22} />{u.shops[p][k]}</span>)}
          </div>
        </div>
      ))}

      {u.flows.flatMap((f, i) => Array.from({ length: Math.min(f.n, big ? 2 : 4) }, (_, j) => {
        const [x, y] = home(f.from), [x2, y2] = home(f.to)
        return <span key={`${u.rollNo}-${i}-${j}`} className="absolute no-outline pointer-events-none" style={{ left: x - 14, top: y - 14, width: 28, height: 28, zIndex: 20, borderRadius: '50%', background: 'radial-gradient(circle at 35% 30%, #fff3b0, #f2b53a 60%, #b97a12)', border: `3px solid ${INK}`, '--dx': `${x2 - x}px`, '--dy': `${y2 - y}px`, animation: `mkcoin 1.2s ${0.8 + i * (big ? 0.1 : 0.25) + j * 0.1}s ease-in-out both`, opacity: 0 }} />
      }))}

      <TVPanel tall>
        <div className="cute text-2xl">🏮 {t('妖灵夜市', 'Spirit Night Market')}</div>
        <div className="text-base mb-2">{night ? t(`${MODES[u.mode].zh}：点亮天灯台，打完本轮分胜负`, `${MODES[u.mode].en}: light the Sky Lantern, then finish the round`) : t('建成 4 座地标，打完本轮分胜负', 'Build 4 landmarks, then finish the round')}</div>
        <div className="mb-2 flex flex-col gap-1"><FinalLine u={u} by={by} t={t} /><ReliefLine u={u} by={by} t={t} /><LateLine u={u} t={t} /></div>
        <div className={big ? 'grid grid-cols-2 gap-x-2' : ''}>
          {[...u.order].sort((a, b) => u.marks[b].length - u.marks[a].length || u.coins[b] - u.coins[a]).map((p) => big
            ? <div key={p} className="flex items-center gap-1 min-w-0 text-sm leading-4 mb-0.5"><Avatar a={by[p]?.avatar} size={30} /><div className="min-w-0"><div className="font-black truncate">{by[p]?.name}</div><div className="font-black whitespace-nowrap">🏯{u.marks[p].length} 🪙{u.coins[p]}</div></div></div>
            : <div key={p} className="flex items-center gap-2 text-xl mb-1"><Avatar a={by[p]?.avatar} size={34} /><b className="flex-1 truncate">{by[p]?.name}</b><b className="whitespace-nowrap">🏯{u.marks[p].length} 🪙{u.coins[p]}</b></div>)}
        </div>
        <div className="mt-2 mb-1 font-black text-base">{t('收支记录（最近 3 轮）', 'Coins, last 3 rounds')}</div>
        <History u={u} by={by} t={t} />
      </TVPanel>
    </>
  )
}
