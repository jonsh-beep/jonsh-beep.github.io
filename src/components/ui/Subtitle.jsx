import { useEffect, useState } from 'react'
import { onVoice, subtitle } from '../../utils/voiceModerator'

// Subtitle for every line the voice speaks. It sits in the TV's empty top bar, so it never covers the board.
export default function Subtitle() {
  const [s, setS] = useState(subtitle())
  useEffect(() => onVoice(() => setS({ ...subtitle() })), [])
  return (
    <div className="flex-1 min-w-0 flex justify-center px-2 pointer-events-none">
      {s.text && <div key={s.n} className="pop" style={{ padding: '1px 14px', borderRadius: 12, background: 'rgba(36,41,46,.9)', color: '#fff', border: '2px solid #f4c95d', fontWeight: 900, fontSize: s.text.length > 24 ? 15 : 20, textAlign: 'center', lineHeight: 1.2, textShadow: 'none', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>🎙️ {s.text}</div>}
    </div>
  )
}
