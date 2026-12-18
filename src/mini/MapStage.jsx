import { useState } from 'react'
// Full-screen 16:9 stage that renders a real PNG map from public/assets. If the file is missing we show a plain neutral
// placeholder (never hand-drawn art) so the game stays playable until the real map is dropped in.
export default function MapStage({ src, children, label }) {
  const [bad, setBad] = useState(false)
  const url = `${import.meta.env?.BASE_URL || './'}assets/${src}`
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: '#e9e0c8' }}>
      {!bad && <img src={url} alt="" draggable={false} onError={() => setBad(true)} style={{ position: 'absolute', inset: 0, width: 1280, height: 720, maxWidth: 'none', objectFit: 'cover' }} />}
      {bad && <div className="absolute left-0 right-0 bottom-1 text-center text-xs" style={{ color: '#24292e', opacity: .55 }}>{label || src} 缺失 · put {src} in public/assets</div>}
      {children}
    </div>
  )
}
