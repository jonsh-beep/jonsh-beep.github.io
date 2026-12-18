import { useEffect, useState } from 'react'
import { onVoice, subtitle } from '../../utils/voiceModerator'

// Bottom-of-screen subtitle for every line the TV voice moderator speaks.
export default function Subtitle() {
  const [s, setS] = useState(subtitle())
  useEffect(() => onVoice(() => setS({ ...subtitle() })), [])
  if (!s.text) return null
  return (
    <div className="fixed left-0 right-0 flex justify-center pointer-events-none" style={{ bottom: 18, zIndex: 60 }}>
      <div key={s.n} className="pop" style={{ maxWidth: '78%', padding: '10px 28px', borderRadius: 18, background: 'rgba(36,41,46,.88)', color: '#fff', border: '3px solid #f4c95d', fontWeight: 900, fontSize: 'clamp(20px, 2.6vw, 38px)', textAlign: 'center', lineHeight: 1.3, textShadow: '0 2px 0 #000' }}>🎙️ {s.text}</div>
    </div>
  )
}
