import { useState } from 'react'

// Shown on a phone when the TV cannot be heard, or is running an old version. Nobody stands at the TV, so the fixes are here.
export default function TvNotice({ pub, me, t, narrate, setNarrate, act }) {
  const [hidden, setHidden] = useState(null)
  const sound = pub.tvSound
  const bad = sound && sound !== 'ok' && me.isHost
  const update = pub.tvUpdate && me.isHost && pub.stage === 'lobby'
  const key = `${sound}-${!!update}`
  const chip = 'rounded-full px-3 py-1 font-black text-sm'
  return (
    <>
      {narrate && <div className="flex justify-center py-1"><button onClick={() => setNarrate(false)} className={`${chip} bg-emerald-600 text-white`}>🎙️ {t('解说在这台手机 · 关闭', 'Narrating here · turn off')}</button></div>}
      {(bad || update) && hidden !== key && <div className="mx-2 my-1 rounded-2xl p-2 flex flex-col gap-2 text-sm font-bold" style={{ background: '#ffe39a', color: '#24292e', border: '3px solid #24292e' }}>
        <div className="flex items-start gap-2">
          <div className="flex-1">
            {bad && <div>🔇 {sound === 'blocked' ? t('电视还没开声音：在电视上按一下遥控器「确认」键。', 'The TV is silent: press OK once on the TV remote.') : sound === 'off' ? t('电视的语音解说已关闭。', 'Narration is turned off on the TV.') : t('这台电视不支持语音解说。', 'This TV cannot speak.')}</div>}
            {update && <div>⬆️ {t('电视有新版本。更新后可能要在电视上按一下开声音。', 'The TV has a newer version. After updating you may need to press OK on it for sound.')}</div>}
          </div>
          <button onClick={() => setHidden(key)} aria-label={t('关闭提示', 'Dismiss')} className="font-black px-1">✕</button>
        </div>
        <div className="flex flex-wrap gap-2">
          {bad && !narrate && <button onClick={() => setNarrate(true)} className={`${chip} bg-emerald-600 text-white`}>📱 {t('在这台手机播解说', 'Narrate on this phone')}</button>}
          {bad && sound === 'off' && <button onClick={() => act('voiceOn')} className={`${chip} bg-sky-600 text-white`}>📺 {t('开启电视解说', 'Turn TV narration on')}</button>}
          {update && <button onClick={() => act('reload')} className={`${chip} bg-rose-500 text-white`}>{t('更新电视', 'Update the TV')}</button>}
        </div>
      </div>}
    </>
  )
}
