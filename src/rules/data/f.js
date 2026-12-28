// Full rules: watch, worksite, dimsum, ludo, bomb, chaos, mirror, camel, cashguns. Shape: ./README.md
import * as W from '../../mini/watch/engine'
import * as S from '../../mini/worksite/engine'
import * as D from '../../mini/dimsum/engine'
import * as L from '../../mini/ludo/engine'
import * as M from '../../mini/mirror/engine'

const SKIP = ['👑 跳过 / 下一步', '👑 Skip / next']

// ---- spirit night watch ----
const RES = [['c', '铜钱', 'coins'], ['p', '灵力', 'power'], ['m', '功德', 'merit']]
const pay = (x) => RES.filter(([r]) => x[r]).map(([r, zh]) => `${zh} ${x[r]}`).join('、')
const payEn = (x) => RES.filter(([r]) => x[r]).map(([r, , en]) => `${x[r]} ${en}`).join(', ')
const guards = W.KIND_KEYS.flatMap((k) => [
  [`${W.KINDS[k].zh}（${W.KINDS[k].zhd}）`, `${W.KINDS[k].en} (${W.KINDS[k].end})`],
  ...W.CARD_KEYS.filter((id) => W.CARDS[id].kind === k && !W.CARDS[id].start).sort((a, b) => W.CARDS[a].post - W.CARDS[b].post).map((id) => {
    const c = W.CARDS[id]
    return [`${W.KINDS[k].zh} · ${c.post} 号岗`, `${W.KINDS[k].en} · post ${c.post}`,
      `雇价铜钱 ${c.cost}，牌堆里 ${c.copies} 张。值守：${pay(c.w)}。后备：${pay(c.r)}。`,
      `Costs ${c.cost} coins, ${c.copies} in the deck. On duty: ${payEn(c.w)}. Reserve: ${payEn(c.r)}.`]
  }),
])
const monsters = W.TIERS.flatMap((tier, i) => [
  [`${tier.zh}（场上总有 1 只，每种 ${tier.copies} 张）`, `${tier.en} monsters (1 on the table, ${tier.copies} of each)`],
  ...W.MONSTER_KEYS.filter((k) => W.MONSTERS[k].tier === i).map((k) => {
    const m = W.MONSTERS[k]
    return [m.zh, m.en, `花灵力 ${m.cost}，得功德 ${m.m}${m.c ? `、铜钱 ${m.c}` : ''}。`, `Spend ${m.cost} power. Get ${m.m} merit${m.c ? ` and ${m.c} coins` : ''}.`]
  }),
])

const watch = {
  win: [
    [`有人达到 ${W.GOAL} 功德（${W.BIG} 人起是 ${W.BIG_GOAL}），就进入最后一轮。打到座位最后一人的回合结束，再结算。每人回合数一样。`, `Once anyone has ${W.GOAL} merit (${W.BIG_GOAL} with ${W.BIG} or more players), it is the last round. The game ends after the last seat's turn, so everyone gets equal turns.`],
    [`最多打 ${W.CAP} 轮。${W.CAP} 轮打完，没人到目标也结算。`, `At most ${W.CAP} rounds. After round ${W.CAP} the game ends even if nobody has reached the goal.`],
    ['结算时功德最多的人赢，不一定是最先到目标的人。', 'Most merit wins. It need not be the player who reached the goal first.'],
    ['功德相同：打过的妖更多者赢。', 'Tie on merit: more monsters beaten wins.'],
    ['还相同：铜钱加灵力更多者赢。再相同：座位更靠后者赢。', 'Still tied: more coins plus power wins. Then the later seat wins.'],
    ['内部积分：功德 × 10，赢家再加 5。', 'Score kept by the game: merit × 10, plus 5 for the winner.'],
  ],
  items: [
    ['三种资源', 'Three resources'],
    ['铜钱', 'Coins', `用来雇守夜人。开局每人 ${W.START_COINS}，第一个座位多 ${W.HEAD_START}。`, `Used to hire guards. Everyone starts with ${W.START_COINS}; the first seat gets ${W.HEAD_START} extra.`],
    ['灵力', 'Power', '用来打妖怪。开局 0。', 'Used to beat monsters. Starts at 0.'],
    ['功德', 'Merit', '胜负分数。开局 0。靠值守、后备和打妖怪得到。', 'The winning score. Starts at 0. Comes from guards and monsters.'],
    ['岗位和收入', 'Posts and income'],
    ['12 个岗位', 'The 12 posts', '每人自己有 1 到 12 号岗。每岗有 1 名值守，身后可叠任意多名后备。', 'Everyone has posts 1 to 12. Each has 1 guard on duty and any number of reserves behind.'],
    ['值守', 'On duty', '你掷骰子时，只拿所选岗位上「值守」的奖励。', 'On your own roll you get only the on-duty reward of the posts you use.'],
    ['后备', 'Reserve', '别人掷骰子时，你拿所选岗位后面每一名「后备」的奖励，全部相加。', "On others' rolls you get the reward of every reserve behind those posts, added up."],
    ['保底', 'Consolation', '所选岗位什么都不给时，领 1 铜钱。', 'If your posts pay nothing, you get 1 coin.'],
    ['见习提灯童子', 'Rookie Lantern Boy', '开局在 1、3、5、7、9、11 号岗。值守铜钱 1；后备铜钱 1。', 'Starts on posts 1, 3, 5, 7, 9, 11. On duty 1 coin; in reserve 1 coin.'],
    ['见习护院犬', 'Rookie Guard Dog', '开局在 2、4、6、8、10、12 号岗。值守灵力 1；后备灵力 1。', 'Starts on posts 2, 4, 6, 8, 10, 12. On duty 1 power; in reserve 1 power.'],
    ['手机按钮', 'Phone buttons'],
    ['掷骰子', 'Roll', '轮到你时掷 2 颗骰子。所有人都靠这一掷收钱。', 'Roll 2 dice on your turn. Everyone earns from this roll.'],
    ['用单岗', 'Use the two posts', '用两颗骰子各自的号码岗。对子时同一个岗算两次。', 'Use the post of each die. Doubles pay that one post twice.'],
    ['用总和岗', 'Use the total post', '用两颗点数相加的那 1 个岗。', 'Use the one post equal to the sum of the dice.'],
    ['雇下', 'Hire', '只在你的回合，每回合 1 名。新人站到他号码的岗值守，原值守退到后备。', 'Your turn only, 1 per turn. The new guard takes duty on its post; the old one becomes a reserve.'],
    ['降服', 'Beat a monster', '只在你的回合，每回合 1 只。花灵力，拿功德和铜钱。', 'Your turn only, 1 per turn. Spend power, take merit and coins.'],
    ['结束我的回合', 'End my turn', '不再买，直接换下一人。', 'Stop shopping and pass to the next player.'],
    [...SKIP, '房主用。立刻按「超时」处理当前阶段。', 'Host only. Does what a timeout would do, right now.'],
    ['场上牌列', 'The guard row'],
    ['6 张待雇守夜人', '6 guards for hire', '3 张小号岗（1–6），3 张大号岗（7–12）。雇走后立刻补同一半的牌。', '3 for posts 1–6 and 3 for posts 7–12. A hired card is replaced from the same half.'],
    ...guards,
    ...monsters,
  ],
  hidden: [
    ['第一个行动的是第一个加入的人，不是随机的。', 'The first player to join goes first. It is not random.'],
    ['开局没人有后备，所以别人掷骰时你先领保底 1 铜钱。', 'Nobody has reserves at the start, so non-rollers get the 1-coin consolation.'],
    ['如果一边的铜钱、灵力、功德都不少于另一边，系统自动替你选。两边一样时选两个单岗。', 'If one choice is at least as good in all three, it is picked for you. If equal, the two posts are picked.'],
    [`掷骰限时 ${W.T.roll / 1000} 秒，超时自动掷。`, `Rolling: ${W.T.roll / 1000}s, then the dice roll by themselves.`],
    [`选岗限时 ${W.T.pick / 1000} 秒。超时自动选较值的一边（1 功德按 2.5 算）。`, `Picking: ${W.T.pick / 1000}s. Then the richer side is taken (1 merit counts as 2.5).`],
    [`买东西限时 ${W.T.shop / 1000} 秒（${W.BIG} 人起 ${W.BIG_SHOP / 1000} 秒），买了一样也不会重新计时。买不起任何东西时只等 ${W.T.idle / 1000} 秒。`, `Shopping: ${W.T.shop / 1000}s (${W.BIG_SHOP / 1000}s with ${W.BIG} or more players), not reset by a purchase. If you can afford nothing, only ${W.T.idle / 1000}s.`],
    ['买东西超时：自动打你打得过的功德最高的妖（功德一样选铜钱多的），不雇人，然后结束回合。', 'Shopping timeout: the affordable monster with most merit (then coins) is beaten, nobody is hired, turn ends.'],
    ['雇人或打妖后，如果已经没别的可做，回合自动结束。', 'After a hire or a fight, the turn ends by itself if nothing else is possible.'],
    ['一回合没雇人，场上等得最久的那张守夜人离开，换一张。只打了妖也算没雇人。', 'No hire this turn: the longest-waiting guard leaves and is replaced, even if you beat a monster.'],
    ['同一半牌列里不会同时出现两张一样的牌。牌堆抽完会重新洗一副完整的。', 'The same card never shows twice in one half of the row. An empty deck is rebuilt in full.'],
    ['功德可以在别人的回合靠后备达到目标，同样触发最后一轮。', "Reserve income on another player's turn can reach the goal and start the last round."],
    ['掉线的人不会卡住游戏：到时间自动处理。', 'A disconnected player does not stall the game: timeouts act for them.'],
    ['手机上能看最近 3 轮自己的收支。', 'Your phone lists your gains and spends for the last 3 rounds.'],
  ],
}

// ---- spirit site chase ----
const B = S.BUILDERS
const builderText = (k) => [`速度 ${B[k].speed} 格/秒。跳跃能量每秒回 ${B[k].refill}%（约 ${100 / B[k].refill} 秒回满）。撞晕妖怪 ${B[k].stun} 秒。`, `Speed ${B[k].speed} cells/s. Energy refills ${B[k].refill}% a second (full in ${100 / B[k].refill}s). Stuns spirits for ${B[k].stun}s.`]

const worksite = {
  win: [
    [`合作游戏，1–2 人。每关抓齐 ${S.CHICKENS} 只鸡就过关。过完第 ${S.LEVELS} 关全体胜利。`, `Co-op for 1–2. Catch all ${S.CHICKENS} chickens to clear a level. Clear level ${S.LEVELS} and you all win.`],
    ['所有人的命都用光就输。', 'You lose when every player is out of lives.'],
    ['得分：抓鸡 500，撞晕妖怪 200，碰到顺手狸 100，捡道具 50。', 'Points: chicken 500, stunned spirit 200, bumped thief 100, item 50.'],
    ['过关奖励：剩余秒数 × 10。还活着的每个人都拿全额。', 'Level bonus: seconds left × 10, paid in full to every player still in.'],
    ['结束时按个人分数排名。输赢是全队的，分数只用来比较。', 'At the end players are listed by score. Winning or losing is shared.'],
  ],
  items: [
    ['师傅（开局选一位，两人不能选同一位）', 'Builders (pick one; two players cannot share)'],
    [B.brick.zh, B.brick.en, ...builderText('brick')],
    [B.pip.zh, B.pip.en, ...builderText('pip')],
    [B.rope.zh, B.rope.en, ...builderText('rope')],
    ['妖怪', 'Spirits'],
    [S.ENEMIES.red.zh, S.ENEMIES.red.en, '朝最近的师傅追。关数越高，走对路的几率越大。', 'Chases the nearest builder. Takes the right turn more often on higher levels.'],
    [S.ENEMIES.blue.zh, S.ENEMIES.blue.en, '远时绕到你前进方向的前面堵你；离你 4 步内就直接追。', 'Far away it heads where you are going; within 4 steps it chases you directly.'],
    [S.ENEMIES.roller.zh, S.ENEMIES.roller.en, '不追人。一直直走，撞到走不通才随机转弯。第 5 关起出现。', 'Does not hunt. Goes straight until blocked, then turns at random. Appears from level 5.'],
    ['场上的东西', 'On the site'],
    ['走丢的鸡', 'Lost chicken', `每关 ${S.CHICKENS} 只，碰到就抓住。第 16 关起鸡会慢慢走动。`, `${S.CHICKENS} per level; touch to catch. From level 16 they walk around.`],
    ['顺手狸', 'Thief', '不伤人。时不时掉道具。碰到它得 100 分并掉 1 件，它消失 8 秒再出现。第 1–9 关 1 只，第 10 关起 2 只。', 'Harmless. Drops items now and then. Bump it: 100 points, 1 item, gone 8s. 1 thief on levels 1–9, 2 from level 10.'],
    ['饭团', 'Rice ball', '捡到立刻生效：能量全满。跳跃中捡到，跳跃时间重新算 5 秒。不占道具格。', 'Works at once: full energy. Mid-jump it restarts the 5s. Takes no item slot.'],
    ['羽毛', 'Feather', '按「用羽毛」飞过紧挨着你面前的一格墙，落地后 0.6 秒无敌。墙后必须是空地。', 'Press Hop to fly over the one wall right beside you; safe for 0.6s. The far side must be open.'],
    ['路障', 'Roadblock', '按「放路障」放在脚下，8 秒内妖怪过不去。最多同时 3 个，再放最旧的消失。', 'Press Block to leave it under you. Spirits cannot pass for 8s. At most 3; the oldest vanishes.'],
    ['墙', 'Walls', '平时走不过去。跳跃时能翻过。最外圈的边墙永远过不去。', 'Block walking. You can cross them while jumping. Never the outer border.'],
    ['手机按钮', 'Phone buttons'],
    ['▲ ▼ ◀ ▶', 'Arrows', '点一下定方向，人一直走。能转弯时才转；掉头立刻生效。', 'Tap once to keep walking. You turn when there is a way; turning back is instant.'],
    ['■', 'Stop', '停在原地。', 'Stand still.'],
    ['⤴ 跳', 'Jump', `能量 100% 才能按。跳 ${S.JUMP_S} 秒，可翻墙，碰到妖怪会把它撞晕。`, `Needs 100% energy. Lasts ${S.JUMP_S}s: cross walls and stun any spirit you touch.`],
    ['道具（用羽毛 / 放路障）', 'Item (Hop / Block)', '使用手上那 1 件道具。', 'Use the one item you hold.'],
    ['⏸ 暂停 / ▶ 继续', '⏸ Pause / ▶ Resume', '任何玩家都能按。继续后先倒数 3 秒。', 'Any player can press it. Resuming starts a 3s countdown.'],
    ['准备！', 'Ready!', '选好师傅后按。在线的人都按了就开始。', 'Press after picking a builder. Starts when everyone online is ready.'],
    ['🔁 从本关再来', '🔁 Retry level', '输了以后出现。重打这一关：命回满、分数清零、道具清空。', 'Appears after losing. Replays that level: full lives, score 0, no item.'],
    [...SKIP, '房主用。跳过选人、倒数、暂停或过关画面。游戏进行中没用。', 'Host only. Skips picking, countdown, pause or level-clear screens. Does nothing during play.'],
    ['设置', 'Settings'],
    ['起始关卡', 'Start at level', '1、6、11、16、21 或 26。默认 1。', '1, 6, 11, 16, 21 or 26. Default 1.'],
    ['生命', 'Lives', '3（标准）或 5（轻松）。', '3 (normal) or 5 (easy).'],
  ],
  hidden: [
    [`每关限时 ${S.LEVEL_S} 秒。时间到：还在的人各丢 1 命，同一关重来（鸡要重抓，分数保留）。`, `Each level lasts ${S.LEVEL_S}s. Time up: everyone still in loses a life and the level restarts (chickens reset, score kept).`],
    ['被抓丢 1 命，回到出发角（1P 左上，2P 右上），闪烁 2.5 秒无敌。抓你的妖怪也回老家。', 'Caught: lose a life, return to your corner (1P top left, 2P top right), safe for 2.5s. The spirit goes home too.'],
    ['命用完就出局。队友过关后，你带 1 条命回来。', 'At 0 lives you are out. If your partner clears the level you come back with 1 life.'],
    ['每过完第 5、10、15…… 关，还活着的人加 1 命，最多 5。', 'After clearing levels 5, 10, 15 and so on, players still in gain 1 life, up to 5.'],
    ['每关开始能量是满的。手上只能拿 1 件道具，新捡的会顶掉旧的。道具会带到下一关。', 'Energy is full at each new level. You hold 1 item; a new one replaces it. It carries to the next level.'],
    ['跳跃时妖怪不追你。跳完时停在墙上，会掉到最近的空地。', 'Spirits do not track you while you jump. If you land on a wall you drop to the nearest open cell.'],
    ['撞晕中的妖怪碰你不会受伤。两位师傅可以互相穿过。', 'A stunned spirit cannot hurt you. Builders can walk through each other.'],
    ['场上最多 4 件道具。开局 4 秒出第 1 件，之后每 6 秒多一点出 1 件（关数越高越慢），不会出在你身边。', 'At most 4 items lie around. The first comes at 4s, then every 6s or so (slower on higher levels), never near you.'],
    ['红灯鬼：1–10 关 1 只，11–20 关 2 只，21 关起 3 只。', 'Lantern spirits: 1 on levels 1–10, 2 on 11–20, 3 from 21.'],
    ['蓝火鬼：1–12 关 1 只，13–23 关 2 只，24 关起 3 只。', 'Blue wisps: 1 on levels 1–12, 2 on 13–23, 3 from 24.'],
    ['滚桶怪：5–19 关 1 只，20 关起 2 只。', 'Barrel imps: 1 on levels 5–19, 2 from 20.'],
    ['妖怪越后面越快，但永远比师傅慢。迷宫岔路也变少。同一关的地图每次都一样。', 'Spirits speed up but stay slower than builders. Mazes get fewer shortcuts. A level has the same map every time.'],
    [`选师傅限时 ${S.PICK_S} 秒，超时自动分配剩下的师傅。`, `Picking a builder: ${S.PICK_S}s, then a free one is assigned.`],
    ['有人掉线，游戏自动暂停。他回来会自动继续；队友也可以先按「继续」，掉线的人原地不动、不会被抓，但超时仍扣他的命。', 'A dropped phone pauses the game and its return resumes it. A partner may resume: the absent builder stands still and cannot be caught, but still loses a life on time up.'],
    ['电视页面重开后游戏会暂停，在手机上按「继续」。', 'After a TV reload the game is paused; press Resume on a phone.'],
    ['电脑师傅会自己抓鸡、躲妖怪，妖怪靠近时会跳或放路障。', 'A computer builder fetches chickens, avoids spirits, and jumps or blocks when one is close.'],
  ],
}

// ---- spirit dim sum ----
const dumplingText = D.DUMPLING.slice(1).join('·')
const dimsum = {
  win: [
    [`打 ${D.ROUNDS} 轮。总分最高的人赢。`, `${D.ROUNDS} rounds. Highest total score wins.`],
    ['每轮结算：饺子、抹茶、莲花糕、包子、面。第 3 轮后再加布丁分。', 'Each round scores dumplings, matcha, lotus cakes, buns and noodles. Puddings are added after round 3.'],
    ['总分相同：布丁多的人排前面。还相同：先加入房间的人排前面。', 'Tie: more puddings ranks higher. Still tied: whoever joined the room first.'],
    ['面：本轮面份数最多得 6 分，第二得 3 分。并列就平分（向下取整）。并列第一时没有第二名奖。0 份不得分。', 'Noodles: most portions this round gets 6, second gets 3. Ties split, rounded down. A tie for first means no second prize. 0 portions scores nothing.'],
    ['布丁：3 轮累计。最多的 +6，最少的 −6，并列平分（向下取整）。2 人局不扣分。大家一样多时都不加不扣。', 'Puddings: counted over 3 rounds. Most +6, fewest −6, ties split rounded down. No penalty with 2 players. If all are equal, nothing happens.'],
  ],
  items: [
    ['点心牌（括号是整副牌里的张数）', 'Cards (number in the deck)'],
    [`饺子（${D.COUNTS.dumpling}）`, `Dumpling (${D.COUNTS.dumpling})`, `本轮拿 1、2、3、4、5 个，分别得 ${dumplingText} 分。超过 5 个不再加。`, `1, 2, 3, 4, 5 in a round score ${dumplingText}. No more after 5.`],
    [`抹茶（${D.COUNTS.matcha}）`, `Matcha (${D.COUNTS.matcha})`, '每凑齐 3 个得 10 分。零头 0 分。', 'Every 3 score 10. Leftovers score 0.'],
    [`莲花糕（${D.COUNTS.lotus}）`, `Lotus cake (${D.COUNTS.lotus})`, '每凑齐 2 个得 5 分。零头 0 分。', 'Every 2 score 5. A single one scores 0.'],
    [`素包（${D.COUNTS.bun1}）`, `Veggie bun (${D.COUNTS.bun1})`, '1 分；蘸到酱得 3 分。', '1 point; 3 with sauce.'],
    [`叉烧包（${D.COUNTS.bun2}）`, `Pork bun (${D.COUNTS.bun2})`, '2 分；蘸到酱得 6 分。', '2 points; 6 with sauce.'],
    [`蟹黄包（${D.COUNTS.bun3}）`, `Crab bun (${D.COUNTS.bun3})`, '3 分；蘸到酱得 9 分。', '3 points; 9 with sauce.'],
    [`秘制酱（${D.COUNTS.sauce}）`, `Sauce (${D.COUNTS.sauce})`, '让你之后拿到的下一个包子 ×3。一份酱只用一次。没等到包子就是 0 分。', 'Triples the next bun you take after it. Used once. With no later bun it scores 0.'],
    [`面×1（${D.COUNTS.noodle1}）`, `Noodles 1 (${D.COUNTS.noodle1})`, '1 份面，用来比多少。', '1 portion toward the noodle race.'],
    [`面×2（${D.COUNTS.noodle2}）`, `Noodles 2 (${D.COUNTS.noodle2})`, '2 份面。', '2 portions.'],
    [`面×3（${D.COUNTS.noodle3}）`, `Noodles 3 (${D.COUNTS.noodle3})`, '3 份面。', '3 portions.'],
    [`布丁（${D.COUNTS.pudding}）`, `Pudding (${D.COUNTS.pudding})`, '本轮不计分。一直留着，终局比谁多。', 'No points now. Kept and compared at the end.'],
    [`灵筷（${D.COUNTS.chop}）`, `Chopsticks (${D.COUNTS.chop})`, '本身 0 分。在你面前时，以后某一手可拿 2 张，灵筷回到手牌传给别人。', 'Worth 0. While in front of you, a later pick may take 2 cards; the chopsticks return to the hand and travel on.'],
    ['按钮', 'Buttons'],
    ['就拿它 / 改选', 'Take it / Change pick', '确认这一手。别人没全选完前可以改。', 'Lock your pick. You may change it until everyone has picked.'],
    ['🥢 用灵筷，一次拿两张', '🥢 Use chopsticks: take two', '只有面前有灵筷、手里至少 2 张时出现。再点一次取消。', 'Shown when you have chopsticks in front and 2+ cards. Tap again to cancel.'],
    ['下一轮 / 看结果', 'Next round / Final result', '房主在结算画面按。', 'Host button on the score screen.'],
    ['✓ 准备好了，继续', '✓ Ready, carry on', '结算画面上。所有真人都按了就立刻继续。', 'On the score screen. Once every person presses it, the game moves on.'],
    [...SKIP, '房主用。选牌时按，没选的人由系统代选。', 'Host only. During a pick, the game picks for those who have not.'],
    ['设置', 'Settings'],
    ['选牌时间', 'Pick timer', '每一手 20、30 或 45 秒。默认 30。', '20, 30 or 45 seconds per pick. Default 30.'],
  ],
  hidden: [
    ['手牌张数：2 人 10 张，3 人 9 张，4 人 8 张，5 人 7 张。', `Hand size: ${D.HAND[2]} for 2 players, ${D.HAND[3]} for 3, ${D.HAND[4]} for 4, ${D.HAND[5]} for 5.`],
    ['整局共用一副 108 张，发出去的牌不回来。没发到的牌整局不出现。', 'One 108-card deck lasts the whole game. Dealt cards never return; some may never appear.'],
    ['每手亮牌后，手牌传给下一个座位（手机上写着传给谁）。', 'After each reveal your hand goes to the next seat (your phone names them).'],
    ['最后 1 张牌自动拿走。', 'The last card is taken automatically.'],
    ['选牌超时系统代选，可能会替你用灵筷。', 'On timeout the game picks for you and may use your chopsticks.'],
    ['亮牌停 3.5 秒；结算画面 15 秒后自动继续。', 'The reveal lasts 3.5s; the score screen moves on after 15s.'],
    ['用灵筷的那一手同时拿酱和包子，酱算在前，这个包子就 ×3。', 'Take a sauce and a bun together with chopsticks and the sauce counts first: the bun is tripled.'],
    ['酱之前拿到的包子不加倍。有两份酱，可以让之后两个包子各 ×3。', 'A bun taken before the sauce is not tripled. Two sauces triple the next two buns.'],
    ['这一手刚拿到的灵筷，要下一手起才能用。', 'Chopsticks taken this pick can be used only from a later pick.'],
    ['除了布丁，每轮桌上的牌清空，凑不齐的套不带到下一轮。', 'Except puddings, the table clears each round; unfinished sets do not carry over.'],
    ['掉线的人到时间由系统代选。', 'A disconnected player gets automatic picks when the timer ends.'],
  ],
}

// ---- spirit flying chess ----
const ludo = {
  win: [
    ['最先让要求数量的飞机到达终点的人立刻获胜。', 'The first to bring the required number of planes home wins at once.'],
    [`要几架看房间设置和人数。2–4 人：设“2”就是 2 架，设“4”就是 4 架。5–6 人：${L.goalFor(5, 2)} 架或 ${L.goalFor(5, 4)} 架。7–10 人：${L.goalFor(7, 2)} 架或 ${L.goalFor(7, 4)} 架。`, `How many depends on the setting and the table. 2–4 players: 2 or 4, as set. 5–6 players: ${L.goalFor(5, 2)} or ${L.goalFor(5, 4)}. 7–10 players: ${L.goalFor(7, 2)} or ${L.goalFor(7, 4)}.`],
    ['只有 1 个赢家，不会平局。其他人按到家架数记分。', 'One winner, no ties. Each player’s score is planes home.'],
  ],
  items: [
    ['棋盘', 'The board'],
    ['飞机', 'Planes', `2–4 人每人 ${L.planesFor(4)} 架，5–6 人每人 ${L.planesFor(5)} 架，7–10 人每人 ${L.planesFor(7)} 架。开局都在机场（开局补偿除外）。`, `${L.planesFor(4)} each with 2–4 players, ${L.planesFor(5)} with 5–6, ${L.planesFor(7)} with 7–10. All start at the airfield (except the head start below).`],
    ['开局补偿（3、5、6 人）', 'Head start (3, 5 and 6 players)', '四个角分不匀时，吃亏的座位开局就有 1 架飞机在路上。3 人：3 号停在起飞点。5 人：1、5 号已走 8 格，2、3 号已走 4 格。6 人：2、6 号已走 8 格，1、3、5 号已走 3 格。', 'When the corners fill unevenly, the weaker seats start with one plane already out. 3 players: No. 3 on the take-off spot. 5: Nos. 1 and 5 are 8 squares on, Nos. 2 and 3 are 4 on. 6: Nos. 2 and 6 are 8 on, Nos. 1, 3 and 5 are 3 on.'],
    ['共用的角（5 人起）', 'Shared corners (from 5 players)', '5 号和 1 号同色，6 号和 2 号同色，依此类推：同一个起飞点、航线规则和终点跑道，但飞机各是各的。', 'Player 5 has player 1’s colour, 6 has player 2’s, and so on: the same take-off spot, hops and home lane, but each player’s planes are their own.'],
    ['怎么认飞机（5 人起）', 'Telling planes apart (from 5 players)', '每架飞机上有主人的头像。电视上的深色号牌是玩家号；手机上你自己的飞机套金圈、号牌写机号，别人的是深色玩家号。', 'Each plane carries its owner’s avatar. On the TV the dark badge is the player number; on your phone your planes have a gold ring and show the plane number, others show their player number.'],
    ['机场', 'Airfield', '起飞前和被撞回时停这里。很安全。', 'Where planes wait, and where knocked planes return. Safe.'],
    ['起飞点', 'Take-off spot', '起飞先到这里，下一次才进航线。在这里不会被撞。', 'A plane first moves here, then onto the loop on a later move. It cannot be knocked here.'],
    ['公共航线（52 格）', 'Shared loop (52 squares)', '四色格子轮流排。会在这里撞机。没有安全格。', 'Squares cycle through the 4 colours. Knocks happen here. No safe squares.'],
    ['自己颜色的格子', 'Your colour squares', '停上去向前跳 4 格到下一个同色格。终点跑道前最后那个同色格不跳。', 'Stop on one and hop 4 to the next. The last one before your home lane does not hop.'],
    ['虚线航线', 'Dashed flight line', '停在自己颜色虚线起点，直飞 12 格到对面。', 'Stop on the start of your dashed line to fly 12 squares across.'],
    ['终点跑道（5 格）', 'Home lane (5 squares)', '只有自己能进，不会被撞。', 'Yours only. Nobody can knock you here.'],
    ['终点', 'Home', `从起飞点走 ${L.GOAL} 步到达。到家的飞机不再走。`, `${L.GOAL} steps from the take-off spot. A plane at home never moves again.`],
    ['手机上的按钮和提示', 'Phone buttons and hints'],
    ['掷骰子', 'Roll', '轮到你时掷 1 颗骰子。', 'Roll one die on your turn.'],
    ['选一架飞机', 'Pick a plane', '点列表里的飞机，或点棋盘上闪圈的飞机。灰色的不能走。', 'Tap a plane in the list or a circled one on the board. Grey ones cannot move.'],
    ['起飞', 'Take off', '这架会从机场到起飞点。', 'This plane leaves the airfield.'],
    ['到家！', 'Home!', '这一步正好到终点。', 'This move reaches home.'],
    ['撞回 N 架', 'Knock N', '这一步会把别人 N 架飞机送回机场。', 'This move sends N rival planes back.'],
    ['跳格', 'Jump', '这一步会触发同色跳格。', 'This move triggers a colour hop.'],
    ['走航线', 'Fly', '这一步会走虚线直飞。', 'This move takes the flight line.'],
    ['倒退', 'Bounce', '点数超过终点，多的步数往回走。', 'The roll overshoots home and bounces back.'],
    ['前进', 'Move', '普通走动。', 'A plain move.'],
    [...SKIP, '房主用。立刻替当前玩家掷骰或走棋。', 'Host only. Rolls or moves for the current player right now.'],
    ['设置', 'Settings'],
    ['起飞点数', 'Take off on', '默认掷 5 或 6 起飞；可改为只限 6。', 'Default: 5 or 6. Can be set to 6 only.'],
    ['几架到家获胜', 'Planes home to win', '默认 2 架；可改为 4 架。5 人起，“2”是短局，“4”是自己的飞机全部到家（具体架数见「怎么赢」）。', 'Default 2; can be 4. From 5 players “2” is the short game and “4” means all of your planes (exact numbers under How to win).'],
  ],
  hidden: [
    ['第一个行动的人随机。之后按加入顺序轮流。', 'The first player is random; then play follows join order.'],
    ['2–10 人，各玩各的，不分队。2 人时用红和蓝（对角）。3 人用红、黄、蓝。4 人四色。5 人起按加入顺序红、黄、蓝、绿循环。', '2–10 players, everyone for themselves. 2 players use red and blue (opposite). 3 use red, yellow, blue. 4 use all. From 5, colours repeat in join order: red, yellow, blue, green.'],
    ['同色的两个人是对手：停到同色对手的飞机上照样把它撞回。起飞点和终点跑道里仍然安全。', 'Two players of one colour are still rivals: landing on the other’s plane knocks it back. The take-off spot and home lane stay safe.'],
    ['掷到 6 走完后再掷一次。起飞用掉的 6 也算。', 'After moving with a 6 you roll again, including a 6 used to take off.'],
    ['掷到 6 但没有飞机能走，也可以再掷。', 'A 6 with no legal move still lets you roll again.'],
    ['连续第 3 个 6：这一掷作废，前两个 6 走过的飞机回机场（已到家的除外），换下一人。撞掉的别人飞机不会回来。', 'A third 6 in a row is void: planes moved by the first two go back to the airfield (not those already home) and your turn ends. Knocks you made stay.'],
    ['撞机只看停下的格子（包括跳格和直飞的落点）。路过不撞。', 'Only squares you stop on knock, including hop and flight landings. Passing does not.'],
    ['同一格的别人飞机全部撞回，叠在一起也不保护。自己的飞机可以叠。', 'Every rival plane on the square is sent back; stacking does not protect. Your own planes may stack.'],
    ['直接停在虚线起点：先飞过去，再跳一格同色。先跳到虚线起点：飞过去就停。', 'Land straight on the flight start: fly, then hop once more. Hop onto the flight start: fly and stop.'],
    ['只有一架能走也要自己点，不会自动走。', 'Even with one legal plane you must tap it.'],
    ['掷骰限时 20 秒，走棋限时 25 秒（5 人起 12 秒和 18 秒）。超时系统代掷、代走。', 'Roll in 20s, move in 25s (12s and 18s from 5 players), or the game does it for you.'],
    ['没棋可走或三个 6 时，停 2 秒（5 人起 1.5 秒）再换人。', 'With no move or three 6s, there is a 2s pause (1.5s from 5 players).'],
    ['掉线的人照样到时间自动走。', 'A disconnected player is moved by the timer.'],
  ],
}

// ---- defuse the bomb ----
const bomb = {
  win: [
    ['合作游戏，3–8 人。每回合一颗炸弹：时间内解开全部 3 个模块就拆除成功。', 'Co-op for 3–8. One bomb per round: solve all 3 modules in time to defuse it.'],
    ['时间归零就爆炸，这回合失败。', 'If the clock hits zero it explodes and the round is lost.'],
    ['打完所有回合后看战绩「拆除 X / 总回合」。没有个人分数，也没有赢家。', 'After all rounds the record shows defused X of total. No personal scores, no single winner.'],
  ],
  items: [
    ['身份', 'Roles'],
    ['拆弹员', 'Defuser', '每回合轮一位。只有他手机能看到炸弹，也只有他能操作。看不到说明书。', 'One per round. Only they see and touch the bomb. They have no manual.'],
    ['专家', 'Expert', '其他所有人。每人拿到不同的几行说明书，念给大家听。不能操作炸弹。', 'Everyone else. Each holds different lines of the manual and reads them out. They cannot touch the bomb.'],
    ['三个模块（每回合各 1 个，顺序随机）', 'Three modules (one each per round, random order)'],
    ['✂️ 剪线', '✂️ Wires', '5 条线，从上到下编号 1–5，颜色可重复。拆弹员报颜色顺序，专家查规则，点一下正确的那条。', '5 wires numbered 1–5 from the top; colours can repeat. Say the order, experts find the rule, tap the right wire.'],
    ['🔴 按钮', '🔴 Button', '报按钮颜色和上面的字。规则会叫你「点按」或「按住到某个秒数松手」。', 'Report its colour and word. The rule says tap, or hold and release on a certain second.'],
    ['🔣 密码键', '🔣 Symbol keys', '4 个图案键。专家有一张从左到右的顺序表，按它的先后依次点 4 个键。', '4 picture keys. One expert has an ordered list; press the 4 keys in that order.'],
    ['炸弹上的东西', 'What can be on the bomb'],
    ['线的颜色', 'Wire colours', '红、蓝、黄、白、黑。', 'Red, blue, yellow, white, black.'],
    ['按钮颜色和字', 'Button colours and words', '颜色：红、蓝、黄、白。字：引爆、中止、按住、重启。', 'Colours: red, blue, yellow, white. Words: 引爆, 中止, 按住, 重启.'],
    ['12 种图案', '12 symbols', '🌙月亮 ⭐星星 ☀️太阳 🔥火焰 💧水滴 🍀四叶草 🌸樱花 🐟小鱼 🎵音符 🔔铃铛 🍎苹果 🔑钥匙。', 'Moon, star, sun, fire, drop, clover, blossom, fish, note, bell, apple, key.'],
    ['按钮的两种按法', 'The two ways to press'],
    ['点按', 'Tap', '按下后 0.7 秒内松手。', 'Release within 0.7 seconds.'],
    ['按住再松手', 'Hold then release', '按住至少 0.7 秒（黄圈转满），等电视倒计时秒的个位是指定数字时松手。手指滑出按钮也算松手。', 'Hold at least 0.7s (yellow ring full), release when the last digit of the TV seconds matches. Sliding off also releases.'],
    ['时间和状态', 'Clock and effects'],
    ['倒计时', 'Countdown', '电视和手机都显示。最后 20 秒变红。', 'Shown on the TV and phones. Turns red in the last 20 seconds.'],
    ['失误 ● 和 ×速度', 'Strike ● and ×speed', '每错一次：扣 5 秒，倒计时加速（×1.5、×2、×2.5……最高 ×4）。', 'Each mistake: minus 5s and the clock speeds up (×1.5, ×2, ×2.5 and so on, up to ×4).'],
    ['❄ 时间暂停', '❄ Clock frozen', '解开一个模块后，倒计时停 4 秒。', 'Solving a module stops the clock for 4 seconds.'],
    ['💨 烟雾弹', '💨 Smoke bomb', '拆弹员手机被挡住 6 秒，不能看也不能点。时间照走。', 'Covers the defuser’s screen for 6s: no looking, no tapping. The clock keeps running.'],
    ['按钮和设置', 'Buttons and settings'],
    ['✓ 准备好了，继续', '✓ Ready, carry on', '回合开始前的准备画面。所有人都按了就立刻开始。', 'On the get-ready screen. When everyone presses, the round starts at once.'],
    [...SKIP, '房主用。跳过准备画面或结果画面。拆弹中没用。', 'Host only. Skips the get-ready or result screen. Does nothing mid-bomb.'],
    ['倒计时设置', 'Seconds', '90、150 或 210 秒。默认 150。', '90, 150 or 210 seconds. Default 150.'],
    ['回合设置', 'Rounds', '默认「每人最多一次」＝人数，最多 4 回合。也可选 2、3、5。', 'Default: one turn each, capped at 4 rounds. Or choose 2, 3 or 5.'],
  ],
  hidden: [
    ['说明书里带 ①②③ 编号的规则要从 ① 往下看，第一条符合的才算。编号分散在不同专家手里。', 'Numbered rules are read from ① down; the first one that fits wins. The numbers are spread across experts.'],
    ['说明书每回合重新生成。上回合的答案没用。', 'The manual is new every round. Old answers are useless.'],
    ['必须按模块顺序解。后面的模块是「？」，轮到才知道。', 'Modules are solved in order. Later ones show as ? until you reach them.'],
    ['没有失误次数上限。3 个红点满了不会直接爆炸，但每次仍扣时间、加速。', 'There is no strike limit. Filling the 3 dots does not explode the bomb; each mistake still costs time and speed.'],
    ['剩不到 5 秒时犯错会立刻爆炸。', 'A mistake with 5 seconds or less left explodes it at once.'],
    ['剪错的线保持剪断，答案不变。按对的密码键保持按下，按错不会清空进度。', 'A wrongly cut wire stays cut and the answer does not change. Correct symbol presses stay; a wrong one does not reset them.'],
    ['暂停只在解开整个模块后发生，剪一下或按一个图案不会暂停。暂停中秒数不动。', 'The freeze comes only after a whole module. While frozen the seconds do not change.'],
    ['松手时秒的个位比指定数字大 1（下一秒就到）也算对。', 'Releasing one second early (the digit one above the target) also counts.'],
    ['每回合最多 1 次烟雾弹，大约在时间用掉 35%–60% 时出现（扣掉的时间也算）。解得快就碰不到。', 'At most one smoke bomb per round, after about 35–60% of the time is used (penalties count). Finish fast and you never see it.'],
    ['拆弹员按随机顺序轮流。回合数比人数多时会有人当两次。', 'Defusers rotate in a random order. With more rounds than players, some go twice.'],
    ['有人掉线，时间照走；他手里的说明书行不会分给别人。', 'If someone disconnects the clock keeps going and their manual lines are not handed on.'],
    ['准备画面 9 秒，结果画面 8 秒。', 'Get-ready lasts 9s, results 8s.'],
    ['说明书和按钮上的字有中英文，跟着各自手机的语言。没有电脑玩家。', 'Manual lines and button words follow each phone’s language. No computer players.'],
  ],
}

// ---- chaos control ----
const chaos = {
  win: [
    ['合作游戏，2–12 人。全队完成的指令数达到目标，飞船跃迁，大家一起赢。', 'Co-op for 2–12. Complete the target number of commands and the ship warps: everyone wins.'],
    ['目标 = 人数 × 6（轻松）、× 8（普通）或 × 10（疯狂）。', 'Target = players × 6 (Easy), × 8 (Normal) or × 10 (Hard).'],
    ['船体有 10 点生命。归零就爆炸，大家一起输。', 'The hull has 10 health. At 0 it explodes and everyone loses.'],
    ['没有个人分数，也没有平局。', 'No personal scores and no ties.'],
  ],
  items: [
    ['手机上', 'On your phone'],
    ['你的指令', 'Your command', '顶部 1 条。要操作的控件一定在别人手机上，喊出来让人做。完成或超时后换新的。', 'One at the top. The control is always on someone else’s phone, so shout it. A new one comes when done or timed out.'],
    ['指令时间条', 'Timer bar', '剩不到三成时变红抖动。', 'Turns red and shakes under 30%.'],
    ['你的控制面板', 'Your panel', '6 个控件：2 个按钮、2 个开关、2 个档位，位置随机。', '6 controls: 2 buttons, 2 switches, 2 dials, in random places.'],
    ['🔴 按', '🔴 PRESS', '指令是「按下」时，点一次就完成。', 'For a “press” command, one tap completes it.'],
    ['开关 ON / OFF', 'Switch ON / OFF', '指令是「打开」或「关闭」。拨到要求的状态就完成。', 'For “turn on” or “turn off”. Completes when set to that state.'],
    ['档位 1–5', 'Dial 1–5', '指令是「调到 N」。点对数字就完成。', 'For “set to N”. Completes when you tap that number.'],
    ['电视上', 'On the TV'],
    ['🛡️ 船体', '🛡️ Hull', '剩余生命。3 或以下时变红并响警报。', 'Health left. Red with an alarm at 3 or less.'],
    ['跃迁', 'Warp', '已完成指令数 / 目标数。', 'Commands done out of the target.'],
    ['设置', 'Settings'],
    ['轻松 Easy', 'Easy', '每条指令起始 17 秒。', 'Commands start at 17 seconds.'],
    ['普通 Normal', 'Normal', '起始 14 秒。默认。', 'Start at 14 seconds. Default.'],
    ['疯狂 Hard', 'Hard', '起始 11 秒。', 'Start at 11 seconds.'],
  ],
  hidden: [
    ['全队每完成 1 条指令，之后发的指令少 0.07 秒，最短 7 秒。', 'Every completed command makes later ones 0.07s shorter, down to 7s.'],
    ['超时 1 条扣 1 点船体，然后立刻换新指令。', 'Each timeout costs 1 hull and gives a new command at once.'],
    ['按错、乱按没有惩罚。', 'Wrong or random taps cost nothing.'],
    ['只要控件达到要求就算完成，谁喊的不重要。', 'It counts as soon as the control matches, whoever was shouting.'],
    ['指令和控件名字是随机组合的词，每局不同，跟着手机和电视的语言显示。', 'Command and control names are random phrases, new each game, shown in the screen’s language.'],
    ['房主的「跳过 / 下一步」会给所有人换一批新指令，不扣船体。没有暂停。', 'The host’s Skip / next hands everyone a new command without hull damage. There is no pause.'],
    ['掉线的人：他面板上的指令没人能做，他自己的指令也会超时，都扣船体。', 'If someone disconnects, commands needing their panel cannot be done and their own expire: both cost hull.'],
    ['电脑玩家约 2–4 秒后操作自己面板上被要求的控件。它喊不出话，它的指令会写在电视和手机上。', 'Computer players work their own panel after about 2–4s. They cannot shout, so their commands are written on the TV and phones.'],
  ],
}

// ---- spirit mirror lab ----
const mirror = {
  win: [
    [`合作游戏，2–4 人，共 ${M.LEVELS.length} 关。灵光射中水晶就过这一关。`, `Co-op for 2–4, ${M.LEVELS.length} levels. A level is solved when the beam hits the crystal.`],
    [`结束时显示解开几关（X/${M.LEVELS.length}）。超时的关不重来。`, `The end screen shows levels solved (X/${M.LEVELS.length}). A missed level is not replayed.`],
    ['没有分数、排名或平局。步数只是显示。', 'No score, ranking or tie-break. The move count is only shown.'],
  ],
  items: [
    ['地图上的东西', 'On the map'],
    ['灵光源（黄色箭头）', 'Beam source (yellow arrow)', '朝箭头方向发光。不能走上去。', 'Shines the way the arrow points. You cannot stand on it.'],
    ['出口水晶', 'Exit crystal', '光射中它就过关。不能走上去。', 'Hit it with the beam to solve the level. You cannot stand on it.'],
    ['镜子 ／ ＼', 'Mirror / \\', '把光折 90 度。转一次在两种斜向间切换。不能走上去。', 'Turns the beam 90°. Each rotate flips between the two slants. You cannot walk on it.'],
    ['墙', 'Wall', '挡人也挡光。', 'Blocks you and the beam.'],
    ['圆形机关（橙 / 蓝）', 'Plate (orange / blue)', '有人站着，同色闸门就开。光能从机关上穿过。', 'While someone stands on it, the same-colour gate is open. The beam passes over plates.'],
    ['闸门（橙 / 蓝）', 'Gate (orange / blue)', '关着时挡人挡光；开着时都能过。', 'Closed it blocks people and light; open it lets both through.'],
    ['紫色符文（一对）', 'Purple runes (a pair)', '走上一个就传到另一个。光射进一个会从另一个按原方向射出。', 'Step on one to appear on the other. The beam enters one and leaves the other in the same direction.'],
    ['按钮', 'Buttons'],
    ['▲ ▼ ◀ ▶', 'Arrows', '走一格。撞到东西不动，也不算步数。', 'Walk one cell. Bumping does nothing and counts no move.'],
    ['🔄 转镜', '🔄 Rotate', '转你上下左右挨着的镜子。挨着多面时按上、下、左、右的次序取第一面。', 'Rotates a mirror beside you. With several, the first in order up, down, left, right.'],
    ['点地图上的镜子', 'Tap a mirror on the map', '黄框的镜子可以直接点来转。', 'Mirrors with a yellow outline can be tapped to rotate.'],
    ['↺ 重置本关', '↺ Reset level', '任何人都能按。人和镜子回到开局，步数清零。时间不重置。', 'Anyone can press it. People and mirrors reset and moves go to 0. The clock does not.'],
    [...SKIP, '房主用。放弃当前关，或跳过过关画面。', 'Host only. Gives up the level, or skips the between-level screen.'],
    ['关卡和设置', 'Levels and settings'],
    ...M.LEVELS.map((l, i) => [`第 ${i + 1} 关 ${l.zh}`, `Level ${i + 1}: ${l.en}`, l.tip[0], l.tip[1]]),
    ['每关时间', 'Time per level', '150、240 或 360 秒。默认 240。', '150, 240 or 360 seconds. Default 240.'],
    ['⭐ ✖️ ⚪', '⭐ ✖️ ⚪', '已解开、没解开、还没打。', 'Solved, missed, not played yet.'],
  ],
  hidden: [
    ['时间到，这关记 ✖️，5 秒后进下一关。', 'Time up: the level is marked ✖️ and the next starts after 5s.'],
    ['人不挡光，只挡别人走路。两人不能站同一格。', 'People do not block the beam, only each other. No two on one cell.'],
    ['另一端符文上有人时，你走不进这端。', 'You cannot enter a rune while someone stands on its partner.'],
    ['机关没人踩，闸门马上关。站在闸门里时关门，你不会受伤，可以走出来。', 'A gate shuts as soon as its plate is left. If it shuts on you, you are unharmed and can walk out.'],
    ['最后一个人踩着机关时，离开它可能让闸门切断光路。要想好谁一直站着。', 'Leaving a plate can cut the beam at its gate. Decide who keeps standing.'],
    ['掉线的人角色留在原地（机关还踩着，也还挡路）。别人不能替他走。', 'A disconnected player’s piece stays put (still holding plates and in the way). Nobody can move it.'],
    ['没有电脑玩家。', 'No computer players.'],
  ],
}

// ---- camel race ----
const camel = {
  win: [
    ['任意骆驼到达终点 🏁，比赛立刻结束。', 'The moment any camel reaches the finish 🏁, the race ends.'],
    ['先结算本段押注，再结算总冠军和总垫底押注。铜钱最多的人获胜。', 'Leg bets are scored, then the winner and last-place bets. Most coins wins.'],
    ['铜钱并列最多的人一起获胜。', 'Everyone tied on most coins wins together.'],
    ['名次：走得越远越靠前；同一格里，叠在上面的排前面。', 'Ranking: further is better; on the same space, higher in the stack is ahead.'],
    ['本段押注：押中第 1 名拿票面 5、3 或 2 币；押中第 2 名 +1；其他 −1。', 'Leg bet: camel 1st pays the ticket (5, 3 or 2); 2nd pays +1; else −1.'],
    ['总押注：按下注先后，猜对的依次得 8、5、3、2、1，第 6 个起也得 1。猜错 −1。冠军和垫底分开算。', 'Race bet: correct bets get 8, 5, 3, 2, 1 in the order placed (6th onward also 1). Wrong −1. Winner and last are counted separately.'],
  ],
  items: [
    ['赛场', 'The race'],
    ['红、蓝、绿、黄、紫 5 只骆驼', '5 camels: red, blue, green, yellow, purple', '不属于任何人。开局随机站在第 1–3 格，可能叠在一起。', 'Nobody owns them. They start at random on spaces 1–3, possibly stacked.'],
    ['叠罗汉', 'Stacking', '后到的骆驼叠在上面。一只走时，背上的全跟着走，下面的不动。', 'An arriving camel goes on top. A moving camel carries all above it; those below stay.'],
    ['骰子', 'Dice', '每色 1 颗。每次随机抽一种还没摇的颜色，走 1–3 格。', 'One per colour. A random colour not yet rolled moves 1–3 spaces.'],
    ['铜钱 🪙', 'Coins 🪙', '每人开局 3。', 'Everyone starts with 3.'],
    ['轮到你：四选一', 'Your turn: choose one of four'],
    ['🎲 骰子 · 摇骰子 +1 币', '🎲 Roll the die +1', '摇一颗骰子，自己得 1 币。', 'Roll a die and take 1 coin.'],
    ['📈 押本段', '📈 Leg bet', '拿某只骆驼最上面的票（依次 5、3、2）。同一只每段你只能拿 1 张，可以押不同的几只。', 'Take that camel’s top ticket (5, then 3, then 2). One per camel per leg for you; you may back several camels.'],
    ['🏁 总押注：🏆 总冠军 / 🐌 总垫底', '🏁 Race bet: 🏆 Winner / 🐌 Last', '每只骆驼你整场只有 1 张牌，押冠军或垫底二选一。内容保密，不能收回。', 'You have one card per camel for the whole game: winner or last. Secret and final.'],
    ['🏗 板子：＋1 加速', '🏗 Tile: +1 Boost', '骆驼停到这里，再向前 1 格，叠在那里的最上面。', 'A camel landing here moves 1 more and goes on top there.'],
    ['🏗 板子：－1 陷阱', '🏗 Tile: −1 Trap', '骆驼停到这里，后退 1 格，并钻到那一格所有骆驼的下面。', 'A camel landing here goes back 1 and slides under the camels there.'],
    ['放置', 'Place', '选格子后确认。每人场上最多 1 块，放新的旧的收走。', 'Confirm the space. One tile each; placing again moves yours.'],
    ['设置和房主', 'Settings and host'],
    ['赛道长度', 'Track', '8、12 或 16 格。默认 12。', '8, 12 or 16 spaces. Default 12.'],
    [...SKIP, '房主用。替当前玩家摇骰子。', 'Host only. Rolls for the current player.'],
  ],
  hidden: [
    ['按加入顺序轮流，第一个加入的先走。', 'Turns follow join order, starting with the first to join.'],
    ['每回合 40 秒。超时自动摇骰子，你照样得 1 币。', 'Turns last 40s. On timeout the die is rolled for you and you still get the coin.'],
    ['5 颗骰子都摇过，本段结束：结算本段押注，板子收回，票重置，骰子重来。总押注保留到终局。', 'After all 5 dice the leg ends: leg bets pay, tiles go, tickets and dice reset. Race bets stay.'],
    ['终点前骰子没摇完也会立刻结算本段押注。', 'If the race ends mid-leg, leg bets are still scored.'],
    ['骆驼踩到板子，板主 +1 币，包括板主自己摇出来的。', 'A landing pays the tile owner 1 coin, even on the owner’s own roll.'],
    ['板子不能放起点、终点、有骆驼的格子，也不能放在另一块板子的格子或紧邻格（包括你自己的旧板子）。', 'No tile on start, finish, a space with camels, or on or next to any tile, your own included.'],
    ['＋1 板子可能把骆驼直接送到终点。板子不会连续触发。', 'A +1 tile can push a camel over the finish. Tiles never chain.'],
    ['铜钱可以变成负数。', 'Coins can go below zero.'],
    ['别人只知道你做了总押注，看不到押哪只。手机底部能看自己押的。', 'Others do not see which camel you bet on for the race. Your phone lists your own.'],
    ['掉线的人到时间自动摇骰子。电脑玩家只摇骰子。', 'A disconnected player auto-rolls. Computer players only roll.'],
  ],
}

// ---- mob loot ----
const cashguns = {
  win: [
    ['打完设定回合数，或只剩 1 人没出局时结束。', 'Ends after the set rounds, or when only 1 player is still in.'],
    ['没出局的人里现金最多者获胜。出局的人钱再多也不能赢。', 'The richest player still in wins. Eliminated players cannot win, however rich.'],
    ['现金并列：先加入房间的人获胜。', 'Tie on cash: whoever joined the room first wins.'],
  ],
  items: [
    ['每轮的东西', 'Each round'],
    ['赃款', 'Loot', '每轮随机 60、80、100、120 或 140。硬刚且没出局的人平分。', 'Random 60, 80, 100, 120 or 140. Split among those who stood and are still in.'],
    ['选目标', 'Pick a target', '秘密瞄准任意一名还没出局的别人。', 'Secretly aim at any other player still in.'],
    ['🔴 实弹', '🔴 Real bullet', '整局每人只有 3 颗。装上就用掉，不管开没开枪、打没打中。', '3 per game. Loading one uses it up, whether or not it fires or hits.'],
    ['⚪ 空包弹', '⚪ Blank', '无限。不伤人。', 'Unlimited. Never wounds.'],
    ['对峙时的选择', 'The standoff choice'],
    ['💪 硬刚', '💪 Stand Ground', '你的枪开火，你可以分钱，也可能中弹。', 'Your gun fires, you can share the loot, and you can be hit.'],
    ['🏳️ 认怂', '🏳️ Duck Out', '你不会中弹，不分钱，你的枪也不开火。', 'You cannot be hit, get no loot, and your gun does not fire.'],
    ['伤和出局', 'Wounds and elimination'],
    ['伤 ❤️ / 绷带', 'Wound ❤️ / bandage', '硬刚时每中 1 颗实弹受 1 伤。可以一轮中好几颗。', 'Each real bullet hitting you while you stand is 1 wound. Several can hit in one round.'],
    ['出局 💀', 'Out 💀', '满 3 伤出局：不能再行动，本轮也分不到钱。', 'At 3 wounds you are out: no more actions and no share that round.'],
    ['按钮和设置', 'Buttons and settings'],
    ['📒 我的收支', '📒 My money', '手机上看最近 3 轮自己拿的钱。', 'Your phone lists your takings for the last 3 rounds.'],
    ['✓ 准备好了，继续', '✓ Ready, carry on', '结算画面上。所有人都按了就立刻进下一轮。', 'On the result screen. When everyone presses it, the next round starts.'],
    [...SKIP, '房主用。立刻按超时处理当前阶段。', 'Host only. Does what a timeout would do, right now.'],
    ['回合', 'Rounds', '5、8 或 10 轮。默认 8。', '5, 8 or 10 rounds. Default 8.'],
  ],
  hidden: [
    ['装弹限时 35 秒。超时自动随机瞄一个人，装空包弹（不消耗实弹）。', 'Loading: 35s. Timeout aims at random with a blank (no real bullet used).'],
    ['对峙只有 6 秒。超时算「硬刚」。', 'The standoff lasts only 6s. No answer means you stand.'],
    ['目标和硬刚/认怂选了就不能改。大家都选完立刻进下一步。', 'Target and stand/duck cannot be changed. The game moves on as soon as all have chosen.'],
    ['电视只公开谁瞄谁，不公开子弹。中弹时才看得出是实弹。', 'The TV shows who aims at whom, not the bullets. A hit reveals a real one.'],
    ['所有枪同时开。即使你这轮被打出局，你的实弹照样生效。', 'All guns fire together. Your real bullet still counts even if you are knocked out that round.'],
    ['分钱向下取整，余数作废。没人硬刚时赃款作废，不累积。', 'Shares are rounded down and the rest is lost. If nobody stands, the loot is lost, not carried over.'],
    ['结算画面 8 秒。掉线的人到时间自动装空包弹并硬刚。', 'Results show for 8s. A disconnected player loads a blank and stands.'],
  ],
}

export default { watch, worksite, dimsum, ludo, bomb, chaos, mirror, camel, cashguns }
