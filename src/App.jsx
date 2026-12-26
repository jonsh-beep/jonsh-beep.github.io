import WatchTV from './views/WatchTV'
import Recover from './Recover'
import { useEffect, useState } from 'react'
import TV from './views/TV'
import Play from './views/Play'
import { LangToggle } from './components'
import { useT } from './i18n'
import ParticleOverlay from './components/ui/ParticleOverlay'
import ArtGallery from './views/ArtGallery'
import GamePreview from './views/GamePreview'
import { installAutoUnlock } from './utils/soundEngine'

const parse = () => {
  const h = location.hash.replace(/^#/, '') || '/'
  const [path, q = ''] = h.split('?')
  const p = new URLSearchParams(q)
  return { path, room: (p.get('room') || '').toUpperCase(), main: p.has('main') }
}
export default function App() {
  const [r, setR] = useState(parse())
  useEffect(() => { const f = () => setR(parse()); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  const { t } = useT()
  useEffect(() => { installAutoUnlock() }, [])
  const mainTV = (r.path === '/tv' || r.path === '/t') && r.main && !r.room
  return <><Recover key={r.path} mainTV={mainTV}><View r={r} t={t} /></Recover><ParticleOverlay /></>
}
function View({ r, t }) {
  // the bare TV link asks first; choosing "main TV" adds ?main=1, so a reload goes straight back to the room
  if (r.path === '/tv' || r.path === '/t') return r.room ? <WatchTV key={r.room} room={r.room} /> : r.main ? <TV /> : <Home t={t} />
  if (r.path === '/play') return <Play room={r.room} />
  if (r.path === '/art') return <ArtGallery />
  if (r.path === '/pv') return <GamePreview />
  return <Home t={t} />
}

// the one link for every screen: a TV says whether it is the main one or a second one; phones scan the main TV's code or type it
function Home({ t }) {
  const go = (e, path) => { e.preventDefault(); const v = e.currentTarget.code.value.trim().toUpperCase(); if (v) location.hash = `#/${path}?room=${v}` }
  const code = <input name="code" maxLength={4} autoComplete="off" aria-label={t('房间码', 'Room code')} placeholder={t('房间码', 'Room code')} className="rounded-xl bg-white/10 px-4 py-3 text-xl uppercase text-center w-40 mt-auto" />
  const card = 'neon-card w-72 p-5 flex flex-col items-center gap-2'
  return (
    <div className="h-full overflow-auto flex flex-col items-center gap-4 p-6 text-center" style={{ justifyContent: 'safe center' }}>
      <div className="absolute top-3 right-3"><LangToggle /></div>
      <img src={`${import.meta.env.BASE_URL}assets/logo.webp`} alt="" width="160" height="160" draggable={false} className="floaty shrink-0" style={{ width: 'min(160px, 24vh)', height: 'auto' }} /><h1 className="text-6xl">小银</h1>
      <p className="opacity-70">{t('这个屏幕要做什么？', 'What is this screen?')}</p>
      <div className="flex flex-wrap gap-4 justify-center items-stretch">
        <div className={card}>
          <span className="text-5xl">📺</span>
          <span className="cute text-3xl">{t('主电视', 'Main TV')}</span>
          <span className="text-sm opacity-80">{t('开房间，进大厅。大家用手机扫电视上的二维码加入。', 'Opens a room and its lobby. Everyone scans its code with a phone.')}</span>
          <a href="#/tv?main=1" autoFocus className="btn bg-amber-400 text-black w-full mt-auto">{t('用作主电视', 'Use as main TV')}</a>
        </div>
        <form onSubmit={(e) => go(e, 'tv')} className={card}>
          <span className="text-5xl">🖥️</span>
          <span className="cute text-3xl">{t('副电视', 'Second TV')}</span>
          <span className="text-sm opacity-80">{t('只看同一个房间的画面。输入主电视上的房间码。', 'Only shows the same room. Type the main TV’s code.')}</span>
          {code}
          <button className="btn bg-emerald-500 w-full">{t('用作副电视', 'Use as second TV')}</button>
        </form>
        <form onSubmit={(e) => go(e, 'play')} className={card}>
          <span className="text-5xl">📱</span>
          <span className="cute text-3xl">{t('手机玩家', 'Phone player')}</span>
          <span className="text-sm opacity-80">{t('扫主电视的二维码，或在这里输入房间码加入。', 'Scan the main TV’s code, or type the room code here.')}</span>
          {code}
          <button className="btn bg-emerald-500 w-full">{t('加入游戏', 'Join the game')}</button>
        </form>
      </div>
    </div>
  )
}
