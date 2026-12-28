// What each commercial card does. For every id in cards.js:
//   check({ st, by, args, hand })  -> an error string, or null if it may be played (hand = what is left after it)
//   run({ st, by, args })          -> does it; may leave st.asking = { type, need } when others must choose first
//   targets({ st, by, args })      -> rivals it hurts (they may answer with 门神护佑)
// resolveCardEffect() is the only way in; the engine handles the veto window around it.
import { shuffle } from '../../poker/engine'
import { DISH, SHOPS, SHOP_KEYS, inGroup, LAND } from './data'
import { CARD } from './cards'
import { drop, emptyLot, gain, hasDishes, log, missingShops, others, pay, placeShop, removeDish, removeShop, rollDie, shielded, shopsOf } from './table'

const L = (a) => (Array.isArray(a) ? a : [])
const rival = (st, by, t) => typeof t === 'string' && t !== by && st.order.includes(t)
const names = (k) => [SHOPS[k].zh, SHOPS[k].en]

const visit = (group) => ({
  check: ({ args }) => {
    const p = L(args.picks)
    return p.length === 2 && p[0] !== p[1] && p.every((k) => inGroup(group).includes(k)) ? null : '请挑 2 家店 / Pick 2 shops'
  },
  run: ({ st, by, args }) => {
    st.visits[by].push(...args.picks)
    log(st, `{0} 的客人还会去 ${args.picks.map((k) => SHOPS[k].zh).join('、')}`, `{0}’s guest will also visit ${args.picks.map((k) => SHOPS[k].en).join(', ')}`, { who: by })
  },
})

export function richest(st) {
  const top = Math.max(...st.order.map((p) => st.money[p]))
  return top > 0 ? st.order.filter((p) => st.money[p] === top) : []
}

export const EFFECTS = {
  1: { run: ({ st, by }) => { st.shield[by] = true; log(st, '{0} 本轮有门神护佑', '{0} is warded this round', { who: by }) } },
  2: {
    run: ({ st, by }) => {
      const n = rollDie(st, by), won = gain(st, by, n % 2 ? 5 : 10)
      log(st, `{0} 掷出 ${n}，得 ${won} 两`, `{0} rolls ${n} and takes ${won}`, { who: by })
    },
  },
  3: {
    check: ({ args }) => (args.src === 'kitchen' || args.src === 'hall' ? null : '请选后厨或雅阁 / Choose kitchen or hall'),
    run: ({ st, by, args }) => { st.extra[by] = args.src; log(st, `{0} 加菜：从${args.src === 'hall' ? '雅阁' : '后厨'}多上 2 道`, `{0} adds 2 dishes from the ${args.src === 'hall' ? 'hall' : 'kitchen'}`, { who: by }) },
  },
  4: visit('washe'),
  5: visit('youyi'),
  6: visit('yawu'),
  7: {
    check: ({ st, by }) => (st.order.indexOf(by) > 0 ? null : '你已经排第一 / You are already first'),
    run: ({ st, by }) => {
      const i = st.order.indexOf(by), ahead = st.order[i - 1]
      st.order[i - 1] = by
      st.order[i] = ahead
      log(st, '{0} 和 {1} 换了顺位', '{0} swaps turn order with {1}', { who: by, to: ahead, tip: ['从下一个阶段起按新顺位，已付的竞价不退不补', 'The new order applies from the next phase; bids stay paid'] })
    },
  },
  8: {
    check: ({ st, by, args }) => {
      const need = args.opt === '333' ? [3, 3, 3] : args.opt === '32' ? [3, 2] : null
      return need && hasDishes(st, by, need) ? null : '菜不够换 / Not enough dishes to trade'
    },
    run: ({ st, by, args }) => {
      for (const t of args.opt === '333' ? [3, 3, 3] : [3, 2]) removeDish(st, by, t)
      st.used[by].push(1)
      log(st, '{0} 换到一道一品菜', '{0} gains a Grade 1 dish', { who: by })
    },
  },
  9: {
    check: ({ st, by, args }) => {
      const { target, mine, theirs } = args
      if (!rival(st, by, target)) return '请选一位对手 / Pick a rival'
      if (!shopsOf(st, by).includes(mine) || !shopsOf(st, target).includes(theirs)) return '请选要交换的两间店 / Pick the two shops'
      if (mine === theirs || shopsOf(st, by).includes(theirs) || shopsOf(st, target).includes(mine)) return '换完会有两间同样的店 / Someone would own two alike'
      return null
    },
    targets: ({ args }) => [args.target],
    run: ({ st, by, args }) => {
      const { target, mine, theirs } = args
      if (shielded(st, target)) return log(st, '{1} 有门神护佑，换不成', '{1} is warded: no swap', { who: by, to: target })
      if (!shopsOf(st, by).includes(mine) || !shopsOf(st, target).includes(theirs)) return
      st.lots[by][st.lots[by].indexOf(mine)] = theirs
      st.lots[target][st.lots[target].indexOf(theirs)] = mine
      // a licence does not travel with the deed, a leaking roof does
      drop(st.permit[by], mine)
      drop(st.permit[target], theirs)
      for (const [from, to, k] of [[by, target, mine], [target, by, theirs]]) if (st.broken[from].includes(k)) { drop(st.broken[from], k); st.broken[to].push(k) }
      log(st, `{0} 用${names(mine)[0]}换走 {1} 的${names(theirs)[0]}`, `{0} trades a ${names(mine)[1]} for {1}’s ${names(theirs)[1]}`, { who: by, to: target })
    },
  },
  10: {
    check: ({ st, args }) => (SHOPS[args.shop] && st.order.some((p) => shopsOf(st, p).includes(args.shop)) ? null : '请选一种已建的店 / Pick a shop type that is built'),
    targets: ({ st, by, args }) => others(st, by).filter((p) => shopsOf(st, p).includes(args.shop)),
    run: ({ st, by, args }) => {
      const k = args.shop, hit = st.order.filter((p) => shopsOf(st, p).includes(k) && (p === by || !shielded(st, p)))
      for (const p of hit) { removeShop(st, p, k, true); gain(st, p, SHOPS[k].price) }
      log(st, `拆迁：${hit.length} 间${names(k)[0]}连地基拆掉，各退 ${SHOPS[k].price} 两`, `Demolition: ${hit.length} ${names(k)[1]} torn down with the lot, ${SHOPS[k].price} back each`, { who: by, tip: ['地价不退；用的人自己有这种店也一起拆；有护佑的对手不受影响', 'Land is not refunded; the user’s own goes too; warded rivals keep theirs'] })
    },
  },
  11: {
    check: ({ args }) => (args.mode === 'collect' || args.mode === 'give' ? null : '请二选一 / Choose one'),
    targets: ({ st, by, args }) => (args.mode === 'collect' ? others(st, by) : []),
    run: ({ st, by, args }) => {
      let sum = 0
      for (const p of others(st, by)) {
        if (args.mode === 'give') sum += pay(st, by, 2, p)
        else if (!shielded(st, p)) sum += pay(st, p, 3, by)
      }
      log(st, args.mode === 'give' ? `{0} 分出份子钱共 ${sum} 两` : `{0} 收份子钱共 ${sum} 两`, args.mode === 'give' ? `{0} hands out ${sum}` : `{0} collects ${sum}`, { who: by, tip: ['钱不够的付光为止', 'Nobody pays more than they hold'] })
    },
  },
  12: {
    check: ({ args }) => (args.stock === 'two3' || args.stock === 'one2' ? null : '请二选一 / Choose one'),
    run: ({ st, by, args }) => {
      st.used[by].push(...(args.stock === 'two3' ? [3, 3] : [2]))
      log(st, args.stock === 'two3' ? '{0} 进了 2 道三品菜' : '{0} 进了 1 道二品菜', args.stock === 'two3' ? '{0} stocks two Grade 3 dishes' : '{0} stocks a Grade 2 dish', { who: by })
    },
  },
  13: {
    check: ({ st, by, args }) => {
      const t = L(args.dishes)
      return t.length === 2 && t.every((x) => DISH[x]) && hasDishes(st, by, t) ? null : '请挑 2 道你有的菜 / Pick 2 of your dishes'
    },
    run: ({ st, by, args }) => {
      let sum = 0
      for (const t of args.dishes) if (removeDish(st, by, t)) sum += gain(st, by, DISH[t].price)
      log(st, `{0} 清掉 2 道菜，拿回 ${sum} 两`, `{0} clears 2 dishes for ${sum}`, { who: by })
    },
  },
  14: { run: ({ st, by }) => { st.unlimited[by] = true; log(st, '{0} 本轮买地建店买菜不限次数', '{0} may build and buy without limit this round', { who: by }) } },
  15: {
    run: ({ st, by }) => {
      for (const p of st.order) {
        const pool = missingShops(st, p)
        if (!pool.length) continue
        if (emptyLot(st, p) < 0) { if (st.lots[p].length >= LAND.length) continue; st.lots[p].push(null) }
        const k = pool[Math.floor(Math.random() * pool.length)]
        placeShop(st, p, k)
        log(st, `{0} 天降一间${SHOPS[k].zh}`, `{0} receives a ${SHOPS[k].en}`, { who: p })
      }
      log(st, '人人得铺', 'A shop for everyone', { who: by, tip: ['有空地就盖在空地上，没有才免费清一块', 'An empty lot is used first; otherwise one is cleared free'] })
    },
  },
  16: {
    check: ({ st, by, args }) => (rival(st, by, args.target) && st.hand[args.target].length ? null : '请选一位手上有牌的对手 / Pick a rival holding cards'),
    targets: ({ args }) => [args.target],
    run: ({ st, by, args }) => {
      const t = args.target
      if (shielded(st, t)) return log(st, '{1} 有门神护佑，偷不到', '{1} is warded: nothing taken', { who: by, to: t })
      if (!st.hand[t].length) return log(st, '{1} 手上没牌了', '{1} has no cards left', { who: by, to: t })
      const [card] = st.hand[t].splice(Math.floor(Math.random() * st.hand[t].length), 1)
      st.hand[by].push(card)
      log(st, '{0} 从 {1} 手里抽走 1 张牌', '{0} takes a card from {1}', { who: by, to: t })
    },
  },
  17: {
    check: ({ st, by, args, hand }) => {
      if (!rival(st, by, args.target) || !st.hand[args.target].length) return '请选一位手上有牌的对手 / Pick a rival holding cards'
      return hand.includes(args.mine) ? null : '你要有另一张牌拿来斗 / You need another card to duel with'
    },
    targets: ({ args }) => [args.target],
    run: ({ st, by, args }) => {
      const t = args.target
      if (shielded(st, t)) return log(st, '{1} 有门神护佑，不应战', '{1} is warded: no duel', { who: by, to: t })
      if (!st.hand[t].length || !st.hand[by].includes(args.mine)) return log(st, '有一方没牌可出，作罢', 'Nothing to duel with', { who: by, to: t })
      st.asking = { type: 'duel', by, target: t, mine: args.mine, need: [t], got: {} }
      log(st, '{0} 向 {1} 斗宝', '{0} challenges {1}', { who: by, to: t })
    },
  },
  18: { run: ({ st, by }) => { st.free[by] = true; log(st, '{0} 本轮挑客人不用插队费', '{0} picks any guest for free this round', { who: by }) } },
  19: { check: () => '驳回只能在别人出牌时打 / A veto answers somebody else’s card', run: () => {} },
  20: {
    check: ({ args }) => {
      const m = L(args.markets)
      return m.length === 2 && m[0] !== m[1] && m.every((x) => ['guests', 'shops', 'cards'].includes(x)) ? null : '请挑 2 样 / Pick 2'
    },
    run: ({ st, by, args }) => {
      if (args.markets.includes('guests')) { st.guestDeck = shuffle([...st.guestDeck, ...st.queue]); st.queue = st.guestDeck.splice(0, st.order.length + 2) }
      if (args.markets.includes('shops')) { st.shopDeck = shuffle([...st.shopDeck, ...st.shopRow]); st.shopRow = st.shopDeck.splice(0, st.shopRow.length) }
      if (args.markets.includes('cards')) { st.cardDeck = shuffle([...st.cardDeck, ...st.cardRow]); st.cardRow = st.cardDeck.splice(0, st.cardRow.length) }
      const zh = { guests: '客人', shops: '店铺', cards: '商业牌' }, en = { guests: 'guests', shops: 'shops', cards: 'cards' }
      log(st, `{0} 重洗了${args.markets.map((m) => zh[m]).join('和')}`, `{0} reshuffles ${args.markets.map((m) => en[m]).join(' and ')}`, { who: by })
    },
  },
  21: {
    targets: ({ st, by }) => richest(st).filter((p) => p !== by),
    run: ({ st, by }) => {
      for (const p of richest(st)) {
        if (p !== by && shielded(st, p)) { log(st, '{0} 有门神护佑，免查', '{0} is warded from the audit', { who: p }); continue }
        const n = pay(st, p, Math.ceil(st.money[p] / 10))
        log(st, `查税：{0} 扣 ${n} 两`, `Audit: {0} loses ${n}`, { who: p, tip: ['扣一成进位；钱最多的并列时全部扣', 'A tenth rounded up; every player tied for most pays'] })
      }
    },
  },
  22: { run: ({ st, by }) => { st.lamp[by] = 3; log(st, '{0} 点了天灯：往后 3 轮可抢第一', '{0} lights a lantern: may jump to first for 3 rounds', { who: by }) } },
  23: {
    targets: ({ st, by }) => others(st, by),
    run: ({ st, by }) => {
      const hit = st.order.filter((p) => p === by || !shielded(st, p))
      for (const p of hit) { const n = pay(st, p, 5); log(st, `水患：{0} 交 ${n} 两`, `Flood: {0} pays ${n}`, { who: p }) }
      const need = hit.filter((p) => shopsOf(st, p).length || st.hand[p].length)
      if (need.length) st.asking = { type: 'flood', by, need, got: {} }
    },
  },
}

export const checkCard = (st, by, id, args, hand) => {
  const e = EFFECTS[id]
  if (!e || !CARD[id]) return '没有这张牌 / No such card'
  return e.check?.({ st, by, args: args || {}, hand }) || null
}
export const targetsOf = (st, play) => EFFECTS[play.id].targets?.({ st, by: play.by, args: play.args }) || []
export const resolveCardEffect = (id, ctx) => EFFECTS[id].run({ ...ctx, args: ctx.args || {} })

// what each asked player may hand in, and the pick used when they run out of time
export function cheapestChoice(st, p) {
  const a = st.asking
  const card = [...st.hand[p]].sort((x, y) => x - y)[0] ?? null
  if (a.type === 'duel') return { card }
  const shop = [...shopsOf(st, p)].sort((x, y) => SHOPS[x].price - SHOPS[y].price || SHOP_KEYS.indexOf(x) - SHOP_KEYS.indexOf(y))[0] ?? null
  return { card, shop }
}
export function choiceError(st, p, m) {
  const a = st.asking
  if (st.hand[p].length && !st.hand[p].includes(m.card)) return '请选一张牌 / Pick a card'
  if (a.type === 'flood' && shopsOf(st, p).length && !shopsOf(st, p).includes(m.shop)) return '请选一间店 / Pick a shop'
  return null
}
// everybody has chosen: finish the card that was waiting
export function finishAsking(st) {
  const a = st.asking
  st.asking = null
  const lose = (p, id) => { const i = st.hand[p].indexOf(id); if (i >= 0) st.cardDiscard.push(...st.hand[p].splice(i, 1)) }
  if (a.type === 'flood') {
    for (const p of a.need) {
      const { card, shop } = a.got[p]
      if (shop && removeShop(st, p, shop, false)) log(st, `水患冲毁了 {0} 的${SHOPS[shop].zh}（地基还在）`, `The flood takes {0}’s ${SHOPS[shop].en} (the lot stays)`, { who: p })
      if (card != null) lose(p, card)
    }
    return
  }
  const { by, target, mine } = a, theirs = a.got[target].card
  if (theirs == null || !st.hand[target].includes(theirs) || !st.hand[by].includes(mine)) return log(st, '有一方没牌可出，作罢', 'Nothing to duel with', { who: by, to: target })
  const n = rollDie(st, by), lowWins = n % 2 === 1
  const winner = mine === theirs ? null : (mine < theirs) === lowWins ? by : target
  const tip = [`骰子 ${n}：${lowWins ? '单数，编号小的赢' : '双数，编号大的赢'}；编号一样算平手`, `Die ${n}: ${lowWins ? 'odd, the smaller number wins' : 'even, the larger number wins'}; equal numbers tie`]
  if (!winner) return log(st, `斗宝平手（都是 ${mine} 号）`, `Duel tied (both card ${mine})`, { who: by, to: target, tip })
  const loser = winner === by ? target : by, card = winner === by ? theirs : mine
  st.hand[winner].push(...st.hand[loser].splice(st.hand[loser].indexOf(card), 1))
  log(st, `斗宝 ${mine} 号对 ${theirs} 号，{0} 赢走一张`, `Duel: ${mine} against ${theirs}, {0} wins the card`, { who: winner, to: loser, tip })
}
