import { memo, useEffect, useRef, useState } from 'react'
import { Avatar } from '../../components/art/Avatars'
import { byIdOf, Spectator, R, RulesBox } from '../ui'
import { say } from '../../utils/voiceModerator'
import { sfx } from '../../sfx'
import * as E from './engine'
import { W, H, BUILDERS, ENEMIES, LEVELS, CHICKENS } from './engine'
import { U, BW, BH, WALL_H, scale, px, py, lift } from './view'

export const id = 'worksite', icon = '🏗️', zh = '妖灵工地', en = 'Spirit Site Chase', min = 1, max = 2
export { defaults, resume, presence, rt, botMove as bot } from './engine'
export const tvOnly = true // phones are controllers: they never show the maze
export const ownSound = true
export const create = E.create, handle = E.handle, onTimer = E.onTimer, pub = E.pub, priv = E.priv

// ---- pictures: painted sprites once they are in public/assets, a plain icon until then ----
const PAINTED = new Set(['brick', 'pip', 'rope', 'red', 'blue', 'roller', 'thief', 'chicken', 'rice', 'feather', 'sign'])
const WALL = `${import.meta.env?.BASE_URL || './'}assets/worksite/wall.webp`
const EMOJI = { brick: '👷', pip: '👷', rope: '👷', red: '🏮', blue: '👻', roller: '🛢️', thief: '🦝', chicken: '🐔', rice: '🍙', feather: '🪶', sign: '🚧' }
export function Art({ k, size, style }) {
  if (PAINTED.has(k)) return <img src={`${import.meta.env?.BASE_URL || './'}assets/worksite/${k}.webp`} alt="" draggable={false} style={{ width: size, height: size, maxWidth: 'none', objectFit: 'contain', ...style }} />
  return <span aria-hidden style={{ fontSize: size * 0.82, lineHeight: 1, width: size, height: size, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', textShadow: 'none', color: '#24292e', ...style }}>{EMOJI[k]}</span>
}
const Builder = ({ c, size }) => <span className="relative inline-block" style={{ width: size, height: size }}>
  <Art k={c} size={size} />
  {!PAINTED.has(c) && <span className="absolute left-1/2 -translate-x-1/2" style={{ top: -size * 0.02, width: size * 0.56, height: size * 0.26, borderRadius: '999px 999px 2px 2px', background: BUILDERS[c].hat, border: '2px solid #24292e' }} />}
</span>
const RING = ['#2f80ed', '#eb5757']

// ---- animation strips: four frames across; a builder's strip has a row each for down, up, right and poses ----
const CELL = 160 / 176
const ROW = { down: 0, up: 1, right: 2, left: 2 }
const POSE = { jump: 0, caught: 1, cheer: 2, idle: 3 }
export function Strip({ k, h, rows = 1, row = 0, frame, ms, flip, paused }) {
  const loop = frame === undefined
  return <span aria-hidden style={{
    display: 'inline-block', flexShrink: 0, width: h * CELL, height: h, transform: flip ? 'scaleX(-1)' : 'none',
    backgroundImage: `url(${import.meta.env?.BASE_URL || './'}assets/worksite/${k}-walk.webp)`, backgroundSize: `400% ${rows * 100}%`,
    backgroundPosition: `${loop ? 0 : (frame * 100) / 3}% ${rows > 1 ? (row * 100) / (rows - 1) : 0}%`,
    animation: loop ? `wsFrames ${ms}ms steps(4) infinite ${paused ? 'paused' : 'running'}` : 'none',
  }} />
}

// which strip cell a builder shows: walking the way they face, standing, or one of the poses
function BuilderStrip({ p, h, pose }) {
  const flip = !pose && p.face === 'left'
  const still = pose ? { row: 3, frame: POSE[pose] } : p.go ? { row: ROW[p.face] ?? 0 } : !p.face || p.face === 'down' ? { row: 3, frame: POSE.idle } : { row: ROW[p.face], frame: 1 }
  return <Strip k={p.char} h={h} rows={4} {...still} ms={380} flip={flip} />
}

export function Settings({ settings, set }) {
  const s = { ...E.defaults, ...settings }
  const Btn = ({ on, onClick, children }) => <button onClick={onClick} className={`rounded-xl py-2 px-3 font-black text-sm ${on ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{children}</button>
  return (
    <div className="flex flex-col gap-1">
      <div className="font-bold">起始关卡 / Start at level</div>
      <div className="flex flex-wrap gap-2">{[1, 6, 11, 16, 21, 26].map((n) => <Btn key={n} on={s.startLevel === n} onClick={() => set({ startLevel: n })}>{n}</Btn>)}</div>
      <div className="font-bold mt-1">生命 / Lives</div>
      <div className="flex gap-2"><Btn on={s.lives === 3} onClick={() => set({ lives: 3 })}>3 · 标准 Normal</Btn><Btn on={s.lives === 5} onClick={() => set({ lives: 5 })}>5 · 轻松 Easy</Btn></div>
    </div>
  )
}

export function Rules({ big }) {
  return (
    <RulesBox big={big}>
      <R k="目标 Goal">每一关在 2 分钟内抓回 4 只走丢的鸡，一共 30 关。 / Catch the 4 lost chickens within 2 minutes. There are 30 levels.</R>
      <R k="操作 Controls">手机只当手柄：方向键决定去向，人会一直往前走，中间的 ■ 停下。画面在电视上。 / Your phone is only the controller: tap a direction and you keep walking; ■ stops. Watch the TV.</R>
      <R k="妖怪 Spirits">红灯鬼追你，蓝火鬼绕到你前面，滚桶怪直冲。被抓少一条命。 / Lantern spirits chase, blue wisps cut you off, barrel imps roll straight. Being caught costs a life.</R>
      <R k="跳跃 Jump">能量满时按「跳」，5 秒内可以翻过墙；跳到妖怪身上会把它撞晕。 / With a full gauge, Jump lets you cross walls for 5 seconds and stuns any spirit you land on.</R>
      <R k="道具 Items">饭团：能量立刻满。羽毛：飞过面前一道墙。路障：放在脚下，挡住妖怪。 / Rice ball: full energy. Feather: hop one wall. Roadblock: leave it to stop spirits.</R>
      <R k="顺手狸 Thieves">不伤人，会掉东西；碰到它得分并让它掉一件。 / Harmless: they drop things. Bump one for points and an item.</R>
      <R k="师傅 Builders">阿砖能量回得快，小锤跑得快，老绳撞晕更久。 / Brick recharges faster, Pip runs faster, Rope stuns longer.</R>
    </RulesBox>
  )
}

// run `f` once for every new game event
function useEvents(events, f) {
  const last = useRef(events.at(-1)?.seq || 0)
  useEffect(() => {
    for (const e of events) if (e.seq > last.current) { last.current = e.seq; f(e) }
  }, [events]) // eslint-disable-line
}

// ---- TV ----
const TOP = 134
const pts = (a) => a.map((p) => p.join(',')).join(' ')
// the four corners of a cell's floor, back edge first; `h` raises them
const quad = (x, z0, x1, z1, h = 0) => [[px(x, z0), py(z0) - lift(h, z0)], [px(x1, z0), py(z0) - lift(h, z0)], [px(x1, z1), py(z1) - lift(h, z1)], [px(x, z1), py(z1) - lift(h, z1)]]
const Layer = ({ z, children }) => <svg width={BW} height={BH} className="absolute left-0 top-0" style={{ zIndex: z, overflow: 'visible' }}>{children}</svg>

// ground tiles and the shadow each wall throws forward
const Floor = memo(function Floor({ rows }) {
  const grid = rows.split('\n')
  return (
    <Layer z={0}>
      <defs>
        <pattern id="wsHazard" width="18" height="18" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="18" height="18" fill="#f4c430" /><rect width="9" height="18" fill="#2b2f36" /></pattern>
        <linearGradient id="wsFar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#10242c" stopOpacity=".34" /><stop offset="1" stopColor="#10242c" stopOpacity="0" /></linearGradient>
      </defs>
      <polygon points={pts([[px(0, H), py(H)], [px(W, H), py(H)], [px(W, H), py(H) + 14], [px(0, H), py(H) + 14]])} fill="#6b4a2c" />
      {grid.map((row, y) => [...row].map((c, x) => <polygon key={x + ',' + y} points={pts(quad(x, y, x + 1, y + 1))} fill={(x + y) % 2 ? '#d5b687' : '#dfc298'} />))}
      {grid.map((row, y) => [...row].map((c, x) => (c === '#' && grid[y + 1]?.[x] === '.' ? <polygon key={x + ',' + y} points={pts(quad(x, y + 1, x + 1, y + 1.34))} fill="rgba(70,35,10,.3)" /> : null)))}
      <polygon points={pts(quad(0, 0, W, H))} fill="url(#wsFar)" />
    </Layer>
  )
})

// one block: the face we see from the side, the face toward us, then the top
function Block({ x, y, border }) {
  const h = y === H - 1 ? 0.36 : WALL_H
  const top = quad(x, y, x + 1, y + 1, h)
  const sx = x + 1 < W / 2 ? x + 1 : x > W / 2 ? x : null
  const front = { x: px(x, y + 1), y: py(y + 1) - lift(h, y + 1), width: px(x + 1, y + 1) - px(x, y + 1), height: lift(h, y + 1) }
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  return (
    <g stroke="#4a2018" strokeWidth="1.2" strokeLinejoin="round">
      {sx !== null && <polygon points={pts([[px(sx, y), py(y) - lift(h, y)], [px(sx, y + 1), py(y + 1) - lift(h, y + 1)], [px(sx, y + 1), py(y + 1)], [px(sx, y), py(y)]])} fill={border ? '#8a6a14' : '#7a3629'} />}
      {border
        ? <><rect {...front} fill="url(#wsHazard)" /><rect {...front} fill="rgba(0,0,0,.28)" /><polygon points={pts(top)} fill="url(#wsHazard)" /></>
        : <>
          <image href={WALL} {...front} preserveAspectRatio="none" />
          <rect {...front} fill="rgba(40,10,0,.16)" />
          <polygon points={pts(top)} fill="#d98e6c" />
          <path d={`M${mid(top[0], top[3])}L${mid(top[1], top[2])}M${mid(top[0], top[1])}L${mid(mid(top[0], top[3]), mid(top[1], top[2]))}`} stroke="#f3c2a4" strokeWidth="2" fill="none" />
        </>}
    </g>
  )
}

// a layer per row, so whoever stands behind a row is hidden by it
const Walls = memo(function Walls({ rows }) {
  return rows.split('\n').map((row, y) => (
    <Layer key={y} z={y * 10 + 1}>
      {[...row].map((c, x) => x).filter((x) => row[x] === '#')
        .sort((a, b) => Math.abs(b - (W - 1) / 2) - Math.abs(a - (W - 1) / 2)) // edges first: the next block in covers a side face
        .map((x) => <Block key={x} x={x} y={y} border={!x || !y || x === W - 1 || y === H - 1} />)}
    </Layer>
  ))
})

// stands a picture on the ground: feet in its cell, smaller the farther back it is
function Stand({ x, y, z = 5, up = 0, ground = 0, shadow = 'rgba(40,20,0,.34)', ring, children }) {
  const foot = y + 0.62
  return (
    <div className="absolute" style={{ left: 0, top: 0, width: 0, height: 0, zIndex: y * 10 + z, transformOrigin: '0 0', transform: `translate(${px(x + 0.5, foot)}px, ${py(foot)}px) scale(${scale(foot)})`, transition: 'transform .11s linear' }}>
      <span className="absolute rounded-full" style={{ left: -25, top: -10, width: 50, height: 19, background: shadow, border: ring ? `4px solid ${ring}` : undefined, transform: `translateY(${-ground}px)` }} />
      <span className="absolute flex items-end justify-center" style={{ left: -40, width: 80, bottom: 0, transform: `translateY(${-up}px)`, transition: 'transform .15s' }}>{children}</span>
    </div>
  )
}

const hearts = (n) => (n > 5 ? `❤️×${n}` : '❤️'.repeat(n)) || '💀'
function PlayerCard({ u, pid, i, by, t, style }) {
  const p = u.players[pid], who = p.char && BUILDERS[p.char]
  return (
    <div className="tvpanel absolute flex items-center gap-2 px-3" style={{ width: 392, height: 66, borderRadius: 18, borderColor: RING[i], textShadow: 'none', ...style }}>
      <Avatar a={by[pid]?.avatar} size={44} />
      <div className="flex-1 min-w-0 leading-tight">
        <div className="flex justify-between gap-2 font-black text-base"><span className="truncate"><span style={{ color: RING[i] }}>{i + 1}P</span> {by[pid]?.name}{who && ` · ${t(who.zh, who.en)}`}{p.away && ' 📴'}</span><span className="whitespace-nowrap">{p.score}</span></div>
        <div className="flex items-center gap-2">
          <span className="text-sm whitespace-nowrap">{hearts(p.lives)}</span>
          <div className="flex-1 h-4 rounded-full overflow-hidden" style={{ background: '#e8dcc0', border: '2px solid #24292e' }}><div className="h-full" style={{ width: `${p.gauge}%`, background: p.gauge >= 100 ? '#3d9970' : '#f4a261', transition: 'width .11s linear' }} /></div>
          <span className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ border: '2px dashed #24292e' }}>{p.item && <Art k={p.item} size={24} />}</span>
        </div>
      </div>
    </div>
  )
}

const Board = ({ children }) => <div className="absolute inset-0 flex items-center justify-center" style={{ zIndex: 20 }}><div className="tvpanel px-10 py-6 text-center pop" style={{ textShadow: 'none', maxWidth: 940 }}>{children}</div></div>

function Overlay({ u, by, t }) {
  const who = (pid) => by[pid]?.name || '?'
  if (u.phase === 'pick') return (
    <Board>
      <div className="cute text-4xl mb-3">👷 {t('选一位师傅，然后按「准备」', 'Pick a builder, then tap Ready')} <span className="opacity-60 text-2xl">{u.count}</span></div>
      <div className="flex gap-4 justify-center">
        {Object.entries(BUILDERS).map(([k, b]) => {
          const taken = u.ids.filter((p) => u.players[p].char === k)
          return (
            <div key={k} className="rounded-3xl p-4 w-60 flex flex-col items-center" style={{ background: taken.length ? '#ffe39a' : '#efe7d4', border: '3px solid #24292e', color: '#24292e' }}>
              <Builder c={k} size={96} />
              <div className="cute text-3xl">{t(b.zh, b.en)}</div>
              <div className="text-base font-bold">{t(b.zhd, b.end)}</div>
              <div className="h-10 flex items-center gap-2 mt-1">{taken.map((p) => <span key={p} className="flex items-center gap-1 font-black"><Avatar a={by[p]?.avatar} size={32} />{who(p)}{u.players[p].ready && ' ✅'}</span>)}</div>
            </div>
          )
        })}
      </div>
    </Board>
  )
  if (u.phase === 'ready') return (
    <Board>
      {u.why === 'timeup' && <div className="cute text-3xl" style={{ color: '#c8473a' }}>⏱ {t('时间到！这一关重来', 'Time up! Same level again')}</div>}
      <div className="cute text-6xl">{t(`第 ${u.level} 关`, `Level ${u.level}`)}</div>
      <div className="flex items-center justify-center gap-2 text-2xl font-bold mt-2">{t('抓齐', 'Catch')} <Art k="chicken" size={40} />×{CHICKENS} · {t('小心', 'Beware')} {E.enemyKinds(u.level).map((k, i) => <Art key={i} k={k} size={34} />)}</div>
      <div className="cute text-7xl mt-1">{u.count}</div>
    </Board>
  )
  if (u.phase === 'paused') return (
    <Board>
      <div className="cute text-6xl">⏸ {t('暂停', 'Paused')}</div>
      <div className="text-2xl font-bold mt-2">{u.why === 'away' ? t(`${who(u.by)} 断线了。等手机回来，或在手机上点「继续」。`, `${who(u.by)} dropped. Wait for the phone, or tap Resume on a phone.`) : u.why === 'reload' ? t('电视页面重新打开了。在手机上点「继续」。', 'The TV page was reloaded. Tap Resume on a phone.') : t('在手机上点「继续」', 'Tap Resume on a phone')}</div>
    </Board>
  )
  if (u.phase === 'clear') return <Board><div className="cute text-6xl">🎉 {t(`第 ${u.level} 关完工！`, `Level ${u.level} done!`)}</div><div className="text-3xl font-bold mt-2">{t('剩余时间奖励', 'Time bonus')} +{u.left * 10}</div></Board>
  if (u.phase === 'over') return (
    <Board>
      <div className="cute text-6xl">{u.win ? `🏆 ${t('三十关全部完工！', 'All 30 levels done!')}` : `💥 ${t('收工了…', 'Game over')}`}</div>
      <div className="text-2xl font-bold my-2">{t(`到达第 ${u.level} 关`, `Reached level ${u.level}`)}</div>
      {[...u.ids].sort((a, b) => u.scores[b] - u.scores[a]).map((p) => <div key={p} className="flex items-center justify-center gap-3 text-3xl font-black"><Avatar a={by[p]?.avatar} size={44} />{who(p)}<span>{u.scores[p]}</span></div>)}
      {!u.win && <div className="text-xl font-bold mt-3 opacity-70">{t('手机上点「从本关再来」', 'Tap “retry this level” on a phone')}</div>}
    </Board>
  )
  return null
}

export function TV({ v, t }) {
  const u = v.mg, by = byIdOf(v.players)
  const name = (pid) => by[pid]?.name || '?'
  const still = u.phase !== 'play' // nobody walks on the spot while the game waits
  const [hurt, setHurt] = useState({}) // who is shown dizzy for a moment
  useEvents(u.events, (e) => {
    if (e.k === 'caught') { setHurt((h) => ({ ...h, [e.pid]: e.seq })); setTimeout(() => setHurt((h) => (h[e.pid] === e.seq ? { ...h, [e.pid]: 0 } : h)), 1300) }
    if (e.k === 'chicken') sfx.good()
    else if (e.k === 'stun') sfx.laser()
    else if (e.k === 'caught') { sfx.boom(); say(`${name(e.pid)}被抓住了`, `${name(e.pid)} is caught`) }
    else if (e.k === 'jump') sfx.reveal()
    else if (e.k === 'thief' || e.k.startsWith('got-') || e.k.startsWith('use-')) sfx.pop()
    else if (e.k === 'level') { sfx.turn(); say(`第${e.n}关`, `Level ${e.n}`, { priority: 2 }) }
    else if (e.k === 'timeup') { sfx.bad(); say('时间到！', 'Time up!', { priority: 2 }) }
    else if (e.k === 'clear') { sfx.fanfare(); say('过关！', 'Level clear!', { priority: 2 }) }
    else if (e.k === 'away') say(`${name(e.pid)}断线了，游戏暂停`, `${name(e.pid)} dropped. Paused.`, { priority: 2 })
    else if (e.k === 'lose') sfx.lose()
    else if (e.k === 'win') { sfx.fanfare(); say('恭喜，三十关全部完工！', 'All thirty levels done!', { priority: 4 }) }
  })
  const time = `${Math.floor(u.left / 60)}:${String(u.left % 60).padStart(2, '0')}`
  return (
    <>
      <style>{'@keyframes wsFrames{from{background-position-x:0%}to{background-position-x:133.3333%}}@keyframes wsBlink{50%{opacity:.3}}@keyframes wsBob{50%{transform:translateY(-3px)}}'}</style>
      <PlayerCard u={u} pid={u.ids[0]} i={0} by={by} t={t} style={{ left: 16, top: 62 }} />
      {u.ids[1] ? <PlayerCard u={u} pid={u.ids[1]} i={1} by={by} t={t} style={{ right: 16, top: 62 }} />
        : <div className="tvpanel absolute flex items-center justify-center gap-3 font-black text-base" style={{ right: 16, top: 62, width: 392, height: 66, borderRadius: 18, textShadow: 'none' }}>{Object.entries(ENEMIES).map(([k, e]) => <span key={k} className="flex items-center gap-1"><Art k={k} size={28} />{t(e.zh, e.en.split(' ').at(-1))}</span>)}</div>}
      <div className="tvpanel absolute flex items-center justify-between px-5" style={{ left: 420, top: 62, width: 440, height: 66, borderRadius: 18, textShadow: 'none' }}>
        <span className="cute text-2xl whitespace-nowrap">{t(`第 ${u.level}/${LEVELS} 关`, `Lv ${u.level}/${LEVELS}`)}</span>
        <span className="cute text-4xl" style={{ color: u.left <= 20 ? '#c8473a' : undefined }}>{time}</span>
        <span className="flex items-center gap-0.5 font-black text-xl">{Array.from({ length: CHICKENS }, (_, i) => <span key={i} style={{ opacity: i < u.got ? 1 : 0.28, filter: i < u.got ? 'none' : 'grayscale(1)' }}><Art k="chicken" size={28} /></span>)}<span className="ml-1">{u.got}/{CHICKENS}</span></span>
      </div>

      <div className="absolute" style={{ left: (1280 - BW) / 2, top: TOP, width: BW, height: BH, isolation: 'isolate' }}>
        <Floor rows={u.walls.join('\n')} />
        <Walls rows={u.walls.join('\n')} />
        {u.signs.map((s) => <Stand key={'s' + s.id} x={s.x} y={s.y} z={3}><Art k="sign" size={U} /></Stand>)}
        {u.items.map((it) => <Stand key={'i' + it.id} x={it.x} y={it.y} z={3} up={6}><span style={{ animation: 'wsBob 1s infinite', display: 'inline-flex', borderRadius: 99, background: 'rgba(255,253,230,.85)', padding: 3 }}><Art k={it.k} size={U * 0.66} /></span></Stand>)}
        {u.chickens.map((c) => <Stand key={'c' + c.id} x={c.x} y={c.y} z={4}><Strip k="chicken" h={U * 1.12} ms={520} flip={c.face === 'right'} paused={still} /></Stand>)}
        {u.thieves.map((th) => <Stand key={'t' + th.id} x={th.x} y={th.y} z={5}><Strip k="thief" h={U * 1.28} ms={440} flip={th.face === 'right'} paused={still} /></Stand>)}
        {u.enemies.map((e) => (
          <Stand key={'e' + e.id} x={e.x} y={e.y} z={6} up={e.k === 'blue' ? 7 : e.k === 'red' ? 5 : 0} shadow={e.k === 'red' ? 'rgba(235,70,70,.6)' : e.k === 'blue' ? 'rgba(40,120,240,.62)' : 'rgba(70,40,15,.5)'}>
            <span className="relative inline-flex" style={{ filter: e.stun ? 'grayscale(1)' : 'none', opacity: e.stun ? 0.6 : 1 }}>
              <Strip k={e.k} h={U * 1.36} ms={e.k === 'blue' ? 500 : 640} paused={still || e.stun} />
              {e.stun && <span className="absolute -top-3 left-1/2 -translate-x-1/2 text-xl">💫</span>}
            </span>
          </Stand>
        ))}
        {u.ids.map((pid, i) => {
          const p = u.players[pid]
          if (p.out || !p.char) return null
          const high = u.walls[p.y]?.[p.x] === '#' ? lift(WALL_H, p.y + 0.62) / scale(p.y + 0.62) : 0 // on top of a wall
          return (
            <Stand key={pid + '-' + p.lives + '-' + u.level} x={p.x} y={p.y} z={p.jump ? 18 : 7} ring={RING[i]} shadow="rgba(255,255,255,.55)" ground={high} up={high + (p.jump ? 26 : 0)}>
              <span className="relative inline-flex" style={{ animation: p.safe ? 'wsBlink .4s infinite' : 'none', filter: p.jump ? 'drop-shadow(0 14px 4px rgba(0,0,0,.45))' : 'none', opacity: p.away ? 0.4 : 1 }}>
                <BuilderStrip p={p} h={U * 1.48} pose={hurt[pid] ? 'caught' : u.phase === 'clear' || (u.phase === 'over' && u.win) ? 'cheer' : u.phase === 'over' ? 'caught' : p.jump ? 'jump' : still || p.away ? 'idle' : null} />
                <span className="absolute" style={{ right: -12, top: -12 }}><Avatar a={by[pid]?.avatar} size={28} /></span>
              </span>
            </Stand>
          )
        })}
      </div>
      <Overlay u={u} by={by} t={t} />
    </>
  )
}

// ---- phone: a controller, never the maze ----
const press = (f) => ({ onPointerDown: (e) => { e.preventDefault(); f() }, onContextMenu: (e) => e.preventDefault() })
const keyStyle = (on) => ({ background: on ? '#f4a261' : '#faf6ec', color: '#24292e', border: '3px solid #24292e', boxShadow: '0 5px 0 rgba(0,0,0,.4)', touchAction: 'none', textShadow: 'none', userSelect: 'none', WebkitUserSelect: 'none' })

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  const [dir, setDir] = useState(null)
  const [toast, setToast] = useState(null)
  const timer = useRef(null)
  useEvents(u.events, (e) => {
    if (e.pid !== me.pid) return
    const msg = { chicken: t('抓到一只鸡！', 'Got a chicken!'), stun: t('撞晕了妖怪！', 'Spirit stunned!'), caught: t('被抓住了！', 'Caught!'), thief: t('从顺手狸身上捡到分数', 'Bumped a thief'), 'got-rice': t('饭团：能量满了', 'Rice ball: energy full'), 'got-feather': t('捡到羽毛', 'Got a feather'), 'got-sign': t('捡到路障', 'Got a roadblock'), jump: t('起跳！', 'Jump!') }[e.k]
    if (!msg) return
    if (e.k === 'caught') navigator.vibrate?.([120, 60, 120]); else navigator.vibrate?.(30)
    setToast(msg)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setToast(null), 1500)
  })
  useEffect(() => () => clearTimeout(timer.current), [])
  useEffect(() => { setDir(null) }, [u.phase, u.level])
  if (!m) return <Spectator t={t} />
  const go = (d) => { setDir(d); send({ a: 'dir', d, rt: true }); navigator.vibrate?.(8) }
  const by = byIdOf(pub.players), who = m.char && BUILDERS[m.char]

  if (u.phase === 'pick') return (
    <div className="flex-1 flex flex-col p-3 gap-2 overflow-auto">
      <div className="cute text-2xl text-center">{t('选一位师傅', 'Pick your builder')} <span className="opacity-70">{u.count}</span></div>
      {Object.entries(BUILDERS).map(([k, b]) => {
        const other = u.ids.find((p) => p !== me.pid && u.players[p].char === k)
        return (
          <button key={k} disabled={!!other} onClick={() => send({ a: 'pick', c: k })} className="rounded-3xl p-2 flex items-center gap-3 text-left" style={{ ...keyStyle(m.char === k), opacity: other ? 0.5 : 1 }}>
            <Builder c={k} size={64} />
            <div className="flex-1"><div className="cute text-2xl">{t(b.zh, b.en)}</div><div className="text-sm font-bold">{other ? t(`${by[other]?.name} 已选`, `Taken by ${by[other]?.name}`) : t(b.zhd, b.end)}</div></div>
            {m.char === k && <span className="text-2xl">✅</span>}
          </button>
        )
      })}
      <button disabled={!m.char || m.ready} onClick={() => send({ a: 'ready' })} className="btn bg-emerald-500 !py-4 text-xl disabled:opacity-50">{m.ready ? t('已准备，等队友…', 'Ready, waiting…') : t('准备！', 'Ready!')}</button>
    </div>
  )

  if (u.phase === 'over') return (
    <div className="flex-1 flex flex-col items-center justify-center gap-3 p-4 text-center">
      <div className="cute text-4xl">{u.win ? `🏆 ${t('全部完工！', 'All done!')}` : `💥 ${t('收工了', 'Game over')}`}</div>
      <div className="text-2xl font-black">{t(`第 ${u.level} 关 · ${m.score} 分`, `Level ${u.level} · ${m.score}`)}</div>
      {!u.win && <button onClick={() => send({ a: 'retry' })} className="btn bg-amber-400 !py-4 w-full text-xl">🔁 {t(`从第 ${u.level} 关再来`, `Retry level ${u.level}`)}</button>}
    </div>
  )

  const paused = u.phase === 'paused', playing = u.phase === 'play' && !m.out
  const Key = ({ d, label, className }) => <button {...press(() => go(d))} aria-label={d} className={`rounded-2xl text-4xl font-black ${className}`} style={keyStyle(dir === d)}>{label}</button>
  return (
    <div className="flex-1 min-h-0 flex flex-col p-3 gap-2 select-none">
      <div className="flex items-center gap-2 font-black">
        {m.char && <Builder c={m.char} size={44} />}
        <div className="flex-1 leading-tight"><div>{who && t(who.zh, who.en)} · {t(`第 ${u.level} 关`, `Level ${u.level}`)}</div><div className="text-sm">{hearts(m.lives)} · {m.score}</div></div>
        <button onClick={() => send({ a: 'pause' })} className="rounded-2xl px-4 py-2 font-black" style={keyStyle(paused)}>{paused ? `▶ ${t('继续', 'Resume')}` : `⏸ ${t('暂停', 'Pause')}`}</button>
      </div>
      <div className="h-6 rounded-full overflow-hidden relative shrink-0" style={{ background: '#e8dcc0', border: '2px solid #24292e' }}>
        <div className="h-full" style={{ width: `${m.gauge}%`, background: m.gauge >= 100 ? '#3d9970' : '#f4a261', transition: 'width .3s' }} />
        <div className="absolute inset-0 flex items-center justify-center text-xs font-black" style={{ color: '#24292e', textShadow: 'none' }}>{m.jumping ? t('跳跃中！', 'Jumping!') : m.gauge >= 100 ? t('可以跳了', 'Jump ready') : t('跳跃能量', 'Jump energy')}</div>
      </div>
      <div className="h-7 text-center font-black text-lg" aria-live="polite">{toast || (m.out ? t('没命了，等队友过关把你带回来', 'Out! Your partner can bring you back') : paused ? t('游戏暂停中', 'Paused') : u.phase === 'ready' ? t('准备…看电视！', 'Get ready. Watch the TV!') : u.phase === 'clear' ? t('过关！', 'Level clear!') : t('看电视，用手机走路', 'Watch the TV; steer here'))}</div>
      <div className="grid grid-cols-3 grid-rows-3 gap-2 mx-auto w-full" style={{ maxWidth: 264, aspectRatio: '1 / 1' }}>
        <Key d="up" label="▲" className="col-start-2" />
        <Key d="left" label="◀" className="col-start-1 row-start-2" />
        <Key d="stop" label="■" className="col-start-2 row-start-2 !text-2xl" />
        <Key d="right" label="▶" className="col-start-3 row-start-2" />
        <Key d="down" label="▼" className="col-start-2 row-start-3" />
      </div>
      <div className="grid grid-cols-2 gap-3 mt-auto">
        <button {...press(() => playing && send({ a: 'item' }))} disabled={!playing || !m.item} className="rounded-3xl py-3 font-black text-lg flex items-center justify-center gap-2 disabled:opacity-45" style={keyStyle(false)}>{m.item ? <><Art k={m.item} size={36} />{t({ feather: '用羽毛', sign: '放路障' }[m.item], { feather: 'Hop', sign: 'Block' }[m.item])}</> : t('道具', 'Item')}</button>
        <button {...press(() => playing && send({ a: 'jump' }))} disabled={!playing || m.gauge < 100 || m.jumping} className="rounded-3xl py-3 cute text-3xl disabled:opacity-45" style={{ ...keyStyle(false), background: m.gauge >= 100 ? '#3d9970' : '#faf6ec', color: m.gauge >= 100 ? '#fff' : '#24292e' }}>⤴ {t('跳', 'Jump')}</button>
      </div>
    </div>
  )
}
