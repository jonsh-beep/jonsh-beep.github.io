// Full rules for 凤位争夺战 (harem). See ./README.md.
import * as E from '../../mini/harem/engine'

const S = E.PACE.simple, A = E.PACE.advanced
const both = (i) => [`${S.need[i]}（高级版 ${A.need[i]}）`, `${S.need[i]} (${A.need[i]} advanced)`]
const rank = (i) => [E.RANKS[i].zh, E.RANKS[i].en, `日例 ${E.RANKS[i].pay} 两。${i === 0 ? '开局位份。' : `恩宠要到 ${both(i)[0]}；低于这个数会降级。`}`, `Stipend ${E.RANKS[i].pay}. ${i === 0 ? 'Where everyone starts.' : `Needs ${both(i)[1]} favour; fall below that and you drop.`}`]
const tier = (k) => [E.TIERS[k].zh, E.TIERS[k].en, `办成：尽力 +${E.TIERS[k].work}，邀功 +${E.TIERS[k].boast}；办砸 −${E.TIERS[k].fail}。门槛 ${E.TIERS[k].d > 0 ? '+1' : E.TIERS[k].d < 0 ? '−1' : '不变'}。`, `Pass: work +${E.TIERS[k].work}, credit +${E.TIERS[k].boast}; fail −${E.TIERS[k].fail}. Target ${E.TIERS[k].d > 0 ? '+1' : E.TIERS[k].d < 0 ? '−1' : 'unchanged'}.`]
const card = (k) => [`${E.CARDS[k].icon} ${E.CARDS[k].zh} ×${E.CARDS[k].n}`, `${E.CARDS[k].icon} ${E.CARDS[k].en} ×${E.CARDS[k].n}`, E.CARDS[k].tz, E.CARDS[k].te]
const of = (kind) => Object.keys(E.CARDS).filter((k) => E.CARDS[k].kind === kind)
const sum = (kind) => of(kind).reduce((a, k) => a + E.CARDS[k].n, 0)

export default {
  harem: {
    win: [
      [`爬到皇后，再守住 ${E.REIGN} 天，升为太后就赢。`, `Climb to Empress, hold the throne for ${E.REIGN} days, become Empress Dowager and win.`],
      [`封后：当天早上已是皇贵妃，当天结算后恩宠够 ${both(E.EMPRESS)[0]}，而且后位空着。多人同时达标：恩宠高者胜，再比累计领过的日例。`, `Crowning: you began the day as Imperial Consort, you end it with ${both(E.EMPRESS)[1]} favour, and the throne is empty. Ties: more favour, then the larger total of stipends.`],
      ['皇后有凤威（3–10 人是 2 或 3 点）。凤威掉光就被废为贵妃，可以爬回来。', 'The Empress has 2 or 3 points of standing. With none left she is deposed to Noble Consort, and may climb back.'],
      [`精简版大约 ${S.overtime + 2} 天分出胜负，高级版大约 ${A.overtime + 4} 天。第 ${S.overtime} 天（高级版第 ${A.overtime} 天）之后加时：每个位份要求的恩宠每天降 ${S.drop}（高级版 ${A.drop}）。`, `The simple game takes about ${S.overtime + 2} days, the advanced about ${A.overtime + 4}. After day ${S.overtime} (${A.overtime} advanced) it is overtime: every rank needs ${S.drop} (${A.drop}) less favour each day.`],
      [`最迟第 ${S.last} 天（高级版第 ${A.last} 天）结束：当时的皇后胜；没有皇后，位份最高的人胜。`, `The game ends on day ${S.last} (${A.last} advanced) at the latest: the Empress wins, or else the highest rank.`],
    ],
    items: [
      ['一天做什么', 'Each day'],
      ['① 选宫务', '① Pick an errand', '3–4 人每天 2 项，5–10 人 3 项，每项名额 = 人数 ÷ 项数（进一）。没选的人自动补位。和谁一组，就是帮谁或害谁。', 'Two errands at 3–4 players, three at 5–10, each with players ÷ errands places (rounded up). The undecided are placed for them. Whom you join is whom you help or hurt.'],
      ['② 办差', '② Work it', `每天暗摸 1–3 点。一项宫务要「人数 × 2 − 1」点才办成。尽力：出摸到的点数，办成 +${E.TIERS.mid.work}。邀功：只出 1 点，办成 +${E.TIERS.mid.boast}。办砸一律 −${E.TIERS.mid.fail}。嫔以下办成多 +1。`, `You draw 1–3 in secret. An errand needs twice its people minus one. Work hard: give your draw, pass +${E.TIERS.mid.work}. Take credit: give 1, pass +${E.TIERS.mid.boast}. A failure costs ${E.TIERS.mid.fail}. Below Concubine a pass earns one more.`],
      ['一个人办差', 'Alone on an errand', `要 2 点，办成只得 +${E.GAIN.solo}，而且不能邀功。`, `Needs 2, earns only ${E.GAIN.solo}, and there is nobody to take credit from.`],
      ['③ 出一张牌', '③ Play a card', `最多一张，也可以不出。开局 ${E.START_HAND} 张，每天早上抽 1 张（位份最低的人多抽 1 张），手牌最多 ${E.HAND} 张，其中防御牌最多 ${E.WARDS} 张。和办差一起长按呈奏。`, `One at most, or none. ${E.START_HAND} to start, one each morning (one more for the lowest rank), ${E.HAND} at most, no more than ${E.WARDS} of them wards. Sent together with your errand.`],
      ['花银两', 'Spending silver'],
      ['加抽', 'Extra draw', `${E.BUY} 两抽 1 张，每天一次。`, `${E.BUY} silver buys one card, once a day.`],
      ['打点内务府', 'Tip the household', `${E.TIPS.push.price} 两：今天办差多 ${E.TIPS.push.add} 点（邀功也算），每天一次。${E.RANKS[E.TOP].zh}以上不能买。`, `${E.TIPS.push.price} silver: ${E.TIPS.push.add} more point on today’s errand (with taking credit too), once a day. Not from ${E.RANKS[E.TOP].en} up.`],
      ['打赏敬事房', 'Tip the bedchamber office', `${E.TIPS.lots.price} 两：今天翻牌子多 ${E.TIPS.lots.add} 支签，每天一次。昨天刚得宠的和${E.RANKS[E.TOP].zh}以上不能买。`, `${E.TIPS.lots.price} silver: ${E.TIPS.lots.add} more lots in today’s draw, once a day. Not for yesterday’s favourite or from ${E.RANKS[E.TOP].en} up.`],
      ['私房银上限', 'Purse limit', `最多存 ${E.PURSE} 两，多出来的就没了，记得花。`, `You keep ${E.PURSE} silver at most; anything over is lost, so spend it.`],
      ['翻牌子', 'The Emperor’s tablet', `每天抽一人：恩宠 +${E.FAVOR.merit}，赏银 ${E.FAVOR.silver} 两。人人 1 支签，差事办成多 1 支。昨天被翻到的人今天不进抽签。`, `Each day one is drawn: +${E.FAVOR.merit} favour and ${E.FAVOR.silver} silver. Everyone has a lot, a passed errand adds one. Yesterday’s favourite sits out.`],
      ['结盟（嫔以上）', 'Alliances (Concubine up)', '精简版：邀一位同级或更低的人结金兰，一辈子一次。高级版：暗党最多 3 人，互相看得到当天选择。盟友同组办砸，扣得少（精简版最多扣 2，高级版扣一半）。', 'Simple: swear sisterhood with one of your rank or below, once a game. Advanced: a secret faction of up to three who see each other’s choice. Allies on a failed errand lose less (2 at most, or half).'],
      ['凤位大战（有皇后时）', 'The battle for the throne'],
      ['打掉凤威', 'Hurting her', '四种打法：她的差事办砸、宫斗牌打中她、挑战赢她、联名废后。3–4 人当天中任意一种，凤威 −1；5 人以上要同一天中两种才 −1。每天最多 −1。', 'Four ways: her errand fails, a scheme card hits her, someone beats her in a contest, or a petition carries. At 3–4 players any one costs her a point; from 5 players two different ones on the same day are needed. One point a day at most.'],
      ['📜 联名废后', '📜 The petition', `办差时选签或不签。其他人过半签了就成（9–10 人局有一半签就成）：签的人各 +${E.SIGN}。没成：名字公开，各 −${E.SIGN}。`, `Sign or not with your errand. If more than half of the others sign (at 9–10 players, half is enough), it carries: +${E.SIGN} each. If not, the names are read out: −${E.SIGN} each.`],
      ['最后一击', 'The last blow', `她掉光凤威那天出手的人（使绊子、宫斗牌、挑战），各 +${E.LAST_BLOW}。`, `Whoever struck on the day she fell (sabotage, scheme or contest) gets +${E.LAST_BLOW}.`],
      ['凤印：禁足', 'The seal: confine', '皇后每天禁足一人（不能连续两天同一人）：那人今天不能出牌、联名、花银两。', 'Each day the Empress confines one (not the same two days running): no card, signature or spending for her.'],
      ['凤印：日例', 'The seal: stipends', '还可以挑一人：赏（今天日例加倍）或扣（今天没有日例）。', 'She may also double one woman’s stipend, or stop it, for the day.'],
      ['位份', 'Ranks'],
      rank(0), rank(1), rank(2), rank(3), rank(4), rank(5), rank(6),
      ['皇后', 'Empress', `日例 ${E.RANKS[E.EMPRESS].pay} 两。恩宠要到 ${both(E.EMPRESS)[0]}，后位空着才封。只有一位。`, `Stipend ${E.RANKS[E.EMPRESS].pay}. Needs ${both(E.EMPRESS)[1]} favour and an empty throne. There is only one.`],
      ['太后', 'Empress Dowager', `皇后守住 ${E.REIGN} 天就是太后：游戏结束，她赢。`, `An Empress who lasts ${E.REIGN} days: the game ends and she wins.`],
      [`恩宠牌（两个版本都有，共 ${sum('favour')} 张）`, `Favour cards (both editions, ${sum('favour')})`],
      ...of('favour').map(card),
      [`宫斗牌（匿名，嫔以下不会中，共 ${sum('scheme')} 张）`, `Scheme cards (anonymous, never on anyone below Concubine, ${sum('scheme')})`],
      ...of('scheme').map(card),
      [`防御牌（自动生效，共 ${sum('ward')} 张）`, `Ward cards (they play themselves, ${sum('ward')})`],
      ...of('ward').map(card),
      [`挑战牌（高级版，当众比点数，共 ${sum('contest')} 张）`, `Contest cards (advanced, fought in the open, ${sum('contest')})`],
      ...of('contest').map(card),
      [`事件牌（高级版，早上抽到立刻发生，共 ${sum('event')} 张）`, `Event cards (advanced, they happen at once, ${sum('event')})`],
      ...of('event').map(card),
      [`特殊牌（高级版，共 ${sum('special')} 张）`, `Special cards (advanced, ${sum('special')})`],
      ...of('special').map(card),
      ['宫务风险（高级版）', 'Errand risk (advanced)'],
      tier('safe'), tier('mid'), tier('risk'),
    ],
    hidden: [
      ['恩宠是公开的，TV 上有恩宠榜；每个人手里几张牌也公开。牌面和银两只有自己看得到。', 'Favour and the number of cards are public. Which cards and how much silver only you can see.'],
      ['9–10 人局用两副牌：下面每种牌的张数都翻倍。', 'At 9–10 players two decks are used: twice the number of every card listed.'],
      ['宫斗牌是匿名的：TV 只说今天暗中出手几次，终局才公开是谁。', 'Schemes are anonymous: the TV says only how many there were, and names them at the end.'],
      ['使绊子只有把「本来能办成」的差事害砸才算绊成，恩宠第二天到账。', 'Sabotage counts only if the errand would have passed without it, and the favour arrives a day later.'],
      ['护身符挡下一张针对你的牌就用掉了。使绊子打的是一组人：组里任何一个有护身符或反咬一口的，都能挡下。', 'A ward is used up by the card it blocks. Sabotage aims at a team: any ward among them stops it.'],
      ['恩宠最多攒到下一级的门槛，每天最多升或降一级。掉到嫔以下，结盟作废。', 'Favour is capped at the next rank’s threshold, and you move one rank a day at most. Fall below Concubine and your alliances end.'],
      ['超时没选：差事自动补位，办差按「尽力」、不出牌、不联名。皇后超时没禁足，今天就没人禁足。', 'Out of time: you are placed on an errand, work hard, play nothing and sign nothing. An Empress out of time confines nobody.'],
    ],
  },
}
