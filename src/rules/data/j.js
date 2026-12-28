// Full rules for 后宫升级 (harem). See ./README.md.
import * as E from '../../mini/harem/engine'

const S = E.PACE.simple, A = E.PACE.advanced
const both = (i) => [`${S.need[i]}（高级版 ${A.need[i]}）`, `${S.need[i]} (${A.need[i]} advanced)`]
const rank = (i) => [E.RANKS[i].zh, E.RANKS[i].en, `日例 ${E.RANKS[i].pay} 两。${i === 0 ? '开局位份。' : `功绩要到 ${both(i)[0]}；低于这个数会降级。`}`, `Stipend ${E.RANKS[i].pay}. ${i === 0 ? 'Where everyone starts.' : `Needs ${both(i)[1]} merit; fall below that and you drop.`}`]
const event = (k, when) => [E.EVENTS[k].zh, E.EVENTS[k].en, `${E.EVENTS[k].tz}${when ? '（高级版）' : ''}`, `${E.EVENTS[k].te}${when ? ' (advanced)' : ''}`]
const tier = (k) => [E.TIERS[k].zh, E.TIERS[k].en, `办成：尽力 +${E.TIERS[k].work}，邀功 +${E.TIERS[k].boast}；办砸 −${E.TIERS[k].fail}。门槛 ${E.TIERS[k].d > 0 ? '+1' : E.TIERS[k].d < 0 ? '−1' : '不变'}。`, `Pass: work +${E.TIERS[k].work}, credit +${E.TIERS[k].boast}; fail −${E.TIERS[k].fail}. Target ${E.TIERS[k].d > 0 ? '+1' : E.TIERS[k].d < 0 ? '−1' : 'unchanged'}.`]

export default {
  harem: {
    win: [
      ['最先被封为皇后的人赢。', 'The first to be crowned Empress wins.'],
      ['精简版大约 10 天分出胜负，高级版大约 20 天。', 'The simple game takes about 10 days, the advanced one about 20.'],
      [`封后分两步：升到皇贵妃且功绩满 ${both(E.EMPRESS)[0]}，就是「候封」（TV 上显示 ⏳）；第二天她那项宫务办成，当场封后。办砸或降级就要重来。`, `Two steps: an Imperial Consort with ${both(E.EMPRESS)[1]} merit is “waiting” (⏳ on the TV). If her errand passes next day she is crowned; a failure or a fall sends her back.`],
      ['同一天多人达标：功绩高者胜，再比累计领过的日例。', 'If several qualify at once, the higher merit wins, then the larger total of stipends.'],
      [`第 ${S.overtime} 天（高级版第 ${A.overtime} 天）之后进入加时：每个位份要求的功绩每天降 ${S.drop}（高级版 ${A.drop}），一定会有人封后。`, `After day ${S.overtime} (${A.overtime} advanced) it is overtime: every rank needs ${S.drop} (${A.drop}) less merit each day, so somebody is always crowned.`],
      [`阵营模式（4 人起）：暗分牡丹党和海棠党，只知道自己是哪党。首位皇后那一党全胜。单数人时，人少一党里有两人开局互相知道。`, 'Faction mode (4+): two secret houses, Peony and Crabapple; you know only your own. The first Empress’s whole house wins. At an odd table two of the smaller house are told about each other.'],
    ],
    items: [
      ['一天做什么', 'Each day'],
      ['内务府', 'The treasury', '第 2 天起，位份最高的人（同级比功绩）挑一人：赏（今天日例加倍）或扣（今天没有日例）。不能连续两天对同一人。', 'From day 2 the highest rank (merit breaks ties) doubles one woman’s stipend or stops it. Not the same woman twice running.'],
      ['宫务', 'Errands', '3–4 人每天 2 项，5–8 人 3 项，每项名额 = 人数 ÷ 项数（进一）。没选的人自动补位。', 'Two errands at 3–4 players, three at 5–8, each with players ÷ errands places (rounded up). The undecided are placed automatically.'],
      ['点数', 'Your draw', '每天暗摸 1–3 点。一项宫务要「人数 × 2 − 1」点才办成，一个人办要 2 点。', 'You draw 1–3 in secret. An errand needs twice its people minus one; a lone worker needs 2.'],
      ['两个行动', 'Two actions', '每天暗中做两件事：① 办差（尽力或邀功）② 一个小动作（挑一个，也可以不做）。两件一起长按呈奏。', 'Each day, in secret: ① work your errand (work hard or take credit) and ② one small move (optional). Both are sent with one press.'],
      ['一个人办差', 'Alone on an errand', `办成只得 +${E.TRICK.solo}（娘娘们扎堆才有功绩）。门槛照旧，别人一样能射你这项。`, `A pass earns only ${E.TRICK.solo}. The target is unchanged and others can still sabotage you.`],
      ['① 办差', '① Your errand'],
      ['尽力办差', 'Work hard', `出摸到的点数。办成 +${E.TIERS.mid.work} 功绩，办砸 −${E.TIERS.mid.fail}。答应、常在、贵人办成多 +1。`, `Give your draw. Pass +${E.TIERS.mid.work} merit, fail −${E.TIERS.mid.fail}. The three lowest ranks get +1 on a pass.`],
      ['借势邀功', 'Take credit', `只出 1 点。办成 +${E.TIERS.mid.boast}，办砸 −${E.TIERS.mid.fail}。一个人办差不能邀功。`, `Give only 1. Pass +${E.TIERS.mid.boast}, fail −${E.TIERS.mid.fail}. Not on an errand of one.`],
      ['② 小动作（每天最多一个）', '② One small move a day'],
      ['使绊子', 'Sabotage', `花 1 支冷箭，任选一项宫务 −1。害它办砸，第二天你功绩 +${E.TRICK.hit}。每人开局 ${E.ARROWS} 支，首次升到嫔再得 1 支，最多 ${E.MAX_ARROWS} 支。`, `Costs an arrow: any errand −1. Sink it and you gain ${E.TRICK.hit} merit next day. ${E.ARROWS} arrows each, one more on first reaching Concubine, ${E.MAX_ARROWS} at most.`],
      ['帮一把', 'Lend a hand', `别人的一项 +1。办成了你功绩 +${E.TRICK.help}。`, `Another errand +1. If it passes you gain ${E.TRICK.help}.`],
      ['打扮', 'Dress up', `${E.PRICE.dress} 两。翻牌子多 ${E.FAVOR.dress} 支签。`, `${E.PRICE.dress} silver. ${E.FAVOR.dress} extra lots in the Emperor’s draw.`],
      ['护身', 'Shield', `${E.PRICE.guard} 两。这次办砸只扣一半。`, `${E.PRICE.guard} silver. A failure costs you half.`],
      ['加成', 'Boost', `${E.PRICE.buff} 两，高级版。自己这项多 1 点。不能连着两天用。`, `${E.PRICE.buff} silver, advanced. One more point on your errand. Not two days running.`],
      ['皇上翻牌子', 'The Emperor’s tablet', `每天抽一人：功绩 +${E.FAVOR.merit}，赏银 ${E.FAVOR.silver} 两。人人 1 支签，差事办成多 1 支，打扮多 ${E.FAVOR.dress} 支。昨天被翻到的人今天不进抽签。`, `Each day one is drawn: +${E.FAVOR.merit} merit and ${E.FAVOR.silver} silver. Everyone has a lot, a passed errand adds one, dressing up adds ${E.FAVOR.dress}. Yesterday’s favourite sits out.`],
      ['树大招风', 'Tall poppy', `昨天得宠的人，她的宫务被使绊子害砸，下手的人功绩再多 ${E.FAVOR.shot}。`, `Sink the errand of yesterday’s favourite and the saboteur earns ${E.FAVOR.shot} more.`],
      ['位份', 'Ranks'],
      rank(0), rank(1), rank(2), rank(3), rank(4), rank(5), rank(6),
      ['皇后', 'Empress', `日例 ${E.RANKS[E.EMPRESS].pay} 两。先「候封」，再办成一次宫务。功绩要 ${both(E.EMPRESS)[0]}。`, `Stipend ${E.RANKS[E.EMPRESS].pay}. Be “waiting” first, then pass one more errand. Needs ${both(E.EMPRESS)[1]} merit.`],
      ['嫔位以上：多几种小动作', 'More moves from Concubine up'],
      ['结金兰', 'Sworn sister', '精简版。邀一位同级或更低的人，一辈子一次。两人同组办砸，每人最多扣 2。', 'Simple edition. Invite one of your rank or below, once per game. On the same failed errand neither loses more than 2.'],
      ['冷宫暗党', 'Secret faction', '高级版。邀同级或更低的人，最多 3 人，互相看得到当天选择。两人以上同组办砸，只扣一半。', 'Advanced. Up to three, invited from your rank or below, who see each other’s choice. Two or more on a failed errand lose half.'],
      ['打探', 'Spy', `高级版，${E.PRICE.spy} 两。翻牌后私下看到一人怎么办差、出了几点、做了什么小动作。`, `Advanced, ${E.PRICE.spy} silver. After the reveal you learn how one woman worked, her points and her move.`],
      ['买冷箭', 'Buy an arrow', `高级版，${E.PRICE.arrow} 两。`, `Advanced, ${E.PRICE.arrow} silver.`],
      ['垂帘听政', 'Wager', `高级版。押一项自己没参与的宫务成或败，押中得 ${E.TRICK.bet} 两（不给功绩）。`, `Advanced. Bet on an errand you are not on: ${E.TRICK.bet} silver if right (no merit).`],
      ['听壁角', 'Listening in', '高级版。嫔位以上每天自动知道一共有几个绊子。', 'Advanced. From Concubine up you learn how much sabotage there was each day.'],
      ['戏码（精简版每 3 天一条，高级版第 2 天起每天一条）', 'Palace events (every third day; every day from 2 when advanced)'],
      event('letter'), event('soup'), event('doctor'), event('drunk'), event('dowager', true), event('poor', true),
      ['宫务风险（高级版）', 'Errand risk (advanced)'],
      tier('safe'), tier('mid'), tier('risk'),
    ],
    hidden: [
      ['功绩是公开的，TV 上有功绩榜。银两和冷箭数只有自己看得到；TV 不公布谁选了什么。', 'Merit is public and ranked on the TV. Only you see your silver and arrows; the TV never shows who chose what.'],
      ['使绊子是偷偷做的：自己照常办差、照常领功绩。只有「没有绊子就能办成」的差事被害砸，才算绊成。', 'Sabotage is secret: you still work your own errand and earn as usual. It counts only if the errand would have passed without it.'],
      ['绊成的功绩第二天结算才到账，当天看不出是谁。绊子没成，冷箭照样用掉。', 'The reward for sabotage arrives a day later, so nothing shows that day. A failed attempt still spends the arrow.'],
      ['功绩最多攒到下一级的门槛，每天最多升或降一级。掉到嫔以下，暗阁上锁，结盟作废。', 'Merit is capped at the next rank’s threshold, and you move one rank a day at most. Fall below Concubine and the back room locks and your alliances end.'],
    ],
  },
}
