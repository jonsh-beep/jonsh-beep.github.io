import { useState } from 'react'
import { Avatar, AVATAR_KEYS } from '../components/art/Avatars'
import { fx } from '../components/ui/ParticleOverlay'
import { Btn3D, FlipCard, Counter } from '../components/ui/Tactile'
import NeonBackdrop from '../components/ui/NeonBackdrop'
import LobbyPad from './LobbyPad'
import { sfx } from '../utils/soundEngine'

export default function ArtGallery() {
  const [flip, setFlip] = useState(false), [n, setN] = useState(120), [shake, setShake] = useState(0)
  const Card = ({ k }) => <div className="w-full h-full rounded-xl border-4 border-white bg-white text-slate-800 cute text-5xl flex items-center justify-center">{k}</div>
  return (
    <div key={shake} className={`min-h-full relative p-6 overflow-auto ${shake ? 'shake' : ''}`}>
      <NeonBackdrop />
      <div className="relative z-[1] max-w-5xl mx-auto flex flex-col gap-6">
        <h1 className="cute text-5xl neon-text text-amber-300">🎨 Art & Juice Gallery</h1>
        <div className="neon-card p-5"><div className="cute text-2xl mb-3">Mascot pack</div><div className="grid grid-cols-8 gap-3">{AVATAR_KEYS.map((a) => <div key={a} className="flex justify-center"><Avatar a={a} size={96} /></div>)}</div></div>
        <div className="neon-card p-5 flex flex-wrap gap-3 items-center"><div className="cute text-2xl w-full">Tactile buttons · particles · sounds</div>
          <Btn3D tone="emerald" onClick={() => fx.burst('confetti')}>🎉 Confetti</Btn3D><Btn3D tone="amber" onClick={() => { fx.burst('chips'); sfx.clink() }}>🪙 Chips</Btn3D><Btn3D tone="sky" onClick={() => { fx.burst('sparks', { y: 0.5 }); sfx.thud() }}>✨ Sparks</Btn3D><Btn3D tone="rose" onClick={() => { fx.burst('smoke'); sfx.bang(); setShake((k) => k + 1) }}>💥 Boom</Btn3D>
          <Btn3D tone="violet" onClick={() => sfx.join()}>Join</Btn3D><Btn3D tone="slate" onClick={() => sfx.drumroll()}>Drumroll</Btn3D><Btn3D tone="slate" onClick={() => sfx.click()}>Click</Btn3D><Btn3D tone="slate" onClick={() => sfx.fanfare()}>Fanfare</Btn3D></div>
        <div className="neon-card p-5 flex gap-8 items-center"><FlipCard flipped={flip} front={<Card k="A" />} back={<div className="w-full h-full rounded-xl border-4 border-white bg-gradient-to-br from-indigo-500 to-fuchsia-500" />} /><Btn3D tone="amber" onClick={() => { setFlip(!flip); sfx.flip() }}>Flip card</Btn3D>
          <div className="cute text-6xl text-amber-300"><Counter value={n} /></div><Btn3D tone="emerald" onClick={() => setN(n + 250)}>+250</Btn3D></div>
      </div>
      <div className="neon-card p-4"><div className="cute text-2xl mb-2">Lobby controller (host view)</div><div style={{ maxWidth: 390 }} className="rounded-2xl overflow-hidden"><LobbyPad pub={{ portals: { tavern: ['x'] }, players: [{ connected: true }, { connected: true }] }} me={{ pid: 'x', isHost: true }} send={(m) => console.log('send', JSON.stringify(m))} /></div></div>
</div>
  )
}
