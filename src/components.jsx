import { Avatar } from './components/art/Avatars'
import { UiIcon } from './components/art/Art'
import { useState, useRef, useLayoutEffect } from 'react'
import { fitScale } from './fit'
import { useT, setLang } from './i18n'
import { HAND_NAMES, HAND_NAMES_EN } from './poker/engine'
import { MINI } from './mini/registry'
import FullRules from './rules/FullRules'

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
// why two hands with the same name did not tie: "kicker A beats J"
const rankName = (v) => ({ 14: 'A', 13: 'K', 12: 'Q', 11: 'J' })[v] || String(v)
export const edgeText = (lang, e) => (!e ? '' : lang === 'zh' ? `${e.kicker ? '踢脚 ' : ''}${rankName(e.win)} 大过 ${rankName(e.lose)}` : `${e.kicker ? 'kicker ' : ''}${rankName(e.win)} beats ${rankName(e.lose)}`)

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

export function UndercoverRules({ big }) {
  const { t } = useT()
  const cls = big ? 'text-2xl gap-4' : 'text-base gap-3'
  return (
    <div className={`flex flex-col ${cls}`}>
      <div><b className="text-amber-300">{t('目标', 'Goal')}</b>：{t('大多数人（平民）拿到同一个词，卧底拿到相近但不同的词。平民要找出所有卧底，卧底要隐藏身份活到最后。', 'Most players (civilians) get the same word; undercover players get a similar but different word. Civilians must find every undercover; undercovers must blend in.')}</div>
      <div><b className="text-amber-300">{t('看词', 'Your word')}</b>：{t('在手机上「按住看词」，别让别人看到！你不知道自己是不是卧底。', 'Hold the Peek button on your phone – keep it secret! You do not know if you are the undercover.')}</div>
      <div><b className="text-amber-300">{t('发言', 'Speaking')}</b>：{t('按电视上的顺序，每人用一句话描述自己的词，不能直接说出词，也不能说得太明显。', 'In the order shown on the TV, each player describes their word in one sentence – no saying the word itself, and do not be too obvious.')}</div>
      <div><b className="text-amber-300">{t('投票', 'Voting')}</b>：{t('所有人发言后，在手机上秘密投票。票数最多的人出局并公布身份；平票时所有人只在平票者之间再投一次，再平则无人出局。', 'After everyone speaks, vote secretly on your phone. The player with most votes is out and their identity is revealed. On a tie everyone votes again, choosing only among the tied players; a second tie means nobody is out.')}</div>
      <div><b className="text-amber-300">{t('白板', 'Mr. White')}</b>：{t('白板没有词。如果白板被投出，可以猜平民的词，猜对就直接获胜！', 'Mr. White has no word. If voted out, they can guess the civilians’ word – a correct guess wins instantly!')}</div>
      <div><b className="text-amber-300">{t('胜负', 'Win')}</b>：{t('卧底和白板全部出局 → 平民胜；卧底方人数 ≥ 平民 → 卧底方胜（若只剩白板，则白板胜）。', 'All undercover & Mr. White out → civilians win. Bad side count ≥ civilians → undercover side wins (Mr. White alone if no undercover is left).')}</div>
    </div>
  )
}
export function TerritoryRules({ big }) {
  const { t } = useT()
  const cls = big ? 'text-2xl gap-4' : 'text-base gap-3'
  return (
    <div className={`flex flex-col ${cls}`}>
      <div><b className="text-amber-300">{t('目标', 'Goal')}</b>：{t('在 6–8 轮里抢占地图上的领地，最后总分（每块地的分数，✨双倍）最高者获胜。', 'Capture zones over 6–8 rounds. Highest total zone points at the end wins (✨ zones count double).')}</div>
      <div><b className="text-amber-300">{t('能量', 'Energy')}</b>：{t('每人开局 8 能量，每轮获得 4 + 领地数÷2 能量，⚡能量地每块再 +2。没花完的能量会留到下一轮。', 'Start with 8 energy; each round gain 4 + zones÷2, plus 2 per ⚡ zone. Unspent energy carries over.')}</div>
      <div><b className="text-amber-300">{t('出价', 'Bidding')}</b>：{t('每轮在手机上秘密给「自己领地旁边」的区域出价，也可以给自己的地加固防守。所有人锁定后，电视同时揭晓。', 'Secretly bid energy on zones next to your territory, or reinforce your own. When everyone locks in, the TV reveals all bids at once.')}</div>
      <div><b className="text-amber-300">{t('结算', 'Resolution')}</b>：{t('出价最高者占领，且只有赢的出价才会扣能量，输了不扣。守方平手算守住；进攻者平手，领地少的人赢，再平则抛硬币。🛡️护盾地守方额外 +2。', 'Highest bid takes the zone and only winning bids cost energy. Defender wins ties; tied attackers → fewer zones wins, then coin flip. 🛡️ zones give defenders +2.')}</div>
      <div><b className="text-amber-300">{t('陷阱', 'Trap')}</b>：{t('花 2 能量在自己的地上埋一个隐藏陷阱🪤。陷阱一直留着，直到有人向这块地出价：出价的人各损失 3 能量，然后陷阱消失。', 'Pay 2 energy to hide a 🪤 trap on your zone. It stays until someone bids on that zone; each bidder loses 3 energy and the trap is used up.')}</div>
    </div>
  )
}
// Scales its content down so it always fits the box (TV rules never get clipped).
// The size is worked out in one pass, straight on the element: measuring through React state could flip
// between two text wrappings forever and crash the TV.
export function FitBox({ children, className = '' }) {
  const box = useRef(null), inner = useRef(null)
  useLayoutEffect(() => {
    const b = box.current, i = inner.current
    const fit = () => {
      const k = fitScale((k) => { i.style.width = `${100 / k}%`; return i.scrollHeight }, b.clientHeight - 4)
      i.style.width = `${100 / k}%`
      i.style.transform = `scale(${k})`
    }
    fit()
    document.fonts?.ready.then(fit)
    const ro = new ResizeObserver(fit); ro.observe(b); return () => ro.disconnect()
  })
  return <div ref={box} className={`relative overflow-hidden ${className}`}><div ref={inner} style={{ transformOrigin: 'top left' }}>{children}</div></div>
}
export function GameRules({ game, big }) {
  const M = MINI[game]
  const short = M ? <M.Rules big={big} /> : game === 'undercover' ? <UndercoverRules big={big} /> : game === 'territory' ? <TerritoryRules big={big} /> : <PokerRules big={big} />
  return big ? short : <FullRules game={game}>{short}</FullRules> // the TV keeps the short version so it stays readable
}

// The player's own name in pre-game headers; tapping it opens the profile sheet.
export function MeChip({ p, host }) {
  return <button onClick={() => dispatchEvent(new Event('ph:profile'))} className="flex items-center gap-2 text-xl font-black rounded-full bg-white/10 pl-1 pr-3 py-1">
    <Avatar a={p?.avatar} size={36} /> <span className="truncate max-w-40">{p?.name}</span> {host && <UiIcon name="crown" />} <span className="text-base opacity-70">✏️</span>
  </button>
}
export function RulesOverlay({ onClose, game }) {
  const { t } = useT()
  return (
    <div className="fixed inset-0 z-50 bg-black/90 p-5 overflow-auto" onClick={onClose}>
      <h2 className="text-2xl font-black mb-3">{t('游戏规则', 'How to Play')}</h2>
      <GameRules game={game} />
      <button className="btn bg-white/15 w-full mt-5">{t('关闭', 'Close')}</button>
    </div>
  )
}
export function useToggle(init = false) { const [v, s] = useState(init); return [v, () => s(!v), s] }
