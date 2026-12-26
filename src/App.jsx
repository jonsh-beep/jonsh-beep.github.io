import WatchTV from './views/WatchTV'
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
  return { path, room: (new URLSearchParams(q).get('room') || '').toUpperCase() }
}
export default function App() {
  const [r, setR] = useState(parse())
  useEffect(() => { const f = () => setR(parse()); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  const { t } = useT()
  useEffect(() => { installAutoUnlock() }, [])
  return <><View r={r} t={t} /><ParticleOverlay /></>
}
function View({ r, t }) {
  if (r.path === '/tv' || r.path === '/t') return r.room ? <WatchTV key={r.room} room={r.room} /> : <TV />
  if (r.path === '/play') return <Play room={r.room} />
  if (r.path === '/art') return <ArtGallery />
  if (r.path === '/pv') return <GamePreview />
  return <Home t={t} />
}

// the one link for every screen: a TV says whether it is the main one or a second one; phones scan the main TV's code
function Home({ t }) {
  const go = (e, path) => { e.preventDefault(); const v = e.currentTarget.code.value.trim().toUpperCase(); if (v) location.hash = `#/${path}?room=${v}` }
  const code = (cls) => <input name="code" maxLength={4} autoComplete="off" placeholder={t('房间码', 'Room code')} className={`rounded-xl bg-white/10 px-4 py-3 text-xl uppercase text-center ${cls}`} />
  return (
    <div className="h-full overflow-auto flex flex-col items-center gap-4 p-6 text-center" style={{ justifyContent: 'safe center' }}>
      <div className="absolute top-3 right-3"><LangToggle /></div>
      <div className="text-6xl floaty">🎉</div><h1 className="text-6xl">小银</h1>
      <p className="opacity-70">{t('这台电视要做什么？', 'What is this screen?')}</p>
      <div className="flex flex-wrap gap-4 justify-center items-stretch">
        <a href="#/tv" className="neon-card w-72 p-5 flex flex-col items-center gap-2">
          <span className="text-5xl">📺</span>
          <span className="cute text-3xl">{t('主电视', 'Main TV')}</span>
          <span className="text-sm opacity-80">{t('开房间。大家用手机扫电视上的二维码加入。', 'Opens a room. Everyone scans its code with a phone.')}</span>
          <span className="btn bg-amber-400 text-black w-full mt-auto">{t('用作主电视', 'Use as main TV')}</span>
        </a>
        <form onSubmit={(e) => go(e, 'tv')} className="neon-card w-72 p-5 flex flex-col items-center gap-2">
          <span className="text-5xl">🖥️</span>
          <span className="cute text-3xl">{t('副电视', 'Second TV')}</span>
          <span className="text-sm opacity-80">{t('只看同一个房间的画面。输入主电视上的房间码。', 'Only shows the same room. Type the main TV’s code.')}</span>
          {code('w-40 mt-auto')}
          <button className="btn bg-emerald-500 w-full">{t('用作副电视', 'Use as second TV')}</button>
        </form>
      </div>
      <details className="opacity-80">
        <summary className="cursor-pointer text-sm">📱 {t('手机扫不了码？输入房间码加入', 'Phone cannot scan? Join with the code')}</summary>
        <form onSubmit={(e) => go(e, 'play')} className="flex gap-2 justify-center mt-3">{code('w-36')}<button className="btn bg-emerald-500">{t('加入', 'Join')}</button></form>
      </details>
    </div>
  )
}
