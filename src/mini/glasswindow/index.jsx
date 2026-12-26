import { useEffect, useRef, useState } from 'react'
import { Avatar } from '../../components/art/Avatars'
import { secs, byIdOf, Spectator, Who, R, RulesBox, TVPanel } from '../ui'
import { say } from '../../utils/voiceModerator'
import { useT } from '../../i18n'
import * as E from './engine'
import { COLOURS, COLOUR_KEYS, GOALS, GOAL_KEYS, PATTERNS, PATTERN_KEYS, ROWS, COLS, CELLS, ROUNDS, TOKENS } from './engine'

export const id = 'glasswindow', icon = '🪟', zh = '琉璃花窗', en = 'Glass Lantern Window', min = 2, max = 6
export { defaults } from './engine'
export const create = E.create, handle = E.handle, onTimer = E.onTimer, pub = E.pub, priv = E.priv

// ---- art ----
const ART = { token: '🏮', nudge: '🤏', reroll: '🔁', goalrow: '↔️', goalcol: '↕️', goalpair: '👯', goalrainbow: '🌈', goaldiag: '↗️', secret: '🤫' }
const PAINTED = true
export const Art = ({ k, size = 24 }) => (PAINTED
  ? <img src={`${import.meta.env?.BASE_URL || './'}assets/glasswindow/${k}.webp`} alt="" aria-hidden draggable={false} style={{ width: size, height: size, maxWidth: 'none', objectFit: 'contain', display: 'inline-block', verticalAlign: 'middle', flexShrink: 0 }} />
  : <span aria-hidden style={{ fontSize: size * 0.8, lineHeight: 1, width: size, height: size, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', verticalAlign: 'middle', flexShrink: 0 }}>{ART[k]}</span>)

const INK = '#24292e'
const PAPER = { background: '#faf6ec', color: INK, border: `2px solid ${INK}`, textShadow: 'none' }

// one shape per colour, so nobody has to tell the colours apart
const SHAPES = {
  tri: <path d="M10 2 L18.5 17 H1.5 Z" />,
  dot: <circle cx="10" cy="10" r="8" />,
  square: <rect x="3" y="3" width="14" height="14" rx="1.5" />,
  diamond: <path d="M10 1 L18 10 L10 19 L2 10 Z" />,
  star: <path d="M10 1 L12.6 7.2 L19.3 7.7 L14.2 12.1 L15.8 18.7 L10 15.1 L4.2 18.7 L5.8 12.1 L.7 7.7 L7.4 7.2 Z" />,
}
const Shape = ({ c, size = 14, fill = '#fff', stroke = INK, style }) => <svg viewBox="-1 -1 22 22" width={size} height={size} fill={fill} stroke={stroke} strokeWidth="1.8" strokeLinejoin="round" style={{ display: 'inline-block', verticalAlign: 'middle', flexShrink: 0, ...style }}>{SHAPES[COLOURS[c].shape]}</svg>

// a glass die: colour, number and shape
export function Glass({ c, v, size = 48, style }) {
  const k = COLOURS[c]
  return (
    <span className="relative inline-flex items-center justify-center font-black" style={{ width: size, height: size, flexShrink: 0, borderRadius: size * 0.18, background: `linear-gradient(145deg, rgba(255,255,255,.55), rgba(255,255,255,0) 45%), linear-gradient(160deg, ${k.hex}, ${k.deep})`, border: `2px solid ${INK}`, boxShadow: 'inset 0 -3px 6px rgba(0,0,0,.25), inset 0 2px 3px rgba(255,255,255,.5)', color: '#fff', fontSize: size * 0.56, lineHeight: 1, textShadow: `0 0 3px ${INK}, 0 2px 0 rgba(0,0,0,.55)`, ...style }}>
      {v}
      <Shape c={c} size={Math.max(10, size * 0.3)} style={{ position: 'absolute', left: 1, top: 1 }} />
    </span>
  )
}

// one pane of a window: a set die, or what the pane asks for
function Pane({ die, need, size }) {
  if (die) return <Glass c={die.c} v={die.v} size={size} />
  const box = { width: size, height: size, borderRadius: size * 0.18, display: 'flex', alignItems: 'center', justifyContent: 'center', textShadow: 'none', lineHeight: 1 }
  if (typeof need === 'string') return <span style={{ ...box, background: `linear-gradient(${COLOURS[need].hex}66, ${COLOURS[need].hex}99), #f6f0de`, border: `2px solid ${COLOURS[need].deep}` }}><Shape c={need} size={size * 0.58} fill={COLOURS[need].hex} stroke="#fff" /></span>
  if (need) return <span className="font-black" style={{ ...box, background: '#cbc4b4', color: '#514b41', fontSize: size * 0.62 }}>{need}</span>
  return <span style={{ ...box, background: 'linear-gradient(145deg, #fffdf5, #ece4cd)' }} />
}

// the lead-framed window; legal panes glow, the picked one is gold
function Window({ win, pattern, size, gap = 3, legal = [], picked = null, fresh = null, onPick }) {
  const need = pattern ? PATTERNS[pattern].cells : []
  return (
    <div className="inline-grid" style={{ gridTemplateColumns: `repeat(${COLS}, ${size}px)`, gap, padding: gap + 1, background: '#3a3430', borderRadius: 10, border: '2px solid #c9a15a' }}>
      {Array.from({ length: CELLS }, (_, i) => {
        const ok = legal.includes(i), ring = picked === i ? '0 0 0 3px #ff8a00, 0 0 10px 3px #ffd166' : ok ? '0 0 0 3px #4fe0a0, 0 0 8px 2px #4fe0a0' : fresh === i ? '0 0 0 3px #ffd166, 0 0 12px 4px #ffd166' : 'none'
        const inner = <><Pane die={win[i]} need={need[i]} size={size} />{ok && <span className="absolute font-black pointer-events-none" style={{ right: 3, bottom: 1, color: '#0d6b45', fontSize: size * 0.3, textShadow: '0 0 3px #fff, 0 0 3px #fff' }}>✓</span>}</>
        const style = { borderRadius: size * 0.18, boxShadow: ring, width: size, height: size, position: 'relative', zIndex: ring === 'none' ? 0 : 1 }
        return onPick
          ? <button key={i} type="button" onClick={() => onPick(i)} style={{ ...style, padding: 0 }} aria-label={`${Math.floor(i / COLS) + 1}-${(i % COLS) + 1}`}>{inner}</button>
          : <span key={i} className={fresh === i ? 'pop' : ''} style={{ ...style, display: 'block' }}>{inner}</span>
      })}
    </div>
  )
}

const colourName = (c, t) => t(COLOURS[c].zh, COLOURS[c].en)
const dieName = (d, t) => `${colourName(d.c, t)} ${d.v}`
const place = (i, t) => t(`第${Math.floor(i / COLS) + 1}行第${(i % COLS) + 1}列`, `row ${Math.floor(i / COLS) + 1}, column ${(i % COLS) + 1}`)
const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0)
const gainText = (gains, t) => Object.entries(gains || {}).map(([k, n]) => `${t(GOALS[k].zh, GOALS[k].en)} ${n > 0 ? '+' : ''}${n}`).join(t('、', ', '))

// why a die may not go into one pane, in words
function faultText(code, die, need, t) {
  if (code === 'taken') return t('这一格已经有琉璃了', 'this pane already holds a die')
  if (code === 'edge') return t('第一颗必须放在最外圈', 'your first die must be on the outer edge')
  if (code === 'touch') return t('必须挨着已放的琉璃（斜角也算）', 'it must touch a die you have set (corners count)')
  if (code === 'needColour') return t(`这一格只收${COLOURS[need].zh}色`, `this pane only takes ${COLOURS[need].en}`)
  if (code === 'needNumber') return t(`这一格只收数字 ${need}`, `this pane only takes the number ${need}`)
  if (code === 'sameColour') return t(`上下左右已经有${COLOURS[die.c].zh}色`, `there is already ${COLOURS[die.c].en} right beside it`)
  return t(`上下左右已经有数字 ${die.v}`, `there is already a ${die.v} right beside it`)
}
// why a die fits nowhere at all
function nowhere(win, pattern, die, t) {
  const tally = {}
  win.forEach((d, i) => { if (!d) for (const code of E.faults(win, pattern, die, i)) tally[code] = (tally[code] || 0) + 1 })
  const words = {
    edge: ['格不在最外圈', 'are not on the edge'], touch: ['格不挨着已放的琉璃', 'do not touch a set die'],
    needColour: ['格要别的颜色', 'ask for another colour'], needNumber: ['格要别的数字', 'ask for another number'],
    sameColour: [`格旁边已经有${COLOURS[die.c].zh}色`, `sit beside ${COLOURS[die.c].en}`], sameNumber: [`格旁边已经有数字 ${die.v}`, `sit beside a ${die.v}`],
  }
  return Object.entries(tally).sort((a, b) => b[1] - a[1]).map(([k, n]) => t(`${n} ${words[k][0]}`, `${n} ${words[k][1]}`)).join(t('；', '; '))
}

// ---- rules ----
function Details() {
  const { t } = useT()
  const head = (zhs, ens) => <div className="cute text-xl mt-1" style={{ color: '#fdeec4' }}>{t(zhs, ens)}</div>
  return (
    <div className="flex flex-col gap-2 text-sm">
      {head('五种琉璃', 'The five colours')}
      <div className="rounded-2xl p-2 flex flex-wrap gap-2" style={PAPER}>
        {COLOUR_KEYS.map((c) => <span key={c} className="inline-flex items-center gap-1 font-black"><Glass c={c} v={3} size={28} />{colourName(c, t)}（{t(COLOURS[c].zhs, COLOURS[c].ens)}）</span>)}
      </div>

      {head('公共目标（每局从 5 个里抽 3 个，人人可得）', 'Public goals (3 of these 5 each game, open to all)')}
      {GOAL_KEYS.map((k) => (
        <div key={k} className="rounded-2xl p-2 flex gap-2 items-center" style={PAPER}>
          <Art k={k} size={28} />
          <div className="flex-1 leading-tight"><div className="font-black">{t(GOALS[k].zh, GOALS[k].en)}</div><div>{t(GOALS[k].zhd, GOALS[k].end)}</div></div>
        </div>
      ))}

      {head('花签（每人 3 枚）', 'Favour tokens (3 each)')}
      <div className="rounded-2xl p-2 flex gap-2 items-center" style={PAPER}><Art k="nudge" size={28} /><div className="flex-1"><b>{t('微调', 'Nudge')}</b>{t('：花 1 枚，放下琉璃时把点数加 1 或减 1。6 不能再加，1 不能再减。', ': spend 1 to set the chosen die as one higher or one lower. A 6 cannot go up, a 1 cannot go down.')}</div></div>
      <div className="rounded-2xl p-2 flex gap-2 items-center" style={PAPER}><Art k="reroll" size={28} /><div className="flex-1"><b>{t('重掷', 'Re-roll')}</b>{t('：花 1 枚，把盘里一颗琉璃重新掷点（颜色不变）。之后仍是你挑：放任意一颗，或跳过。新点数会留在盘里，别人也能拿。', ': spend 1 to re-roll one die in the tray (same colour). It is still your pick: place any die, or pass. The new number stays for others too.')}</div></div>
      <div className="rounded-2xl p-2 flex gap-2 items-center" style={PAPER}><Art k="token" size={28} /><div className="flex-1">{t('终局每枚没花掉的花签 +1 分。', 'Each token you never spend is worth 1 point at the end.')}</div></div>

      {head('全部 12 扇花窗', 'All 12 windows')}
      <div className="rounded-2xl p-2" style={PAPER}>
        <div className="mb-1">{t('开局每人拿到两扇，二选一。每扇都有 4 个指定颜色格和 5 个指定数字格，且都能放满。空白格什么都收。', 'You are offered two and keep one. Each has 4 colour panes and 5 number panes, and every one can be completely filled. Blank panes take anything.')}</div>
        <div className="grid grid-cols-2 gap-2 justify-items-center">
          {PATTERN_KEYS.map((k) => <div key={k} className="flex flex-col items-center"><Window win={[]} pattern={k} size={22} gap={2} /><b>{t(PATTERNS[k].zh, PATTERNS[k].en)}</b></div>)}
        </div>
      </div>
    </div>
  )
}

export function Rules({ big }) {
  return (
    <RulesBox big={big}>
      <R k="目标 Goal">10 轮之后，花窗分数最高的人获胜（2-6 人）。 / After 10 rounds the highest-scoring window wins (2-6 players).</R>
      <R k="开局 Setup">每人从两扇花窗里选一扇（4 行 5 列，20 格），拿到 1 个只有自己知道的「暗色」和 3 枚花签；翻开 3 个公共目标。 / Keep one of two windows (4 rows by 5 columns), get one secret colour and 3 favour tokens; 3 public goals are shown.</R>
      <R k="琉璃 Dice">袋里每种颜色 18 颗（5-6 人时每色 28 颗）。每轮抽出「人数×2+1」颗掷出点数 1-6，剩下没人要的放回袋里。 / The bag holds 18 dice of each colour (28 each with 5-6 players). Each round draws twice the players plus one and rolls them; leftovers go back.</R>
      <R k="轮流 Picks">蛇形顺序：1、2、…、N，再 N、…、2、1，每人每轮挑两次。每轮的第一人依次后移。每次放一颗，或跳过。 / Snake order: 1 to N, then N back to 1, so two picks each a round. The first player moves on each round. Each pick: place one die or pass.</R>
      <R k="第一颗 First">必须放在最外圈的格子。 / Your first die goes on an outer-edge pane.</R>
      <R k="相连 Touch">之后每颗都要挨着已放的琉璃，斜角也算。 / Every later die must touch one already set, corners count.</R>
      <R k="不相邻重复 Neighbours">上下左右不能是同一颜色，也不能是同一数字（斜角不限）。 / No same colour and no same number directly above, below or beside (diagonals are fine).</R>
      <R k="格子要求 Panes">彩色格只收那种颜色，灰色数字格只收那个数字。 / A coloured pane takes only that colour, a grey numbered pane only that number.</R>
      <R k="终局计分 Score">公共目标分 ＋ 自己暗色琉璃的点数总和 ＋ 每枚剩下的花签 1 分 − 每个空格 1 分。 / Public goals, plus the total of the numbers on dice of your secret colour, plus 1 per unused token, minus 1 per empty pane.</R>
      <R k="同色补偿 Shared colour">{`6 人时只有 5 种颜色，会有两人暗色相同（终局才揭晓）；这两人各加 ${E.SHARE_BONUS} 分。 / With 6 players there are only 5 colours, so two people hold the same one (revealed at the end); each of them gets ${E.SHARE_BONUS} extra points.`}</R>
      <R k="平手 Tie">暗色分高者胜，再比剩下的花签，再看座位靠后者。 / Higher secret-colour total wins, then more tokens, then the later seat.</R>
      <R k="超时 Clock">每次挑选 45 秒。超时会自动帮你放一颗合适的（不花花签），没得放就跳过；之后你只剩 15 秒，直到你再次亲手操作。放不了又没花签时自动跳过。 / 45 seconds a pick. When time runs out a sensible die is placed for you without tokens, or you pass; then you get 15 seconds until you act again. With nothing to place and no token, you are skipped.</R>
      {big ? <R k="完整说明 Full list">公共目标、花签和 12 扇花窗的细节，在手机上点 📖 规则。 / Goals, tokens and all 12 windows are listed under 📖 Rules on the phone.</R> : <Details />}
    </RulesBox>
  )
}

// ---- phone ----
function Chip({ children, style }) {
  return <span className="rounded-full px-2 py-0.5 font-black inline-flex items-center gap-1 whitespace-nowrap" style={{ ...PAPER, ...style }}>{children}</span>
}

// one line of my own record
function record(e, t) {
  if (e.k === 'reroll') return t(`花 1 花签重掷：${COLOURS[e.die.c].zh} ${e.from} → ${e.die.v}（终局少 1 分）`, `Spent 1 token to re-roll ${COLOURS[e.die.c].en} ${e.from} → ${e.die.v} (1 point less at the end)`)
  if (e.k === 'stuck') return t('没有能放的琉璃，也没有花签：自动跳过', 'Nothing fits and no token left: skipped')
  if (e.k === 'pass') return e.timeout ? t('超时：自动跳过，没放琉璃', 'Time ran out: passed') : t('跳过，没放琉璃', 'Passed, no die set')
  const parts = [t(`${e.timeout ? '超时自动' : ''}放下 ${dieName(e.die, t)} 到${place(e.cell, t)}（空格少 1 个，终局少扣 1 分）`, `${e.timeout ? 'Auto-placed' : 'Set'} ${dieName(e.die, t)} at ${place(e.cell, t)} (one empty pane fewer: 1 point less lost at the end)`)]
  if (e.from !== e.die.v) parts.push(t(`花签把 ${e.from} 改成 ${e.die.v}：花签 −1`, `token nudged ${e.from} to ${e.die.v}: −1 token`))
  if (gainText(e.gains, t)) parts.push(t(`公共目标：${gainText(e.gains, t)}`, `Goals: ${gainText(e.gains, t)}`))
  if (e.secret) parts.push(t(`暗色 +${e.secret}`, `secret colour +${e.secret}`))
  return parts.join(t('；', '; '))
}

function Record({ history, round, t }) {
  const rows = history.filter((e) => e.r >= round - 3).slice().reverse()
  return (
    <div className="rounded-2xl p-2 text-sm shrink-0" style={PAPER}>
      <div className="font-black">📒 {t('我的记录（最近 3 轮）', 'My record, last 3 rounds')}</div>
      <div className="overflow-auto" style={{ maxHeight: 150 }}>
        {rows.map((e, i) => <div key={i} className="py-0.5 leading-snug" style={{ borderTop: '1px solid rgba(36,41,46,.15)' }}><span className="opacity-60">{t(`第${e.r}轮`, `R${e.r}`)} </span>{record(e, t)}</div>)}
        {!rows.length && <div className="opacity-60">{t('还没有记录', 'Nothing yet')}</div>}
      </div>
    </div>
  )
}

// the final sheet, on phones and on the TV
function Results({ u, by, t, size }) {
  const rows = [...u.order].sort((a, b) => Number(b === u.winner) - Number(a === u.winner) || u.results[b].total - u.results[a].total)
  const head = [t('玩家', 'Player'), ...u.goals.map((k) => t(GOALS[k].zh, GOALS[k].en)), t('暗色', 'Secret'), t('花签', 'Tokens'), t('空格', 'Empty'), t('总分', 'Total')]
  return (
    <table className="w-full font-black" style={{ fontSize: size, borderCollapse: 'collapse', lineHeight: 1.2 }}>
      <thead><tr>{head.map((h, i) => <th key={i} className={i ? 'text-right px-0.5' : 'text-left'} style={{ fontSize: Math.max(12, size - 2), opacity: 0.7 }}>{h}</th>)}</tr></thead>
      <tbody>
        {rows.map((p) => { const r = u.results[p]; return (
          <tr key={p} style={{ borderTop: '1px solid rgba(36,41,46,.2)', background: p === u.winner ? '#ffe39a' : 'transparent' }}>
            <td className="truncate text-left" style={{ maxWidth: size * 9 }}>{p === u.winner && '🏆'}<Avatar a={by[p]?.avatar} size={size * 1.3} /> {by[p]?.name}</td>
            {u.goals.map((k) => <td key={k} className="text-right px-0.5">{r.goals[k]}</td>)}
            <td className="text-right px-0.5 whitespace-nowrap"><Shape c={r.colour} size={size} fill={COLOURS[r.colour].hex} /> {r.secret}{r.bonus > 0 && `+${r.bonus}`}</td>
            <td className="text-right px-0.5">+{r.tokens}</td>
            <td className="text-right px-0.5">−{r.empty}</td>
            <td className="text-right px-0.5" style={{ fontSize: size + 3 }}>{r.total}</td>
          </tr>) })}
      </tbody>
    </table>
  )
}

function GoalList({ u, pid, t }) {
  return (
    <div className="rounded-2xl p-2 text-sm flex flex-col gap-1 shrink-0" style={PAPER}>
      <div className="font-black">{t('本局公共目标', 'Public goals this game')}</div>
      {u.goals.map((k) => (
        <div key={k} className="flex gap-2 items-center leading-tight">
          <Art k={k} size={24} />
          <div className="flex-1"><b>{t(GOALS[k].zh, GOALS[k].en)}</b><div>{t(GOALS[k].zhd, GOALS[k].end)}</div></div>
          <b className="whitespace-nowrap">{t(`我 ${u.points[pid][k]} 分`, `me ${u.points[pid][k]}`)}</b>
        </div>
      ))}
    </div>
  )
}

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  const [sel, setSel] = useState(null)
  const [nudge, setNudge] = useState(0)
  const [cell, setCell] = useState(null)
  const stamp = `${u.round}-${u.pickIdx}`
  const [seen, setSeen] = useState(stamp)
  if (seen !== stamp) { setSeen(stamp); setNudge(0); setCell(null) }
  if (!m) return <Spectator t={t} />
  const by = byIdOf(pub.players), pid = me.pid, over = u.phase === 'over', mine = m.mine
  const win = u.win[pid], pattern = u.pattern[pid] || m.chosen
  const tokens = u.tokens[pid], colour = m.colour
  const empty = win.filter((d) => !d).length
  const die = u.pool.find((d) => d.id === sel) || null
  const canShift = (d) => d === 0 || (die && tokens > 0 && die.v + d >= 1 && die.v + d <= 6)
  const shift = die && canShift(nudge) ? nudge : 0
  const set = die && { c: die.c, v: die.v + shift }
  const fits = (d) => (pattern ? E.legalCells(win, pattern, d) : [])
  const legal = set ? fits(set) : []
  const okCell = set && cell !== null && legal.includes(cell)
  const gain = okCell ? E.preview(win, u.goals, colour, set, cell) : null
  const pick = (d) => { setSel(d); setNudge(0); setCell(null) }

  const bar = (
    <div className="sticky -top-3 z-10 -mx-3 -mt-3 px-3 pt-2 pb-2 flex flex-col gap-1 shrink-0 text-white" style={{ background: '#1d4d52', boxShadow: '0 4px 8px rgba(0,0,0,.3)' }}>
      <div className="flex justify-between gap-1 text-sm">
        <Chip style={{ background: '#ffe39a' }}>★ {t('目标', 'Goals')} {sum(u.points[pid])}</Chip>
        <Chip><Art k="secret" size={16} />{t('暗色', 'Secret')} <Shape c={colour} fill={COLOURS[colour].hex} /> {colourName(colour, t)} +{E.secretSum(win, colour)}</Chip>
        <Chip><Art k="token" size={16} />{t('花签', 'Tokens')} {tokens}</Chip>
      </div>
      <div className="flex justify-between items-center gap-2 text-sm font-black">
        <span>{u.round ? t(`第 ${u.round}/${ROUNDS} 轮`, `Round ${u.round}/${ROUNDS}`) : t('选花窗', 'Choose')}</span>
        <span className={`flex-1 truncate text-center ${mine ? 'text-amber-300' : ''}`}>{over ? t('结束', 'Finished') : u.phase === 'choose' ? '' : mine ? t('轮到你了！', 'Your pick!') : <>{t('等待', 'Waiting for')} <Who p={by[u.turn]} /></>}</span>
        <span>{t(`空格 ${empty}`, `${empty} empty`)}</span>
        <span className="text-amber-300">{u.deadline ? `⏱ ${secs(u.deadline)}s` : ''}</span>
      </div>
    </div>
  )
  const wrap = (children) => <div className="flex-1 flex flex-col p-3 gap-2 overflow-auto">{bar}{children}</div>

  if (u.phase === 'choose') return wrap(<>
    <div className="rounded-2xl p-2 text-sm font-bold" style={PAPER}>{t(`你的暗色是${COLOURS[colour].zh}：终局把这种颜色的点数全部加给你，别人看不到。`, `Your secret colour is ${COLOURS[colour].en}: at the end you add up every number of that colour. Nobody else can see it.`)}</div>
    {m.offers ? <>
      <div className="cute text-xl text-center rounded-full mx-auto px-4 py-0.5" style={{ background: '#ffe39a', color: '#24292e', textShadow: 'none' }}>{t('二选一：挑一扇花窗', 'Pick one of two windows')}</div>
      {m.offers.map((k, i) => (
        <button key={k} type="button" onClick={() => send({ a: 'choose', i })} className="rounded-2xl p-2 flex items-center gap-3 text-left shrink-0" style={{ ...PAPER, border: `3px solid ${INK}` }}>
          <Window win={[]} pattern={k} size={38} />
          <div className="flex-1 leading-tight">
            <div className="font-black text-lg">{t(PATTERNS[k].zh, PATTERNS[k].en)}</div>
            <div className="text-xs">{t(`指定颜色：${PATTERNS[k].cells.filter((x) => typeof x === 'string').map((x) => COLOURS[x].zh).join('、')}`, `Colour panes: ${PATTERNS[k].cells.filter((x) => typeof x === 'string').map((x) => COLOURS[x].en).join(', ')}`)}</div>
            <div className="text-xs">{t(`指定数字：${PATTERNS[k].cells.filter((x) => typeof x === 'number').join('、')}`, `Number panes: ${PATTERNS[k].cells.filter((x) => typeof x === 'number').join(', ')}`)}</div>
            <div className="font-black text-sm mt-1" style={{ color: '#1f7a4d' }}>{t('点这里选这扇', 'Tap to keep this one')}</div>
          </div>
        </button>
      ))}
    </> : <div className="text-center opacity-80">{t('选好了，等其他人…', 'Chosen. Waiting for the others…')}</div>}
    {!m.offers && pattern && <div className="flex justify-center"><Window win={win} pattern={pattern} size={56} /></div>}
    <GoalList u={u} pid={pid} t={t} />
  </>)

  return wrap(<>
    {over && <>
      <div className="rounded-2xl bg-amber-400/20 p-3 text-center cute text-2xl pop">🏆 <Who p={by[u.winner]} /> {t('赢了！', 'wins!')}</div>
      <div className="rounded-2xl p-2" style={PAPER}><Results u={u} by={by} t={t} size={12} /></div>
    </>}

    {!over && <div className="shrink-0">
      <div className="font-black text-sm mb-1">{mine ? t('① 点一颗琉璃', '① Tap a die') : t('盘里的琉璃（可以先点来看能放哪）', 'Dice in the tray (tap to plan)')}</div>
      <div className={`grid gap-1 ${t('grid-cols-7', 'grid-cols-5')}`}>
        {u.pool.map((d) => {
          const n = fits(d).length, shifted = !n && tokens > 0 && [-1, 1].some((x) => d.v + x >= 1 && d.v + x <= 6 && fits({ c: d.c, v: d.v + x }).length)
          return (
            <button key={d.id} type="button" onClick={() => pick(d.id)} className="rounded-xl py-1 flex flex-col items-center leading-tight min-w-0" style={{ ...PAPER, border: `3px solid ${sel === d.id ? '#e07b00' : INK}`, boxShadow: sel === d.id ? '0 0 0 3px #f6c667' : 'none' }}>
              <Glass c={d.c} v={d.v} size={34} />
              <span className="text-xs font-black whitespace-nowrap">{t(`${COLOURS[d.c].zh}${d.v}`, dieName(d, t))}</span>
              <span className="text-xs whitespace-nowrap" style={{ color: n ? '#1f7a4d' : shifted ? '#a8620f' : '#c0392b' }}>{n ? t(`可放${n}`, `${n} fit`) : shifted ? t('要微调', 'nudge it') : t('放不下', 'no room')}</span>
            </button>
          )
        })}
      </div>
    </div>}

    {!over && die && <div className="grid grid-cols-3 gap-1 shrink-0">
      {[0, -1, 1].map((d) => {
        const v = die.v + d, ok = canShift(d)
        return (
          <button key={d} type="button" disabled={!ok} onClick={() => { setNudge(d); setCell(null) }} className="rounded-xl py-1 text-xs font-black leading-tight" style={{ ...PAPER, border: `3px solid ${shift === d ? '#e07b00' : INK}`, background: shift === d ? '#ffe39a' : PAPER.background, opacity: ok ? 1 : 0.4 }}>
            {d === 0 ? t(`原样 ${die.v}`, `Keep ${die.v}`) : <><Art k="nudge" size={14} />{t(`${d > 0 ? '加' : '减'} 1${v >= 1 && v <= 6 ? ` → ${v}` : ''}`, `${d > 0 ? '+' : '−'}1${v >= 1 && v <= 6 ? ` → ${v}` : ''}`)}</>}
            <div className="font-bold opacity-70">{d === 0 ? t('不花花签', 'free') : t('花 1 花签', 'costs 1 token')}{ok && `${t('·可放 ', ' · ')}${fits({ c: die.c, v }).length}${t(' 格', ' panes')}`}</div>
          </button>
        )
      })}
    </div>}

    {pattern && <div className="shrink-0 flex flex-col items-center gap-1">
      <div className="font-black text-sm">{t(`我的花窗「${PATTERNS[pattern].zh}」`, `My window: ${PATTERNS[pattern].en}`)}{!over && set && <span className="text-amber-300"> · {t('② 点亮着的格子', '② tap a glowing pane')}</span>}</div>
      <Window win={win} pattern={pattern} size={62} legal={over ? [] : legal} picked={over ? null : cell} onPick={over ? undefined : setCell} />
    </div>}

    {!over && <div className="shrink-0 flex flex-col gap-1">
      {set && !legal.length && <div className="rounded-2xl p-2 text-sm font-bold" style={{ ...PAPER, background: '#fbe5e2' }}><b>{t(`${dieName(set, t)} 放不进任何空格：`, `${dieName(set, t)} fits nowhere: `)}</b>{nowhere(win, pattern, set, t)}</div>}
      {set && cell !== null && !okCell && <div className="rounded-2xl p-2 text-sm font-bold" style={{ ...PAPER, background: '#fbe5e2' }}>{place(cell, t)}{t('放不下 ', ' cannot take ')}{dieName(set, t)}{t('：', ': ')}{E.faults(win, pattern, set, cell).map((c) => faultText(c, set, PATTERNS[pattern].cells[cell], t)).join(t('；', '; '))}</div>}
      {!set && cell !== null && !win[cell] && <div className="rounded-2xl p-2 text-sm font-bold" style={PAPER}>{place(cell, t)}{t('：', ': ')}{typeof PATTERNS[pattern].cells[cell] === 'string' ? faultText('needColour', null, PATTERNS[pattern].cells[cell], t) : PATTERNS[pattern].cells[cell] ? faultText('needNumber', null, PATTERNS[pattern].cells[cell], t) : t('什么琉璃都收', 'any glass will do')}</div>}
      {mine && okCell && <button type="button" onClick={() => { send({ a: 'place', die: die.id, cell, d: shift }); setSel(null); setCell(null); setNudge(0) }} className="btn bg-emerald-500 !py-3 leading-tight">
        ✔ {t(`放下 ${dieName(set, t)} 到${place(cell, t)}`, `Set ${dieName(set, t)} at ${place(cell, t)}`)}
        <div className="text-xs">{[shift ? t('花 1 花签', 'spends 1 token') : null, gainText(gain.gains, t) || null, gain.secret ? t(`暗色 +${gain.secret}`, `secret +${gain.secret}`) : null, t('少 1 个空格', 'one empty pane fewer')].filter(Boolean).join(' · ')}</div>
      </button>}
      {mine && die && <button type="button" disabled={tokens < 1} onClick={() => { send({ a: 'reroll', die: die.id }); setNudge(0); setCell(null) }} className="btn bg-amber-400 !py-2 !text-base leading-tight">
        <Art k="reroll" size={18} /> {t(`重掷这颗${COLOURS[die.c].zh}（花 1 花签）`, `Re-roll this ${COLOURS[die.c].en} (1 token)`)}
        <div className="text-xs">{tokens < 1 ? t('花签用完了', 'no tokens left') : t('换一个随机点数，之后仍由你挑', 'random new number, still your pick')}</div>
      </button>}
      {mine && <button type="button" onClick={() => { send({ a: 'pass' }); setSel(null); setCell(null) }} className="btn bg-white/20 !py-2 !text-base">{t('跳过这次（不放琉璃）', 'Pass (set no die)')}</button>}
    </div>}

    <Record history={m.history} round={u.round} t={t} />
    <GoalList u={u} pid={pid} t={t} />

    <div className="rounded-2xl p-2 text-sm shrink-0" style={PAPER}>
      <div className="font-black">{t('大家的公共分', 'Everyone’s goal points')}</div>
      {u.order.map((p) => <div key={p} className="flex justify-between gap-2"><span className="truncate"><Who p={by[p]} /></span><b className="whitespace-nowrap">★{sum(u.points[p])} · <Art k="token" size={14} />{u.tokens[p]} · {t(`已放 ${u.win[p].filter(Boolean).length}`, `${u.win[p].filter(Boolean).length} set`)}</b></div>)}
    </div>
  </>)
}

// ---- TV ----
function useCalls(u, name) {
  const last = useRef(u.events.at(-1)?.seq || 0)
  useEffect(() => {
    for (const e of u.events) {
      if (e.seq <= last.current) continue
      last.current = e.seq
      const who = e.pid ? name(e.pid) : ''
      if (e.k === 'round') say(e.round === ROUNDS ? `最后一轮！${who}先挑。` : `第${e.round}轮，${who}先挑。`, e.round === ROUNDS ? `Last round! ${who} picks first.` : `Round ${e.round}. ${who} picks first.`, { priority: e.round === 1 || e.round === ROUNDS ? 2 : 1 })
      else if (e.k === 'place' && Object.values(e.gains).some((n) => n > 0)) { const k = Object.keys(e.gains)[0]; say(`${who}达成${GOALS[k].zh}！`, `${who} scores ${GOALS[k].en}!`) }
      else if (e.k === 'reroll') say(`${who}重掷了一颗琉璃`, `${who} re-rolls a die`)
      else if (e.k === 'win') say(`${who}的花窗最亮，赢了！`, `${who}'s window shines brightest and wins!`, { priority: 2 })
    }
  }, [u.events, name])
}

// one move in words, for the TV
function moveText(e, t) {
  if (e.k === 'reroll') return t(`花签重掷 ${COLOURS[e.die.c].zh} ${e.from} → ${e.die.v}`, `re-rolled ${COLOURS[e.die.c].en} ${e.from} → ${e.die.v}`)
  if (e.k === 'stuck') return t('没处可放，跳过', 'nothing fits, skipped')
  if (e.k === 'pass') return e.timeout ? t('超时跳过', 'timed out, passed') : t('跳过', 'passed')
  const extra = gainText(e.gains, t)
  return `${e.timeout ? t('超时自动', 'auto: ') : ''}${t(`放下 ${dieName(e.die, t)}（${place(e.cell, t)}）`, `set ${dieName(e.die, t)} (${place(e.cell, t)})`)}${e.from !== e.die.v ? t(`，花签 ${e.from}→${e.die.v}`, `, nudged ${e.from}→${e.die.v}`) : ''}${extra ? ` ★ ${extra}` : ''}`
}

const AREA_W = 902, GAP = 8
function TVWindow({ u, p, t, by, style, size, side }) {
  const turn = u.turn === p && u.phase === 'draft'
  const lastSet = [...u.moves].reverse().find((e) => e.k === 'place')
  const goals = (
    <div className={side ? 'flex flex-col justify-center gap-1' : 'flex justify-center gap-2'}>
      {u.goals.map((k) => <span key={k} className="inline-flex items-center justify-center gap-0.5 rounded-lg px-1 font-black text-base whitespace-nowrap" style={{ background: u.points[p][k] ? '#ffe39a' : '#ece5d2', border: `2px solid ${INK}` }}><Art k={k} size={side ? 20 : 26} />{u.points[p][k]}</span>)}
    </div>
  )
  return (
    <div className="no-outline absolute rounded-2xl flex flex-col items-center overflow-hidden" style={{ ...style, ...PAPER, border: `3px solid ${INK}`, padding: 4, gap: 3, outline: turn ? '6px solid #f2a93a' : u.winner === p ? '6px solid #ffd166' : 'none' }}>
      <div className="flex items-center gap-1 w-full" style={{ height: 28 }}>
        <Avatar a={by[p]?.avatar} size={28} />
        <b className="flex-1 truncate text-base">{by[p]?.name}</b>
        <b className="text-base whitespace-nowrap">{u.results ? t(`总分 ${u.results[p].total}`, `Total ${u.results[p].total}`) : `★${sum(u.points[p])}`}</b>
        <b className="text-base whitespace-nowrap inline-flex items-center"><Art k="token" size={18} />{u.tokens[p]}</b>
      </div>
      {u.pattern[p] ? <div className="flex items-center justify-center gap-2 w-full">
        <Window win={u.win[p]} pattern={u.pattern[p]} size={size} fresh={lastSet?.pid === p ? lastSet.cell : null} />
        {side && goals}
      </div> : <div className="flex-1 flex items-center justify-center cute text-2xl" style={{ height: size * ROWS }}>{u.ready[p] ? t('✓ 选好了', '✓ Ready') : t('挑花窗中…', 'Choosing…')}</div>}
      {!side && u.pattern[p] && <><div className="text-sm font-black opacity-70">{t(PATTERNS[u.pattern[p]].zh, PATTERNS[u.pattern[p]].en)}</div>{goals}</>}
    </div>
  )
}

export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players), n = u.order.length
  useCalls(u, name)
  const rows = n > 3 ? 2 : 1, cols = rows === 1 ? n : n === 4 ? 2 : 3
  const w = (AREA_W - GAP * (cols - 1)) / cols
  const h = rows === 2 ? 222 : n === 2 ? 400 : 346
  const size = rows === 2 ? 39 : n === 2 ? 64 : 50
  const at = (i) => ({ left: 16 + (i % cols) * (w + GAP), top: (rows === 2 ? 260 : n === 2 ? 276 : 296) + Math.floor(i / cols) * (h + 8), width: w, height: h })
  const last = u.moves.at(-1)
  const standing = [...u.order].sort((a, b) => (u.results ? u.results[b].total - u.results[a].total : sum(u.points[b]) - sum(u.points[a])))
  return (
    <>
      {u.phase === 'draft' && <div className="absolute flex flex-col items-center" style={{ left: 16, top: 64, width: AREA_W, height: 190, gap: 3 }}>
        <div className="cute text-3xl flex items-center gap-2 whitespace-nowrap" style={{ height: 40 }}>{t(`第 ${u.round}/${ROUNDS} 轮`, `Round ${u.round}/${ROUNDS}`)} · {t('轮到', 'Pick:')} <Avatar a={by[u.turn]?.avatar} size={38} /> <span className="text-amber-300">{name(u.turn)}</span> ⏱ {secs(u.deadline)}</div>
        <div className="flex justify-center gap-1.5" style={{ height: 70 }}>
          {u.pool.map((d) => <span key={`${d.id}-${d.v}`} className="die-toss"><Glass c={d.c} v={d.v} size={62} /></span>)}
        </div>
        <div className="flex items-center justify-center gap-1" style={{ height: 38 }}>
          <span className="text-sm font-black mr-1">{t('挑选顺序', 'Order')}</span>
          {u.picks.map((p, i) => <span key={i} className="inline-flex rounded-full" style={{ opacity: i < u.pickIdx ? 0.3 : 1, background: i === u.pickIdx ? '#f2a93a' : 'transparent', padding: 2, marginLeft: i === n ? 12 : 0 }}><Avatar a={by[p]?.avatar} size={i === u.pickIdx ? 32 : 26} /></span>)}
        </div>
        <div className="rounded-full px-4 text-base font-black whitespace-nowrap overflow-hidden max-w-full" style={{ ...PAPER, height: 32, lineHeight: '28px' }}>
          {last ? <><Avatar a={by[last.pid]?.avatar} size={24} /> {name(last.pid)} {moveText(last, t)}</> : t('掷好了！请挑第一颗琉璃', 'The dice are cast. Take the first one.')}
        </div>
      </div>}
      {u.phase === 'choose' && <div className="absolute flex flex-col items-center justify-center text-center gap-2" style={{ left: 16, top: 66, width: AREA_W, height: 186 }}>
        <div className="cute text-4xl">🪟 {t('请在手机上二选一花窗', 'Choose your window on your phone')} ⏱ {secs(u.deadline)}</div>
        <div className="text-lg font-bold">{t('每人还有一个秘密的暗色和 3 枚花签', 'Everyone also holds a secret colour and 3 favour tokens')}</div>
        <div className="flex gap-2 items-center">{COLOUR_KEYS.map((c) => <span key={c} className="inline-flex items-center gap-1 text-base font-black"><Glass c={c} v={COLOUR_KEYS.indexOf(c) + 1} size={44} />{colourName(c, t)}</span>)}</div>
      </div>}
      {u.phase === 'over' && <div className="tvpanel absolute px-4 py-2 overflow-hidden" style={{ left: 16, top: 64, width: AREA_W, height: 190 }}>
        <Results u={u} by={by} t={t} size={15} />
      </div>}

      {u.order.map((p, i) => <TVWindow key={p} u={u} p={p} t={t} by={by} style={at(i)} size={size} side={rows === 2} />)}

      <TVPanel tall>
        <div className="cute text-2xl">🪟 {t('琉璃花窗', 'Glass Lantern Window')}</div>
        <div className="font-black text-base mb-1">{t('公共目标', 'Public goals')}</div>
        {u.goals.map((k) => (
          <div key={k} className="flex gap-2 items-center rounded-xl px-2 py-0.5 mb-1 leading-tight" style={{ ...PAPER, background: '#fff3d0' }}>
            <Art k={k} size={32} />
            <div><div className="font-black text-base">{t(GOALS[k].zh, GOALS[k].en)}</div><div className="text-sm">{t(GOALS[k].zhd, GOALS[k].end)}</div></div>
          </div>
        ))}
        <div className="text-sm mb-1"><Art k="secret" size={16} /> {t('另加暗色点数、剩余花签，空格 −1', '+ secret colour, spare tokens, −1 per gap')}</div>
        <div className="font-black text-base">{u.results ? t('最终排名', 'Final standings') : t('公共分（实时）', 'Goal points (live)')}</div>
        {standing.map((p) => <div key={p} className="flex items-center gap-2 text-lg leading-7"><Avatar a={by[p]?.avatar} size={26} /><b className="flex-1 truncate">{u.winner === p && '🏆 '}{by[p]?.name}</b><b className="whitespace-nowrap">{u.results ? u.results[p].total : `★${sum(u.points[p])}`}</b></div>)}
        {u.phase === 'draft' && <>
          <div className="font-black text-base mt-1">{t('刚才', 'Just now')}</div>
          {u.moves.slice(n >= 5 ? -2 : n >= 3 ? -3 : -4).reverse().map((e) => <div key={e.seq} className="text-sm leading-5 py-0.5 line-clamp-2" style={{ borderTop: '1px solid rgba(36,41,46,.18)' }}><b>{by[e.pid]?.name}</b> {moveText(e, t)}</div>)}
          {!u.moves.length && <div className="text-sm opacity-60">—</div>}
        </>}
      </TVPanel>
    </>
  )
}
