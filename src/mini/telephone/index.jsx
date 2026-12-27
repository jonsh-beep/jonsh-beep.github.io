import { useState } from 'react'
import { Avatar } from '../../components/art/Avatars'
import * as E from './engine'
import { DrawPad, StrokeSvg, useProgress } from '../Draw'
import { tx } from '../../data/english/prompts'
import { word } from '../../data/english/words'

export const PROMPTS = ['一只穿西装的猫在开会', '外星人在夜市吃臭豆腐', '恐龙骑着自行车上班', '会飞的火锅', '在厕所里唱歌的鸭子', '穿拖鞋的超人', '被气球带走的老板', '做瑜伽的大象', '在月球上打麻将', '用筷子吃披萨的意大利人', '睡着的海盗船长', '开演唱会的青蛙', '追着快递跑的狗', '长了翅膀的榴莲', '在相亲的两只熊猫', '考试时睡着的机器人', '会说话的马桶', '跳广场舞的恐龙奶奶', '偷吃月饼的嫦娥', '在泳池里滑雪的企鹅', '加班到凌晨的独角兽', '穿高跟鞋的螃蟹', '骑扫帚送外卖的巫师', '给手机充电的乌龟', '被蚊子追杀的大侠', '打游戏的奶奶', '住在冰箱里的小人', '拿着麦克风的西瓜', '在地铁上跳舞的章鱼', '洗澡时被发现的美人鱼', '吃火锅的雪人', '迟到的圣诞老人', '睡在云上的猪', '练功夫的小龙虾', '蹲在树上写作业的猴子', '拍自拍的长颈鹿', '开飞机的兔子', '怕黑的吸血鬼', '买菜砍价的外星人', '失恋的仙人掌']

// ideas, blanks and computer players' lines follow the screen's language
const said = (t, s) => word(t, tx(t, s))
export const id = 'telephone', icon = '📞', zh = '画画接龙', en = 'Drawing Telephone', min = 4, max = 12
export { defaults } from './engine'
export const create = E.create, handle = E.handle, onTimer = E.onTimer, pub = E.pub, priv = E.priv

export function Settings({ settings, set }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="font-bold">模式 / Mode</div>
      <div className="flex gap-2">{[['parallel', '同时进行', 'Everyone at once'], ['serial', '一个接一个', 'One by one']].map(([k, zh, en]) => <button key={k} onClick={() => set({ mode: k })} className={`flex-1 rounded-xl py-2 font-black text-sm ${settings.mode === k ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{zh}<br />{en}</button>)}</div>
      <div className="text-xs opacity-70 mb-1">同时进行：所有人同时写/画/猜 · 一个接一个：一条接龙依次传给每个人，其他人看电视</div>
      <div className="font-bold">步数 / Steps</div>
      <div className="flex gap-2">{[3, 5].map((n) => <button key={n} onClick={() => set({ steps: n })} className={`flex-1 rounded-xl py-2 font-black ${settings.steps === n ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{n}</button>)}</div>
      <div className="text-xs opacity-70">3 = 写→画→猜 · 5 = 再多画一轮 (needs 5+ players)</div>
    </div>
  )
}

export function Rules({ big }) {
  const cls = big ? 'text-2xl gap-4' : 'text-base gap-3'
  return (
    <div className={`flex flex-col ${cls}`}>
      <div><b className="text-amber-300">目标 Goal</b>：画画接龙 — 句子传来传去，越传越离谱，最后一起爆笑！ / A sentence gets drawn, guessed, drawn again… and mutates hilariously.</div>
      <div><b className="text-amber-300">第 1 步 Step 1</b>：写一句搞笑的话（不会写可以点 🎲）。 / Write a funny sentence (tap 🎲 for ideas).</div>
      <div><b className="text-amber-300">第 2 步 Step 2</b>：你会收到别人的句子，把它画出来！不会画也没关系。 / You get someone's sentence – draw it! Bad drawing is welcome.</div>
      <div><b className="text-amber-300">第 3 步 Step 3</b>：你会看到别人的画，猜猜它画的是什么。 / You see a drawing – guess what it is.</div>
      <div><b className="text-amber-300">结尾 Finale</b>：所有人完成后，电视会逐条播放每条「接龙」。 / The TV then plays back every chain.</div>
    </div>
  )
}

const label = (t, type, step) => (type === 'text' ? (step === 1 ? t('写一句话', 'Write a sentence') : t('猜猜这幅画', 'Guess the drawing')) : t('画出这句话', 'Draw this sentence'))

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  const [text, setText] = useState('')
  const [strokes, setStrokes] = useState([])
  const key = u?.step + '-' + u?.phase
  const [k0, setK0] = useState(key)
  if (k0 !== key) { setK0(key); setText(''); setStrokes([]) }
  if (!m) return <div className="flex-1 flex items-center justify-center opacity-70 p-6 text-center">{t('这局你是围观群众～', 'Spectating this game.')}</div>
  const left = u.deadline ? Math.max(0, Math.ceil((u.deadline - Date.now()) / 1000)) : 0
  if (u.phase !== 'step') return <div className="flex-1 flex flex-col items-center justify-center gap-2 p-6 text-center"><div className="text-6xl bob">📺</div><div className="cute text-2xl">{t('看电视！正在播放接龙…', 'Watch the TV – playback time!')}</div></div>
  if (m.done) {
    const a = pub.players.find((p) => p.id === u.actor)
    return <div className="flex-1 flex flex-col items-center justify-center gap-2 p-6 text-center"><div className="text-6xl">{u.mode === 'serial' ? '👀' : '✅'}</div><div className="cute text-2xl">{u.mode === 'serial' ? (a ? <>{t('轮到', 'Now:')} <Avatar a={a.avatar} size="1.3em" /> {a.name} {t('，看电视等待', '– watch the TV')}</> : t('等待中…', 'Waiting…')) : t('已提交！等待其他人…', 'Submitted! Waiting for others…')}</div>{u.mode !== 'serial' && <div className="opacity-70">{u.done.length}/{u.order.length}</div>}</div>
  }
  return (
    <div className="flex-1 flex flex-col p-3 gap-3 overflow-auto">
      <div className="flex items-center"><div className="cute text-2xl">{t('第', 'Step ')}{u.step}/{u.steps}{t('步', '')}：{label(t, u.type, u.step)}</div><div className="ml-auto font-black text-amber-300">⏱ {left}s</div></div>
      {u.step > 1 && m.from && (
        <div className="rounded-3xl bg-white/10 p-3">
          {m.from.type === 'text' ? <div className="cute text-3xl text-center text-amber-200">「{said(t, m.from.text)}」</div> : <StrokeSvg strokes={m.from.strokes} className="w-full" />}
        </div>
      )}
      {u.type === 'text' ? (
        <>
          <input value={text} onChange={(e) => setText(e.target.value)} maxLength={t(30, 60)} placeholder={u.step === 1 ? t('越离谱越好笑', 'The weirder the better') : t('你猜它是…', 'I think it is…')} className="rounded-2xl bg-white/15 px-4 py-4 text-xl" />
          {u.step === 1 && <button onClick={() => setText(tx(t, PROMPTS[Math.floor(Math.random() * PROMPTS.length)]))} className="rounded-xl bg-white/15 py-2 font-black">🎲 {t('给我一个灵感', 'Give me an idea')}</button>}
          <button disabled={!text.trim()} onClick={() => send({ a: 'submit', text })} className="btn bg-emerald-500">{t('提交', 'Submit')}</button>
        </>
      ) : (
        <>
          <DrawPad onChange={setStrokes} />
          <button onClick={() => send({ a: 'submit', strokes })} className="btn bg-emerald-500">{t('画好了！', 'Done!')}</button>
        </>
      )}
    </div>
  )
}

function Entry({ e, name, t, big }) {
  const p = useProgress(JSON.stringify([e.by, e.type, e.text, e.strokes?.length]), e.type === 'draw' ? Math.min(7000, 1500 + (e.strokes?.length || 0) * 450) : 1)
  return (
    <div className="text-center">
      {e.type === 'text'
        ? <div className={`cute pop ${big ? 'text-6xl' : 'text-3xl'} text-amber-200`}>「{said(t, e.text)}」</div>
        : <div className="mx-auto" style={{ width: big ? 660 : '100%' }}><StrokeSvg strokes={e.strokes} progress={p} className="block w-full" /></div>}
      <div className="mt-2 text-xl opacity-80">{e.type === 'text' ? '✍️' : '🎨'} {name(e.by)}</div>
    </div>
  )
}

export function TV({ v, t, name }) {
  const u = v.mg
  const left = u.deadline ? Math.max(0, Math.ceil((u.deadline - Date.now()) / 1000)) : 0
  const byId = Object.fromEntries(v.players.map((p) => [p.id, p]))
  if (u.phase === 'step') {
    return (
      <>
        <div className="absolute cute text-5xl" style={{ left: 60, top: 90 }}>{t('第', 'Step ')}{u.step}/{u.steps}{t('步', '')}：{label(t, u.type, u.step)}</div>
        <div className="absolute cute text-4xl text-amber-300" style={{ right: 60, top: 96 }}>⏱ {left}s</div>
        <div className="absolute flex flex-wrap gap-5 justify-center content-center" style={{ left: 60, top: 190, width: 1160, height: 420 }}>
          {u.order.map((id) => u.mode === 'serial' ? (
            <div key={id} className={`rounded-[2rem] p-4 w-[200px] text-center border-4 ${u.actor === id ? 'border-amber-300 bg-amber-300/25 bob' : 'border-white/20 bg-white/10 opacity-60'}`}>
              <div className="text-6xl"><Avatar a={byId[id]?.avatar} size="1.3em" /></div><div className="font-extrabold text-xl truncate">{byId[id]?.name}</div>
              <div className="text-2xl">{u.actor === id ? (u.type === 'draw' ? '🎨' : '✍️') : '👀'}</div>
            </div>
          ) : (
            <div key={id} className={`rounded-[2rem] p-4 w-[200px] text-center border-4 ${u.done.includes(id) ? 'border-emerald-300 bg-emerald-300/20' : 'border-white/25 bg-white/10'}`}>
              <div className="text-6xl"><Avatar a={byId[id]?.avatar} size="1.3em" /></div><div className="font-extrabold text-xl truncate">{byId[id]?.name}</div>
              <div className="text-2xl">{u.done.includes(id) ? '✅' : u.type === 'draw' ? '🎨' : '✍️'}</div>
            </div>
          ))}
        </div>
        <div className="absolute text-center cute text-3xl opacity-80" style={{ left: 0, width: 1280, top: 640 }}>{u.mode === 'serial' ? `${t('第', 'Chain ')}${u.c + 1}/${u.order.length}${t('条接龙', '')} · ${t('悬念中…', 'Suspense…')}` : <>{t('悬念中…最后会变成什么样？', 'Suspense… how will it mutate?')} ({u.done.length}/{u.order.length})</>}</div>
      </>
    )
  }
  const c = Math.min(u.pb.c, u.chains.length - 1)
  const chain = u.chains[c]
  const e = Math.min(u.pb.e, chain.entries.length - 1)
  const finale = u.pb.e >= chain.entries.length
  const ent = chain.entries[e]
  return (
    <>
      <div className="absolute cute text-4xl" style={{ left: 60, top: 90 }}>🎬 {t('第', 'Chain ')}{c + 1}/{u.chains.length}{t('条接龙', '')} · {t('由', 'started by ')}{name(chain.origin)}{t('开头', '')}</div>
      {u.phase === 'over' ? <div className="absolute cute text-6xl text-amber-300 text-center" style={{ left: 0, width: 1280, top: 300 }}>🎉 {t('接龙结束！', 'The end!')}</div> : finale ? (
        <div className="absolute flex flex-col gap-3 items-center" style={{ left: 60, top: 170, width: 1160 }}>
          <div className="cute text-3xl text-amber-300">{t('原句 → 最终', 'Start → End')}</div>
          <div className="cute text-5xl pop">「{said(t, chain.entries[0].text)}」</div>
          <div className="text-5xl">⬇️</div>
          <div className="cute text-5xl pop text-emerald-300">「{said(t, chain.entries[chain.entries.length - 1].text)}」</div>
        </div>
      ) : (
        <div className="absolute" style={{ left: 190, top: 150, width: 900 }}><Entry e={ent} name={name} t={t} big /></div>
      )}
      {u.phase !== 'over' && <div className="absolute flex gap-3 justify-center" style={{ left: 60, width: 1160, top: 660 }}>{chain.entries.map((x, i) => <span key={i} className={`px-4 py-1 rounded-full text-xl font-black ${i <= (finale ? 99 : e) ? 'bg-amber-400 text-[#35165f]' : 'bg-white/10 opacity-50'}`}>{x.type === 'text' ? '✍️' : '🎨'} <Avatar a={byId[x.by]?.avatar} size="1.3em" /></span>)}</div>}
    </>
  )
}
