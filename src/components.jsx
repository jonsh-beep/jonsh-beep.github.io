import { useState } from 'react'
import { useT, setLang } from './i18n'
import { HAND_NAMES, HAND_NAMES_EN } from './poker/engine'

const SUIT = { s: '♠', h: '♥', d: '♦', c: '♣' }
export function Card({ c, back, small, className = '' }) {
  const size = small ? 'w-9 h-12 text-sm rounded-md' : 'w-16 h-24 text-2xl rounded-xl'
  if (back || !c) return <div className={`${size} ${className} border-4 border-white shadow-md flex items-center justify-center`} style={{ background: 'linear-gradient(135deg,#ff8ac0,#b388ff)' }}><span className="opacity-80">{small ? '♥' : '♥'}</span></div>
  const red = c[1] === 'h' || c[1] === 'd'
  const r = c[0] === 'T' ? '10' : c[0]
  return (
    <div className={`${size} ${className} pop bg-white border-2 border-pink-200 shadow-lg flex flex-col items-center justify-center font-black leading-none ${red ? 'text-[#ff4d79]' : 'text-[#4b2a8a]'}`}>
      <span>{r}</span><span>{SUIT[c[1]]}</span>
    </div>
  )
}
export const handName = (lang, cat) => (lang === 'zh' ? HAND_NAMES : HAND_NAMES_EN)[cat]

export function LangToggle() {
  const { lang } = useT()
  return <button onClick={() => setLang(lang === 'zh' ? 'en' : 'zh')} className="px-3 py-1 rounded-full bg-white/10 text-sm font-bold">{lang === 'zh' ? 'EN' : '中文'}</button>
}

export function PokerRules({ big }) {
  const { t } = useT()
  const cls = big ? 'text-2xl gap-4' : 'text-base gap-3'
  return (
    <div className={`flex flex-col ${cls}`}>
      <div><b className="text-amber-300">{t('目标', 'Goal')}</b>：{t('用 2 张手牌 + 5 张公共牌，组成最大的 5 张牌；或让所有人弃牌，赢下底池。', 'Make the best 5-card hand from your 2 hole cards + 5 community cards, or make everyone else fold to win the pot.')}</div>
      <div><b className="text-amber-300">{t('流程', 'Flow')}</b>：{t('庄家顺时针轮换 → 小盲、大盲下注 → 任何人可以「切牌」→ 发 2 张手牌 → 翻牌(3) → 转牌(1) → 河牌(1) → 摊牌。', 'Dealer moves clockwise → small & big blind post → anyone may cut the deck → 2 hole cards → flop (3) → turn (1) → river (1) → showdown.')}</div>
      <div><b className="text-amber-300">{t('操作', 'Actions')}</b>：{t('过牌 / 跟注 / 加注 / 弃牌 / 全下。手机上「按住看牌」才能看到你的牌。', 'Check / Call / Raise / Fold / All-in. Hold the Peek button on your phone to see your cards.')}</div>
      <div><b className="text-amber-300">{t('平分底池', 'Split pot')}</b>：{t('如果两人牌型完全相同（例如都是一对 K 且踢脚牌也相同），底池平分；牌更大者通吃。', 'If two hands are exactly equal (e.g. both pair of Kings with identical kickers) the pot is split; otherwise the higher hand takes it all.')}</div>
      <div><b className="text-amber-300">{t('筹码', 'Chips')}</b>：{t('每人入座时自选买入金额。筹码归零后才能「补充筹码」，且只能在两手牌之间。', 'Everyone chooses their own buy-in when sitting. You can only Rebuy when you hit 0 chips, between hands.')}</div>
      <div className="opacity-80">{t('牌型从大到小：同花顺 > 四条 > 葫芦 > 同花 > 顺子 > 三条 > 两对 > 一对 > 高牌', 'Ranking: Straight Flush > Quads > Full House > Flush > Straight > Trips > Two Pair > Pair > High Card')}</div>
    </div>
  )
}

export function RulesOverlay({ onClose }) {
  const { t } = useT()
  return (
    <div className="fixed inset-0 z-50 bg-black/90 p-5 overflow-auto" onClick={onClose}>
      <h2 className="text-2xl font-black mb-3">{t('游戏规则', 'How to Play')}</h2>
      <PokerRules />
      <button className="btn bg-white/15 w-full mt-5">{t('关闭', 'Close')}</button>
    </div>
  )
}
export function useToggle(init = false) { const [v, s] = useState(init); return [v, () => s(!v), s] }
