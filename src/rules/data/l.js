import { AREAS, BUILDS, BUSY, CARDS, COPIES, CREDIT, DRAGON, DRAGON_CAP, DRAGON_UP, EVENTS, FEAST, FINE, HAND_MAX, HEAT, INN_COST, MAX_STAFF, NIGHTS, ORDER, PRICE_MAX, PRICE_MIN, RAID_REP, RUMOR_COST, SCORE, SLOTS, STAFF, START_CASH, STORE, STORE_COUNTER, STORE_LEVEL, TIERS, TIGHT_CHANCE, TRUTH, UPKEEP, VIP } from '../../mini/inn/data'
import { T } from '../../mini/inn/engine'

const sec = (ms) => Math.round(ms / 1000)
const areaRow = ([k, a]) => [a.zh, a.en,
  `${k === 'rooms' ? '买客栈自带' : `建造 ${a.build} 银`}${a.up.length ? `，升级 ${a.up.join('、')} 银` : '，不能升级'}。每晚接待 ${a.cap.join('/')}${a.unit[0]}，平价/市价/高价 ${a.price.join('/')} 银。顾客：${a.guest[0]}。${a.goods ? '每笔用 1 份货。' : '不用货。'}`,
  `${k === 'rooms' ? 'Comes with the inn' : `Costs ${a.build}`}${a.up.length ? `, raises ${a.up.join(', ')}` : ', no raises'}. Takes ${a.cap.join('/')} a night at ${a.price.join('/')}. Customers: ${a.guest[1]}. ${a.goods ? 'Each sale uses 1 of goods.' : 'Uses no goods.'}`]
const staffRow = ([, s]) => [`${s.zh}${s.special ? '★' : ''}`, `${s.en}${s.special ? ' ★' : ''}`, `招聘 ${s.cost} 银，工钱每晚 ${s.wage} 银。${s.zhText}`, `Hire ${s.cost}, ${s.wage} a night. ${s.enText}`]
const [, market, dear] = TIERS

export default {
  inn: {
    win: [
      [`江湖客栈打满 ${NIGHTS} 晚。总分 = 现银 + 客栈 ${SCORE.inn} + 建造和升级花费的 ${SCORE.build * 100}% + 存货 + 在职员工招聘价的 ${SCORE.staff * 100}% + 声望 × ${SCORE.rep} + 成就分 − 欠账 × ${SCORE.debt}。总分最高者胜。`, `Jianghu lasts ${NIGHTS} nights. Total = silver + ${SCORE.inn} for the inn + ${SCORE.build * 100}% of building costs + goods + ${SCORE.staff * 100}% of your workers’ hiring prices + fame × ${SCORE.rep} + awards − debt × ${SCORE.debt}. Highest wins.`],
      [`四个成就各 ${SCORE.ach} 分，并列均分：营业额合计最高、声望最高、区域等级合计最高、营业额÷工钱最高。`, `Four awards of ${SCORE.ach} each, shared on a tie: most takings, most fame, most area levels, most takings per wage paid.`],
      ['总分相同：声望多的胜，再比现银。', 'Tied on total: most fame, then most silver.'],
      [`龙门客栈：没有固定晚数。开市时现银满 ${DRAGON.goal} 银且没欠账的人可以喊「收山」，这一晚打完就计分；喊的人不是第一也不另外罚。没人喊就打满 ${DRAGON.max} 晚。`, `Dragon Gate: when a night opens, anyone with ${DRAGON.goal} silver and no debt may call it; the game is scored after that night, with no extra penalty if the caller is not first. Otherwise it ends after ${DRAGON.max} nights.`],
    ],
    items: [
      ['区域', 'Areas'], ...Object.entries(AREAS).map(areaRow),
      ['价位', 'Price level'],
      ['平价', TIERS[0].en, '开局就是这一档。全店各区域都按这一档收钱。', 'Where every inn starts. The whole inn charges one level.'],
      [market.zh, market.en, `自建 ${market.types} 种区域、累计升级 ${market.ups} 次、声望 ${market.rep} 以上，自动升到市价。`, `${market.types} built areas, ${market.ups} raises and fame ${market.rep}: the inn charges it by itself.`],
      [dear.zh, dear.en, `自建 ${dear.types} 种区域、累计升级 ${dear.ups} 次、声望 ${dear.rep} 以上。条件不够了会降回去。`, `${dear.types} built areas, ${dear.ups} raises and fame ${dear.rep}. It drops again if you fall short.`],
      ['员工', 'Workers'], ...Object.entries(STAFF).map(staffRow),
      ['手牌', 'Cards'], ...Object.values(CARDS).map((c) => [c.zh, c.en, c.zhText, c.enText]),
      ['事件', 'Events'], ...Object.values(EVENTS).map((e) => [e.zh, e.en, e.zhText, e.enText]),
      ['龙门版', 'Dragon Gate'],
      ['五级区域', 'Five levels', Object.keys(AREAS).map((k) => `${AREAS[k].zh}升级 ${DRAGON_UP[k].join('/')}，接待 ${DRAGON_CAP[k].join('/')}`).join('；') + '。', Object.keys(AREAS).map((k) => `${AREAS[k].en} raises ${DRAGON_UP[k].join('/')}, takes ${DRAGON_CAP[k].join('/')}`).join('; ') + '.'],
      ['收山', 'Calling it', `现银 ${DRAGON.goal} 银且没欠账，在开市时喊。`, `With ${DRAGON.goal} silver and no debt, as the night opens.`],
    ],
    hidden: [
      [`时间：开市 ${sec(T.open)} 秒，准备 ${sec(T.prep)} 秒（第一晚 ${sec(T.first)} 秒），每人一回合 ${sec(T.turn)} 秒（7 人以上 ${sec(T.turnBig)} 秒）。超时就什么都不打。`, `Clocks: ${sec(T.open)} s news, ${sec(T.prep)} s to prepare (${sec(T.first)} s the first night), ${sec(T.turn)} s a turn (${sec(T.turnBig)} s from 7 players). A missed turn plays nothing.`],
      [`每人起步 ${START_CASH} 银，买客栈 ${INN_COST} 银，另有 ${SLOTS} 格空地，每种区域最多一个。经营费每晚每级 ${UPKEEP} 银。每晚只能建造或升级 ${BUILDS} 次（买客栈不算）。`, `Everybody starts with ${START_CASH}; the inn costs ${INN_COST} and has ${SLOTS} lots, one of a kind each. Upkeep is ${UPKEEP} a level a night. ${BUILDS} building job (a new area or a raise) a night; buying the inn does not count.`],
      [`员工最多 ${MAX_STAFF} 人，东家自己算一个人手。人手不够时，按 赌坊、酒窖、厨房、马厩、客房、茶座、柜台 的顺序安排。没人守的区域当晚不接新客，已住下的客人照付。`, `Up to ${MAX_STAFF} workers, plus you. Short of hands, posts fill in this order: dice room, cellar, kitchen, stable, rooms, tea, counter. An unkept area takes nobody new; lodgers already in still pay.`],
      [`回合顺序：第一晚抽签，之后身家少的先行动。轮到前可以预选手牌，轮到时自动打出。`, 'Turn order: by lot the first night, then the poorest goes first. You may queue cards before your turn.'],
      ['顾客总数按人数算，不按开店家数：少人做的生意更好做。吸引力 = 声望 + 区域等级，小二 +2、掌柜 +2、揽客 +4、修路 −3。住客住两晚，按来的那晚房价付两次。', 'Customers are counted per player, not per shop: a trade few others run pays well. Draw = fame + area level, +2 waiter, +2 manager, +4 touting, −3 road works. Lodgers stay two nights at the first night’s price.'],
      [`声望（0–10）：当晚不缺货且接待 ${BUSY} 人次以上 +1；茶座开门 +1，说书先生再 +1；缺货 −1；赌坊被查 −${RAID_REP}。声望 ${VIP.rep} 以上的客栈可能来贵客（+${VIP.pay} 银）。`, `Fame (0–10): +1 for ${BUSY} served with no shortage; +1 for open tea seats, +1 more with a storyteller; −1 for running out; −${RAID_REP} for a raid. From fame ${VIP.rep} an honoured guest may call (+${VIP.pay}).`],
      [`货仓 ${STORE} 份，卖货区域每有一级加 ${STORE_LEVEL} 份，有柜台再加 ${STORE_COUNTER} 份。没现银时可向官市赊货，一晚最多 ${CREDIT} 份。向别人买货只收现钱，挂价 ${PRICE_MIN}–${PRICE_MAX} 银；没卖掉的开门时退回。`, `Store ${STORE}, +${STORE_LEVEL} for each level of an area that sells goods, +${STORE_COUNTER} with a counter. Out of silver, take up to ${CREDIT} a night on credit. Player sales are cash only, ${PRICE_MIN}–${PRICE_MAX} each; unsold goods come back when the doors open.`],
      [`手牌每晚抽 2 张，最多 ${HAND_MAX} 张；每种牌数量一样（2–4 人各 ${COPIES} 张，5–7 人各 ${COPIES * 2} 张，8 人以上各 ${COPIES * 3} 张）。订单交单得 ${ORDER.pay} 银；设宴花 ${FEAST.cost} 银得 ${FEAST.pay} 银。下订单后守岗的人被挖走、没人顶上，订单作废。`, `Draw 2 a night, hold ${HAND_MAX}; each card is equally common (${COPIES} of each for 2–4 players, ${COPIES * 2} for 5–7, ${COPIES * 3} from 8). An order pays ${ORDER.pay}; a banquet costs ${FEAST.cost} and pays ${FEAST.pay}. An order whose keeper is poached away falls through.`],
      [`风声：每晚 ${TIGHT_CHANCE * 100}% 是「紧」。系统放一条传言，${TRUTH * 100}% 是真的；玩家可花 ${RUMOR_COST} 银放一条假的或真的。赌坊开一晚风声值 +${HEAT.open}，关一晚 −${HEAT.close}。被查概率 = 风声值 × ${HEAT.step}%，风声紧再 +${HEAT.tight}%。被查：当晚赌坊收入没收，罚 ${FINE} 银，风声值降到 ${HEAT.after}。`, `Police: ${TIGHT_CHANCE * 100}% of nights they are about. One rumour is the game’s (${TRUTH * 100}% true); players may add their own for ${RUMOR_COST}. An open dice room adds ${HEAT.open} heat, a shut one sheds ${HEAT.close}. Chance of a raid = heat × ${HEAT.step}%, +${HEAT.tight}% when they are about. A raid takes the night’s winnings and ${FINE} silver; heat drops to ${HEAT.after}.`],
      ['挖角付招聘价给对方，被挖过的客栈当晚和下一晚不能再被挖。下毒每家每晚最多一次，开门时才揭晓，是谁下的要到游戏结束才公开。没有任何手段能让别人停业。', 'Poaching pays the hiring price to the owner, who is then safe for that night and the next. An inn can be poisoned once a night; it shows when the doors open, and who did it only at the end. Nothing can close a rival down.'],
      ['付不起的钱记欠账，每晚加 10%；有欠账时收入先还账，不能建造、升级、雇人、挖角。', 'What you cannot pay becomes debt, growing 10% a night; takings repay it first and you may not build, raise, hire or poach.'],
    ],
  },
}
