import { COMMERCIAL_CARDS } from '../../mini/bianjing/cards'
import { BUYABLE, CROWDS, CUT_MAX, DECK_MIN, DISH, EVENTS, FINE, GUESTS, HAND_MAX, LAND, MAX_ROUNDS, OPEN_SEATS, PERMIT_COST, REPAIR_COST, REPAIR_EVERY, REPAIR_FROM, SHOPS, START_MONEY, TAX_EVERY, WEATHER, cardSets, goalFor, inGroup, rowFor } from '../../mini/bianjing/data'

const shopRow = (g) => inGroup(g).map((k) => [`${SHOPS[k].icon} ${SHOPS[k].zh}`, SHOPS[k].en, `造价 ${SHOPS[k].price} 两，客人每逛一次给 ${SHOPS[k].rent} 两。`, `Costs ${SHOPS[k].price}; each visit pays ${SHOPS[k].rent}.`])

export default {
  bianjing: {
    win: [
      OPEN_SEATS > 4
        ? [`轮末店铺和银两都达标就赢，整轮打完才判定。2–4 人：${goalFor(4).shops} 间店、${goalFor(4).money} 两；5–7 人：${goalFor(7).shops} 间、${goalFor(7).money} 两；8–10 人：${goalFor(10).shops} 间、${goalFor(10).money} 两。`, `Have enough shops and silver at the end of a round. 2–4 players: ${goalFor(4).shops} shops and ${goalFor(4).money}; 5–7: ${goalFor(7).shops} and ${goalFor(7).money}; 8–10: ${goalFor(10).shops} and ${goalFor(10).money}.`]
        : [`轮末有 ${goalFor(4).shops} 间店、手上又有 ${goalFor(4).money} 两，就赢。整轮打完才判定。`, `Have ${goalFor(4).shops} shops and ${goalFor(4).money} silver at the end of a round. It is checked only when the round is over.`],
      ['同一轮多人达成：银两多的赢，再比店数。', 'If several get there in the same round, most silver wins, then most shops.'],
      [`打满 ${MAX_ROUNDS} 轮还没人达成：先比店数，再比银两。`, `If nobody does in ${MAX_ROUNDS} rounds: most shops, then most silver.`],
    ],
    items: [
      ['一轮六步', 'The six steps of a round'],
      ['① 竞价定顺位', 'Bid for order', '所有人暗中出价再同时公开，价高者排前面，每人都付自己的价；同价按上一轮顺位。', 'All bid in secret; highest goes first, everybody pays their own bid; ties keep last round’s order.'],
      ['② 拿商业牌', 'Take a card', `按顺位从公开的牌里拿 1 张，也可以不拿。手牌最多 ${HAND_MAX} 张，满了要先丢一张。`, `In order, take one face-up card or skip. At most ${HAND_MAX} in hand; drop one first when full.`],
      ['③ 打商业牌', 'Play cards', '按顺位打牌，张数不限。每张牌打出时，别人可以用「一纸驳回」取消它。', 'In order, play any number. Each can be cancelled by a Veto.'],
      ['④ 买地·建店·买菜', 'Buy', '按顺位，每样每轮最多一次：买一块地、在空地上建一间市场里的店、买一道菜。办牌照和修店不限次数。5 人起大家同时买。', 'In order, once each per round: clear a lot, build an offered shop on an empty lot, buy a dish. Licences and repairs have no limit. From 5 players everybody shops at once.'],
      ['⑤ 备菜', 'Prep', `同时进行：花 1 两撤掉一道菜，每轮最多 ${CUT_MAX} 道，菜单至少留 ${DECK_MIN} 道；还可以发一次传单招客。`, `All at once: remove a dish for 1, up to ${CUT_MAX} a round, keeping ${DECK_MIN}; you may also hand out bills once.`],
      ['⑥ 招待', 'Serve', '按顺位挑一位客人。队首免费，每往后跳一位付 1 两。然后按客人点的道数从菜单翻菜，菜价就是收入；客人喜欢的三家店里你有几家就再收几份。', 'In order, pick a guest. The front one is free, each place further costs 1. Draw as many dishes as they order and take their value, plus a payment for each of their three favourite shops that you own.'],
      ['开局', 'Set-up'],
      ['起始银两', 'Starting silver', `按开局顺位依次 ${START_MONEY.slice(0, OPEN_SEATS).join('、')} 两。`, `${START_MONEY.slice(0, OPEN_SEATS).join(', ')} by opening order.`],
      ['地价', 'Land', `第 1 到第 ${LAND.length} 块地依次 ${LAND.join('、')} 两。`, `Lots 1 to ${LAND.length} cost ${LAND.join(', ')}.`],
      ['起始菜单', 'Opening menu', '6 道四品菜、3 道三品菜。菜翻完了，上过的菜洗回去再用。', 'Six Grade 4 and three Grade 3 dishes. Served dishes are reshuffled when the menu runs out.'],
      ...(OPEN_SEATS > 4 ? [['人数多时', `市场上的店 2–4 人 ${rowFor(4)} 间、5 人起 ${rowFor(5)} 间；客人是人数加 2 位；商业牌 5–8 人用 ${cardSets(5)} 副、9–10 人用 ${cardSets(10)} 副；每人考虑时间缩短。`, 'Big tables', `${rowFor(4)} shops on offer for 2–4 players, ${rowFor(5)} from 5; players + 2 guests; ${cardSets(5)} card sets for 5–8 players, ${cardSets(10)} for 9–10; shorter turn timers.`]] : []),
      ['菜品', 'Dishes'],
      ...[4, ...BUYABLE].map((d) => [`${DISH[d].icon} ${DISH[d].zh}`, DISH[d].en, `上桌一次赚 ${DISH[d].value} 两；${d === 4 ? '开局自带，不能买。' : `买价 ${DISH[d].price} 两。`}`, `Earns ${DISH[d].value}; ${d === 4 ? 'starting dish, not for sale.' : `costs ${DISH[d].price}.`}`]),
      ['瓦舍 4 家', 'Stage district'], ...shopRow('washe'),
      ['游艺 4 家', 'Games district'], ...shopRow('youyi'),
      ['雅物 4 家', 'Fine goods district'], ...shopRow('yawu'),
      ['客人', 'Guests'],
      ...Object.values(GUESTS).map((g) => [`${g.icon} ${g.zh}`, g.en, `点 ${g.eats} 道菜，另有随机的三家偏好店。`, `Orders ${g.eats} dishes and likes three random shops.`]),
      ['天气', 'Weather'],
      ...Object.values(WEATHER).map((w) => [`${w.icon} ${w.zh}`, w.en, `${w.zhText}。`, `${w.enText}.`]),
      ['经营', 'Running the business'],
      ['📣 发传单', 'Handbills', `备菜时付钱招来一位客人，只招待你、不用插队，每轮一次。${Object.values(CROWDS).map((c) => `${c.zh} ${c.cost} 两（${c.kinds.map((k) => GUESTS[k].zh).join('、')}）`).join('；')}。有店时，客人喜欢的店里有一家是你的。`, `While prepping, pay for one guest who is yours alone, no queue, once a round. ${Object.values(CROWDS).map((c) => `${c.en} ${c.cost} (${c.kinds.map((k) => GUESTS[k].en).join(', ')})`).join('; ')}. If you have shops, one of the guest’s favourites is yours.`],
      ['🧾 商税', 'Merchant tax', `第 ${TAX_EVERY}、${TAX_EVERY * 2}、${TAX_EVERY * 3}… 轮结束时，每 2 间店交 1 两。`, `At the end of every ${TAX_EVERY}th round, 1 silver per 2 shops.`],
      ['🔨 维修', 'Repairs', `每 ${REPAIR_EVERY} 轮开始时，有 ${REPAIR_FROM} 间店以上的街会有一间屋漏。修好前逛它不给钱；修理费 ${REPAIR_COST} 两，在购买阶段付。`, `Every ${REPAIR_EVERY} rounds, each street of ${REPAIR_FROM}+ shops has one spring a leak. It earns nothing until repaired for ${REPAIR_COST} while buying.`],
      ['🪪 营业牌照与官差', 'Licences and officials', `每间店的牌照 ${PERMIT_COST} 两，购买阶段办。官差大约三轮来一次，事先不知道；来时无牌的店每间罚 ${FINE} 两，并当场补牌。`, `A licence costs ${PERMIT_COST} a shop, bought while buying. Officials call about one round in three, unannounced: ${FINE} for each unlicensed shop, which is then licensed.`],
      ['每轮事件', 'Round events'],
      ...Object.values(EVENTS).map((e) => [`${e.icon} ${e.zh}`, e.en, `${e.zhText}。${e.bad ? '（坏事件，门神护佑可免）' : ''}`, `${e.enText}.${e.bad ? ' (bad: a ward stops it)' : ''}`]),
      [`商业牌（${COMMERCIAL_CARDS.length} 种）`, `Commercial cards (${COMMERCIAL_CARDS.length} kinds)`],
      ...COMMERCIAL_CARDS.map((c) => [`#${c.id} ${c.icon} ${c.zh}`, `#${c.id} ${c.en}`, c.zhText, c.enText]),
    ],
    hidden: [
      ['判例：驳回本身也能被驳回，原来的牌就照常生效。驳回只挡一张牌，挡下的牌作废。', 'Ruling: a veto can be vetoed, and then the first card happens. A vetoed card is spent.'],
      ['判例：门神护佑只保自己，牌对别人照样生效；被点名时可以当场打出。', 'Ruling: a ward protects only its owner, and may be played the moment you are targeted.'],
      ['判例：没牌照的店照常营业收钱，只是被查时要罚。门神护佑的人当轮官差不查，但天气挡不住。', 'Ruling: an unlicensed shop still earns; it is only fined when checked. A warded player is passed over by the officials, but not by the weather.'],
      ['判例：换契文书换店时，牌照不跟着走（要重新办），屋漏跟着店走。', 'Ruling: a swapped shop loses its licence and keeps its leak.'],
      ['判例：传单客人当轮没招待就走了；大雪时他也少点一道菜。', 'Ruling: a handbill guest not served that round leaves; snow cuts their order too.'],
      ['判例：市舶查税扣一成（进位），钱最多的并列时全部扣，也会扣到出牌的人。', 'Ruling: the audit takes a tenth rounded up from everyone tied for most, the player included.'],
      ['判例：斗宝比的是牌的编号；骰子单数小的赢、双数大的赢；编号一样是平手。', 'Ruling: a duel compares card numbers; odd die favours the smaller, even the larger; equal numbers tie.'],
      ['判例：拆迁官文连地基一起拆，地价不退；自己有这种店也一起拆。水患只毁店，地基还在。', 'Ruling: demolition takes the lot too and does not refund land, your own shop included. A flood takes the shop but leaves the lot.'],
      ['判例：买通牙人换的顺位从下一个阶段起生效，已付的竞价不变。', 'Ruling: a swapped order applies from the next step; bids are not repaid.'],
      ['每副商业牌里大多数每种 2 张，一纸驳回 3 张。', 'In each card set most cards exist twice, the Veto three times.'],
      ['超时：竞价当 0、不拿牌、不打牌、不买、招待队首客人；要你选的东西自动挑最便宜的。', 'Out of time: bid 0, take nothing, play nothing, buy nothing, serve the front guest; forced choices pick your cheapest.'],
    ],
  },
}
