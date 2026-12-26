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
  return (
    <div className="h-full flex flex-col items-center justify-center gap-6 p-6 text-center">
      <div className="absolute top-3 right-3"><LangToggle /></div>
      <div className="text-7xl floaty">🎉</div><h1 className="text-6xl">小银</h1>
      <p className="opacity-70">{t('电视 + 手机 派对游戏', 'Party games: TV + phones')}</p>
      <a href="#/tv" className="btn bg-amber-400 text-black">{t('📺 在电视上打开', '📺 Open on TV')}</a>
      <form className="flex gap-2 flex-wrap justify-center" onSubmit={(e) => { e.preventDefault(); const v = e.target.code.value.trim().toUpperCase(); if (v) location.hash = '#/play?room=' + v }}>
        <input name="code" maxLength={4} placeholder={t('房间码', 'Room code')} className="rounded-xl bg-white/10 px-4 py-3 text-xl uppercase w-36 text-center" />
        <button className="btn bg-emerald-500">{t('加入', 'Join')}</button>
        <button type="button" onClick={(e) => { const c = e.currentTarget.form.code.value.trim().toUpperCase(); if (c) location.hash = '#/tv?room=' + c }} className="btn bg-white/20">📺 {t('第二屏幕', '2nd screen')}</button>
      </form>
    </div>
  )
}
