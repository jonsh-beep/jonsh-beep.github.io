// Full rules for: beacon, letter, coup, avalon, werewolf, thief, liars, poker, undercover.
import { ROLES, TABLE, CARDS, HEROES, SECONDS, CHOICES, MERIT } from '../../mini/beacon/engine'
import { ROLES as SPIRITS, VALUES, copies, autoTarget } from '../../mini/letter/engine'
import { ACTIONS } from '../../mini/coup/engine'
import { TEAM_MS, VOTE_MS, QUEST_MS, RESULT_MS, SNIPE_MS } from '../../mini/avalon/engine'
import { NIGHT_MS, DAY_MS, VOTE_MS as WOLF_VOTE_MS, RESULT_MS as WOLF_RESULT_MS, nightMin, wolfCount } from '../../mini/werewolf/engine'
import { MAX_SEATS, HAND_NAMES, HAND_NAMES_EN } from '../../poker/engine'
import { SPEAK_SECONDS, maxBad } from '../../undercover/engine'
import { WORD_PAIRS, CATEGORIES } from '../../data/undercoverWords'
import { CATEGORY_EN } from '../../data/english/words'

const sec = (ms) => ms / 1000

// ---- 三国烽烟令 ----
const tableLine = (n, k) => Object.entries(TABLE[n].reduce((m, r) => ({ ...m, [r]: (m[r] || 0) + 1 }), {})).map(([r, c]) => `${ROLES[r][k]}×${c}`).join(' ')
const roleRow = (k, zh, en) => {
  const count = (n) => TABLE[n].filter((r) => r === k).length
  const sizes = Object.keys(TABLE).map(Number)
  return [ROLES[k].zh, ROLES[k].en,
    `${zh}（${sizes.map((n) => `${n}人局 ${count(n)} 个`).join('、')}）`,
    `${en} (${sizes.map((n) => `${count(n)} in a ${n}-player game`).join(', ')}).`]
}
const CARD_MORE = {
  strike: ['目标在你的攻击范围内才能选。对方有 15 秒出「格挡」。', 'The target must be within your attack range. They have 15 seconds to Block.'],
  block: ['只能在被要求时出，不能在自己回合主动用。', 'Only played when asked; you cannot use it on your own turn.'],
  elixir: ['自己回合只有受伤时能给自己用（华佗可给任何受伤的人）。', 'On your turn you can use it only on yourself when hurt (Hua Tuo: on anyone hurt).'],
  supply: ['不能被「破计」挡。', 'Counterplot cannot stop it.'],
  raid: ['不能选自己，不限距离。对方有装备或判定区牌时，你可以指定拿哪一张；选手牌则随机抽一张。', 'Others only, any distance. You may choose a piece of gear or a judging-area card; a hand card is picked at random.'],
  seize: ['拿到的牌进你的手牌，判定区的牌也能拿。指定方法同「拆营」。', 'The card goes into your hand, even one from a judging area. Chosen the same way as Sabotage.'],
  volley: ['从你的下一位起按座位依次结算。', 'Resolved seat by seat, starting with the player after you.'],
  drums: ['应战出的「突刺」不算进每回合的张数。', 'A Strike used to answer does not count toward your limit.'],
  duel: ['不限距离。对方先出。伤害固定 1 点。', 'Any distance. The target answers first. Damage is always 1.'],
  feast: ['也包括你自己，体力不会超过上限。不能被「破计」挡。', 'Includes you; nobody goes above maximum. Counterplot cannot stop it.'],
  harvest: ['每人 15 秒挑一张，超时拿第一张。不能被「破计」挡。', '15 seconds each; on timeout you take the first card. Counterplot cannot stop it.'],
  negate: ['只在系统问你时出，10 秒内决定。', 'Played only when the game asks you; 10 seconds to decide.'],
  revelry: ['不限距离。同一人判定区里不能有两张。', 'Any distance. A player cannot hold two of them.'],
  famine: ['同一人判定区里不能有两张。', 'A player cannot hold two of them.'],
  thunder: ['放下时不会生效，下次你的回合才判定。不算任何人造成的伤害。', 'Nothing happens until your next turn. Its damage is counted against nobody.'],
  spear: ['武器栏。', 'Weapon slot.'],
  longbow: ['武器栏。', 'Weapon slot.'],
  repeater: ['武器栏。攻击范围是 1。', 'Weapon slot. Attack range is 1.'],
  breaker: ['武器栏。「藤甲」挡不住你的「突刺」。', 'Weapon slot. Rattan Armour cannot stop your Strikes.'],
  armor: ['防具栏。只对「突刺」有效，对「箭雨」无效。', 'Armour slot. Works against Strikes only, not Arrow Volley.'],
  shield: ['防具栏。挡不住「突刺」。', 'Armour slot. Does not stop Strikes.'],
  steed: ['进攻马栏。', 'Attack horse slot.'],
  wagon: ['防御马栏。', 'Guard horse slot.'],
}
const cardRows = (types) => Object.entries(CARDS).filter(([, c]) => types.includes(c.type)).map(([k, c]) => [c.zh, c.en, `${c.n} 张。${c.text[0]}${CARD_MORE[k][0]}`, `${c.n} in the deck. ${c.text[1]} ${CARD_MORE[k][1]}`])
const DECK = Object.values(CARDS).reduce((s, c) => s + c.n, 0)
const heroRows = Object.values(HEROES).map((h) => [h.zh, h.en,
  `体力 ${h.hp}。主技「${h.skill[0]}」：${h.text[0]}副技二选一：${h.second.map((k) => SECONDS[k].zh).join(' / ')}。`,
  `${h.hp} health. Main skill ${h.skill[1]}: ${h.text[1]} Second skill, one of: ${h.second.map((k) => SECONDS[k].en).join(' / ')}.`])

const beacon = {
  win: [
    ['君主一倒下，游戏立刻结束。这时场上只剩密探一人，密探胜；否则叛军胜（就算叛军已经全部倒下）。', 'The game ends the moment the Lord falls. If the Spy is the only one left standing, the Spy wins; otherwise the Rebels win (even if every Rebel has already fallen).'],
    ['叛军和密探全部倒下，君主和近卫胜。', 'When every Rebel and the Spy have fallen, the Lord and the Guards win.'],
    ['同一阵营一起赢，已经倒下的队友也算赢。没有回合上限，也没有平局。', 'A side wins together, fallen team mates included. There is no turn limit and no draw.'],
    [`战功（只用来排名，不决定胜负）：每造成 1 点伤害 +${MERIT.damage}，每帮别人回复 1 点 +${MERIT.rescue}，击倒一人 +${MERIT.kill}，获胜方每人 +${MERIT.win}。打到队友也照样加分。`, `Merit (a ranking only, it does not decide the winner): +${MERIT.damage} per damage dealt, +${MERIT.rescue} per health restored to someone else, +${MERIT.kill} for felling a player, +${MERIT.win} each for winning. Hurting a team mate still scores.`],
  ],
  items: [
    ['身份', 'Roles'],
    roleRow('lord', '身份公开，体力上限 +1，第一个行动。除掉所有叛军和密探', 'Shown to all, +1 health, moves first. Remove every Rebel and the Spy'),
    roleRow('guard', '身份保密。保护君主，君主阵营赢你就赢', 'Secret. Protect the Lord; you win when the Lord’s side wins'),
    roleRow('rebel', '身份保密。让君主倒下', 'Secret. Bring down the Lord'),
    roleRow('spy', '身份保密。先活到其他人都出局，最后单独击败君主', 'Secret. Outlive everyone, then beat the Lord last'),
    ['人数配置', 'Who is at the table'],
    ...Object.keys(TABLE).map((n) => [`${n} 人局`, `${n} players`, tableLine(n, 'zh'), tableLine(n, 'en')]),
    ['武将（君主体力再 +1）', 'Heroes (the Lord has +1 health)'],
    ...heroRows,
    ['副技', 'Second skills'],
    ...Object.values(SECONDS).map((s) => [s.zh, s.en, s.text[0], s.text[1]]),
    [`基本牌（整副牌共 ${DECK} 张）`, `Basic cards (${DECK} cards in the whole deck)`],
    ...cardRows(['basic']),
    ['锦囊牌', 'Tricks'],
    ...cardRows(['trick']),
    ['延时锦囊（放进判定区）', 'Delayed tricks (judging area)'],
    ...cardRows(['delayed']),
    ['装备牌（每栏一件）', 'Equipment (one per slot)'],
    ...cardRows(['weapon', 'armor', 'minus', 'plus']),
    ['花色和判定', 'Suits and judging'],
    ['花色点数', 'Suit and number', '每张牌有花色 ♠♥♣♦ 和点数 A–K。四种花色平均分。', 'Every card has a suit ♠♥♣♦ and a number A–K. The four suits are shared out evenly.'],
    ['判定区', 'Judging area', '延时锦囊放在这里。轮到这个人时先翻牌结算，后放的先算。', 'Delayed tricks wait here. At that player’s turn each is settled by flipping a card, newest first.'],
    ['按钮', 'Buttons'],
    ['使用 / 点目标', 'Use it / pick a target', '先点手牌，再点「使用」或点一个目标，牌才打出。', 'Tap a card, then tap Use it or a target to play it.'],
    ['结束回合', 'End turn', '出完牌后点它。手牌超过上限时要先弃牌。', 'Tap when you are done. If you hold too many cards you discard first.'],
    ['不出（受伤） / 不救 / 不挡', 'Take the hit / Let them fall / Let it happen', '别人问你要不要回应时，点它表示不出牌。', 'Tap it to answer with nothing when the game asks you.'],
    ['弃掉', 'Discard', '选够指定张数后点它。', 'Tap after picking exactly the number asked.'],
    ['东风（技能按钮）', 'East Wind (skill button)', '只有周瑜有。每回合一次：选 2 张手牌丢掉，让另一人失去 1 点体力。不限距离，不能格挡。', 'Zhou Yu only. Once a turn: give up 2 cards and another player loses 1 health. Any distance; it cannot be blocked.'],
    ['身份牌按钮', 'Role card button', '点一下把自己的身份藏起来，再点一下显示。', 'Tap to hide your role, tap again to show it.'],
    ['我的战功', 'My merit', '展开看战功排名和最近战况。', 'Opens the merit ranking and recent history.'],
  ],
  hidden: [
    [`选将：君主先选并公开。之后其他人分批选，每批最多 3 人，每人 ${CHOICES} 选 1。限时 30 秒，超时随机选武将和它的第一个副技。`, `Hero picking: the Lord picks first, in the open. The others then pick in groups of up to 3, each from ${CHOICES} heroes. 30 seconds; on timeout you get a random hero with its first second skill.`],
    ['每人起手 4 张。君主先走，然后按座位轮流。回合顺序：判定、摸 2 张、出牌、弃牌。', 'Everyone starts with 4 cards. The Lord goes first, then seat order. A turn is: judging, draw 2, play, discard.'],
    ['出牌限时 45 秒，每出一张牌或用技能后重新计时。超时自动结束回合。', 'You have 45 seconds to play, restarted after every card or skill. On timeout your turn ends.'],
    ['回应限时：格挡和应战 15 秒（超时就受伤），救人 12 秒（超时不救），破计 10 秒（超时不挡），丰收 15 秒。', 'Answer limits: Block or Strike 15 s (timeout takes the hit), rescue 12 s (timeout means no), Counterplot 10 s (timeout means no), Harvest 15 s.'],
    ['弃牌限时 20 秒，超时随机丢掉多出的牌。', 'Discarding has 20 seconds; on timeout the extra cards are thrown away at random.'],
    ['手牌上限 = 当前体力。孙权 +2，副技「储备」+1。', 'Hand limit = your current health. Sun Quan +2, Stockpile +1.'],
    ['每回合一张「突刺」。「追击」可出 2 张，「连弩」不限。', 'One Strike per turn. Follow-up allows 2; the Repeating Crossbow removes the limit.'],
    ['距离只数还活着的人，走较近的一边。装备和副技的加减可叠加，最少是 1。空手范围 1，黄忠再 +2。', 'Distance counts living players only, the shorter way round. Gear and skill changes stack; never below 1. Bare hands reach 1; Huang Zhong adds 2.'],
    ['「破计」可挡：拆营、夺取、单挑、箭雨、战鼓、笙歌、断粮、天雷。系统只问手里有「破计」的人，先问目标，再按座位问。出锦囊的人不能挡自己这张。一张就够，不能反挡。', 'Counterplot stops Sabotage, Seize, Duel, Volley, Drums, Revelry, Famine and Thunder. Only holders are asked: the target first, then seat order. The trick’s user cannot stop it. One is enough and it cannot be countered.'],
    ['箭雨和战鼓对每个人分开算，一张「破计」只救一个人。延时锦囊在判定时才问要不要挡。', 'Volley and Drums are settled player by player, so one Counterplot saves one person. Delayed tricks are challenged when they are judged, not when placed.'],
    ['被挡掉的「天雷」不会消失，而是传给下一位。没有中招的也传给下一位还没有天雷的人。', 'A countered Thunderbolt does not vanish: it moves on. One that misses also passes to the next player not already holding one.'],
    ['濒死时从当前回合的人开始，只问手里有「灵药」的人。体力低于 0 要补到 1 以上才活。', 'When someone is falling, only Elixir holders are asked, starting with the current player. Below 0 health you need enough Elixirs to get back above 0.'],
    ['倒下后身份公开，手牌、装备、判定区全部丢掉。', 'A fallen player’s role is shown; hand, gear and judging cards are all discarded.'],
    ['击倒叛军的人摸 3 张（叛军打叛军也算）。君主击倒近卫，丢掉全部手牌和装备。天雷击倒的没有奖惩。', 'Whoever fells a Rebel draws 3 (even another Rebel). A Lord who fells a Guard loses every hand card and item. A Thunderbolt kill gives no reward or penalty.'],
    ['张飞的弃牌是随机的，发生在救人之前，可能丢掉你的「灵药」。', 'Zhang Fei’s forced discard is random and happens before any rescue, so it can take your Elixir.'],
    ['貂蝉的闪避会悄悄生效，「破甲剑」也躲得掉。关羽的 2 点伤害只算「突刺」。曹操每次造成伤害摸 1 张，不按点数。', 'Diaochan’s dodge works by itself, even against the Armour Breaker. Guan Yu’s 2 damage applies to Strikes only. Cao Cao draws 1 per hit, not per point.'],
    ['新装备会顶掉同一栏的旧装备。牌堆抽完，弃牌堆洗回来。', 'New gear replaces the old one in that slot. When the deck runs out the discards are shuffled back.'],
    ['房主点「跳过 / 下一步」等于当前限时到了。掉线的人也按超时处理。可以加电脑玩家。', 'The host’s Skip / next button acts like the clock running out. A disconnected player is handled by timeouts. Computer players can fill seats.'],
  ],
}

// ---- 妖灵密信 ----
const SPIRIT_MORE = {
  1: ['猜 2–8 中的一个。猜错什么都不发生。', 'Guess a number from 2 to 8. A wrong guess does nothing.'],
  2: ['只有你自己看得到。', 'Only you see it.'],
  3: ['双方都看到对方的牌。点数一样，谁也不出局。', 'Both see each other’s card. Equal cards: nobody is out.'],
  4: ['别人这段时间不能选你。', 'Nobody can target you until then.'],
  5: ['弃掉的牌不发动效果。弃掉的是灵主则出局。牌堆空了，就拿开局盖着移出的那张。', 'The discarded card has no effect. Discarding the Spirit Heart puts them out. If the deck is empty they take the card set aside face down.'],
  6: ['双方都知道换了什么。', 'Both know what was swapped.'],
  7: ['打出去本身没有效果。没有 5、6 时也可以自愿打。', 'Playing it does nothing. You may also play it when you are not forced.'],
  8: ['最大的牌。留到最后比大小很强。', 'The highest card, strong if you still hold it at the end.'],
}
const letter = {
  win: [
    ['一局结束有两种：只剩 1 人没出局；或牌堆抽完、当前这张打完后比手牌。', 'A round ends when only 1 player is left, or when the deck is empty after a card has been played and hands are compared.'],
    ['比大小时手牌点数最大的人赢。平手就比各自打出和弃掉的点数总和，大的赢。还是平手，平手的人各得 1 枚信物。', 'The highest card wins. A tie goes to the larger total of cards you have played or discarded. Still tied: each tied player gets a token.'],
    [`比赛：信物达到目标、并且独自领先的人获胜。并列第一时继续打。`, 'Match: reach the target AND lead alone. If the top is shared, play on.'],
    [`目标默认自动：2 人 ${autoTarget(2)} 枚，3 人 ${autoTarget(3)} 枚，4–6 人 ${autoTarget(4)} 枚。房主也可设 3、4、5、7。`, `The default target is automatic: ${autoTarget(2)} tokens with 2 players, ${autoTarget(3)} with 3, ${autoTarget(4)} with 4–6. The host can set 3, 4, 5 or 7.`],
  ],
  items: [
    ['角色牌（数字就是点数）', 'Role cards (the number is its strength)'],
    ...VALUES.map((v) => [`${v} ${SPIRITS[v].zh}`, `${v} ${SPIRITS[v].en}`,
      `${copies(4)[v - 1]} 张（5–6 人局 ${copies(5)[v - 1]} 张）。${SPIRITS[v].tip[0]}。${SPIRIT_MORE[v][0]}`,
      `${copies(4)[v - 1]} in the deck (${copies(5)[v - 1]} with 5–6 players). ${SPIRITS[v].tip[1]}. ${SPIRIT_MORE[v][1]}`]),
    ['桌面和按钮', 'Table and buttons'],
    ['信物 💌', 'Token 💌', '赢一局得 1 枚。', 'You get 1 for winning a round.'],
    ['牌堆 🂠', 'Deck 🂠', '显示还剩几张。', 'Shows how many cards are left.'],
    ['移出的牌', 'Removed cards', '每局先盖住拿走 1 张。2 人局再公开拿走 3 张。', 'Each round 1 card is set aside face down. With 2 players 3 more are removed face up.'],
    ['打出', 'Play', '点手牌、选目标（铃铛精还要选猜的身份）。只需选目标的牌，点目标就直接打出。', 'Tap a card and a target (Bell Sprite also needs a guess). For cards that only need a target, tapping the player plays it.'],
    ['下一局', 'Next round', '房主点它马上开下一局。', 'The host taps it to start the next round at once.'],
    ['角色一览', 'All roles', '手机上可随时展开查看。', 'Can be opened on your phone at any time.'],
  ],
  hidden: [
    ['手里 1 张，轮到你抽 1 张，打出 2 张中的 1 张。2–6 人玩。', 'You hold 1 card; on your turn draw 1 and play 1 of the 2. For 2–6 players.'],
    ['每回合 45 秒。超时系统打出点数较小的牌（必须出月姬时出月姬），随机选目标、随机猜。', 'A turn has 45 seconds. On timeout the game plays your lower card (the Moon Maiden if forced), with a random target and guess.'],
    ['第一局随机先手，之后上一局赢家先手。', 'The first starter is random; after that the last round’s winner starts.'],
    ['荷叶仙保护到你下次回合开始。', 'Lotus Fairy protection lasts until your next turn begins.'],
    ['对手全部受保护时，1、2、3、6 打出后无效果；风狸只能选自己。', 'If every rival is protected, cards 1, 2, 3 and 6 do nothing, and Gale Fox must target you.'],
    ['出局的人手牌翻开进弃牌区，这一局不能再行动，下一局回来。', 'A player who is out shows their card, sits out the round and returns next round.'],
    ['结算画面 12 秒后自动开下一局；房主点按钮或大家都点「准备好了」可提前。', 'The result screen moves on after 12 seconds, sooner if the host taps or everyone is ready.'],
    ['房主点「跳过 / 下一步」会替当前玩家自动出牌。可以加电脑玩家。', 'The host’s Skip / next auto-plays for the current player. Computer players can fill seats.'],
  ],
}

// ---- 政变 ----
const coup = {
  win: [
    ['最后一个手里还有没翻开角色牌的人获胜。', 'The last player with a face-down character card wins.'],
    ['每人 2 张牌，两张都翻开就出局。没有分数，也没有平局。', 'You have 2 cards; lose both and you are out. No points and no ties.'],
  ],
  items: [
    ['角色（3–6 人每种 3 张，7–8 人每种 4 张）', 'Characters (3 of each with 3–6 players, 4 of each with 7–8)'],
    ['公爵 👑', 'Duke 👑', '征税 +3 币。可以阻挡别人的外援。', 'Tax: take 3 coins. Can block anyone’s Foreign Aid.'],
    ['刺客 🗡️', 'Assassin 🗡️', `刺杀：付 ${ACTIONS.assassinate.cost} 币，让一人失去 1 张牌。`, `Assassinate: pay ${ACTIONS.assassinate.cost} coins and one player loses a card.`],
    ['队长 ⚓', 'Captain ⚓', '偷窃：从一人拿最多 2 币。可以阻挡别人偷你。', 'Steal: take up to 2 coins from a player. Can block a steal aimed at you.'],
    ['大使 📜', 'Ambassador 📜', '换牌：从牌堆抽 2 张，从中和自己现有的牌里挑回原来的张数。可以阻挡别人偷你。', 'Exchange: draw 2, then keep as many cards as you had from the whole lot. Can block a steal aimed at you.'],
    ['女伯爵 💃', 'Contessa 💃', '没有行动。可以阻挡对你的刺杀。', 'No action. Blocks an assassination aimed at you.'],
    ['行动', 'Actions'],
    ['收入 +1', 'Income +1', '拿 1 币。不能质疑，不能阻挡。', 'Take 1 coin. Cannot be challenged or blocked.'],
    ['外援 +2', 'Foreign Aid +2', '拿 2 币。任何别人都可以用公爵阻挡。', 'Take 2 coins. Any other player may block with the Duke.'],
    [`政变（${ACTIONS.coup.cost} 币）`, `Coup (${ACTIONS.coup.cost})`, `付 ${ACTIONS.coup.cost} 币，指定一人失去 1 张牌。不能质疑，不能阻挡。`, `Pay ${ACTIONS.coup.cost} coins; the target loses a card. Cannot be challenged or blocked.`],
    ['👑 征税 +3', '👑 Tax +3', '声称公爵，拿 3 币。可被质疑。', 'Claim Duke, take 3 coins. Can be challenged.'],
    [`🗡️ 刺杀（${ACTIONS.assassinate.cost} 币）`, `🗡️ Assassinate (${ACTIONS.assassinate.cost})`, '声称刺客。可被质疑；目标可用女伯爵阻挡。', 'Claim Assassin. Can be challenged; the target may block with the Contessa.'],
    ['⚓ 偷窃 +2', '⚓ Steal +2', '声称队长。可被质疑；目标可用队长或大使阻挡。', 'Claim Captain. Can be challenged; the target may block with the Captain or Ambassador.'],
    ['📜 换牌', '📜 Exchange', '声称大使。可被质疑，不能阻挡。', 'Claim Ambassador. Can be challenged, cannot be blocked.'],
    ['按钮', 'Buttons'],
    ['质疑！', 'Challenge!', '说对方没有那个角色。对方有：你失去 1 张牌，行动或阻挡照常。对方没有：对方失去 1 张牌，这个行动或阻挡作废。', 'Say they do not have that character. They do: you lose a card and it goes ahead. They do not: they lose a card and the action or block fails.'],
    ['相信他', 'Let it go', '不质疑。所有可质疑的人都点了，就马上继续。', 'No challenge. Once everyone who can has tapped it, the game moves on.'],
    ['阻挡 / 不阻挡', 'Block / Allow', '声称一个能挡的角色（可以说谎），或放行。', 'Claim a blocking character (you may lie), or allow it.'],
    ['弃牌选择', 'Choose a card to lose', '你有 2 张时自己选翻开哪张。', 'With 2 cards left, you choose which one to reveal.'],
    ['保留 / 确认', 'Keep / Confirm', '换牌时点选要留的牌，再确认。', 'During an exchange, tap the cards to keep, then confirm.'],
    ['金币 🪙', 'Coins 🪙', '开局每人 2 枚，大家都看得见，没有上限。', 'Everyone starts with 2, shown to all, no upper limit.'],
  ],
  hidden: [
    ['3–8 人。先手随机。', '3–8 players. A random player starts.'],
    ['回合开始时有 10 币或以上，只能政变。', 'If you have 10 or more coins you must Coup.'],
    ['行动限时 50 秒。超时自动收入；如果有 10 币以上，自动政变座位顺序中第一个别人。', 'An action has 50 seconds. Timeout takes Income; with 10+ coins it Coups the first other player in seat order.'],
    ['质疑、阻挡、质疑阻挡各 15 秒。超时视为不质疑、不阻挡；对阻挡没人质疑，阻挡生效。', 'Challenge, block and challenge-the-block each last 15 seconds. Silence means no challenge and no block; an unchallenged block stands.'],
    ['选弃牌和换牌各 30 秒。超时翻开第一张未翻的牌；换牌则保留原来的牌。', 'Losing a card and exchanging have 30 seconds. Timeout reveals your first face-down card; an exchange keeps your old cards.'],
    ['有那张牌就自动亮出证明，不能故意认输。证明后那张牌洗回牌堆，换一张新的（可能还是同一种）。', 'If you have the claimed card it is proven automatically. That card is shuffled back and you draw a new one (it may be the same kind).'],
    ['多人想质疑时，先点的人算数。', 'If several want to challenge, the first tap counts.'],
    ['有角色声称的行动，先过质疑，再过阻挡。', 'A claimed action goes through the challenge window first, then the block window.'],
    ['刺客的 3 币：被质疑戳穿才退回；被女伯爵挡住不退。', 'The Assassin’s 3 coins come back only if the claim is caught as a lie; a block keeps them.'],
    ['一次可能输 2 张：质疑刺客失败又被刺杀，或假装女伯爵阻挡被戳穿。', 'You can lose 2 cards at once: fail a challenge against the Assassin and then get hit, or be caught faking a Contessa block.'],
    ['偷窃只能拿对方现有的币，对方 0 币也能偷（什么都拿不到）。', 'Steal takes only what they have; you may target a player with 0 coins and get nothing.'],
    ['翻开的牌一直公开。房主点「跳过 / 下一步」等于限时到了。可以加电脑玩家。', 'Lost cards stay face up. The host’s Skip / next acts like a timeout. Computer players can fill seats.'],
  ],
}

// ---- 阿瓦隆 ----
const avalon = {
  win: [
    ['好人：成功 3 个任务，而且刺客没指中梅林。', 'Good wins with 3 successful quests, as long as the Assassin then misses Merlin.'],
    ['坏人：任意一种就赢：3 个任务失败；连续 5 次组队被否决；好人成功 3 次后刺客指中梅林。', 'Evil wins in any of three ways: 3 failed quests; 5 rejected teams in a row; or the Assassin names Merlin after good’s 3rd success.'],
    ['按阵营一起赢。最多 5 个任务，没有平局。', 'The whole side wins together. At most 5 quests, no draws.'],
  ],
  items: [
    ['好人', 'Good'],
    ['梅林 🧙', 'Merlin 🧙', '1 人。看得到全部坏人。要藏好，否则被刺客指认。', 'Always 1. Sees every evil player. Stay hidden from the Assassin.'],
    ['派西维尔 🛡️', 'Percival 🛡️', '1 人。看到两位「法师」：梅林和莫甘娜，但分不清谁是谁。', 'Always 1. Sees two wizards, Merlin and Morgana, without knowing which is which.'],
    ['忠臣 ⚔️', 'Loyal Servant ⚔️', '其余好人。没有信息。人数：5 人局 1、6 人局 2、7 人局 2、8 人局 3、9 人局 4、10 人局 4。', 'The rest of the good side, no information. Count by players: 5→1, 6→2, 7→2, 8→3, 9→4, 10→4.'],
    ['坏人', 'Evil'],
    ['刺客 🗡️', 'Assassin 🗡️', '1 人。认识坏人同伴。好人成功 3 次后，指认一次梅林。', 'Always 1. Knows the evil team. After good’s 3rd success, names Merlin once.'],
    ['莫甘娜 🧙‍♀️', 'Morgana 🧙‍♀️', '1 人。在派西维尔眼里像梅林。认识坏人同伴。', 'Always 1. Looks like Merlin to Percival. Knows the evil team.'],
    ['爪牙 😈', 'Minion 😈', '认识坏人同伴。人数：5–6 人局 0、7–9 人局 1、10 人局 2。', 'Knows the evil team. Count: none with 5–6 players, 1 with 7–9, 2 with 10.'],
    ['任务人数（第 1–5 个任务）', 'Team size for quests 1–5'],
    ['5 人', '5 players', '坏人 2。队伍：2、3、2、3、3。', '2 evil. Teams: 2, 3, 2, 3, 3.'],
    ['6 人', '6 players', '坏人 2。队伍：2、3、4、3、4。', '2 evil. Teams: 2, 3, 4, 3, 4.'],
    ['7 人', '7 players', '坏人 3。队伍：2、3、3、4、4。第 4 个任务要 2 张破坏才失败。', '3 evil. Teams: 2, 3, 3, 4, 4. Quest 4 needs 2 Fails.'],
    ['8–10 人', '8–10 players', '坏人：8、9 人局 3 个，10 人局 4 个。队伍：3、4、4、5、5。第 4 个任务要 2 张破坏。', '3 evil with 8 or 9, 4 with 10. Teams: 3, 4, 4, 5, 5. Quest 4 needs 2 Fails.'],
    ['按钮和标记', 'Buttons and markers'],
    ['按住查看身份', 'Hold to see your role', '按住看身份和你认识的人，松手就藏起来。', 'Hold to see your role and who you know; let go to hide.'],
    ['提交队伍', 'Propose team', '队长选够人数后提交。队长可以选自己，也可以不选。', 'The leader picks the exact number and submits. Including yourself is optional.'],
    ['赞成 👍 / 反对 👎', 'Approve 👍 / Reject 👎', '所有人投。赞成超过一半才通过。', 'Everyone votes. More than half must approve.'],
    ['成功 ✔ / 破坏 ✖', 'Success ✔ / Fail ✖', '只有队员选。好人只能选成功，坏人两个都能选。', 'Only the team chooses. Good can only pick Success; evil can pick either.'],
    ['指认梅林', 'Name Merlin', '只有刺客能点，点一个别人就定了。', 'Only the Assassin; one tap on another player is final.'],
    ['任务圆圈', 'Quest circles', '数字是需要几人；✔ 成功、✖ 失败；×2 表示要 2 张破坏。', 'The number is the team size; ✔ success, ✖ failure; ×2 means two Fails are needed.'],
    ['被否决 x/5', 'Rejects x/5', '连续被否决次数。到 5 坏人赢。', 'Rejections in a row. At 5, evil wins.'],
  ],
  hidden: [
    ['5–10 人。没有人会出局。', '5–10 players. Nobody is ever eliminated.'],
    ['第一任队长随机。每次任务结束或队伍被否决，队长换下一位。', 'The first leader is random. Leadership passes after every quest and every rejection.'],
    [`组队 ${sec(TEAM_MS)} 秒。超时系统随机组队（可能没有队长），直接投票。`, `Team building: ${sec(TEAM_MS)} seconds. Timeout picks a random team (maybe without the leader) and goes to the vote.`],
    [`投票 ${sec(VOTE_MS)} 秒。没投的算赞成。`, `Voting: ${sec(VOTE_MS)} seconds. Not voting counts as Approve.`],
    [`任务 ${sec(QUEST_MS)} 秒。没选的算成功。`, `Quest: ${sec(QUEST_MS)} seconds. Not choosing counts as Success.`],
    [`刺杀 ${sec(SNIPE_MS)} 秒。超时系统随机指认一个好人，可能正好是梅林。`, `Assassination: ${sec(SNIPE_MS)} seconds. Timeout names a random good player, who may be Merlin.`],
    ['平票算否决。任务队伍一旦通过，否决计数清零。', 'A tied vote is a rejection. An approved team resets the rejection count.'],
    ['投票结果公开。任务里只公布有几张破坏，不公布是谁。', 'Votes are shown to all. A quest shows only how many Fails, never whose.'],
    ['最后一个人交之前，投票和任务选择都能改。', 'You can change your vote or quest card until the last one is in.'],
    [`否决画面和任务结果各停 ${sec(RESULT_MS)} 秒，大家都点「准备好了」可提前。房主可跳过任何阶段。可以加电脑玩家。`, `The rejection and quest result screens last ${sec(RESULT_MS)} seconds, sooner if everyone is ready. The host can skip any stage. Computer players can fill seats.`],
  ],
}

// ---- 狼人杀 ----
const wolves = `${wolfCount(5)} 狼（5–7 人）、${wolfCount(8)} 狼（8–9 人）、${wolfCount(10)} 狼（10–12 人）`
const wolvesEn = `${wolfCount(5)} with 5–7 players, ${wolfCount(8)} with 8–9, ${wolfCount(10)} with 10–12`
const werewolf = {
  win: [
    ['好人：所有狼人出局。', 'Good wins when every wolf is out.'],
    ['狼人：活着的狼人数 ≥ 活着的其他人数。', 'Wolves win when living wolves are equal to or more than everyone else alive.'],
    ['每晚死人后和每次投票后立刻判断。阵营一起赢，出局的人也算。', 'Checked right after each night and each vote. The whole team wins, including players already out.'],
  ],
  items: [
    ['身份', 'Roles'],
    ['狼人 🐺', 'Werewolf 🐺', `${wolves}。认识同伴。每晚选一个人杀掉。`, `${wolvesEn}. Know each other. Pick a victim each night.`],
    ['预言家 🔮', 'Seer 🔮', '总有 1 人。每晚查一个别人是不是狼人，结果天亮后记在自己手机上。', 'Always 1. Checks another player each night; the answer is listed on their phone after the night ends.'],
    ['守卫 🛡️', 'Guard 🛡️', '6 人及以上才有，1 人。每晚守一人（可守自己），被守的人当晚不会被狼杀。不能连续两晚守同一人。', 'Only with 6+ players, 1 of them. Protects one player (self allowed) from the wolves that night. Not the same player two nights in a row.'],
    ['村民 🧑‍🌾', 'Villager 🧑‍🌾', '其余的人。没有技能。晚上手机上的选择是假的。', 'Everyone else. No power. Their night picker is a decoy.'],
    ['流程', 'Phases'],
    ['夜晚 🌙', 'Night 🌙', '游戏从夜晚开始。大家都在手机上点一个人。', 'The game starts at night. Everyone taps a player on their phone.'],
    ['讨论 ☀️', 'Discussion ☀️', '电视公布昨晚谁死了（不公开身份），当面讨论。', 'The TV says who died (role not shown). Talk face to face.'],
    ['投票 🗳️', 'Vote 🗳️', '投一个活着的别人，或弃票。票数第一且唯一的人被放逐。', 'Vote for another living player, or abstain. A sole top vote-getter is banished.'],
    ['结果', 'Result', '被放逐的人公开身份。', 'The banished player’s role is shown.'],
    ['按钮', 'Buttons'],
    ['按住查看身份', 'Hold to see your role', '按住才显示。狼人还能看到同伴名字。', 'Shown only while held. Wolves also see their pack.'],
    ['弃票', 'Abstain', '不投任何人。', 'Vote for nobody.'],
    ['同伴选择', 'Pack picks', '狼人能看到同伴今晚点了谁。', 'Wolves see whom their pack has picked tonight.'],
    ['准备好了，继续', 'Ready, carry on', '讨论和结果画面出现。所有真人（包括已出局的）都点了就提前进入下一步。', 'Appears in discussion and result screens. When every human (including those who are out) taps it, the game moves on.'],
  ],
  hidden: [
    ['5–12 人。', '5–12 players.'],
    [`夜晚最长 ${sec(NIGHT_MS)} 秒。就算大家都选完了，也至少过 ${sec(nightMin(5))} 秒（5 人）或 ${sec(nightMin(6))} 秒（6 人以上）才天亮。`, `A night lasts at most ${sec(NIGHT_MS)} seconds, and at least ${sec(nightMin(5))} seconds (5 players) or ${sec(nightMin(6))} (6+), even if everyone has acted.`],
    ['狼人意见不同时，得票最多的人被杀；并列则随机。没有狼人选人，就没人死。', 'If wolves disagree, the most-picked player dies; ties are random. If no wolf picks, nobody dies.'],
    ['狼人可以选狼人，包括自己。', 'Wolves are allowed to pick a wolf, even themselves.'],
    ['预言家、守卫超时没选，这晚就没有查验或保护。', 'If the Seer or Guard does not pick in time, there is no check or protection that night.'],
    [`讨论 ${sec(DAY_MS)} 秒，投票 ${sec(WOLF_VOTE_MS)} 秒，结果 ${sec(WOLF_RESULT_MS)} 秒。`, `Discussion ${sec(DAY_MS)} seconds, vote ${sec(WOLF_VOTE_MS)} seconds, result ${sec(WOLF_RESULT_MS)} seconds.`],
    ['没投票和弃票都不计数。最高票并列或全部弃票，没人出局。', 'Missing and abstain votes do not count. A tie for the most, or all abstaining, banishes nobody.'],
    ['最后一票投出前可以改票。不能投自己。投票后电视公开谁投了谁。', 'You can change your vote until the last one is in. No self-votes. The TV then shows who voted for whom.'],
    ['出局的人不能再行动或投票。身份死于夜晚的要到游戏结束才公开。', 'Players who are out cannot act or vote. A night victim’s role stays hidden until the game ends.'],
    ['电视自动当主持。预言家或守卫出局了，也照样喊他们，免得暴露。', 'The TV is the narrator. It still calls the Seer and Guard after they are out, so nothing is given away.'],
    ['房主点「跳过 / 下一步」可直接进下一阶段。掉线的人按超时处理。可以加电脑玩家。', 'The host’s Skip / next jumps to the next stage. A disconnected player is handled by timeouts. Computer players can fill seats.'],
  ],
}

// ---- 怪盗大逃亡 ----
const thief = {
  win: [
    ['侦探胜：侦探行动后，任何一名侦探和怪盗在同一站。所有侦探一起赢。', 'Detectives win if, after they move, any of them is on the thief’s station. They all win together.'],
    ['侦探胜：轮到怪盗时没有任何能走的路（车票用完或被侦探堵住）。', 'Detectives also win if the thief has no legal move at the start of a turn (no tickets, or blocked).'],
    ['怪盗胜：最后一回合侦探走完还没抓到。回合数 12、15 或 18（默认 15）。', 'The thief wins by not being caught after the detectives move on the last turn. 12, 15 or 18 turns (default 15).'],
  ],
  items: [
    ['身份', 'Roles'],
    ['怪盗 🦹', 'Phantom Thief 🦹', '随机 1 人。大家知道是谁，但看不到他在哪。靠车票移动。', 'One random player. Everyone knows who, not where. Moves using tickets.'],
    ['侦探 🕵️', 'Detectives 🕵️', '其余所有人。不用车票，每回合走一步或不动。', 'Everyone else. No tickets; each turn move one link or stay.'],
    ['地图和交通', 'Map and transport'],
    ['车站', 'Stations', '20 个车站，4 行 5 列，编号 1–20（第一行 1–5）。', '20 stations in 4 rows of 5, numbered 1–20 (top row 1–5).'],
    ['🚕 出租车（黄线）', '🚕 Taxi (yellow)', '走到上下左右紧挨的车站。怪盗有 10 张票。', 'To the station next door (up, down, left, right). The thief has 10 tickets.'],
    ['🚌 公交（绿线）', '🚌 Bus (green)', '只在单数车站之间，沿直线横着或竖着跳 2 格。怪盗有 6 张票。', 'Only between odd-numbered stations, two places along a row or column. The thief has 6 tickets.'],
    ['🚇 地铁（红虚线）', '🚇 Subway (red dashed)', '1–8、8–13、13–20、5–20、5–11、11–16、1–16、8–16。怪盗有 3 张票。', 'Links 1–8, 8–13, 13–20, 5–20, 5–11, 11–16, 1–16, 8–16. The thief has 3 tickets.'],
    ['⚡ 双倍移动', '⚡ Double Move', '怪盗整局 1 次：这回合连走 2 步，每步都花车票。走第一步前点按钮。', 'Thief only, once per game: move twice this turn, paying a ticket each step. Press before the first step.'],
    ['屏幕和按钮', 'Screen and buttons'],
    ['发亮的车站', 'Glowing station', '现在能走的站，点一下就走。', 'Where you can go now; tap to move.'],
    ['⏸ 原地不动', '⏸ Stay', '只有侦探能用。', 'Detectives only.'],
    ['📍 现身', '📍 Sighting', '第 3、6、9… 回合，怪盗走完后公开位置，之后地图上留虚线记号。', 'On turns 3, 6, 9 and so on the thief’s spot is shown after their move; a dashed marker stays afterwards.'],
    ['怪盗足迹', 'Thief trail', '公开怪盗每一步坐了什么车。', 'Shows everyone which transport the thief used at each step.'],
    ['回合设置', 'Turns setting', '房主选 12、15 或 18。', 'The host picks 12, 15 or 18.'],
  ],
  hidden: [
    ['3–7 人。开局所有人站在随机的不同车站。', '3–7 players. Everyone starts on a random, different station.'],
    ['每回合怪盗先走，然后侦探同时走。', 'Each turn the thief moves first, then all detectives at once.'],
    ['怪盗限时 35 秒，超时系统随机走一步。侦探限时 45 秒，没选的原地不动。', 'The thief has 35 seconds, then a random move is made. Detectives have 45 seconds; anyone who has not chosen stays put.'],
    ['怪盗每回合必须移动，不能走进有侦探的站。', 'The thief must move every turn and cannot enter a station with a detective on it.'],
    ['侦探可以多人挤一个站。侦探一点就锁定，不能改。', 'Detectives may share a station. A detective’s move is locked once tapped.'],
    ['车票不会补充。车票数大家都看得见。', 'Tickets are never refilled, and everyone can see how many are left.'],
    ['8–13 和 11–16 同时有出租车和地铁；两种票都能用时，点这个站会让你选坐哪一种。', 'Links 8–13 and 11–16 have both taxi and subway; when either would work, tapping the station lets you choose.'],
    ['用 ⚡ 后若没有第二步可走，回合直接结束，⚡ 照样用掉。', 'If there is no second step after ⚡, the turn just ends and the ⚡ is still spent.'],
    ['房主点「跳过 / 下一步」等于超时。可以加电脑玩家。', 'The host’s Skip / next acts like a timeout. Computer players can fill seats.'],
  ],
}

// ---- 骗子酒馆 ----
const liars = {
  win: [
    ['最后一个还活着的人获胜。没有分数，没有平局。', 'The last player alive wins. No points, no ties.'],
    ['每次质疑都有一个人开枪，中弹就出局。', 'Every LIAR call makes one player pull the trigger; the bullet puts them out.'],
  ],
  items: [
    ['牌', 'Cards'],
    ['目标牌 A / K / Q', 'Table card A / K / Q', '每轮随机一种，电视公布。大家声称打出的都是它。', 'Picked at random each round and shown. Every play claims to be it.'],
    ['🤡 小丑', '🤡 Joker', '万能牌，永远算真的。', 'Wild: always counts as true.'],
    ['牌堆（按存活人数）', 'Deck (by players alive)', '2–4 人：A、K、Q 各 6，小丑 2。5 人：A7 K7 Q8 小丑 3。6 人：各 9，小丑 3。7 人：A10 K10 Q11 小丑 4。8 人：各 12，小丑 4。', '2–4: six each of A, K, Q and 2 Jokers. 5: A7 K7 Q8, 3 Jokers. 6: 9 each, 3 Jokers. 7: A10 K10 Q11, 4 Jokers. 8: 12 each, 4 Jokers.'],
    ['手牌', 'Hand', '每轮每个活着的人发 5 张。', 'Each living player gets 5 cards every round.'],
    ['左轮手枪', 'Revolver', '每人一把，6 个弹仓，1 颗子弹。圆点显示已经开过几枪。', 'One each: 6 chambers, 1 bullet. The dots show how many times you have pulled.'],
    ['按钮', 'Buttons'],
    ['👀 按住偷看手牌', '👀 Hold to peek', '按住翻开自己的牌。', 'Hold to see your cards.'],
    ['出牌', 'Play', '选 1–3 张盖着打出。', 'Choose 1–3 cards and play them face down.'],
    ['质疑 / 开牌！', 'LIAR!', '翻开上一家刚打的牌。有一张既不是目标牌也不是小丑，出牌人开枪；全是真的，质疑人开枪。', 'Reveals the last play. Any card that is neither the table card nor a Joker: the player who laid it shoots. All true: the caller shoots.'],
    ['记录', 'Log', '电视上显示最近的出牌和质疑。', 'The TV lists recent plays and calls.'],
  ],
  hidden: [
    ['2–8 人。第一轮随机先手。之后刚开枪的人先手；如果他出局了，下一位先手。', '2–8 players. The first starter is random. Then whoever just pulled the trigger starts, or the next player if they are out.'],
    ['子弹位置开局就定好，整局不重转。开枪次数会累计，第 6 枪一定中。', 'Your bullet’s chamber is set at the start and never re-spun. Pulls add up across rounds; the 6th is certain.'],
    ['只能质疑刚刚上家那一手。', 'You can only challenge the play just before you.'],
    ['手牌打光的人暂时轮不到，下一轮再发牌。', 'A player with no cards is skipped until the next deal.'],
    ['只剩一人有牌时，他必须质疑。如果别人都没牌了（只有刚出牌的人还有），下一位活着的人必须质疑。', 'If only one player holds cards, they must call. If nobody except the player who just played has cards, the next living player must call.'],
    ['每次质疑后这一轮结束：重新发牌，换目标牌。', 'Every LIAR call ends the round: new hands and a new table card.'],
    ['每回合 45 秒。超时系统打出你第一张牌；必须质疑时就自动质疑。', 'A turn has 45 seconds. Timeout plays your first card, or calls LIAR if you are forced to.'],
    ['开枪结果停 12 秒，大家都点「准备好了」可提前。', 'The reveal lasts 12 seconds, sooner if everyone is ready.'],
    ['房主点「跳过 / 下一步」等于超时。可以加电脑玩家。', 'The host’s Skip / next acts like a timeout. Computer players can fill seats.'],
  ],
}

// ---- 德州扑克 ----
const HAND_HELP = [
  ['什么都不成，比最大的单张，依次往下比。', 'Nothing matches: compare the highest card, then the next.'],
  ['两张同点。先比对子，再比另外 3 张。', 'Two of one rank. Compare the pair, then the other 3.'],
  ['两个对子。先比大对，再比小对，再比第 5 张。', 'Two pairs. Compare the higher, then the lower, then the 5th card.'],
  ['三张同点。', 'Three of one rank.'],
  ['5 张连号。A-2-3-4-5 是最小的顺子。', '5 in a row. A-2-3-4-5 is the lowest one.'],
  ['5 张同花色，逐张比大小。', '5 of one suit, compared card by card.'],
  ['三张加一对。先比三张。', 'Three of a kind plus a pair. The three count first.'],
  ['四张同点，再比第 5 张。', 'Four of one rank, then the 5th card.'],
  ['同花色的顺子。10 到 A 的就是最大牌。', 'A straight in one suit. 10-to-A is the best hand there is.'],
]
const poker = {
  win: [
    ['一手牌：别人都弃牌，剩下的人直接拿走底池，不用亮牌。', 'A hand: if everyone else folds, the last player takes the pot without showing.'],
    ['否则摊牌：2 张手牌加 5 张公共牌里挑最好的 5 张，最大者赢。', 'Otherwise showdown: the best 5 cards out of your 2 plus the 5 shared cards wins.'],
    ['完全相同就平分。除不尽的筹码从庄家左手边起一人一个。', 'Exactly equal hands split the pot. Odd chips go one each, starting left of the dealer.'],
    ['有人全下时分主池和边池，你只能赢自己够得着的那部分。', 'When someone is all-in there are side pots; you can win only the pots you paid into.'],
    ['没有总冠军。房主一直发牌，电视账本按盈亏（筹码 − 买入）排名。', 'There is no final winner. The host keeps dealing; the TV ledger ranks by net (chips minus buy-in).'],
  ],
  items: [
    ['牌型（从大到小）', 'Hand ranks (best first)'],
    ...HAND_HELP.map((h, i) => [HAND_NAMES[i], HAND_NAMES_EN[i], h[0], h[1]]).reverse(),
    ['行动', 'Actions'],
    ['弃牌', 'Fold', '放弃这一手，已下的筹码不退。', 'Give up the hand; chips already in stay in.'],
    ['过牌', 'Check', '不用跟注时，不下注直接过。', 'Pass without betting when there is nothing to call.'],
    ['跟注', 'Call', '补到当前最高注。筹码不够就全下。', 'Match the current bet. If short, you are all-in.'],
    ['加注到', 'Raise to', '拖动条选总额。最少是当前注加上一次加注的幅度（至少一个大盲）。', 'Slide to the total. At least the current bet plus the last raise (never less than a big blind).'],
    ['Min / ½ 池 / 满池', 'Min / ½ Pot / Pot', '帮你把拖动条定到：最小加注、当前注加半个底池、当前注加一个底池。还要再点「加注到」。', 'Sets the slider to the minimum, current bet plus half the pot, or plus the pot. You still tap Raise to.'],
    ['全下', 'All-in', '押上所有筹码。', 'Bet all your chips.'],
    ['位置和桌面', 'Seats and table'],
    ['庄家 (D)', 'Dealer (D)', '每手顺时针换到下一个有筹码的人。', 'Moves clockwise to the next player with chips each hand.'],
    ['小盲 SB / 大盲 BB', 'Small Blind SB / Big Blind BB', '庄家后两位发牌前强制下注。默认 1 / 2。', 'The two after the dealer must post before the deal. Default 1 / 2.'],
    ['公共牌', 'Board', '翻牌 3 张、转牌 1 张、河牌 1 张。每次发前先烧掉 1 张。', 'Flop 3, turn 1, river 1. One card is burned before each.'],
    ['座位', 'Seats', `最多 ${MAX_SEATS} 个座位。`, `Up to ${MAX_SEATS} seats.`],
    ['按钮', 'Buttons'],
    ['入座 / 买入筹码', 'Sit down / Buy-in', '选座位和买入。最少一个大盲，没有上限。', 'Pick a seat and buy-in. At least one big blind, no maximum.'],
    ['补充筹码', 'Rebuy', '筹码为 0、且在两手牌之间才能用。', 'Only with 0 chips, between hands.'],
    ['切！', 'Cut!', '发牌前任何人拖动选位置切牌。', 'Before the deal, anyone may slide and cut the deck.'],
    ['不切，直接发牌', 'Skip cut, deal now', '房主专用。', 'Host only.'],
    ['按住看牌', 'Hold to Peek', '按住才看得到自己的牌。', 'Your cards show only while held.'],
    ['丢鸡蛋 🥚', 'Throw an egg 🥚', '砸正在思考的人催一催。3 秒后才能再丢。不影响牌局。', 'Splat whoever is thinking. 3-second cooldown. No effect on the game.'],
    ['下一手 / 发牌', 'Deal next hand', '房主点它才开下一手。', 'The host taps it to start the next hand.'],
  ],
  hidden: [
    ['至少 2 个入座且有筹码的人才能开。没有电脑玩家。', 'Needs at least 2 seated players with chips. No computer players.'],
    ['第一手的庄家是编号最小的座位。', 'The first dealer is the lowest-numbered seat.'],
    ['行动没有时间限制。有人掉线时等 30 秒，然后系统替他过牌；不能过牌就弃牌。同一手机重连，座位和牌都还在。', 'There is no turn clock. A disconnected player gets 30 s, then the game checks for them, or folds if checking is not free. Reconnecting on the same phone keeps the seat.'],
    ['切牌最多等 20 秒，没人切就直接发。', 'The cut waits 20 seconds, then deals anyway.'],
    ['翻牌前从大盲下一位开始；之后从庄家左手边开始。', 'Before the flop the player after the big blind acts first; later streets start left of the dealer.'],
    ['两人对打时，庄家是小盲，翻牌前先行动，之后后行动。', 'Heads-up, the dealer is the small blind, acts first before the flop and last after it.'],
    ['翻牌前没人加注时，大盲还能选过牌或加注。', 'If nobody raised before the flop, the big blind may still check or raise.'],
    ['不足额的全下（不够一次完整加注）不重新开放加注：已经行动过的人只能跟或弃。', 'A short all-in (less than a full raise) does not reopen the betting: players who already acted may only call or fold.'],
    ['筹码不够付盲注就全下。多出来没人跟的筹码会退还给你。', 'If you cannot cover a blind you are all-in. Chips nobody could match come back to you.'],
    ['没人能再下注时，剩下的公共牌自动发完。', 'When no more betting is possible, the rest of the board is dealt automatically.'],
    ['摊牌时所有没弃牌的人都亮牌。花色不分大小。', 'At showdown every player still in shows their cards. Suits are never ranked.'],
    ['开局后新来的人，要等房主回大厅才能入座。房主只能在两手之间回大厅，筹码会保留。', 'Late joiners can sit only after the host returns to the lobby, which is possible between hands. Chips are kept.'],
  ],
}

// ---- 谁是卧底 ----
const undercover = {
  win: [
    ['平民胜：卧底和白板全部出局。', 'Civilians win when every undercover and Mr. White are out.'],
    ['卧底胜：存活的卧底和白板合计 ≥ 存活平民，而且至少还有一个卧底。', 'Undercover wins when living undercovers plus Mr. White are at least as many as civilians, with an undercover still alive.'],
    ['白板胜：被投出后猜中平民词；或卧底都出局、白板人数 ≥ 平民。', 'Mr. White wins by guessing the civilians’ word after being voted out, or when no undercover is left and Mr. White is at least as many as the civilians.'],
    ['没有分数。一局只有一个胜方。', 'No points. Each game has one winning side.'],
  ],
  items: [
    ['身份', 'Roles'],
    ['平民 🙂', 'Civilian 🙂', '拿到同一个词。要找出卧底方。', 'All share one word. Find the other side.'],
    ['卧底 🕵️', 'Undercover 🕵️', '拿到相近的另一个词。自己不知道自己是卧底。', 'Get a similar, different word, and are not told they are undercover.'],
    ['白板 ⬜', 'Mr. White ⬜', '没有词，手机会告诉你是白板。可开关，最多 1 个。', 'No word, and told so. Optional, at most one.'],
    ['房主设置', 'Host settings'],
    ['卧底人数', 'Undercover players', `1、2 或 3。卧底加白板的上限：3–4 人 ${maxBad(3)}，5–6 人 ${maxBad(5)}，7–8 人 ${maxBad(7)}，9 人以上 ${maxBad(9)}。`, `1, 2 or 3. Cap on undercovers plus Mr. White: ${maxBad(3)} with 3–4 players, ${maxBad(5)} with 5–6, ${maxBad(7)} with 7–8, ${maxBad(9)} with 9 or more.`],
    ['白板 开 / 关', 'Mr. White on / off', '默认关。', 'Off by default.'],
    ['自定义词组', 'Custom word pair', '自己填两个不同的词（最长 12 字），只用一局。', 'Type two different words (12 characters at most), used once.'],
    ['词库', 'Word bank', `${WORD_PAIRS.length} 组词，分类：${CATEGORIES.join('、')}。用过的不重复，全部用完后重来。`, `${WORD_PAIRS.length} pairs in ${CATEGORIES.length} categories. A used pair is not repeated until all are used.`],
    ['重置词库记录', 'Reset History', '清掉用过的记录。', 'Forgets which pairs were used.'],
    ['按钮', 'Buttons'],
    ['按住看词', 'Hold to see word', '按住才显示你的词。', 'Your word shows only while held.'],
    ['我看完了', 'I’ve seen it', '所有人都点了才开始发言。', 'Speaking starts when everyone has tapped it.'],
    ['说完了 ✓', 'Done ✓', '发言完点它，换下一位。房主也能跳过。', 'Tap when you finish. The host can skip too.'],
    ['投票按钮', 'Vote buttons', '点一个别人，投出后不能改。', 'Tap another player; you cannot change it afterwards.'],
    ['提交（猜词）', 'Submit (guess)', '只有被投出的白板用。', 'Only for a voted-out Mr. White.'],
    ['房主按钮', 'Host button', '按阶段变化：强制开始发言、跳过当前发言人、强制结算投票、跳过猜词、下一轮、再来一局。', 'Changes with the stage: Force start, Skip speaker, Force tally, Skip guess, Next round, Play again.'],
  ],
  hidden: [
    ['至少 3 人。没有电脑玩家。开局后才进来的人只能旁观。', 'At least 3 players. No computer players. People who join after the start only watch.'],
    ['两个词里哪个给平民是随机的。自定义词组不换：你填的「平民词」一定发给平民。', 'Which word the civilians get is random, except custom pairs: your “Civilian” word always goes to the civilians.'],
    [`每人发言 ${SPEAK_SECONDS} 秒，超时自动换人。每轮发言顺序重新随机。`, `${SPEAK_SECONDS} seconds to speak, then the next player. The order is reshuffled every round.`],
    ['看词、投票、猜词都没有时间限制。有人不投时，房主可强制结算（至少要有 1 票）。', 'Reading, voting and guessing have no clock. The host can force the count once at least 1 vote is in.'],
    ['不能投自己。最高票并列时，所有活着的人重投，只能投并列的那几人。', 'No self-votes. On a tie, everyone alive votes again, choosing only among the tied players.'],
    ['重投又平票（即使换了人），本轮没人出局。', 'A second tie, even between different players, means nobody is out this round.'],
    ['出局的人公开身份，不公开词。出局后不能发言和投票。', 'An eliminated player’s role is shown, not the word. They cannot speak or vote again.'],
    ['白板猜词不分大小写和空格，其他必须一字不差。猜错照常判断胜负。', 'The guess ignores capitals and spaces but must otherwise match exactly. After a wrong guess the game checks for a winner as usual.'],
    ['每轮结果后要房主点「下一轮」。游戏结束才公开两个词。', 'The host taps Next round after each result. Both words are revealed only at the end.'],
  ],
}

export default { beacon, letter, coup, avalon, werewolf, thief, liars, poker, undercover }
