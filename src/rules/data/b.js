// Full rules for market, lanterntown, bazaar, monopoly, stock and auction. Shape: see ./README.md.
import * as M from '../../mini/market/engine'
import * as L from '../../mini/lanterntown/engine'
import * as B from '../../mini/bazaar/engine'
import * as P from '../../mini/monopoly/engine'
import { KEEP } from '../../mini/money'

const range = (on) => (on.length > 1 ? `${on[0]}–${on[on.length - 1]}` : `${on[0]}`)

// ================= 妖灵夜市 Spirit Night Market =================
const S = M.ALL_SHOPS
const x2 = M.NIGHT_PAY
const marketShop = (k, zh, en) => {
  const s = S[k]
  const stock = s.stock || M.STOCK
  const top = M.stockFor(k, 10)
  return [s.zh, s.en, `点数 ${range(s.on)} · 价 ${s.cost} · 第 ${M.LATE.from} 轮前共 ${stock} 张（10 人时 ${top} 张）。${zh}`, `Numbers ${range(s.on)} · cost ${s.cost} · ${stock} copies before round ${M.LATE.from} (${top} with 10 players). ${en}`]
}
const night = M.NIGHT_MARKS
const nightCost = (k) => [`长夜版 ${night[k].cost.long} · 深夜场 ${night[k].cost.super}`, `Long Night ${night[k].cost.long} · Late Night ${night[k].cost.super}`]
const nightMark = (k, zh, en) => [`${night[k].zh}（长夜版/深夜场）`, `${night[k].en} (long modes)`, `${nightCost(k)[0]}。${zh}`, `${nightCost(k)[1]}. ${en}`]
const mark = (k, zh, en) => [`${M.MARKS[k].zh}（标准版）`, `${M.MARKS[k].en} (Normal)`, `价 ${M.MARKS[k].cost}。${zh}`, `Cost ${M.MARKS[k].cost}. ${en}`]
const event = (k, zh, en) => [`${M.EVENTS[k].icon} ${M.EVENTS[k].zh}`, `${M.EVENTS[k].icon} ${M.EVENTS[k].en}`, zh, en]

const market = {
  win: [
    ['标准版：建成 4 座地标（石桥、灵门、茶楼、钟楼）即达成胜利条件。', 'Normal: the goal is to own all 4 landmarks (Bridge, Spirit Gate, Tea House, Bell Tower).'],
    [`长夜版和深夜场：点亮天灯台即达成胜利条件。要先建好另外 6 座地标里的任意 5 座。长夜版一次付 ${night.lantern.cost.long}。深夜场分 ${M.BEACONS} 次付，每次 ${night.lantern.cost.super}，每次占掉你这回合的购买。`, `Long Night and Late Night: the goal is to light the Sky Lantern. You first need any 5 of the other 6 landmarks. Long Night: pay ${night.lantern.cost.long} once. Late Night: ${M.BEACONS} payments of ${night.lantern.cost.super}, and each one is your purchase for that turn.`],
    ['有人达成后不会马上结束：本轮排在后面的人照常走完，大家回合数一样多。几个人都达成时比：地标座数 → 地标总价 → 手上铜钱 → 座位靠前。标准版里，领先者的地标在本轮结束前被抢走就不算达成。', 'Reaching it does not end the game at once: the players after you still take their turn, so everyone has had as many. If several get there, compare number of landmarks, then total price, coins, earlier seat. In Normal, a landmark taken back before the round ends no longer counts.'],
    [`没人完成时有回合上限：全场总回合数到“人数 × ${M.CAP}”（长夜版 × ${M.MODES.long.cap}，深夜场 × ${M.MODES.super.cap}）就结束。`, `There is a cap: the game stops after players × ${M.CAP} turns in all (Long Night × ${M.MODES.long.cap}, Late Night × ${M.MODES.super.cap}).`],
    ['到上限时依次比：地标座数 → 地标总价（深夜场已付的天灯款也算） → 手上铜钱 → 仍相同则座位靠前的人赢。店铺不算。', 'At the cap, compare: number of landmarks, then their total price (Late Night lantern payments count), then coins, then the earlier seat. Shops do not count.'],
  ],
  items: [
    ['设置', 'Settings'],
    ['玩法：标准（约 20 分钟）', 'Mode: Normal (about 20 min)', '4 座地标，10 种店，没有夜象。', '4 landmarks, 10 shops, no night events.'],
    ['玩法：长夜版（约 45 分钟）', 'Mode: Long Night (about 45 min)', `地标更贵。多 4 种店、码头、钱庄和天灯台。每轮有夜象。蓝铺和绿铺收入 ×${x2}。`, `Dearer landmarks. 4 more shops, plus Harbour, Bank and Sky Lantern. A night event each round. Blue and green shops pay ×${x2}.`],
    ['玩法：深夜场（60 分钟以上）', 'Mode: Late Night (60+ min)', `和长夜版一样，但价格不同，天灯分 ${M.BEACONS} 次点，夜巡限额更高。`, `Like Long Night, with different prices, a lantern paid in ${M.BEACONS} parts and a higher watch limit.`],
    ['起始铜钱 3（普通）或 8（快速）', 'Starting coins: 3 (Normal) or 8 (Quick)', '每人开局拿这么多铜钱，外加免费的 1 张麦田和 1 张包子铺。', 'Each player starts with this many coins, plus 1 free Wheat Field and 1 free Bakery.'],
    [`${M.BIG}–10 人大桌`, `Big tables (${M.BIG}–10 players)`, `店铺按人数加量（原数量 × 人数 ÷ 5，进位）。地标打八折（本页写的是原价，手机和大屏显示折后价）。抢铺最多挑 ${M.TAKES} 家。时间更短。2–5 人不变。`, `Shop copies grow with the table (usual number × players ÷ 5, rounded up). Landmarks cost ${M.BIG_MARKS * 100}% (this page lists the usual prices; your phone and the TV show the real ones). A 15–16 takes from at most ${M.TAKES} rivals. Clocks are shorter. Nothing changes for 2–5.`],

    ['按钮', 'Buttons'],
    ['掷 1 颗', 'Roll 1 die', '掷 1 颗骰子。人人可用。', 'Roll one die. Always available.'],
    ['掷 2 颗', 'Roll 2 dice', '建了石桥才有。店铺看总数；只有长夜版和深夜场在自己回合时，你的店另外也看两颗的单颗点数。', 'Only with the Bridge. Shops answer to the total; only in long modes, on your own turn, do your shops also answer to each die.'],
    ['掷 3 颗', 'Roll 3 dice', `第 ${M.LATE.from} 轮起人人可用，不需要石桥。店铺只看 3 颗的总数，不看单颗点数。想要 1–6 就掷 1 颗。`, `From round ${M.LATE.from} everyone has it; no Bridge needed. Shops answer to the total of all three only, never to a single die. For 1–6, roll one die.`],
    ['就要这个点数 / 重掷', 'Keep this roll / Re-roll', '建了钟楼才有。重掷时可以重新选掷几颗。每回合 1 次。', 'Only with the Bell Tower. When re-rolling you pick the number of dice again. Once a turn.'],
    ['抢铺卡 / 抢地标卡', 'Take-a-shop / landmark cards', '掷出 15 以上时出现。抢铺要向每位对手各点 1 张店（6 人以上先选对手，最多 4 家）；抢地标点 1 座。', 'Appear on 15+. For shops, tap one card from each rival (at 6+ players pick the rival first, 4 rivals at most); for a landmark, tap one.'],
    ['买下', 'Buy', '先点一张店铺或地标卡，再按买下。每回合最多买 1 样。', 'Tap a shop or landmark card, then Buy. One purchase a turn at most.'],
    ['不买', 'Skip', '留着铜钱，回合结束。', 'Keep your coins and end the turn.'],
    ['📖 规则', '📖 Rules', '在手机顶部打开这份说明。', 'Opens these rules, at the top of the phone.'],
    ['👑 跳过 / 下一步（房主）', '👑 Skip / next (host)', '等于当前步骤时间到。', 'Same as the current step timing out.'],
    ['📒 收支记录', '📒 Coin history', `手机显示自己最近 ${M.HISTORY_ROUNDS} 轮的收支和原因。大屏显示所有人的。`, `Your phone lists your own coins in and out, with reasons, for the last ${M.HISTORY_ROUNDS} rounds. The TV lists everyone's.`],

    ['店铺颜色', 'Shop colours'],
    ['蓝铺', 'Blue shops', `任何人掷到，你都从银行收钱。长夜版和深夜场 ×${x2}。`, `Pay you from the bank on anyone's roll. ×${x2} in long modes.`],
    ['绿铺', 'Green shops', `只有你自己掷到才从银行收钱。长夜版和深夜场 ×${x2}。`, `Pay you from the bank only on your own roll. ×${x2} in long modes.`],
    ['红铺', 'Red shops', '别人掷到时，掷骰的人付钱给你。', 'When a rival rolls the number, that roller pays you.'],
    ['紫铺', 'Purple shops', `你自己掷到时，对手付钱给你。大戏场和传讯台第 ${M.LATE.from} 轮前每人限 1 座，之后可买多座，每座都收。税吏亭一直可买多座。`, `On your own roll, rivals pay you. Stadium and TV Station: one each before round ${M.LATE.from}, then as many as you like, each one collecting. Tax Booth: always as many as you like.`],
    ['小吃/商铺', 'Stalls', '只指包子铺、茶摊、酒楼。灵门让它们每张多收 1。雨夜它们一分不收。', 'Only Bakery, Cafe and Restaurant. The Spirit Gate gives each +1; on a rainy night they earn nothing.'],

    ['店铺（所有玩法）', 'Shops (every mode)'],
    marketShop('candy', `蓝铺。每张收 1（长夜版 ${x2}）。乳酪坊和市集会数它。`, `Blue. 1 per copy (${x2} in long modes). Cheese Works and Market count it.`),
    marketShop('bun', `绿铺，小吃。每张收 1（长夜版 ${x2}），有灵门再 +1。`, `Green, a stall. 1 per copy (${x2} in long modes), +1 with the Spirit Gate.`),
    marketShop('tea', '红铺，小吃。掷的人每张付你 1，有灵门付 2。', 'Red, a stall. The roller pays you 1 per copy, 2 with the Spirit Gate.'),
    marketShop('lotus', `蓝铺。每张收 2（长夜版 ${2 * x2}）。市集会数它。`, `Blue. 2 per copy (${2 * x2} in long modes). Market counts it.`),
    marketShop('puppet', `紫铺。每座向每位对手收 2。第 ${M.LATE.from} 轮前每人限 1 座。`, `Purple. Every rival pays you 2 per copy. One each before round ${M.LATE.from}.`),
    marketShop('relay', `紫铺。每座向每位对手收 1。第 ${M.LATE.from} 轮前每人限 1 座。和大戏场同点数，两种都有就都收。`, `Purple. Every rival pays you 1 per copy. One each before round ${M.LATE.from}. Same number as the Stadium; owning both collects both.`),
    marketShop('sugar', `绿铺，室内。每张乳酪坊按你的每张麦田收 3（长夜版 ${3 * x2}）。没有麦田就没收入。雨夜每张乳酪坊多收 1。`, `Green, indoor. Each copy earns 3 for every Wheat Field you own (${3 * x2} in long modes). No wheat, no pay. On a rainy night each copy earns 1 more.`),
    marketShop('jade', `蓝铺。每张收 5（长夜版 ${5 * x2}）。市集会数它。`, `Blue. 5 per copy (${5 * x2} in long modes). Market counts it.`),
    marketShop('hotpot', '红铺，小吃。掷的人每张付你 2，有灵门付 3。', 'Red, a stall. The roller pays you 2 per copy, 3 with the Spirit Gate.'),
    marketShop('bazaar', `绿铺。每张市集按你的麦田、灵木林、灵矿总张数，每张收 2（长夜版 ${2 * x2}）。花圃不算。`, `Green. Each copy earns 2 (${2 * x2} in long modes) for every Wheat Field, Forest and Mine you own. Flower Gardens do not count.`),

    ['店铺（只在长夜版和深夜场）', 'Shops (long modes only)'],
    marketShop('flower', `蓝铺。每张收 ${x2}。`, `Blue. ${x2} per copy.`),
    marketShop('boat', `蓝铺。每张收 ${2 * x2}，有码头收 ${4 * x2}。`, `Blue. ${2 * x2} per copy, ${4 * x2} with the Harbour.`),
    marketShop('pawn', `绿铺，室内。每张按你的地标数收钱：每座地标 ${x2}。没有地标也按 1 座算。雨夜每张多收 1。`, `Green, indoor. Each copy earns ${x2} per landmark you own; with no landmarks it counts as 1. On a rainy night +1 per copy.`),
    marketShop('taxman', `紫铺，可买多座。掷到时，铜钱比你多的对手给你两人差额的一半（舍去小数），每人最多“座数 × ${M.TAX_CAP}”。例：你有 10，对手有 30：1 座收 5，2 座收 10。比你穷或一样多的不付。另外：你被红铺、紫铺、劫富收钱时，每座少付 ${M.TAX_OFF.each}（最多少 ${M.TAX_OFF.most}）；夜巡罚款照付。`, `Purple, several allowed. Each richer rival pays half the gap (rounded down), at most ${M.TAX_CAP} per booth you own. Example: you hold 10, a rival 30: one booth takes 5, two take 10. Poorer or level rivals pay nothing. Also: you pay ${M.TAX_OFF.each} less per booth (at most ${M.TAX_OFF.most}) whenever a red or purple shop or a raid charges you; watch fines are unchanged.`),

    ['地标（标准版）', 'Landmarks (Normal)'],
    mark('station', '可以掷 2 颗骰子（不强制）。店铺只看总数。', 'You may roll 2 dice (your choice). Shops answer to the total only.'),
    mark('arch', '你的包子铺、茶摊、酒楼每张多收 1。', 'Your Bakery, Cafe and Restaurant each earn +1.'),
    mark('stage', '掷 2 颗出对子，做完这回合再走一回合。连出对子就连着走。', 'Doubles on two dice give another turn, again and again.'),
    mark('tower', '每回合可以重掷 1 次。', 'Re-roll once a turn.'),

    ['地标（长夜版和深夜场）', 'Landmarks (long modes)'],
    nightMark('station', '可以掷 2 颗。自己回合掷 2 颗时，你的店看两颗骰子和总数三个数字，每家店最多收一次。', 'You may roll 2. When you do, your shops answer to each die and the total, each shop once at most.'),
    nightMark('arch', '包子铺、茶摊、酒楼每张多收 1。夜巡夜轮流当巡夜人收钱。', 'Bakery, Cafe and Restaurant +1 each. On watch nights owners take turns as the paid watchman.'),
    nightMark('harbor', `渔船收入翻倍。自己掷完一枚铜钱都没进账、也没东西可抢时，补你 ${M.HARBOUR_DRY.long}（深夜场 ${M.HARBOUR_DRY.super}）。`, `Your boats pay double. If your own roll brings no coin and nothing to take, you get ${M.HARBOUR_DRY.long} (Late Night ${M.HARBOUR_DRY.super}).`),
    nightMark('bank', '每轮挡掉一次付款：第一次要付钱的那一掷里最大的一笔。收钱的人如果也有钱庄，就照样收到（由钱庄出）；没有钱庄就收不到。夜巡不罚你。你每个回合开始时 +1 铜钱。', 'Once a round it stops the biggest charge of the first roll that charges you. A collector who also has a Bank is still paid, out of the bank; one without gets nothing. No watch fines. +1 coin as each of your turns starts.'),
    nightMark('stage', '掷 2 颗出对子，再走一回合。', 'Doubles on two dice give another turn.'),
    nightMark('tower', '每回合可以重掷 1 次。', 'Re-roll once a turn.'),
    nightMark('lantern', `要先建好另外 6 座里的任意 5 座。点亮后打完这一轮分胜负。深夜场分 ${M.BEACONS} 次付款，价格是每次的价。`, `Needs any 5 of the other 6. Once lit, the round is played out. Late Night: ${M.BEACONS} payments at that price each.`),

    ['抢铺时间', 'Raid hours'],
    ['抢铺时间', 'Raid hours', `第 ${M.LATE.from} 轮起开启。可以掷 3 颗骰子，出现 13–14 劫富、15–16 向每家抢铺、17–18 抢地标，店铺和紫铺不再限购。`, `Starts in round ${M.LATE.from}: 3 dice, 13–14 raid, 15–16 take a shop, 17–18 take a landmark, and every shop can be bought without limit.`],
    ['13–14 劫富', '13–14: raid', '掷出 13 或 14：拿走最有钱对手一半铜钱（舍去小数）。', 'Roll 13 or 14: take half (rounded down) of the richest rival\'s coins.'],
    ['15–16 抢铺', '15–16: take from everyone', `掷出 15 或 16：向每一位对手各拿 1 张店，拿哪张由你挑。${M.BIG} 人以上最多挑 ${M.TAKES} 家。大戏场和传讯台可以拿到第二座。`, `Roll 15 or 16: take 1 shop copy from every rival, your choice which. With ${M.BIG}+ players, from at most ${M.TAKES} rivals of your choice. A second Stadium or TV Station is allowed.`],
    ['17–18 抢地标', '17–18: take a landmark', '掷出 17 或 18：从任一对手拿走 1 座你还没有的地标。天灯台不能抢。没有地标可抢时，改为向每位对手各拿 1 张店。', 'Roll 17 or 18: take a landmark you do not have from any rival. The Sky Lantern is never taken. With no landmark to take, you take a shop from every rival instead.'],

    ['夜象（长夜版和深夜场，每轮一个）', 'Night events (long modes, one a round)'],
    event('calm', '一切照常。第 1 轮一定是晴夜。', 'Nothing changes. Round 1 is always clear.'),
    event('rain', '包子铺、茶摊、酒楼一分不收。乳酪坊和当铺每张多收 1。', 'Bakery, Cafe and Restaurant earn nothing. Cheese Works and Pawn Shop +1 per copy.'),
    event('fair', '所有蓝铺（麦田、灵木林、灵矿、花圃、渔船）收入翻倍。', 'Every blue shop (Wheat, Forest, Mine, Flower, Boat) pays double.'),
    event('watch', `轮开始时查钱袋：超过限额（长夜版 ${M.WATCH_LIMIT.long}，深夜场 ${M.WATCH_LIMIT.super}）的部分罚一半（进位）。有钱庄的人不罚。`, `As the round starts, half (rounded up) of anything over the limit (Long ${M.WATCH_LIMIT.long}, Late ${M.WATCH_LIMIT.super}) is fined. Bank owners are safe.`),
    event('price', '店铺贵 1。还没人买过的店反而便宜 1（最少 1）。地标价不变。', 'Shops cost 1 more; shops nobody has bought cost 1 less (at least 1). Landmarks do not change.'),
    event('disaster', `第 ${M.DISASTER.from} 轮起才会出现，两次至少隔 ${M.DISASTER.gap} 轮。最近 ${M.HISTORY_ROUNDS} 轮店铺收入最高的人中招：在他超过 ${M.DISASTER.keep} 张的店里挑收入最多的一种，烧到剩 ${M.DISASTER.keep} 张（一次最多 ${M.DISASTER.most} 张），赔店价的一半（舍去小数）。烧掉的店不回货架。`, `Only from round ${M.DISASTER.from}, at least ${M.DISASTER.gap} rounds apart. Whoever's shops earned the most in the last ${M.HISTORY_ROUNDS} rounds is hit: of the shops they own more than ${M.DISASTER.keep} of, the best earner burns down to ${M.DISASTER.keep} (at most ${M.DISASTER.most} at once), with half its price paid back (rounded down). Burned shops do not return to the shelf.`),
    ['巡夜人', 'Watchman', `夜巡夜有人建了灵门时，灵门主人按座位轮流当巡夜人。他不交钱。其他没有钱庄的人都交给他：超额的一半，且至少 ${M.WATCH_MIN.long}（深夜场 ${M.WATCH_MIN.super}），不够就全交。没有灵门时罚款直接消失。`, `On a watch night, Spirit Gate owners take turns as watchman. The watchman pays nothing. Everyone else without a Bank pays them: half the excess, at least ${M.WATCH_MIN.long} (Late ${M.WATCH_MIN.super}), or all they have. With no Gate built, fines simply vanish.`],

    ['接济和补货', 'Help and restocking'],
    ['💰 财神接济', '💰 Comeback gift', `每 ${M.RELIEF.every} 轮一次，送给身家最少的人。标准版第 ${M.RELIEF.from.standard} 轮起，每次 ${M.RELIEF.coins.standard}。长夜版第 ${M.RELIEF.from.long} 轮起，${M.RELIEF.coins.long}，以后每次多 ${M.RELIEF.rise.long}。深夜场第 ${M.RELIEF.from.super} 轮起，${M.RELIEF.coins.super}，以后每次多 ${M.RELIEF.rise.super}。`, `Every ${M.RELIEF.every} rounds the player worth least gets coins. Normal: from round ${M.RELIEF.from.standard}, ${M.RELIEF.coins.standard} each time. Long Night: from round ${M.RELIEF.from.long}, ${M.RELIEF.coins.long}, then ${M.RELIEF.rise.long} more each time. Late Night: from round ${M.RELIEF.from.super}, ${M.RELIEF.coins.super}, then ${M.RELIEF.rise.super} more each time.`],
    ['保底铜钱', 'Broke coin', `自己掷完并结算后一枚铜钱都没有就补钱：第 ${M.ALMS[1][0]} 轮前 ${M.ALMS[2][1]} 枚，第 ${M.ALMS[1][0]} 轮起 ${M.ALMS[1][1]} 枚，第 ${M.ALMS[0][0]} 轮起 ${M.ALMS[0][1]} 枚。`, `If you have no coins after your own roll is settled you get ${M.ALMS[2][1]}, from round ${M.ALMS[1][0]} ${M.ALMS[1][1]}, from round ${M.ALMS[0][0]} ${M.ALMS[0][1]}.`],
    ['补货', 'Restock', `第 ${M.RESTOCK.from} 轮补一次：卖少的店补到“每人 1 张”，但不会补满整架。第 ${M.LATE.from} 轮起不限购，不用再等补货。`, `In round ${M.RESTOCK.from} low shelves are refilled to one per player, never back to a full shelf. From round ${M.LATE.from} there is no limit, so there is nothing to wait for.`],
  ],
  hidden: [
    ['时间：掷骰 15 秒，重掷 10 秒，抢铺 20 秒（全部拿完一共 20 秒），购买 30 秒。什么都买不起时 4 秒后自动换人。', 'Time: roll 15s, re-roll 10s, taking 20s in all, buy 30s. When you can afford nothing the turn passes by itself after 4s.'],
    [`${M.BIG}–10 人的时间：掷骰 ${M.BIG_T.roll / 1000} 秒，重掷 ${M.BIG_T.reroll / 1000} 秒，抢铺 ${M.BIG_T.steal / 1000} 秒，购买 ${M.BIG_T.buy / 1000} 秒，买不起时 ${M.BIG_T.skip / 1000} 秒换人。`, `With ${M.BIG}–10 players: roll ${M.BIG_T.roll / 1000}s, re-roll ${M.BIG_T.reroll / 1000}s, taking ${M.BIG_T.steal / 1000}s, buy ${M.BIG_T.buy / 1000}s, and ${M.BIG_T.skip / 1000}s when you can afford nothing.`],
    ['超时会怎样：只掷 1 颗（有石桥也一样）；重掷时保留原点数；抢铺或抢地标时没选的自动拿最贵的（同价拿最有钱那家的）；购买时算不买。', 'On timeout: 1 die is rolled (even with a Bridge); a roll is kept; any pick still open takes the dearest (ties: from the richest owner); you buy nothing.'],
    ['掉线的人没有特别处理，时间到了就按超时规则走。', 'A disconnected player is not skipped or replaced; the timeout rules play their turn.'],
    ['先手是房间里第一个加入的人，之后按加入顺序。', 'The first player to join the room goes first, then in joining order.'],
    ['抢铺时间掷 3 颗不用石桥，但掷 2 颗仍然要石桥。', 'In raid hours 3 dice need no Bridge, but 2 dice still do.'],
    ['对子只算正好 2 颗骰子。这回合掷出对子后才买下茶楼，也马上多走一回合。', 'Doubles only count on exactly two dice. Buying the Tea House right after rolling doubles gives the extra turn at once.'],
    ['收钱顺序：红铺（从你的上一家往回付）→ 蓝铺和绿铺 → 紫铺 → 13–14 劫富 → 码头补贴 → 保底铜钱。钱不够就付光，不欠债。', 'Payment order: red (starting with the player before you, going backwards), blue and green, purple, the 13–14 raid, harbour pay, the broke coin. You pay what you have; no debts.'],
    ['税吏亭一家一家收。你收到钱后变富，下一家的差额就变小。', 'The Tax Booth collects one rival at a time; as your purse grows, the next gap shrinks.'],
    ['钱庄也能挡劫富，但挡不住抢铺和抢地标。', 'The Bank can stop a raid, but not a shop or landmark being taken.'],
    ['劫富时几个人一样有钱，拿座位上在你之前最近的那个。', 'If rivals tie for richest on a raid, the one nearest before you in turn order is hit.'],
    ['抢铺可以拿走开局送的麦田和包子铺，对手可能一张店都不剩。', 'Free starting shops can be taken too; a rival may end with no shops.'],
    ['被抢走地标的人马上失去它的效果，之后可以花钱重新建。', 'A player who loses a landmark loses its power at once and may buy it again later.'],
    [`第 ${M.LATE.from} 轮前店铺限量（开局送的不占数量），卖完变灰，要等补货。`, `Before round ${M.LATE.from} shelves are limited (free starting shops do not use them), and a sold-out shop greys out until restocked.`],
    ['身家 = 手上铜钱 + 店铺原价 + 地标价（含已付天灯款）。花光铜钱不算穷。最少的几人并列就都发；所有人一样就不发。先罚夜巡款，再发接济。', 'Worth = coins + shops at list price + landmarks (lantern payments too), so spending does not make you poor. All tied for least get the gift; none if everyone is level. Watch fines come first, then the gift.'],
    ['涨价夜里“没人买过”指货架还是满的。补货不补满，所以买过的店不会再便宜。', 'On a price night "never bought" means a full shelf. Restocks never fill it, so a bought shop is never cheaper again.'],
    ['夜象不会连续两轮相同，下一个会提前显示。夜巡罚款只在那一轮开始时扣一次，所以要提前把钱花掉。', 'The same night never comes twice in a row and the next one is shown ahead. The watch fines once, as its round starts, so spend beforehand.'],
    ['对子多走的回合不让轮数增加，但算进回合上限。', 'Extra turns do not advance the round number, but they do count toward the turn cap.'],
  ],
}

// ================= 灯镇 Lantern Town =================
const sec = (ms) => ms / 1000
const G = L.GOOD
const goodsZh = (cost) => Object.entries(cost).map(([g, n]) => `${G[g].zh}×${n}`).join('、')
const goodsEn = (cost) => Object.entries(cost).map(([g, n]) => `${G[g].en}×${n}`).join(', ')
const build = (k, zh, en) => {
  const b = L.BUILDS[k]
  return [b.zh, b.en, `花费 ${goodsZh(b.cost)}。${zh}`, `Cost ${goodsEn(b.cost)}. ${en}`]
}
const good = (g, emoji) => [`${emoji} ${G[g].zh}`, `${emoji} ${G[g].en}`, '货物。来自骰子、换货或三同分红。用来建造和交换。', 'A good. Comes from dice, trades or three-alike sharing. Used to build and to trade.']

const lanterntown = {
  win: [
    [`有人到 ${L.TARGET} 分后，把这一轮走完（大家回合数相同），然后分最高的人赢。不一定是先到的人。`, `Once someone reaches ${L.TARGET} points, the round is finished (equal turns for all), then the highest score wins, not necessarily the first to get there.`],
    [`${L.BIG}–10 人时目标是 ${L.BIG_TARGET} 分，其余规则相同。`, `With ${L.BIG}–10 players the goal is ${L.BIG_TARGET} points; the rest is the same.`],
    [`最多 ${L.ROUND_CAP} 轮。到时直接比分。`, `${L.ROUND_CAP} rounds at most; then scores are compared.`],
    [`得分：石板路 1，民居 2，楼阁 4（含原来的民居），花灯 1，石桥 3，长路奖 ${L.ROAD_BONUS}。货物不算分。`, `Points: Stone Path 1, House 2, Pavilion 4 (the house included), Lantern 1, Stone Bridge 3, long road ${L.ROAD_BONUS}. Goods score nothing.`],
    ['平分时依次比：楼阁 + 石桥的总数多 → 仓库里货多 → 本轮顺序靠后的人赢。', 'Ties: more Pavilions plus Stone Bridges, then more goods, then later in this round’s order.'],
  ],
  items: [
    ['货物和骰子', 'Goods and dice'],
    [`${L.DICE} 颗货物骰子`, `The ${L.DICE} goods dice`, '每颗 6 面：木、砖、米、布、石、金。每面机会相同。', 'Each has 6 equally likely faces: Wood, Brick, Rice, Cloth, Stone, Gold.'],
    good('wood', '🪵'),
    good('brick', '🧱'),
    good('rice', '🌾'),
    good('cloth', '🧵'),
    good('stone', '🪨'),
    ['🪙 金', '🪙 Gold', '万能面。收货时每颗金由你选成木、砖、米、布、石之一。金不会存进仓库。', 'Wild face. When collecting, you turn each gold die into Wood, Brick, Rice, Cloth or Stone. Gold itself is never stored.'],
    ['三同分红', 'Three alike', '最后的骰子里同一种货有 3 颗以上：其他每人各得 1 个这种货。金不算在内。', 'If 3 or more final dice show the same good, every other player also gets 1 of it. Gold dice do not count.'],
    ['仓库', 'Store', `每人最多 ${L.STORE} 个货。超出的部分马上丢掉。`, `You hold ${L.STORE} goods at most. Anything over is thrown away at once.`],

    ['建筑', 'Builds'],
    build('path', `1 分。第一个铺到 ${L.ROAD} 条的人另得 ${L.ROAD_BONUS} 分。`, `1 point. First to ${L.ROAD} paths gets +${L.ROAD_BONUS}.`),
    build('house', '2 分。建之前，石板路要比民居和楼阁的总数多。', '2 points. Before building, your paths must outnumber your houses and pavilions together.'),
    build('pavilion', '把 1 座没升级的民居升级，再加 2 分（共 4 分）。', 'Upgrades one plain house for 2 more points (4 in all).'),
    build('lantern', '1 分。以后每回合多 1 次重掷。每人最多 2 盏。', '1 point. One extra re-roll every later turn. 2 per player at most.'),
    build('bridge', '3 分。全镇总共只有“人数 − 1”座，先到先得。', '3 points. The whole town has only (players − 1) of them, first come first served.'),
    ['长路奖', 'Long road', `第一个铺满 ${L.ROAD} 条石板路的人 +${L.ROAD_BONUS} 分。整局只发一次，别人抢不走。`, `The first to ${L.ROAD} Stone Paths gets +${L.ROAD_BONUS}. Awarded once; nobody can take it away.`],

    ['按钮和换货', 'Buttons and trading'],
    ['掷 5 颗货物骰子', 'Roll the 5 goods dice', '回合开始。', 'Starts your turn.'],
    ['重掷选中的骰子', 'Re-roll the picked dice', '点选任意几颗（至少 1 颗）再掷。基本 1 次，每盏花灯 +1 次。', 'Tap any dice (at least one) and throw them again. 1 re-roll, +1 per Lantern.'],
    ['收下这些', 'Keep', '不再重掷，拿这次的货。有金就接着选金。', 'Stop re-rolling and take these goods. Gold is picked next.'],
    ['选金', 'Pick for gold', '一颗一颗选它变成什么货。', 'Choose a good for each gold die, one at a time.'],
    ['建造按钮', 'Build buttons', '货够就能按。同一回合想建几个都行。', 'Lit when you can pay. Build as many as you like in one turn.'],
    ['喊价换货', 'Offer a trade', `给 1–3 个某货，换 1–3 个另一种货。你要先有那些货。每回合最多 ${L.OFFERS} 次。`, `Give 1–3 of one good for 1–3 of another. You must hold what you give. ${L.OFFERS} offers a turn at most.`],
    ['成交！', 'Deal!', '别人按下就立刻换货。先按的人得。自己要有足够的货。', 'A rival taps it to trade at once. First tap wins. They need the goods.'],
    ['不换', 'No thanks', '拒绝这个请求。所有人都拒绝，请求就撤掉。', 'Turns the offer down. If everyone refuses, it is removed.'],
    ['撤回这个请求', 'Withdraw this offer', '收回喊价。撤回不退次数。', 'Takes your offer back. The offer still counts as used.'],
    ['🧺 村口杂货摊', '🧺 Village stall', `交 ${L.STALL} 个同样的货，换 1 个别的货。自己回合收货后用，次数不限。`, `Hand in ${L.STALL} of one good for 1 of another. After collecting on your turn, as often as you like.`],
    ['结束我的回合', 'End my turn', '轮到下一个人。', 'Passes to the next player.'],
    ['📒 我的收支', '📒 My gains and spends', `最近 ${L.HISTORY_ROUNDS} 轮你的货物进出和原因。`, `Your goods in and out, with reasons, for the last ${L.HISTORY_ROUNDS} rounds.`],
    ['👑 跳过 / 下一步（房主）', '👑 Skip / next (host)', '等于当前步骤时间到。', 'Same as the current step timing out.'],
  ],
  hidden: [
    ['每一轮重新抽出手顺序，这样石桥和长路不会总被同一批人先拿走。屏幕会写下一个是谁。', 'The turn order is drawn afresh every round, so the same people do not always reach the bridges and the long road first. The screen shows who is next.'],
    [`时间：掷骰 ${sec(L.T.roll)} 秒，选骰 ${sec(L.T.dice)} 秒（每次重掷后重新计时），选金 ${sec(L.T.gold)} 秒，建造和换货 ${sec(L.T.build)} 秒。`, `Time: roll ${sec(L.T.roll)}s, dice ${sec(L.T.dice)}s (restarts after each re-roll), gold ${sec(L.T.gold)}s, build and trade ${sec(L.T.build)}s.`],
    [`${L.BIG}–10 人的时间更短：掷骰 ${sec(L.BIG_T.roll)} 秒，选骰 ${sec(L.BIG_T.dice)} 秒，选金 ${sec(L.BIG_T.gold)} 秒，建造和换货 ${sec(L.BIG_T.build)} 秒，喊价后至少留 ${sec(L.BIG_T.answer)} 秒。`, `With ${L.BIG}–10 players the clocks are shorter: roll ${sec(L.BIG_T.roll)}s, dice ${sec(L.BIG_T.dice)}s, gold ${sec(L.BIG_T.gold)}s, build and trade ${sec(L.BIG_T.build)}s, and at least ${sec(L.BIG_T.answer)}s after an offer.`],
    ['超时：自动掷骰；收下现在的骰子；系统替你选金；建造时按石桥、楼阁、民居、花灯、石板路的顺序把建得起的都建了，然后结束回合。系统不会替你换货。', 'On timeout: the dice are rolled or kept, gold is picked for you, and everything affordable is built (Bridge, Pavilion, House, Lantern, Path in that order) before the turn ends. No trades are made for you.'],
    [`每次喊价后，时间至少还剩 ${sec(L.T.answer)} 秒，让大家回应。`, `Posting an offer leaves at least ${sec(L.T.answer)}s on the clock so others can answer.`],
    ['重掷次数一用完，骰子自动收下，不用再确认。', 'When the last re-roll is used, the dice are collected without asking.'],
    ['超量的货在收到的瞬间就丢掉，来不及先用或先换。从最多的一堆丢；一样多时按木、砖、米、布、石。别人分红和换货收到货也一样。', 'Extra goods are thrown away the moment you receive them, before you can spend or swap. From the biggest pile; ties go Wood, Brick, Rice, Cloth, Stone. Shared and traded goods follow the same rule.'],
    ['这回合建的花灯，下回合才多一次重掷。', 'A Lantern built now gives its re-roll from your next turn.'],
    ['石桥没有每人上限，一个人可以把全镇的石桥都建走。', 'There is no per-player limit on bridges; one player may take them all.'],
    [`到了 ${L.TARGET} 分，这回合还能继续建造和换货。`, `After reaching ${L.TARGET} you can still build and trade this turn.`],
    ['新的喊价会替换旧的。如果你花掉了要给的货，请求自动撤掉。说过“不换”的人，手机上就不能再成交这一个。', 'A new offer replaces the old one. If you spend what you offered, the offer is removed. Once you tap No, you cannot accept that offer.'],
    ['掉线的人没有特别处理，时间到了按超时规则走。', 'A disconnected player is handled by the timeout rules.'],
  ],
}

// ================= 流动夜市 Travelling Night Market =================
const kind = {
  all: ['蓝摊：任何人掷到都收', 'Blue: pays on anyone\'s roll'],
  own: ['绿摊：自己掷到才收', 'Green: your own roll only'],
  take: ['红摊：掷的人付你钱', 'Red: the roller pays you'],
  grab: ['紫摊：自己掷到，每位对手付你（每人限 1 座）', 'Purple: on your roll every rival pays you (one each)'],
}
const stallRow = (k) => {
  const s = B.STALLS[k]
  return [s.zh, s.en, `点数 ${range(s.on)} · 价 ${s.cost} · 每座收 ${s.pay} · ${B.COPIES} 张（10 人时 ${B.copiesFor(10)} 张）。${kind[s.type][0]}。`, `Numbers ${range(s.on)} · cost ${s.cost} · pays ${s.pay} each · ${B.COPIES} cards (${B.copiesFor(10)} with 10 players). ${kind[s.type][1]}.`]
}
const landmarkRow = (k) => {
  const l = B.LANDMARKS[k], price = B.TIERS[l.tier].join(' / ')
  return [l.zh, l.en, `价 ${price}（你的第 1 / 2 / 3 座）。${l.zhd}。`, `Cost ${price} (as your 1st / 2nd / 3rd). ${l.end}.`]
}

const bazaar = {
  win: [
    [`有人建成 ${B.WIN} 座地标后，把这一轮走完（每人回合数一样多），然后地标最多者胜；并列就比铜钱 + 摊位原价总和。`, `Once someone has ${B.WIN} landmarks, the round is played out so everyone has had the same turns. Most landmarks wins; ties go to coins plus stall prices.`],
    [`打满 ${B.ROUND_CAP} 轮还没人建成，就比：地标数 → 铜钱 + 摊位原价总和 → 铜钱 → 座位靠后的人赢。`, `After ${B.ROUND_CAP} rounds with no winner: most landmarks, then coins plus stall prices, then coins, then the later seat.`],
  ],
  items: [
    ['开局', 'Start'],
    ['铜钱', 'Coins', `每人开局 ${B.START_COINS} 枚。用来买摊位和地标。`, `Everyone starts with ${B.START_COINS}. They buy stalls and landmarks.`],
    ['开市采购', 'Opening buys', `掷骰子之前轮流买 ${B.SETUP_ROUNDS} 圈。每次买 1 座摊或跳过。这时不能买地标。`, `Before any dice, ${B.SETUP_ROUNDS} rounds of buying in turn: one stall or pass. No landmarks yet.`],
    ['摊位排', 'Stall row', `分小点数（1–6）和大点数（7–12）两排。每排最多 ${B.ROW} 种，同种叠在一起。大家从这里买。`, `Two halves, small numbers (1–6) and big (7–12). Each shows up to ${B.ROW} different stalls; repeats stack. Everyone buys from them.`],
    ['本局地标', 'Landmarks this game', '7 座里随机出 5 座。全场共用。多人可以建同一种，但每人每种只能建 1 次。', '5 of the 7, drawn at random. Several players may build the same one, each only once.'],

    ['按钮', 'Buttons'],
    ['掷 1 颗', 'Roll 1 die', '点数 1–6。', 'Numbers 1–6.'],
    ['掷 2 颗', 'Roll 2 dice', '总和 2–12。对子再走一回合。一开始就能用。', 'Total 2–12. Doubles go again. Available from the start.'],
    ['钟楼：重掷 1 颗 / 2 颗', 'Bell Tower: reroll 1 / 2 dice', '建了钟楼才有。每回合 1 次。', 'Only with the Bell Tower. Once a turn.'],
    ['就要这个点数', 'Keep this roll', '不重掷，开始收钱。', 'No re-roll; pay out.'],
    ['买下 / 建成', 'Buy / Build', '先点一张卡再按。每回合最多 1 样。', 'Tap a card, then press. One a turn at most.'],
    [`这次不买 / 不买，领 ${B.LOTUS_COINS}`, `Buy nothing / Skip, take ${B.LOTUS_COINS}`, '结束购买。有荷花池就领钱。', 'Ends your shopping. With the Lotus Pond you get paid.'],
    ['📒 我的收支', '📒 My coins', `最近 ${B.HISTORY_ROUNDS} 轮你的铜钱进出和原因。`, `Your coins in and out, with reasons, for the last ${B.HISTORY_ROUNDS} rounds.`],
    ['👑 跳过 / 下一步（房主）', '👑 Skip / next (host)', '等于当前步骤时间到。', 'Same as the current step timing out.'],

    ['小点数摊位', 'Small-number stalls'],
    ...B.STALL_KEYS.filter((k) => B.STALLS[k].set === 'low').map(stallRow),
    ['大点数摊位（要掷 2 颗才掷得到）', 'Big-number stalls (need two dice)'],
    ...B.STALL_KEYS.filter((k) => B.STALLS[k].set === 'high').map(stallRow),

    ['地标', 'Landmarks'],
    ...B.LANDMARK_KEYS.map(landmarkRow),

    ['特殊规则', 'Special rules'],
    ['对子', 'Doubles', '两颗同点：这回合做完再走一回合。最多多走 1 次。', 'Both dice alike: one more turn after this one, never more than one extra.'],
    ['空手补贴', 'Consolation coin', `自己掷完一枚铜钱都没进账，领 ${B.PITY} 枚。`, `If your own roll brings you no coins, you get ${B.PITY}.`],
    ['同款叠加', 'Copies', '同种摊有几座，就收几倍。', 'Several of the same stall pay that many times.'],
    ['收钱顺序', 'Payment order', '红摊先（从掷骰人的上一家往回收），再蓝摊和绿摊（银行发），最后紫摊。钱不够就付光。', 'Red first (starting with the player before the roller, backwards), then blue and green from the bank, then purple. You pay what you have.'],
  ],
  hidden: [
    ['开市第一圈的出手顺序抽签决定，第二圈倒过来，第三圈重抽；正式第一轮按第一圈的顺序走，之后每一轮重新抽。屏幕会写下一个是谁。', 'The order of the first opening lap is drawn, the second runs backwards, the third is drawn again; the first real round follows the first draw, and every later round is drawn afresh. The screen shows who is next.'],
    [`时间：开市购买 ${sec(B.T.setup)} 秒，掷骰 ${sec(B.T.roll)} 秒，钟楼重掷 ${sec(B.T.reroll)} 秒，购买 ${sec(B.T.buy)} 秒。`, `Time: opening buy ${sec(B.T.setup)}s, roll ${sec(B.T.roll)}s, re-roll ${sec(B.T.reroll)}s, buy ${sec(B.T.buy)}s.`],
    ['超时：开市时系统用你的钱替你挑一座摊（没有合适的就跳过）；掷骰时自动掷，系统选 1 颗或 2 颗；重掷时保留原点数；购买时算不买（荷花池照样领钱）。', 'On timeout: in the opening a stall is bought for you with your coins (or passed); the game rolls, choosing 1 or 2 dice; a roll is kept; a purchase is skipped (Lotus Pond still pays).'],
    ['一叠摊被买光后，才会从牌堆翻新摊补到 5 种。每排共 6 种，所以总有种类暂时不在排上。', 'New cards appear only when a whole pile is bought out. Each half has 6 kinds but shows 5, so one kind is usually waiting.'],
    ['当所有人都有了同一种紫摊，它从排上和牌堆里永久撤掉。', 'Once every player owns a purple stall, it leaves the row and the deck for good.'],
    ['建了第 3 座地标后，对子也不再多走一回合；等这一轮走完才算胜负。', 'With your third landmark you get no extra turn for doubles; the winner is decided when the round ends.'],
    ['对子多走的回合：不算新的一轮；风筝台再给 1 枚；钟楼又能重掷。', 'In the extra turn from doubles: the round does not advance, the Kite Terrace pays again and the Bell Tower re-roll is back.'],
    ['土地庙按“笔”少付 1，不是按座。对手 3 座臭豆腐车这一笔只少 1。', 'The Earth God Shrine takes 1 off each charge, not each stall: a rival with 3 tofu carts gets only 1 less.'],
    ['空手补贴只看“进账”。付给红摊很多、但收到哪怕 1 枚，就不发。', 'The consolation coin looks only at income: receive even 1 and you get none, however much you paid.'],
    ['红摊先收钱。你掷骰时身上没钱，就不用付，本轮后来的收入也不会补付。', 'Red stalls are paid first. With an empty purse you pay nothing, and income later in that roll is not taken.'],
    ['掉线的人没有特别处理，时间到了按超时规则走。', 'A disconnected player is handled by the timeout rules.'],
  ],
}

// ================= 妖灵大富翁 Spirit Town =================
const GROUP_EN = ['Jade Bamboo', 'Green Bamboo', 'Bamboo Sea', 'Lantern', 'Red Lantern', 'Lotus Pond', 'Koi', 'Lotus Harbour', 'Spirit Hall', 'Ancestral Hall']
const TILE_EN = {
  竹影小径: 'Bamboo Shade Path', 翠竹茶舍: 'Green Bamboo Teahouse', 竹笋集市: 'Bamboo Shoot Market', 青竹书院: 'Bamboo Academy', 竹海观景台: 'Bamboo Sea Lookout', 熊猫乐园: 'Panda Park', 清风竹楼: 'Breeze Bamboo Tower',
  灯笼铺: 'Lantern Shop', 糖画摊: 'Sugar Painting Stall', 纸鸢坊: 'Kite Workshop', 灯谜广场: 'Riddle Square', 莲叶渡口: 'Lily Leaf Ferry', 荷塘酒肆: 'Pond Tavern', 锦鲤码头: 'Koi Pier', 睡莲花舫: 'Water Lily Boat',
  月见桥: 'Moon-view Bridge', 荷风水榭: 'Lotus Breeze Pavilion', 莲花港大宅: 'Lotus Harbour Mansion', 妖灵茶馆: 'Spirit Teahouse', 灵石工坊: 'Spirit Stone Workshop', 御剑学院: 'Sword Flight Academy', 九尾宗祠: 'Nine-tail Shrine',
}
const props = P.TILES.filter((t) => t.t === 'prop')
const propRow = (t) => {
  const rents = P.LV_MULT.map((m) => P.baseRent(t) * m).join(' / ')
  return [t.zh, TILE_EN[t.zh] || t.zh, `${P.GROUPS[t.g].zh}区 · 价 ${t.price} · 每级升级费 ${P.upCost(t)} · 租金 ${rents}（空地/小屋/阁楼/灵殿）· 空地抵押得 ${Math.round(t.price / 2)} · 赎回 ${P.redeemCost(t.i)}。`, `${GROUP_EN[t.g]} group · price ${t.price} · ${P.upCost(t)} per upgrade · rent ${rents} (empty/house/loft/hall) · mortgage ${Math.round(t.price / 2)} when empty · buy back ${P.redeemCost(t.i)}.`]
}
const CARD_EN = {
  请全村喝奶茶: 'Milk tea for the village', 捡到灵石: 'Found a spirit stone', 御剑飞行: 'Sword flight', 修缮屋顶: 'Roof repairs', 灵泉抽奖: 'Spring prize draw', 狐仙借路: 'Fox shortcut', 投喂小黑猫: 'Feed the black cat', 竹林迷路: 'Lost in the bamboo', 生日派对: 'Birthday party', 偷吃糖葫芦: 'Stole candied haws', 仙鹤送信: 'Crane post', 抓到小偷: 'Caught a thief',
  灵泉暴涨: 'Spring overflows', 师父夸奖: 'Master\'s praise', 被狐狸捉弄: 'Tricked by a fox', 灯笼节: 'Lantern Festival', 云朵团走丢了: 'Lost the cloud puff', 月下赏花: 'Flowers by moonlight', 雷劫: 'Thunder trial', 福袋: 'Lucky bag', 请客吃饭: 'Treat everyone to dinner', 古树开花: 'Old tree blooms', 脚下打滑: 'Slipped', 修炼突破: 'Breakthrough',
}
const cardEffect = (c) => {
  switch (c.k) {
    case 'gain': return [`银行给你 ${c.n}。`, `The bank gives you ${c.n}.`]
    case 'lose': return [`付 ${c.n} 进灵泉奖池。`, `Pay ${c.n} into the spring pool.`]
    case 'all_get': return [`每位还在场的对手给你 ${c.n}。`, `Every player still in the game gives you ${c.n}.`]
    case 'all_pay': return [`给每位还在场的对手 ${c.n}。`, `Give ${c.n} to every player still in the game.`]
    case 'repair': return [`你每一级建筑付 ${c.n} 进奖池。`, `Pay ${c.n} into the pool for every building level you own.`]
    case 'jail': return ['被关进结界：移到客栈，下回合处理。', 'Sent behind the ward: move to the inn and deal with it next turn.']
    case 'fwd': return [`前进 ${c.n} 格，并结算新格子。`, `Move forward ${c.n} and resolve the new tile.`]
    case 'back': return [`后退 ${c.n} 格，并结算新格子。`, `Move back ${c.n} and resolve the new tile.`]
    case 'to': return c.t === 0
      ? [`直接到起点。经过起点领 ${P.GO_BONUS}。`, `Go straight to Start and collect ${P.GO_BONUS}.`]
      : ['直接到灵泉奖池，拿走池里的钱。', 'Go straight to the spring pool and take what is in it.']
    default: return ['按卡面执行。', 'Do as the card says.']
  }
}
const cardRow = (deckZh, deckEn) => (c) => {
  const title = c.zh.split('：')[0]
  return [`${deckZh}：${title}`, `${deckEn}: ${CARD_EN[title] || title}`, ...cardEffect(c)]
}

const monopoly = {
  win: [
    ['游戏结束时，还没破产的人里身家最高的赢。身家 = 现金 + 地价（抵押中只算一半）+ 每级建筑的升级费。', 'At the end, the richest player still in wins. Net worth = cash + tile prices (half if mortgaged) + the upgrade cost of every building level.'],
    ['15 回合 / 20 回合模式：打满回合就结束。只剩 1 人没破产时也立刻结束。', '15 or 20 round modes end after the last round, or as soon as only one player is not bankrupt.'],
    ['最后大亨模式：只剩 1 人没破产就赢。但最多 40 回合，到时比身家。', 'Last Tycoon: be the only one left. It still stops after 40 rounds and compares net worth.'],
    ['身家完全相同时，座位靠前的人排前面。破产的人全部排在后面。', 'Equal net worth: the earlier seat ranks higher. Bankrupt players all rank below.'],
  ],
  items: [
    ['设置', 'Settings'],
    ['起始金币 1500 或 2000', 'Start gold 1500 or 2000', '每人开局的现金。默认 1500。', 'Each player\'s opening cash. Default 1500.'],
    ['15 回合', '15 rounds', '默认。打满 15 回合比身家。', 'Default. Richest after 15 rounds.'],
    ['20 回合', '20 rounds', '打满 20 回合比身家。', 'Richest after 20 rounds.'],
    ['最后大亨', 'Last Tycoon', '玩到只剩 1 人（最多 40 回合）。', 'Play until one is left (40 rounds at most).'],

    ['按钮', 'Buttons'],
    ['🎲 掷骰子', '🎲 Roll', '掷 2 颗骰子，按总和顺时针走。', 'Roll two dice and move that far clockwise.'],
    ['购买', 'Buy', '按地价买下你停的无主地。', 'Buy the unowned tile you landed on at its price.'],
    ['放弃 → 竞拍', 'Pass → auction', '不买，这块地当场拍卖。', 'Do not buy; the tile is auctioned.'],
    ['竞拍 +10 / +50 / +100', 'Bid +10 / +50 / +100', '出价 = 当前最高价 + 加价。所有没破产的人都能出，不能超过现金。', 'Your bid = current top bid + the step. Every player still in may bid, never above their cash.'],
    ['升级 / 不升级', 'Upgrade / Not now', '停在自己的地上时，花升级费升 1 级。', 'When you land on your own tile, pay to raise it one level.'],
    [`付 ${P.BAIL} 保释并掷骰`, `Pay ${P.BAIL} bail and roll`, `付 ${P.BAIL}（进奖池），马上掷骰行动。`, `Pay ${P.BAIL} (into the pool) and roll right away.`],
    ['😴 歇一回合', '😴 Rest a turn', '不付钱，这回合不走。下回合自由。', 'Pay nothing and miss this turn. You are free next turn.'],
    ['抵押', 'Mortgage', '只在欠债时出现。拿现金，该地停止收租，建筑全拆。', 'Only when in debt. Raises cash; the tile stops charging rent and loses its buildings.'],
    ['✅ 支付 / 宣告破产', '✅ Pay / Declare bankruptcy', '钱够就还债；或直接认输出局。', 'Settle the debt once you can, or drop out.'],
    ['赎回', 'Buy back', '自己回合掷骰前，花地价的 60% 解除抵押。', 'Before rolling on your turn, pay 60% of the price to lift a mortgage.'],
    ['🎲 游戏 / 🏠 我的地产 / 📒 排名收支', '🎲 Game / 🏠 My tiles / 📒 Money', `手机的三页。可看自己的地和租金、所有人身家、最近 ${KEEP} 轮收支。`, `Three phone tabs: your tiles and rents, everyone's net worth, the last ${KEEP} rounds of money.`],
    ['表情：😭 房租太贵 · 💰 发财了 · 😈 哈哈', 'Reactions: 😭 rent! · 💰 rich! · 😈 ha ha', '随时可按，大屏弹出这句话。不影响游戏。', 'Any time; the line pops up on the TV. No effect on the game.'],
    ['👑 跳过 / 下一步（房主）', '👑 Skip / next (host)', '等于当前步骤时间到。', 'Same as the current step timing out.'],

    ['建筑', 'Buildings'],
    ['空地', 'Empty', `买下后的状态。租金 = 基础租金（地价的十分之一）。`, 'A freshly bought tile. Rent = base rent (a tenth of the price).'],
    ['小屋', 'House', '升 1 级。租金 = 基础 × 3。', 'Level 1. Rent = base × 3.'],
    ['阁楼', 'Loft', '升 2 级。租金 = 基础 × 6。', 'Level 2. Rent = base × 6.'],
    ['灵殿', 'Spirit Hall', '升 3 级（最高）。租金 = 基础 × 10。', 'Level 3, the top. Rent = base × 10.'],
    ['整色区', 'Full colour group', '同一色区的地都是你的：这些地租金再 × 2。', 'Own every tile of a colour group and their rent is doubled.'],

    ['特殊格子（共 32 格）', 'Special tiles (32 tiles in all)'],
    ['起点', 'Start', `经过或停在这里领 ${P.GO_BONUS}。`, `Pass or land here for ${P.GO_BONUS}.`],
    ['客栈歇脚', 'Inn', '平常停在这里什么也不发生。被关进结界的人也在这一格。', 'Just visiting: nothing happens. Players sent behind the ward also wait here.'],
    ['误入结界', 'The Ward', '被送到客栈。下回合选保释或歇一回合。', 'You are sent to the inn; next turn pay bail or rest.'],
    ['灵泉奖池', 'Spring pool', '停在这里，拿走池里全部金币。奖池从 0 开始。', 'Land here to take everything in the pool. It starts at 0.'],
    ['传送门', 'Portal', '随机传到另一格并结算。不会传到结界、客栈或传送门。', 'Jump to a random tile and resolve it. Never to the Ward, the Inn or the Portal.'],
    ['机会（2 格）', 'Chance (2 tiles)', '随机抽一张机会卡。', 'Draw a random chance card.'],
    ['命运（1 格）', 'Fate (1 tile)', '随机抽一张命运卡。', 'Draw a random fate card.'],
    ['税收', 'Tax', `付 ${P.TAX} 进奖池。`, `Pay ${P.TAX} into the pool.`],
    ['豪华税', 'Luxury tax', `付 ${P.LUX} 进奖池。`, `Pay ${P.LUX} into the pool.`],

    ['色区（买齐租金 × 2）', 'Colour groups (complete one for double rent)'],
    ...P.GROUPS.map((g, i) => {
      const names = props.filter((t) => t.g === i).map((t) => t.zh)
      return [`${g.zh}区`, `${GROUP_EN[i]} group`, `共 ${names.length} 块：${names.join('、')}。`, `${names.length} tiles: ${names.map((n) => TILE_EN[n] || n).join(', ')}.`]
    }),

    ['22 块可买的地（按走的顺序）', 'The 22 tiles for sale (in board order)'],
    ...props.map(propRow),

    ['机会卡（12 张）', 'Chance cards (12)'],
    ...P.CHANCE.map(cardRow('机会', 'Chance')),
    ['命运卡（12 张）', 'Fate cards (12)'],
    ...P.FATE.map(cardRow('命运', 'Fate')),
  ],
  hidden: [
    ['先手是房间里第一个加入的人，之后按加入顺序。', 'The first player to join the room starts, then in joining order.'],
    ['对子再走一回合。连续第 3 次对子：不移动，直接关进结界。进了结界，多走的回合取消。', 'Doubles give another turn. A third double in a row: no move, straight behind the Ward. Being sent there cancels the extra turn.'],
    [`时间：掷骰 ${sec(P.MS.roll)} 秒，购买 ${sec(P.MS.buy)} 秒，升级 ${sec(P.MS.up)} 秒，结界 ${sec(P.MS.jail)} 秒，还债 ${sec(P.MS.debt)} 秒，竞拍 ${sec(P.MS.auction)} 秒。`, `Time: roll ${sec(P.MS.roll)}s, buy ${sec(P.MS.buy)}s, upgrade ${sec(P.MS.up)}s, ward ${sec(P.MS.jail)}s, debt ${sec(P.MS.debt)}s, auction ${sec(P.MS.auction)}s.`],
    ['超时：自动掷骰；不买就开拍；不升级；结界里歇一回合；欠债时从最便宜的地开始自动抵押。', 'On timeout: dice are rolled; an unbought tile is auctioned; no upgrade; you rest in the ward; debts are covered by mortgaging your cheapest tiles first.'],
    ['放弃购买的人也可以参加竞拍。最后 4 秒内有人出价，时间延到 4 秒。没人出价就流拍。钱不够买的人也可以靠低价竞拍拿到。', 'The player who passed may bid too. A bid in the last 4 seconds resets the clock to 4. No bids: it stays unowned. A player short of the price may still win it cheaply.'],
    [`起点奖励：掷骰走过、向前卡片、直达起点都算。后退、传送、被关进结界不算。`, 'The Start bonus counts for dice moves and forward or go-to cards, not for moving back, the Portal or being sent to the ward.'],
    ['卡片要你付钱时，最多付光现金，不会因此破产。只有房租和两种税会让你欠债。', 'A card never bankrupts you: you pay only what you have. Only rent and the two taxes can put you in debt.'],
    ['现金加上能抵押的总额还不够还债时，直接破产，没有选择。', 'If cash plus everything you could mortgage cannot cover a debt, you are bankrupt at once.'],
    ['欠玩家钱而破产：对方拿走你的现金和地（建筑拆掉，已抵押的仍是抵押）。欠税破产：现金消失，地变回无主。', 'Bankrupt to a player: they get your cash and tiles (buildings removed, mortgages stay). Bankrupt to tax: your cash vanishes and your tiles become unowned.'],
    ['平时不能主动抵押。赎回后建筑不会回来。', 'You cannot mortgage unless in debt. Buying back does not restore buildings.'],
    ['升级只能在停到自己地上时，每次 1 级，不需要先买齐色区。', 'You upgrade only when you land on your own tile, one level a visit; no full group needed.'],
    ['抵押中的地不收租，但仍算在色区里，同区其他地照样 × 2。', 'A mortgaged tile charges nothing but still counts for its group, so the others still charge double.'],
    ['在结界里的人照样收租。', 'You still collect rent while behind the ward.'],
    ['掉线的人没有特别处理，时间到了按超时规则走。', 'A disconnected player is handled by the timeout rules.'],
  ],
}

// ================= 内幕股神 Insider Stock Market =================
const stockRow = (icon, zh, en) => [`${icon} ${zh}`, `${icon} ${en}`, '股票。开局价 80–120 随机。价格每天收盘时变一次。', 'A stock. Starts at a random 80–120. Its price changes once a day, at the bell.']

const stock = {
  win: [
    ['最后一天收盘后，总资产最多的人赢。总资产 = 现金 + 持股 × 股价。做空的股数按股价扣掉。', 'After the last day\'s bell the highest net worth wins. Net worth = cash + shares × price; short shares are subtracted.'],
    ['最高资产并列时，并列的人一起赢。', 'Players tied for the top all win.'],
  ],
  items: [
    ['设置', 'Settings'],
    ['交易日 3 / 5 / 7', 'Days 3 / 5 / 7', '一共几天。默认 5。', 'How many days. Default 5.'],
    ['开市时间 45 / 60 / 90 秒', 'Market 45 / 60 / 90s', '每天可以交易多久。默认 60。', 'Trading time each day. Default 60.'],
    ['起始现金 1000', 'Starting cash 1000', '每人一样。开局没有股票。', 'The same for all. Nobody starts with shares.'],

    ['五只股票', 'The five stocks'],
    stockRow('🧋', '奶茶控股', 'Milk Tea Holdings'),
    stockRow('🤖', 'AI摸鱼', 'AI Slacking'),
    stockRow('🍢', '元宇宙烧烤', 'Meta BBQ'),
    stockRow('💾', '打工人芯片', 'Worker Chips'),
    stockRow('🏠', '躺平地产', 'Lie-Flat Realty'),

    ['消息和按钮', 'Tips and buttons'],
    ['🔒 内幕消息', '🔒 Insider tip', '每天每人一条，只自己知道：某只股票今天收盘涨或跌多少 %。按住才显示。', 'One private tip each day: how much one stock will rise or fall at the bell. Hold to read it.'],
    ['假消息', 'Fake news', '每天有 1–2 人拿到的消息方向是反的。收盘才揭晓是谁。', 'Each day 1–2 players get a tip with the direction reversed. They are revealed at the bell.'],
    ['+1 / +5', '+1 / +5', '按当前价买入 1 或 5 股。要有足够现金。', 'Buy 1 or 5 shares at today\'s price. You need the cash.'],
    ['−1 / −5', '−1 / −5', '卖出 1 或 5 股，钱马上到手。没股票也能卖，叫做空，股价跌你就赚。', 'Sell 1 or 5 shares for cash at once. You may sell what you do not own (short): you gain if the price falls.'],
    ['✓ 准备好了，继续', '✓ Ready, carry on', '交易时和收盘时都有。所有在线的真人都按了，就提前进入下一步。', 'Shown while trading and at the close. When every connected person has pressed it, the game moves on early.'],
    ['👑 跳过 / 下一步（房主）', '👑 Skip / next (host)', '马上收盘或进入下一天。', 'Rings the bell or starts the next day now.'],
    ['收盘', 'The bell', '公布每只股票涨跌和假消息名单，约 9 秒后进入下一天。', 'Shows every move and who had fake news; the next day follows after about 9 seconds.'],
    ['📒 我的收支', '📒 My money', `手机显示你最近 ${KEEP} 天的买卖和持股盈亏。`, `Your phone lists your trades and share gains or losses for the last ${KEEP} days.`],
    ['💼 资产排名', '💼 Money ranking', '大屏显示总资产和每天盈亏。只在收盘时更新。', 'The TV shows net worth and each day\'s result, updated only at the bell.'],
  ],
  hidden: [
    ['每天正好 2 只大波动：±25、±30 或 ±40%。另外 3 只只动 ±4 或 ±8%。涨跌各一半机会。', 'Each day exactly 2 stocks swing ±25, ±30 or ±40%. The other 3 move only ±4 or ±8%. Up and down are equally likely.'],
    ['消息大多（约 85%）是关于那两只大波动股票的。几个人可能拿到同一只股票。', 'Most tips (about 85%) are about one of the two big movers. Several players may get the same stock.'],
    ['假消息人数：3–5 人局 1 个，6 人以上 2 个。', 'Fake tips: 1 with 3–5 players, 2 with 6 or more.'],
    ['每只股票最多持有 30 股，最多做空 10 股。超过上限的那一次整单作废。', 'Per stock: hold 30 at most, short 10 at most. An order that would pass the limit is refused whole.'],
    ['买回做空的股票也要有现金。做空得到的现金可以马上拿去买别的。', 'Covering a short also needs cash. Cash from shorting can be spent straight away.'],
    ['当天价格不变，没有手续费。赚亏只在收盘时发生。', 'The price holds all day and there is no fee. Gains and losses happen only at the bell.'],
    ['股价四舍五入，最低 10。', 'Prices are rounded and never fall below 10.'],
    ['股票不会自动卖掉，跨天继续持有。终局按最后价格算。', 'Shares are never sold for you; they carry over and count at the final price.'],
    ['超时不交易也没事，持股不变。掉线的人也一样。', 'Not trading is allowed; holdings simply stay. The same goes for a disconnected player.'],
  ],
}

// ================= 拍卖会 Auction =================
// The screen shows these names in Chinese. The first 8 are the painted set, which always comes out first.
const PAINTED = [
  ['🧿', '翡翠龙纹玉佩', 'Jade dragon pendant'], ['📜', '祖传藏宝卷轴', 'Heirloom treasure scroll'], ['🏮', '会发光的灯笼', 'Glowing lantern'], ['🫖', '青瓷冰裂纹茶壶', 'Crackle celadon teapot'], ['🗡️', '蓝光古剑', 'Blue-glow old sword'], ['🔮', '宝箱里的明珠', 'Pearl in a chest'], ['🪭', '山水折扇', 'Landscape folding fan'], ['🏺', '青铜香炉', 'Bronze incense burner'],
]
const LATER = [
  ['🦆', '会唱歌的橡皮鸭', 'Singing rubber duck'], ['🧦', '穿过一次的名人袜子', 'Star\'s once-worn socks'], ['🗿', '神秘石像', 'Mystery stone head'], ['🍌', '艺术家贴在墙上的香蕉', 'Artist\'s banana taped to a wall'], ['👑', '塑料皇冠（可能是金的）', 'Plastic crown (maybe gold)'],
  ['🖼️', '看不懂的抽象画', 'Puzzling abstract painting'], ['🥚', '恐龙蛋（真的吗？）', 'Dinosaur egg (really?)'], ['📜', '祖传藏宝图', 'Heirloom treasure map'], ['🎸', '摇滚明星摔过的吉他', 'Rock star\'s smashed guitar'], ['🧸', '会眨眼的玩具熊', 'Blinking toy bear'],
  ['💍', '路边捡到的戒指', 'Ring found by the road'], ['🏺', '花瓶（有点裂）', 'Vase (slightly cracked)'], ['🕶️', '黑色墨镜 · 间谍同款', 'Spy-style sunglasses'], ['🎩', '魔术师的帽子', 'Magician\'s hat'], ['🔮', '水晶球（能看见明天）', 'Crystal ball (sees tomorrow)'],
  ['🪙', '一枚古老硬币', 'An ancient coin'], ['🚲', '会发光的自行车', 'Glowing bicycle'], ['🎻', '小提琴（缺一根弦）', 'Violin (one string short)'], ['🧪', '神奇药水', 'Magic potion'], ['🦖', '恐龙玩偶', 'Dinosaur plush'],
]
const lot = (zhNote, enNote) => ([icon, zh, en]) => [`${icon} ${zh}`, `${icon} ${en}`, zhNote, enNote]

const auction = {
  win: [
    ['拍完所有物品后，现金最多的人赢。拍到的东西本身不再加分。', 'After the last item, the player with the most cash wins. The items themselves add nothing more.'],
    ['每次拍到：现金 + 真实价值 − 你的出价。可能赚，也可能亏。', 'Winning a lot changes your cash by its true value minus your bid: a gain or a loss.'],
    ['并列最多没有另外比法，就是平手（榜上按加入顺序排）。', 'There is no tie-break for equal cash (the list shows them in joining order).'],
  ],
  items: [
    ['设置', 'Settings'],
    ['回合 5 / 8 / 12', 'Items 5 / 8 / 12', '拍几件东西。默认 8。', 'How many lots. Default 8.'],
    ['起始现金 500 / 1000 / 2000', 'Start cash 500 / 1000 / 2000', '每人开局的钱。默认 1000。', 'Each player\'s opening money. Default 1000.'],

    ['屏幕和按钮', 'Screens and buttons'],
    ['估价', 'Estimate', '一个范围。真实价值一定在里面，但先不公开。', 'A range. The true value is inside it, but hidden for now.'],
    ['滑杆', 'Slider', '选出价，每格 10，最多是你的现金。', 'Sets your bid in steps of 10, up to your cash.'],
    ['不出 / 25% / 50% / All-in', 'Pass / 25% / 50% / All-in', '一键把出价设成 0、现金的四分之一、一半或全部。还要再按锁定。', 'Set the bid to 0, a quarter, half or all of your cash. You still need to lock it.'],
    ['锁定出价 🔨', 'Lock bid 🔨', '秘密提交。提交后不能改。', 'Submits your secret bid. It cannot be changed.'],
    ['真实价值', 'True value', '揭晓价值、赢家、出价。大屏列出所有人的出价。', 'Reveals the value, winner and price. The TV lists every bid.'],
    ['✓ 准备好了，继续', '✓ Ready, carry on', '揭晓时出现。所有在线的真人都按了就进下一件。', 'Shown at the reveal. When every connected person has pressed it, the next lot starts.'],
    ['👑 跳过 / 下一步（房主）', '👑 Skip / next (host)', '马上开标或进下一件。', 'Opens the bids or starts the next lot now.'],
    ['📒 我的收支 / 💰 资产排名', '📒 My money / 💰 Money ranking', `最近 ${KEEP} 轮的盈亏和所有人的现金。`, `Gains and losses of the last ${KEEP} rounds, and everyone's cash.`],

    ['拍卖品：绘图藏品（总是最先出场，顺序随机）', 'Lots: the painted set (always comes first, in random order)'],
    ...PAINTED.map(lot('只是外观。价值每次随机，和是哪件东西无关。', 'Looks only. Its value is random and has nothing to do with which item it is.')),
    ['拍卖品：其他怪东西（第 9 件起才出现）', 'Lots: the odd ones (only from the 9th lot on)'],
    ...LATER.map(lot('只在 12 件的局里可能出现。只是外观，价值随机。', 'Can appear only in a 12-item game. Looks only; the value is random.')),
  ],
  hidden: [
    ['真实价值是 100–900 之间的整十数。', 'The true value is a multiple of 10 from 100 to 900.'],
    ['估价下限比真值低 100–250（不低于 0），上限高 100–250，两边各自随机。真值不一定在中间。', 'The low estimate is 100–250 under the value (not below 0), the high one 100–250 over, each drawn separately. The value need not be in the middle.'],
    ['价值最低 100，所以出价 100 或更少，拍到就不会亏。', 'No lot is worth under 100, so winning with a bid of 100 or less never loses money.'],
    ['最高价并列就流拍，谁都拿不到，第三高的也不行。', 'A tie for the highest bid means no sale: nobody gets it, lower bidders included.'],
    ['出价 0 等于不出。出价自动取整到 10，不能超过现金。钱不会变成负数。', 'A bid of 0 is a pass. Bids are rounded to 10 and capped at your cash, which can never go negative.'],
    ['出价时间 35 秒。没锁定就算 0，滑杆停在哪里不算。所有人都锁定就马上开标。', 'You have 35 seconds. An unlocked bid counts as 0, wherever the slider is. Once all have locked, bids open at once.'],
    ['掉线的人算没出价，大家要等时间走完（或房主跳过）。', 'A disconnected player bids nothing; the table waits for the clock (or the host skips).'],
    ['同一局里物品不会重复。', 'No item appears twice in one game.'],
  ],
}

export default { market, lanterntown, bazaar, monopoly, stock, auction }
