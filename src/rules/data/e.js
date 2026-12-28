// Full reference for: glasswindow, island, land, architects, everdell, wonders, istanbul, smallworld, territory.
// Written from the engines; names and numbers are imported where the engine exports them.
import * as GW from '../../mini/glasswindow/engine'
import * as IS from '../../mini/island/engine'
import * as LD from '../../mini/land/engine'
import * as AR from '../../mini/architects/engine'
import * as EV from '../../mini/everdell/engine'
import * as WD from '../../mini/wonders/engine'
import * as IB from '../../mini/istanbul/engine'
import * as SW from '../../mini/smallworld/engine'
import { openFor, TERRAIN } from '../../mini/smallworld/map'
import * as TR from '../../territory/engine'
import { ZONES, BONUS_INFO, START_ORDER, zonePoints } from '../../territory/map'

const sec = (ms) => ms / 1000

// ---- buttons the host has in every one of these mini games (territory has its own) ----
const hostButtons = (skipZh, skipEn) => [
  ['房主按钮', 'Host buttons'],
  ['👑 跳过 / 下一步', '👑 Skip / next', skipZh, skipEn],
  ['大厅', 'Lobby', '结束这一局，全员回到大厅。游戏中按会先问一次确认。', 'Ends the game and takes everyone back to the lobby. During a game it asks you to confirm first.'],
  ['再来一局', 'Play again', '结束后出现。同一批人按当前设置重新开局。', 'Shown when the game is over. Starts a new game with the current settings.'],
]

// ================= glasswindow =================
const paneZh = (x) => (x === null ? '空' : typeof x === 'number' ? String(x) : GW.COLOURS[x].zh)
const paneEn = (x) => (x === null ? 'blank' : typeof x === 'number' ? String(x) : GW.COLOURS[x].en)
const paneRows = (cells) => Array.from({ length: GW.ROWS }, (_, r) => cells.slice(r * GW.COLS, (r + 1) * GW.COLS))

const glasswindow = {
  win: [
    [`${GW.ROUNDS} 轮打完就结束。总分最高的人赢。`, `The game ends after ${GW.ROUNDS} rounds. Highest total wins.`],
    ['总分 = 3 个公共目标分 + 你暗色琉璃的点数总和 + 同色补偿（只在 6 人局）+ 剩下的花签（每枚 1 分）− 空格数（每格 1 分）。', 'Total = points from the 3 public goals + the sum of the numbers on your secret-colour dice + the shared-colour bonus (6 players only) + 1 per unused token − 1 per empty pane.'],
    ['平手时依次比：① 暗色点数总和（不算同色补偿）② 剩下的花签 ③ 座位靠后的人赢（后加入房间的人）。', 'Ties are broken in this order: (1) higher secret-colour sum, not counting the shared bonus, (2) more tokens left, (3) the later seat (the player who joined the room later).'],
    ['游戏中显示的 ★ 分数只是公共目标分。暗色、花签、空格到最后才算。', 'The ★ score during the game is public-goal points only. Secret colour, tokens and empty panes are added at the end.'],
  ],
  items: [
    ['花窗与琉璃', 'Window and dice'],
    ['花窗', 'Window', `每人一扇，${GW.ROWS} 行 ${GW.COLS} 列，共 ${GW.CELLS} 格。最外圈有 14 格。放下的琉璃不能移动，也不能拿走。`, `One per player, ${GW.ROWS} rows by ${GW.COLS} columns, ${GW.CELLS} panes. 14 of them are on the outer edge. A die you set never moves and is never removed.`],
    ['空白格', 'Blank pane', '什么颜色、什么点数都能放。', 'Takes any colour and any number.'],
    ['颜色格', 'Colour pane', '带颜色和形状。只收那一种颜色。', 'Shows a colour and its shape. Takes only that colour.'],
    ['数字格', 'Number pane', '灰底数字。只收那个点数。', 'Grey with a number. Takes only that number.'],
    ['琉璃（骰子）', 'Glass die', '有一种颜色和 1 到 6 的点数。', 'Has one colour and a number from 1 to 6.'],
    ['琉璃袋', 'The bag', `2-4 人每色 ${GW.bagSize(4)} 颗；5-6 人每色 ${GW.bagSize(6)} 颗。每轮结束没人拿的琉璃放回袋里。`, `${GW.bagSize(4)} dice of each colour with 2-4 players, ${GW.bagSize(6)} with 5-6. Dice nobody takes go back in the bag at the end of the round.`],
    ['盘', 'Tray', '每轮抽「人数×2+1」颗掷点，全部公开。每轮最后至少剩 1 颗没人拿。', 'Each round draws (players × 2 + 1) dice and rolls them, all in the open. At least 1 is always left over.'],
    ...GW.COLOUR_KEYS.map((c) => [`${GW.COLOURS[c].zh}（${GW.COLOURS[c].zhs}）`, `${GW.COLOURS[c].en} (${GW.COLOURS[c].ens})`, '五种颜色之一。形状固定，不用只靠颜色分辨。', 'One of the five colours. It always carries this shape, so you do not need to tell colours apart.']),
    ['秘密与花签', 'Secret colour and tokens'],
    ['暗色', 'Secret colour', '开局发给你一种颜色，只有你看得到。终局把你花窗里这种颜色的点数全部加起来当分。', 'A colour dealt to you that only you can see. At the end you score the sum of the numbers on your dice of that colour.'],
    ['同色补偿', 'Shared-colour bonus', `6 人局只有 5 种颜色，一定有两人暗色相同。这两人终局各加 ${GW.SHARE_BONUS} 分。`, `With 6 players there are only 5 colours, so two people share one. Each of those two gets +${GW.SHARE_BONUS} at the end.`],
    ['花签', 'Favour token', `每人 ${GW.TOKENS} 枚，整局不补充。可以微调或重掷。没花掉的每枚 +1 分。`, `${GW.TOKENS} each for the whole game, never refilled. Spend them to nudge or re-roll. Each unused one is +1 point.`],
    ['微调（加 1 / 减 1）', 'Nudge (+1 / −1)', '花 1 花签，放下时把这颗的点数加 1 或减 1。6 不能再加，1 不能再减。格子要求和相邻规则按改后的点数算。', 'Spend 1 token to set the die one higher or one lower. A 6 cannot go up and a 1 cannot go down. Pane and neighbour rules use the new number.'],
    ['重掷', 'Re-roll', '花 1 花签，把盘里一颗重新掷点，颜色不变，也可能掷出同一个数。之后还是你挑：任意放一颗，或跳过。新点数别人也能拿。', 'Spend 1 token to roll one tray die again (same colour; it may land on the same number). It is still your pick: place any die, or pass. The new number stays for everyone.'],
    ['公共目标（每局从 5 个抽 3 个）', 'Public goals (3 of these 5 each game)'],
    ...GW.GOAL_KEYS.map((k) => [GW.GOALS[k].zh, GW.GOALS[k].en, GW.GOALS[k].zhd, GW.GOALS[k].end]),
    ['12 扇花窗（逐行从左到右；“空”= 空白格）', 'The 12 windows (row by row, left to right)'],
    ...GW.PATTERN_KEYS.map((k) => {
      const p = GW.PATTERNS[k], rows = paneRows(p.cells)
      return [p.zh, p.en,
        rows.map((row, r) => `第${r + 1}行：${row.map(paneZh).join(' ')}`).join('；'),
        rows.map((row, r) => `Row ${r + 1}: ${row.map(paneEn).join(', ')}`).join('; ')]
    }),
    ['手机上的按钮', 'Buttons on your phone'],
    ['二选一花窗', 'Pick one of two windows', '开局点一扇。选了就不能换。', 'Tap one at the start. You cannot change it.'],
    ['盘里的琉璃', 'Tray dice', '点一颗看能放哪。下面写「可放 N」＝有 N 格；「要微调」＝原样放不下但加减 1 能放；「放不下」＝都不行。没轮到你也能点着看。', 'Tap a die to see where it can go. "N fit" means N panes; "nudge it" means it only fits after +1 or −1; "no room" means neither. You can look even when it is not your turn.'],
    ['原样 / 加 1 / 减 1', 'Keep / +1 / −1', '选放下时用哪个点数。加减要花 1 花签。', 'Choose which number to set. +1 or −1 costs 1 token.'],
    ['✔ 放下', '✔ Set', '点发光的格子后出现。确认后才真的放下。', 'Appears after you tap a glowing pane. The die is placed only when you confirm.'],
    ['重掷这颗', 'Re-roll this', '见上面的「重掷」。花签用完就不能按。', 'See Re-roll above. Disabled with no tokens.'],
    ['跳过这次', 'Pass', '这一手不放琉璃。随时可以跳过。', 'Set no die this pick. You may always pass.'],
    ['我的记录', 'My record', '只有你看得到你最近几轮做过什么、各得了多少。', 'A private list of what you did in the last few rounds and what it scored.'],
    ...hostButtons('做超时会做的事：选窗阶段帮没选的人选；挑选阶段帮当前玩家放一颗或跳过。跳过不会让对方变成 15 秒。', 'Does what a timeout would do: picks windows for those who have not, or places (or passes) for the current player. It does not cut that player to 15 seconds.'),
  ],
  hidden: [
    ['2-6 人。挑选顺序是蛇形：1→N 再 N→1。每轮第一个挑的人往后移一位，第 1 轮从最先加入房间的人开始。', '2-6 players. Picks go 1→N then N→1. The first picker moves one seat each round; round 1 starts with whoever joined the room first.'],
    [`选花窗限时 ${sec(GW.T.choose)} 秒。超时电脑帮你选要求较少的那扇。`, `${sec(GW.T.choose)} seconds to choose a window. On timeout the easier of the two is chosen for you.`],
    [`每一手限时 ${sec(GW.T.pick)} 秒。超时电脑帮你放一颗划算的（不花花签），没有划算的就跳过。`, `${sec(GW.T.pick)} seconds per pick. On timeout a worthwhile die is placed for you without spending tokens; if there is none, you pass.`],
    [`超时过一次后，你之后每手只有 ${sec(GW.T.away)} 秒，直到你自己再操作一次。掉线也一样。`, `After a timeout you get only ${sec(GW.T.away)} seconds a pick until you act yourself again. The same happens if you disconnect.`],
    ['每次重掷后，这一手的计时重新开始。', 'A re-roll restarts your clock.'],
    ['第一颗必须放在最外圈。之后每颗要挨着已放的琉璃，斜角也算挨着。上下左右不能同色，也不能同点数；斜角可以。', 'Your first die must be on the outer edge. Later dice must touch a set die (corners count). No same colour and no same number up, down, left or right; diagonals are fine.'],
    ['花窗满了，或者没花签又没有任何能放的位置，这一手自动跳过。还有花签时，就算放不下也会轮到你（可以重掷或跳过）。', 'You are skipped automatically if your window is full, or you have no tokens and nothing fits. With a token left you still get the pick (re-roll or pass).'],
    ['空格会扣分，所以放一颗对目标没用的琉璃，通常也比不放好。', 'Empty panes cost points, so even a die that helps no goal is usually worth setting.'],
    ['别人看得到你的花窗、花签数和公共分，看不到你的暗色。', 'Others see your window, token count and goal points, not your secret colour.'],
  ],
}

// ================= island =================
const costZh = (c) => Object.entries(c).map(([r, n]) => `${IS.RES_INFO[r].zh}×${n}`).join(' + ')
const costEn = (c) => Object.entries(c).map(([r, n]) => `${n} ${IS.RES_INFO[r].en}`).join(' + ')
const LAND_COUNT = { bamboo: 4, stone: 3, lotus: 4, clay: 3, wheat: 4 }
const SCROLL_COUNT = { guard: 14, merit: 5, path: 2, bounty: 2, gather: 2 }
const SCROLL_MORE = {
  guard: ['把灵狐移到别的地块并偷 1 张。可以在掷骰前或掷骰后用。用过的张数会累计，用来拿「最强护卫」。', 'Move the fox to another tile and steal 1 card. Play it before or after rolling. Played guards are counted for Largest Guard.'],
  merit: ['买到就算 1 分，不用打出。别人看不到，终局才公开。', 'Worth 1 point as soon as you buy it; you never play it. Hidden until the game ends.'],
  path: ['马上免费修最多 2 条路。只剩 1 条路的棋子时只能修 1 条。没有能修的位置就不能用。回合结束没修完就作废。', 'Build up to 2 roads free right away (only 1 if you have 1 road piece left). Cannot be played with nowhere to build. Unused free roads are lost when the turn ends.'],
  bounty: ['从仓库拿任意 2 张资源，可以两张相同。', 'Take any 2 resources from the bank; they may be the same.'],
  gather: ['说一种资源，其他所有玩家手里的这种资源全部归你。', 'Name a resource. Every other player gives you all they hold of it.'],
}

const island = {
  win: [
    ['在自己的回合里达到目标分数（默认 10 分，可设 7 分）就赢，游戏立刻结束。', 'Reach the target (10 points by default, or 7) on your own turn and the game ends at once.'],
    ['得分：村落 1 分；灵阁 2 分；最长道路 +2；最强护卫 +2；每张功德卷 +1（暗藏）。', 'Points: village 1, pavilion 2, Longest Road +2, Largest Guard +2, each Merit scroll +1 (hidden).'],
    ['别人的回合里你够分了不会立刻赢。轮到你时一开始就判你赢。', 'Reaching the target on someone else’s turn does not win yet. You win as soon as your own turn starts.'],
    ['结束时分数最高的人是赢家。当前回合的人并列最高就算他赢；否则并列者里座位靠前的人赢。', 'At the end the highest score wins. The player whose turn it is wins a tie for first; otherwise the tied player earliest in seat order wins.'],
    [`保底：打满 ${IS.MAX_TURNS} 个回合还没人达标，按当时分数结束。`, `Safety limit: after ${IS.MAX_TURNS} turns the game ends and the current scores decide.`],
  ],
  items: [
    ['地图（19 个六边形）', 'The island (19 hexes)'],
    ...IS.RES.map((r) => [`${IS.RES_INFO[r].zh}地块 ×${LAND_COUNT[r]}`, `${IS.RES_INFO[r].en} tiles ×${LAND_COUNT[r]}`, `产出${IS.RES_INFO[r].zh}。掷出它的数字时，旁边的村落拿 1 张，灵阁拿 2 张。`, `Produces ${IS.RES_INFO[r].en}. When its number is rolled, each village beside it gets 1 and each pavilion gets 2.`]),
    ['荒地 ×1', 'Barren tile ×1', '没有数字，什么都不产。开局灵狐在这里。', 'No number and no output. The fox starts here.'],
    ['数字牌', 'Number tokens', '2 和 12 各一个，3-6、8-11 各两个，没有 7。下面的点越多越常掷到。6 和 8 是红字，开局地图上两个红字地块基本不会相邻。', 'One 2 and one 12, two each of 3-6 and 8-11, no 7. More dots means rolled more often. 6 and 8 are red; red tiles are set up so they do not touch.'],
    ['灵狐', 'Spirit fox', '它所在的地块不产出。掷出 7 或用护卫卷时移动，必须换一个地块（可以放荒地）。', 'Its tile produces nothing. It moves on a 7 or a Guard scroll and must go to a different tile (barren is allowed).'],
    ['建造', 'Building'],
    ['道路', 'Road', `${costZh(IS.COST.road)}。最多 ${IS.LIMIT.road} 条。要接着自己的路、村落或灵阁；不能穿过别人的村落/灵阁继续修。`, `${costEn(IS.COST.road)}. ${IS.LIMIT.road} max. Must join your own road or building; you cannot continue through a rival’s building.`],
    ['村落', 'Village', `${costZh(IS.COST.village)}。1 分。场上最多 ${IS.LIMIT.village} 个。要在自己的路上，且相邻路口不能有任何村落或灵阁。`, `${costEn(IS.COST.village)}. 1 point. ${IS.LIMIT.village} max on the board. Must sit on your road, with no building on any neighbouring corner.`],
    ['灵阁', 'Pavilion', `${costZh(IS.COST.city)}。把自己的村落升级，共 2 分，产出 2 张。最多 ${IS.LIMIT.city} 个。升级后那个村落棋子可以再用。`, `${costEn(IS.COST.city)}. Upgrades your village: 2 points, 2 cards. ${IS.LIMIT.city} max. The village piece becomes free to use again.`],
    ['卷轴', 'Scroll', `${costZh(IS.COST.scroll)}。从牌堆随机抽 1 张，共 25 张，抽完就没有了。`, `${costEn(IS.COST.scroll)}. Draw 1 at random from a deck of 25; when it is empty no more can be bought.`],
    ['卷轴种类', 'The scrolls'],
    ...Object.entries(IS.SCROLLS).map(([k, s]) => [`${s.zh} ×${SCROLL_COUNT[k]}`, `${s.en} ×${SCROLL_COUNT[k]}`, ...SCROLL_MORE[k]]),
    ['奖励', 'Bonuses'],
    ['最长道路 +2 分', 'Longest Road +2', '连续道路至少 5 段。只算一条不重复走边的路线，分叉只算其中一支。别人必须比现任更长才能抢走。', 'At least 5 segments in one line. Only one route counts, never reusing a segment; side branches do not add up. A rival must be strictly longer to take it.'],
    ['最强护卫 +2 分', 'Largest Guard +2', '打出过至少 3 张护卫卷。别人必须打出得更多才能抢走。拿在手里没打的不算。', 'At least 3 Guard scrolls played. A rival must have played more to take it. Unplayed ones do not count.'],
    ['交易', 'Trading'],
    ['仓库 4:1', 'Bank 4:1', '交 4 张同一种，换 1 张别的。自己回合里不限次数。仓库资源不会用完。没有港口。', 'Give 4 of one kind for 1 of another, any number of times on your turn. The bank never runs out. There are no harbours.'],
    ['发起交易', 'Offer trade', '只有当前玩家能发起。写清给什么、要什么，两边不能有同一种。第一个按接受的人成交。', 'Only the player on turn can offer. Say what you give and what you want (no kind on both sides). The first player to accept gets the trade.'],
    ['接受 / 拒绝 / 撤回', 'Accept / Decline / Cancel', '其他人接受（要拿得出对方要的）或拒绝；发起人可撤回。全部拒绝后交易自动取消。', 'Others accept (if they hold what is asked) or decline; the offerer can cancel. If everyone declines, the offer goes away.'],
    ['手机上的按钮', 'Buttons on your phone'],
    ['掷骰子', 'Roll dice', '回合开始时掷两颗骰子。', 'Rolls two dice at the start of your turn.'],
    ['道路 / 村落 / 灵阁 / 卷轴', 'Road / Village / Pavilion / Scroll', '按钮发亮＝买得起且有位置。按钮上灰掉的图标是你还缺的资源。', 'Lit when you can afford it and have a spot. Greyed icons on the button are cards you still lack.'],
    ['确认建造 / 返回', 'Build here / Back', '点地图亮点后确认。返回可以取消。', 'Tap a marked spot, then confirm. Back cancels.'],
    ['弃掉', 'Discard', '掷出 7 且手牌超过 7 张时，选好一半（向下取整）再按。', 'After a 7, if you hold more than 7 cards, pick half (rounded down) and press.'],
    ['偷谁的牌', 'Steal from whom', '放好灵狐后，从那个地块旁有牌的对手里选一个，随机偷 1 张。', 'After placing the fox, pick a rival with cards beside that tile; you take 1 random card.'],
    ['使用', 'Play', '打出一张可用的卷轴。', 'Plays a scroll that is ready.'],
    ['结束回合', 'End turn', '把回合交给下一位。', 'Passes the turn.'],
    ['看地图 / 收起地图', 'Show map / Hide map', '随时看棋盘。', 'Look at the board at any time.'],
    ['设置：胜利分数', 'Setting: points to win', '7 分（快速）或 10 分（标准，默认）。', '7 (quick) or 10 (standard, default).'],
    ...hostButtons('做超时会做的事（开局帮放、帮掷、帮弃、帮移灵狐，或结束回合）。', 'Does what a timeout would do: places a setup piece, rolls, discards, moves the fox or ends the turn.'),
  ],
  hidden: [
    ['3-6 人。开局蛇形顺序（1→N，N→1）各放 2 次「村落+路」。第二个村落旁的每个地块各给 1 张。之后由第一个加入房间的人先掷。', '3-6 players. Setup goes 1→N then N→1, village plus road each time. Your second village pays 1 card for each producing tile beside it. Then whoever joined first rolls first.'],
    ['限时：开局每一步 45 秒；掷骰 20 秒；弃牌 40 秒；移灵狐 30 秒；建造交易 90 秒。', 'Clocks: 45s per setup piece, 20s to roll, 40s to discard, 30s for the fox, 90s to build and trade.'],
    ['超时：开局电脑帮放；自动掷骰；电脑从你最多的资源开始弃；电脑帮移灵狐；主阶段有免费路会帮你修掉，然后结束回合。掉线也按超时处理。', 'On timeout: setup pieces are placed for you; dice roll themselves; discards come from your biggest piles; the fox is moved for you; free roads are placed and your turn ends. A disconnected player is treated the same way.'],
    ['建造、买卷轴、用卷轴、仓库兑换后，90 秒重新开始计。发起交易不会重计。', 'Building, buying or playing a scroll, or a bank swap restarts the 90 seconds. Making an offer does not.'],
    ['当回合买的卷轴当回合不能打（功德卷直接算分）。每回合最多打 1 张卷轴。掷骰前只能用护卫卷。', 'A scroll cannot be played the turn you buy it (Merit just counts). One scroll a turn at most. Only Guard may be played before rolling.'],
    ['每回合最多发起 4 次交易。建造、买卷轴、打卷轴、仓库兑换或结束回合都会取消正在挂着的交易。', 'At most 4 offers a turn. Building, buying or playing a scroll, a bank swap or ending the turn cancels the open offer.'],
    ['掷出 7 谁都不产出。手牌正好 7 张不用弃。', 'Nobody collects on a 7. Holding exactly 7 cards means no discard.'],
    ['偷到哪张是随机的，只有偷牌和被偷的人知道。掷出 7 的人自己超过 7 张也要弃。', 'The stolen card is random; only the thief and the victim see it. Whoever rolled the 7 discards too if over 7.'],
    ['村落建在别人路中间会把他的路切断，可能让他丢掉最长道路。原持有者不再最长且有两人并列时，这 2 分暂时没人拿。', 'A village in the middle of a rival’s road cuts it and can cost them Longest Road. If the holder no longer leads and others tie, nobody holds the 2 points.'],
    ['别人看得到你有几张资源和几张卷轴，看不到是什么。', 'Others see how many resources and scrolls you hold, not which.'],
    ['电脑玩家只在划算时接受交易：拿到的张数不少于给出的、给完每种还留至少 1 张、对方给的里有它一张都没有的资源，而且对方离获胜还差 2 分以上。', 'Computer players accept only if they get at least as many cards, keep at least 1 of each kind they give, receive a kind they have none of, and the offerer is more than 2 points from winning.'],
  ],
}

// ================= land =================
const TILE_TEXT = [
  ['古寺', 'Temple', '中间一座古寺，四边都是竹林。', 'A temple with bamboo on all four sides.'],
  ['古寺带路', 'Temple with road', '古寺，一边有一条路通到寺前（路到此为止）。', 'A temple with one road running up to it (the road ends there).'],
  ['满城灯笼', 'Full town with lantern', '四边都是同一座城，带灯笼。', 'One town on all four sides, with a lantern.'],
  ['单边城', 'One-side town', '一边是城，其余三边竹林。', 'A town on one side, bamboo on the other three.'],
  ['城 + 直路（开局块）', 'Town + straight road (opening tile)', '一边城，左右两边一条直路。开局地图中央就放这一种。', 'A town on one side and a straight road across. The map starts with one of these.'],
  ['城 + 右弯路', 'Town + right bend', '城在上时：路连接右边和下边。', 'With the town on top, the road links right and bottom.'],
  ['城 + 左弯路', 'Town + left bend', '城在上时：路连接下边和左边。', 'With the town on top, the road links bottom and left.'],
  ['城 + 三岔口', 'Town + junction', '一边城，另外三边各一条在中间断开的路。', 'A town on one side; three separate roads on the others, each ending in the middle.'],
  ['转角城', 'Corner town', '相邻两边是同一座城。', 'One town across two neighbouring sides.'],
  ['转角城（灯笼）', 'Corner town with lantern', '相邻两边同一座城，带灯笼。', 'A corner town with a lantern.'],
  ['转角城 + 弯路', 'Corner town + bend', '相邻两边是城，另两边一条弯路。', 'A corner town and a bent road on the other two sides.'],
  ['转角城 + 弯路（灯笼）', 'Corner town + bend with lantern', '同上，带灯笼。', 'The same, with a lantern.'],
  ['对面两城', 'Two facing towns', '上下两边各一座城，互不相连。', 'Two separate towns on opposite sides.'],
  ['邻边两城', 'Two neighbouring towns', '相邻两边各一座城，互不相连。', 'Two separate towns on neighbouring sides.'],
  ['城带', 'Town band', '一座城从一边贯穿到对面。', 'One town running from one side to the opposite side.'],
  ['城带（灯笼）', 'Town band with lantern', '同上，带灯笼。', 'The same, with a lantern.'],
  ['三边城', 'Three-side town', '三边是同一座城，第四边竹林。', 'One town on three sides, bamboo on the fourth.'],
  ['三边城（灯笼）', 'Three-side town with lantern', '同上，带灯笼。', 'The same, with a lantern.'],
  ['三边城 + 路', 'Three-side town + road', '三边城，第四边一条路到城门为止。', 'A three-side town with a road ending at its wall.'],
  ['三边城 + 路（灯笼）', 'Three-side town + road with lantern', '同上，带灯笼。', 'The same, with a lantern.'],
  ['直路', 'Straight road', '一条直路，两旁竹林。', 'A straight road through bamboo.'],
  ['弯路', 'Bend', '一条转弯的路。', 'A road that turns a corner.'],
  ['三岔路口', 'Three-way junction', '三条路在中间各自断开。', 'Three separate roads that all end at the middle.'],
  ['十字路口', 'Crossroads', '四条路在中间各自断开。', 'Four separate roads that all end at the middle.'],
]

const land = {
  win: [
    ['地块抽完并放完，游戏结束。分数最高的人赢。', 'The game ends when the tiles run out. Highest score wins.'],
    ['城镇完成（没有缺口）：每块 2 分，每个灯笼再 +2。', 'Finished town (no gaps): 2 per tile, plus 2 per lantern.'],
    ['道路完成（两头都封住，或绕成圈）：每块 1 分。', 'Finished road (both ends closed, or a loop): 1 per tile.'],
    ['古寺周围 8 格全部铺满：9 分。', 'Temple with all 8 surrounding cells filled: 9 points.'],
    ['终局没完成的也算分：城镇每块 1 分、每个灯笼 1 分；道路每块 1 分；古寺 1 + 周围已放的块数。', 'Unfinished ones still score at the end: town 1 per tile and 1 per lantern; road 1 per tile; temple 1 + the tiles around it.'],
    ['一个城/路上随从最多的人得全部分数；人数相同的并列者每人都得全部分数；人少的不得分。', 'Whoever has the most followers on a feature gets all its points; tied players each get the full amount; others get nothing.'],
    ['总分平手没有加赛规则。榜上奖杯放在平手者里座位靠前的人。', 'There is no tie-break for the final score. The trophy is shown beside the tied player earliest in seat order.'],
  ],
  items: [
    ['地图上的东西', 'On the map'],
    ['城镇', 'Town', '墙围起来的区域。可以派随从。', 'A walled area. Can be claimed by a follower.'],
    ['道路', 'Road', '路到路口、城门、古寺处算到头。可以派随从。', 'A road ends at a junction, a town wall or a temple. Can be claimed.'],
    ['古寺', 'Temple', '单独一块。看周围 8 格（含斜角）。可以派随从。', 'A single tile that counts the 8 cells around it (corners included). Can be claimed.'],
    ['竹林', 'Bamboo field', '只用来对边，不能派随从，不算分。', 'Only matters for matching edges. No followers, no points.'],
    ['灯笼', 'Lantern', '城里的灯笼让那座城多算分（完成 +2，未完成 +1）。', 'A lantern makes its town worth more (+2 finished, +1 unfinished).'],
    ['随从', 'Follower', `每人 ${LD.FOLLOWERS} 个。所在的城/路/寺完成后马上收回（不管有没有得分），可以再用。`, `${LD.FOLLOWERS} each. They come home as soon as their town, road or temple is finished (scored or not) and can be used again.`],
    [`24 种地块（全套 ${LD.DECK_SIZE + 1} 块，含开局块）`, `The 24 tile types (${LD.DECK_SIZE + 1} tiles including the opening one)`],
    ...TILE_TEXT.map(([zh, en, dz, de], i) => [`${zh} ×${LD.TILES[i].n}`, `${en} ×${LD.TILES[i].n}`, dz, de]),
    ['手机上的按钮', 'Buttons on your phone'],
    ['🔄 旋转', '🔄 Rotate', '转当前地块。已点了格子时，只转到能放的方向。', 'Turns the tile. With a cell chosen it only stops at rotations that fit.'],
    ['绿格子 / 虚线格', 'Green / dashed cells', '绿＝当前方向能放；虚线＝要转一下，点它会自动转好。', 'Green fits as it is; dashed needs a turn, and tapping it rotates for you.'],
    ['✔ 放在这里', '✔ Place here', '确认放下地块。', 'Confirms the tile.'],
    ['派随从（1、2、3…）', 'Claim (1, 2, 3…)', '在刚放的地块上选一个没人占的城/路/寺。「立即 +N」表示它已完成，马上得分。', 'Choose an unclaimed town, road or temple on the tile you just placed. "+N now" means it is already finished and scores at once.'],
    ['不派随从', 'No follower', '这次不派。', 'Claim nothing.'],
    ['设置', 'Settings'],
    ['地块数量', 'Tiles', `短 30 / 标准 45（默认）/ 长 ${LD.DECK_SIZE}。开局块不算在内。`, `Short 30 / Normal 45 (default) / Long ${LD.DECK_SIZE}, not counting the opening tile.`],
    ['每回合秒数', 'Seconds per turn', `30 / 60（默认）/ 90 秒。`, '30 / 60 (default) / 90 seconds.'],
    ...hostButtons('做超时会做的事：帮当前玩家随机放地块，或跳过派随从。', 'Does what a timeout would do: places the tile at random, or skips the follower.'),
  ],
  hidden: [
    ['2-5 人。第一个行动的人是随机的，之后按加入房间的顺序轮流。', '2-5 players. The first player is random; turns then follow the order players joined.'],
    ['新地块必须上下左右至少挨着一块，且所有挨着的边都对得上（城对城、路对路、竹林对竹林）。', 'A new tile must touch at least one tile edge to edge, and every touching edge must match.'],
    ['只能在自己刚放的那块上派随从，而且整座城/整条路上现在不能有任何随从（包括自己的）。', 'You may only claim on the tile you just placed, and the whole town or road must have no follower on it, not even yours.'],
    ['两座分别有人的城或路，后来被接起来，就比随从人数。这是抢别人分数的办法。', 'Two separately claimed towns or roads can later be joined; then followers are counted. That is how you take a share or steal points.'],
    ['先派随从，再结算。所以刚好被你补完的城/路，可以派人马上拿分，随从也马上回来。', 'Followers are placed before scoring, so you can claim something your tile just finished, score it at once and get the follower back.'],
    ['抽到哪里都放不下的地块会直接丢掉，不补。', 'A tile that fits nowhere is thrown away and not replaced.'],
    ['放地块超时：随机放到一个能放的位置。随后仍有 25 秒选随从；再超时就不派。', 'If the clock runs out while placing, the tile goes to a random legal spot. You then still get 25 seconds to claim; after that nothing is claimed.'],
    ['派随从限时 25 秒。随从用完时不会问你。掉线的人按超时处理。', '25 seconds to claim. With no followers left you are not asked. A disconnected player is treated as timing out.'],
    ['随从收不回来就一直占用：太大的城完不成，会让你缺人手。', 'A follower on something that never finishes stays there all game, so huge towns can leave you short.'],
  ],
}

// ================= architects =================
const AR_PILE = AR.newDeck()
const arN = (k) => AR_PILE.filter((c) => c === k).length
const AR_CARD = {
  wood: ['建造材料。', 'A building material.'], stone: ['建造材料。', 'A building material.'], brick: ['建造材料。', 'A building material.'],
  glass: ['建造材料。', 'A building material.'], paper: ['建造材料。', 'A building material.'],
  gold: ['万能材料，可以顶任何一张缺的材料。', 'Wild: stands in for any missing material.'],
  compass: ['科学牌。凑 2 个罗盘换「星图」。', 'Science. 2 compasses become the Star Chart.'],
  gear: ['科学牌。凑 2 个机关换「机关匠」。', 'Science. 2 gears become the Automaton.'],
  scroll: ['科学牌。凑 2 个书卷换「兵书」。', 'Science. 2 scrolls become the War Manual.'],
  mil0: ['你 +1 护盾，不加号角。', '+1 shield for you, no horn.'],
  mil1: ['你 +1 护盾，战争号角 +1。', '+1 shield for you, +1 war horn.'],
  mil2: ['你 +1 护盾，战争号角 +2。', '+1 shield for you, +2 war horns.'],
}
const stageZh = (s) => `${s.n} ${s.kind === 'diff' ? '种不同材料' : '张同样材料'}，得 ${s.vp} 分。`
const stageEn = (s) => `${s.n} ${s.kind === 'diff' ? 'different' : 'identical'} materials, worth ${s.vp} points.`

const architects = {
  win: [
    ['有人建成第 5 阶段，这一回合全部结算完就结束。', 'When anyone builds stage 5, that round is finished and the game ends.'],
    ['总分 = 已建阶段分 + 科学标记分 + 战功分。最高者赢（不一定是先建完的人）。', 'Total = stage points + progress-token points + war points. Highest wins, which need not be whoever finished first.'],
    ['平手依次比：① 阶段数 ② 护盾数 ③ 座位靠前（先加入房间）。', 'Ties: (1) more stages, (2) more shields, (3) the earlier seat (joined the room first).'],
    [`保底：打到第 ${AR.MAX_ROUNDS} 回合也结束。`, `Safety limit: the game also ends after round ${AR.MAX_ROUNDS}.`],
    [`五阶段合计 ${AR.STAGES.reduce((s, x) => s + x.vp, 0)} 分。`, `All five stages together are worth ${AR.STAGES.reduce((s, x) => s + x.vp, 0)} points.`],
  ],
  items: [
    ['抽牌的三个地方', 'The three places to draw'],
    ['⬅ 左牌堆', '⬅ Left pile', '你和左邻共享，顶牌正面朝上。', 'Shared with your left neighbour; the top card is face up.'],
    ['右牌堆 ➡', 'Right pile ➡', '你和右邻共享，顶牌正面朝上。', 'Shared with your right neighbour; the top card is face up.'],
    ['中央暗牌', 'Mystery pile', '人人可抽，看不到是什么。', 'Anyone may draw; you cannot see it.'],
    ['每一堆 30 张（抽完换一副新的）', 'Each pile has 30 cards (a fresh one when it runs out)'],
    ...Object.entries(AR.CARDS).map(([k, c]) => [`${c.zh} ×${arN(k)}`, `${c.en} ×${arN(k)}`, ...AR_CARD[k]]),
    ['奇观的五个阶段（所有奇观一样）', 'The five stages (the same for every wonder)'],
    ...AR.STAGES.map((s, i) => [`第 ${i + 1} 阶段`, `Stage ${i + 1}`, stageZh(s), stageEn(s)]),
    ['七座奇观（随机发，只有外观不同）', 'The seven wonders (dealt at random, looks only)'],
    ...Object.values(AR.WONDERS).map((w) => [w.zh, w.en, '一座奇观。造价和分数与其他奇观完全相同。', 'A wonder. Same costs and points as all the others.']),
    ['科学标记', 'Progress tokens'],
    [AR.TOKENS.chart.zh, AR.TOKENS.chart.en, `2 个罗盘自动换取：+${AR.TOKENS.chart.vp} 分。`, `2 compasses turn into it: +${AR.TOKENS.chart.vp} points.`],
    [AR.TOKENS.automaton.zh, AR.TOKENS.automaton.en, '2 个机关自动换取：之后每阶段可以少交 1 张牌。', '2 gears turn into it: each later stage takes 1 card less.'],
    [AR.TOKENS.manual.zh, AR.TOKENS.manual.en, '2 个书卷自动换取：永久 +2 护盾，开战后也保留。', '2 scrolls turn into it: +2 shields that survive wars.'],
    [AR.TOKENS.insight.zh, AR.TOKENS.insight.en, `罗盘、机关、书卷各 1 个自动换取：+${AR.TOKENS.insight.vp} 分。`, `One compass, one gear and one scroll turn into it: +${AR.TOKENS.insight.vp} points.`],
    ['战争', 'War'],
    ['护盾', 'Shields', '开战时比多少。来自军事牌（开战后清掉）和兵书（永久）。', 'Compared in a war. From military cards (spent after a war) and the War Manual (permanent).'],
    ['战争号角', 'War horns', '全场共用的计数。满「人数」个（至少 3）就在这回合末开战。', 'One shared counter. When it reaches the number of players (at least 3), war happens at the end of that round.'],
    ['战功', 'War points', `开战时你的护盾比左邻多 +${AR.WAR_POINTS}，比右邻多 +${AR.WAR_POINTS}。打平或少不扣分。`, `+${AR.WAR_POINTS} if you have more shields than your left neighbour, +${AR.WAR_POINTS} for your right. Ties and losses cost nothing.`],
    ...hostButtons('帮还没选的人选一处，或跳过结算画面。', 'Picks for anyone who has not chosen, or skips the results screen.'),
  ],
  hidden: [
    ['2-7 人。大家同时选。每回合「谁先拿」按座位轮换。', '2-7 players. Everyone chooses at once. Who draws first rotates seat by seat each round.'],
    ['两人选了同一明牌堆时，后拿的人拿到下面那张新牌（事先看不到）。', 'If two people pick the same face-up pile, the second gets the next card down, which nobody saw.'],
    ['选了就不能改。', 'You cannot change your choice.'],
    [`限时 30 秒，超时电脑帮你选。结算画面 4 秒，开战画面 7 秒，自动进入下一回合。掉线的人也由电脑代选。`, '30 seconds to choose, then it is chosen for you. Results show for 4 seconds, a war for 7, then the next round starts. Disconnected players are chosen for too.'],
    ['建造是全自动的，你不能攒着不建。抽完牌后够付就建，优先花你最多的材料，金币只补缺口。', 'Building is automatic; you cannot hold back. After your draw, if you can pay you build, using your most plentiful materials, with gold only filling gaps.'],
    ['每回合最多建 1 阶段。多出来的材料留着，下回合抽完牌再检查（抽到什么都行）。', 'One stage a turn at most. Spare materials stay and are checked again after your next draw, whatever you draw.'],
    ['科学牌一凑齐就马上换掉，同一种标记可以拿多次，效果叠加。', 'Science cards convert the moment they complete a set. You can earn the same token again and its effect stacks.'],
    ['2 人局左邻和右邻是同一个人，两个牌堆都和对方共享，打赢一次拿双份战功。', 'With 2 players both neighbours are the same person: both piles are shared and winning a war pays twice.'],
    ['开战后号角归零（超出的也不留），所有牌上的护盾清掉。', 'After a war the horns reset to zero (extra ones are lost) and all card shields are removed.'],
  ],
}

// ================= everdell =================
const evRes = (o, lang) => Object.entries(o).map(([r, n]) => `${EV.RES_INFO[r][lang]}×${n}`).join(lang ? ' ' : '、')
const EV_BONUS = {
  build: ['城里每有一座别的建筑再 +1★。', '+1★ for every other building in your city.'],
  critter: ['城里每有一位别的居民再 +1★。', '+1★ for every other critter in your city.'],
  deep: ['城里每有一张别的深渊牌再 +1★。', '+1★ for every other deep card in your city.'],
}
const evCard = (c) => {
  const zh = [c.type === 'build' ? '建筑' : '居民', `费用：${evRes(c.cost, 0)}`, `${c.vp}★`]
  const en = [c.type === 'build' ? 'Building' : 'Critter', `cost: ${evRes(c.cost, 1)}`, `${c.vp}★`]
  if (c.prod) { zh.push(`♻ 每次换季产 ${evRes(c.prod, 0)}`); en.push(`♻ makes ${evRes(c.prod, 1)} at each new season`) }
  if (c.pair) { zh.push(`有「${EV.CARD[c.pair].zh}」可免费入住`); en.push(`free with ${EV.CARD[c.pair].en}`) }
  const bz = c.bonus ? EV_BONUS[c.bonus][0] : '', be = c.bonus ? ` ${EV_BONUS[c.bonus][1]}` : ''
  return [`${c.icon} ${c.zh}`, `${c.icon} ${c.en}`, `${zh.join('；')}。${bz}`, `${en.join('; ')}.${be}`]
}
const std = EV.MODES.standard, abyss = EV.MODES.abyss

const everdell = {
  win: [
    ['所有人都收工后结束。★ 分最高的小城赢。', 'The game ends when everyone has finished. Most ★ wins.'],
    ['★ = 城里每张牌的分数 + 深渊牌的额外加成 +（深渊版）大奖。剩下的资源和手牌一分不值。', '★ = the value of every card in your city + deep-card bonuses + (Abyss) awards. Leftover resources and hand cards are worth nothing.'],
    [`深渊版结束时三项大奖各 +${EV.AWARD}★：居民最多、建筑最多、♻生产牌最多。并列都得；全场一张都没有就没人得。`, `Abyss only: +${EV.AWARD}★ each for most critters, most buildings and most ♻ producers. All tied players get it; if nobody has any, nobody does.`],
    [`5 人及以上的深渊版另有亚军奖：每项第二多的人 +${EV.AWARD_2}★。并列都得。`, `Abyss with 5 or more players also has runners-up: second place in each award scores +${EV.AWARD_2}★. All tied players get it.`],
    ['总分平手没有加赛规则，算并列。', 'There is no tie-break: equal totals are a tie.'],
    [`保底：标准版 ${std.turnCap} 手、深渊版 ${abyss.turnCap} 手后强制结束（5 人起按人数放大，10 人是 ${EV.turnCapFor('standard', 10)} 和 ${EV.turnCapFor('abyss', 10)} 手）。`, `Safety limit: the game is cut off after ${std.turnCap} turns (standard) or ${abyss.turnCap} (Abyss). From 5 players it grows with the table: ${EV.turnCapFor('standard', 10)} and ${EV.turnCapFor('abyss', 10)} with 10.`],
  ],
  items: [
    ['版本', 'Editions'],
    ['标准版', 'Standard', `${std.seasons} 季（春夏秋）。小城最多 ${std.city} 张，手牌上限 ${std.hand}，工人最多 ${std.workers}。没有结晶、深渊牌和大奖。4 人约 20 分钟；10 人的手数约是 4 人的 2.5 倍。`, `${std.seasons} seasons (Spring to Autumn). City ${std.city} cards, hand limit ${std.hand}, up to ${std.workers} workers. No crystal, deep cards or awards. About 20 minutes with 4; a table of 10 takes about 2.5 times as many turns.`],
    ['深渊版', 'Abyss', `${abyss.seasons} 季（加冬、深渊）。小城最多 ${abyss.city} 张，手牌上限 ${abyss.hand}，工人最多 ${abyss.workers}。4 人约 45 分钟；10 人的手数约是 4 人的 2.5 倍。`, `${abyss.seasons} seasons (adds Winter and Abyss). City ${abyss.city} cards, hand limit ${abyss.hand}, up to ${abyss.workers} workers. About 45 minutes with 4; a table of 10 takes about 2.5 times as many turns.`],
    ['资源和采集点', 'Resources and gathering spots'],
    ...Object.entries(EV.SPOTS).map(([r, n]) => [`${EV.RES_INFO[r][2]} ${EV.RES_INFO[r][0]}点`, `${EV.RES_INFO[r][2]} ${EV.RES_INFO[r][1]} spot`, `派 1 名工人，立刻得 ${n} 个${EV.RES_INFO[r][0]}。`, `Send 1 worker: gain ${n} ${EV.RES_INFO[r][1]} at once.`]),
    [`${EV.RES_INFO.crystal[2]} 结晶点（深渊版）`, `${EV.RES_INFO.crystal[2]} Crystal spot (Abyss)`, `派 1 名工人得 ${EV.RIFT.crystal} 个结晶。只有自己进入冬季以后才能去。`, `Send 1 worker: gain ${EV.RIFT.crystal} crystal. Only once you yourself have reached Winter.`],
    ['每回合三选一', 'Your turn: pick one'],
    ['派工采集', 'Gather', '点一个采集点。工人留在那里直到你换季。', 'Tap a spot. The worker stays until you change season.'],
    ['打出 1 张牌', 'Play a card', '点手牌或公共林地的一张牌，再按「打出」。', 'Tap a card in your hand or the Meadow, then press Play.'],
    ['进入下一季 / 收工', 'Next season / Finish', '换季：收回自己的工人，工人 +1，♻牌生产，摸 2 张（进入冬、深渊时摸 3 张）。最后一季按则是「收工」，你不再行动。', 'New season: your workers return, +1 worker, ♻ cards produce, draw 2 (3 when entering Winter or Abyss). In the last season it is Finish: you take no more turns.'],
    ['公共林地', 'Meadow', `${EV.meadowFor(4)} 张明牌（5 人起 ${EV.meadowFor(5)} 张），大家都能打。拿走后马上补 1 张。`, `${EV.meadowFor(4)} face-up cards (${EV.meadowFor(5)} with 5 or more) anyone can play. A taken card is replaced at once.`],
    ['手牌', 'Hand', '只有你看得到。只能在换季时补牌。', 'Only you see it. It refills only at a new season.'],
    ['基础牌（每种 6 张，5 人起更多）', 'Base cards (6 of each, more from 5 players)'],
    ...EV.CARDS.map(evCard),
    ['深渊牌（每种 3 张，5 人起更多；仅深渊版）', 'Deep cards (3 of each, more from 5 players; Abyss only)'],
    ...EV.DEEP.map(evCard),
    ['大奖（仅深渊版）', 'Awards (Abyss only)'],
    ...EV.AWARDS.map(([, zh, en]) => [`🏅 ${zh}`, `🏅 ${en}`, `终局小城里这类牌最多的人 +${EV.AWARD}★。5 人起第二多的人 +${EV.AWARD_2}★。`, `The most of these in a city at the end: +${EV.AWARD}★. With 5 or more, second place gets +${EV.AWARD_2}★.`]),
    ['大桌（5–10 人）', 'Big tables (5–10 players)'],
    ['各玩各的', 'Everyone for themselves', '没有分队。每人自己的小城、资源和手牌，回合还是一个接一个。', 'No teams. Each player has their own city, resources and hand, and turns still go one by one.'],
    ['牌堆', 'Deck', `每种基础牌：5 人 ${EV.copiesFor(5)} 张，6 人 ${EV.copiesFor(6)} 张，8 人 ${EV.copiesFor(8)} 张，10 人 ${EV.copiesFor(10)} 张（人数×1.5，向上取整）。深渊牌每种：5 人 ${EV.deepCopiesFor(5)} 张，10 人 ${EV.deepCopiesFor(10)} 张。`, `Copies of each base card: ${EV.copiesFor(5)} with 5, ${EV.copiesFor(6)} with 6, ${EV.copiesFor(8)} with 8, ${EV.copiesFor(10)} with 10 (players × 1.5, rounded up). Each deep card: ${EV.deepCopiesFor(5)} with 5, ${EV.deepCopiesFor(10)} with 10.`],
    ['林地和裂隙', 'Meadow and rift', `林地 ${EV.meadowFor(5)} 张。深渊裂开时换进 ${EV.riftCardsFor(5)} 张深渊牌。`, `The Meadow holds ${EV.meadowFor(5)} cards. ${EV.riftCardsFor(5)} deep cards surface when the rift opens.`],
    ['起手牌', 'Opening hand', '还是 5 到 8 张，按座次均匀分给全桌：越靠后越多。', 'Still 5 to 8 cards, spread evenly over the table: later seats get more.'],
    ['回合限时', 'Turn timer', `5–6 人 ${sec(EV.turnMs(5))} 秒，7–10 人 ${sec(EV.turnMs(7))} 秒。`, `${sec(EV.turnMs(5))}s with 5–6 players, ${sec(EV.turnMs(7))}s with 7–10.`],
    ['提前选牌', 'Pick ahead', '别人回合时可以先在手机上点好一张牌，轮到你时直接按「打出」。牌被别人拿走就要重选。', 'While others play you may tap a card on your phone; on your turn just press Play. If someone takes it, pick again.'],
    ['设置：版本', 'Setting: edition', '房主在开局前选标准版（默认）或深渊版。', 'The host picks Standard (default) or Abyss before starting.'],
    ...hostButtons('帮当前玩家走一步（和超时一样）。', 'Plays one turn for the current player, the same as a timeout.'),
  ],
  hidden: [
    ['2–10 人，按加入房间的顺序轮流，第一个加入的人先走。开局工人 2 名；2–4 人时手牌依次为 5、6、7、8 张。', '2–10 players, in the order they joined. Everyone starts with 2 workers; with 2–4 players hands are 5, 6, 7 and 8 cards by seat.'],
    [`每一手限时 ${sec(EV.turnMs(4))} 秒（5–6 人 ${sec(EV.turnMs(5))} 秒，7–10 人 ${sec(EV.turnMs(7))} 秒）。超时电脑替你走：能出牌就出，不然采集，再不然换季或收工。掉线也一样。`, `${sec(EV.turnMs(4))} seconds a turn (${sec(EV.turnMs(5))} with 5–6 players, ${sec(EV.turnMs(7))} with 7–10). On timeout the computer plays: a card if possible, else gather, else change season or finish. Same if you disconnect.`],
    [`每个采集点能站的人数 = 全桌人数的一半（向上取整）：2 人局 ${EV.spotCap(2)} 人，3-4 人局 ${EV.spotCap(4)} 人，5-6 人局 ${EV.spotCap(6)} 人，7-8 人局 ${EV.spotCap(8)} 人，9-10 人局 ${EV.spotCap(10)} 人。同一季你在同一点只能放 1 名工人。`, `A spot holds half the table, rounded up: ${EV.spotCap(2)} with 2 players, ${EV.spotCap(4)} with 3-4, ${EV.spotCap(6)} with 5-6, ${EV.spotCap(8)} with 7-8, ${EV.spotCap(10)} with 9-10. You can use each spot only once per season.`],
    ['工人换季时收回；收工时也会全部收回，位置让给别人。', 'Workers come back at a new season, and all of them when you finish, freeing their spots.'],
    ['各人的季节分开走，不用等别人。', 'Each player changes season on their own; nobody waits.'],
    ['♻牌只在你换季时生产。打出当下不产，最后一季打出的永远不产。', '♻ cards produce only when you change season. Nothing on the turn you play them, and never if played in the last season.'],
    ['手牌到上限就摸不到。开局手牌多的人要先出牌腾位置。', 'At the hand limit you draw nothing, so players with big starting hands should play some first.'],
    ['每张建筑只能让它的居民免费入住 1 次，能免费时自动免费。同名牌可以建多张，多张建筑可配多位居民。', 'Each building gives its critter one free move-in, used automatically. You may own duplicates, and each building copy gives its own free critter.'],
    ['小城满了不能再打牌，牌也不能拆掉或换掉。', 'A full city takes no more cards; cards are never removed or replaced.'],
    ['深渊版：第一个入冬的人触发深渊裂开，林地换进 2 张深渊牌（5 人起 3 张）。别人还没入冬时，看得到深渊牌但不能建。', 'Abyss: the first player to reach Winter opens the rift, and 2 deep cards (3 with 5 or more players) enter the Meadow. Players not yet in Winter can see them but cannot build them.'],
    ['深渊版里，已经 5 名工人后再换季不再增加。', 'In the Abyss edition you never have more than 5 workers.'],
  ],
}

// ================= wonders =================
const wdRes = (o, lang) => Object.entries(o || {}).map(([r, n]) => (r === 'coin' ? (lang ? `${n} coin` : `${n} 铜钱`) : `${WD.RES_NAMES[r][lang]}×${n}`)).join(lang ? ' + ' : '+')
const WD_SCI = { compass: ['罗盘 🧭', 'compass 🧭'], scroll: ['书卷 📜', 'scroll 📜'], gear: ['机关 ⚙️', 'gear ⚙️'] }
const WD_KIND = { res: ['资源', 'Resource'], war: ['军事', 'Military'], civic: ['文明', 'Civic'], sci: ['科技', 'Science'], trade: ['商业', 'Trade'] }
const wdCard = (c) => {
  const zh = [], en = []
  if (c.prod) { zh.push(`每轮可用 ${wdRes(c.prod, 0)}`); en.push(`gives ${wdRes(c.prod, 1)} every turn`) }
  if (c.shields) { zh.push(`剑 +${c.shields}`); en.push(`+${c.shields} swords`) }
  if (c.vp) { zh.push(`${c.vp} 分`); en.push(`${c.vp} points`) }
  if (c.sci) { zh.push(WD_SCI[c.sci][0]); en.push(WD_SCI[c.sci][1]) }
  if (c.coins) { zh.push(`立刻得 ${c.coins} 铜钱`); en.push(`+${c.coins} coins at once`) }
  const free = !Object.keys(c.cost).length
  return [c.zh, c.en, `${WD_KIND[c.kind][0]}。费用：${free ? '免费' : wdRes(c.cost, 0)}。效果：${zh.join('，')}。`, `${WD_KIND[c.kind][1]}. Cost: ${free ? 'free' : wdRes(c.cost, 1)}. Effect: ${en.join(', ')}.`]
}
const WD_STAGE = [
  ['得 3 分。', '3 points.'],
  ['剑 +2，立刻得 3 铜钱。', '+2 swords and 3 coins at once.'],
  ['得 7 分。', '7 points.'],
]

const wonders = {
  win: [
    ['打完 3 个时代（每代 6 轮）和最后一次交战就结束。总分最高的城赢。', 'The game ends after 3 ages of 6 turns and the last war. Highest total wins.'],
    ['总分 = 文明牌分（含商会的分）+ 奇观分 + 铜钱÷3（舍去余数）+ 军事分 + 科技分。', 'Total = civic card points (Merchant Guild included) + wonder points + coins ÷ 3 (rounded down) + war points + science.'],
    ['科技分 = 每种符号的数量平方相加，再加「罗盘、书卷、机关」每凑一套 7 分。例：各 1 个 = 1+1+1+7 = 10。', 'Science = each symbol count squared, added up, plus 7 for every full set of compass, scroll and gear. Example: one of each = 1+1+1+7 = 10.'],
    ['军事：每代末和左右邻比剑数。赢：第 1 代 +1，第 2 代 +3，第 3 代 +5；输 −1；平 0。两边分开算。', 'War: at each age end compare swords with both neighbours. Win: +1 (age I), +3 (II), +5 (III); lose −1; tie 0. Each side is counted separately.'],
    ['总分平手没有加赛规则，算并列。', 'There is no tie-break: equal totals are a tie.'],
  ],
  items: [
    ['资源与基本东西', 'Resources and basics'],
    ['木 / 石 / 玉 / 丝', 'Timber / Stone / Jade / Silk', '四种资源。不会用掉：你的城每轮都能用自己产的数量。', 'Four resources. They are never used up: each turn you can use what your city produces.'],
    ['起始资源', 'Home resource', '每座城开局自带随机 1 种资源的 1 份。', 'Each city starts producing 1 of a random resource.'],
    ['铜钱', 'Coins', '开局 3 个。用来向邻居买资源、付牌费。终局每 3 个 1 分。', 'You start with 3. Used to buy from neighbours and pay coin costs. 1 point per 3 at the end.'],
    ['剑（武力）', 'Swords', '军事牌和奇观第 2 层给的。一直累积，打完仗不消失。', 'From military cards and wonder stage 2. They stay for the whole game.'],
    ['七座城（按座位定，只有外观不同）', 'The seven cities (by seat, looks only)', `${WD.CITIES.join('、')}。`, 'Azure Dragon, White Tiger, Vermilion Bird, Black Tortoise, Qilin, Phoenix and Spirit Turtle cities.'],
    ['每轮三选一（选 1 张手牌）', 'Each turn: choose 1 card and one action'],
    ['建造', 'Build', '付费用，把这张牌放进自己的城。同名牌只能建一次。', 'Pay the cost and add the card to your city. You cannot build the same card twice.'],
    ['奇观', 'Wonder', '付奇观下一层的费用，这张牌当材料用掉，牌本身的效果不生效。', 'Pay the next wonder stage. The card is used up and its own effect does not happen.'],
    ['卖 +3', 'Sell +3', '弃掉这张牌，得 3 铜钱。永远可以卖。', 'Discard the card for 3 coins. Always possible.'],
    ['免费 / 买 N / 不够 / 已建', 'Free / Pay N / Can’t / Built', '牌上的标签：不花钱就能建 / 要付 N 铜钱 / 建不起 / 你已经有同名牌。', 'Card labels: costs no coins / costs N coins / cannot afford / you already have it.'],
    ['奇观三层（每座城一样）', 'Wonder stages (the same for every city)'],
    ...WD.WONDER.map((w, i) => [`第 ${i + 1} 层`, `Stage ${i + 1}`, `费用：${wdRes(w.cost, 0)}。${WD_STAGE[i][0]}`, `Cost: ${wdRes(w.cost, 1)}. ${WD_STAGE[i][1]}`]),
    ...[1, 2, 3].flatMap((age) => [[`第 ${age} 时代的牌`, `Age ${age} cards`], ...WD.CARDS.filter((c) => c.age === age).map(wdCard)]),
    ...hostButtons('帮还没选的人选好，或直接结束交战画面。', 'Picks for anyone who has not chosen, or ends the war screen.'),
  ],
  hidden: [
    ['3-7 人。左邻是加入顺序里在你前一位的人，右邻是后一位（首尾相连）。', '3-7 players. Your left neighbour joined just before you, your right just after you (it wraps around).'],
    ['每代每人 7 张牌但只打 6 张，最后 1 张直接丢掉。', 'Each age deals 7 cards but has 6 turns; the last card is thrown away.'],
    ['每代发出「人数×7」张：这一代的每种牌至少出现 1 张，其余是随机的重复牌。', 'Each age deals players × 7 cards: every card of that age appears at least once, the rest are random duplicates.'],
    ['第 1、3 时代手牌传给右邻（下一位），第 2 时代传给左邻（上一位）。', 'In ages I and III your hand goes to the next player (your right neighbour); in age II to the previous one (your left).'],
    ['缺的资源自动向邻居买，每个 2 铜钱，钱给那个邻居。总是先买左邻，不够再买右邻，你不能选。', 'Missing resources are bought automatically for 2 coins each, paid to that neighbour. The left neighbour is used first, then the right; you cannot choose.'],
    ['卖资源的邻居自己照样能用，两边邻居也能同时买。本轮他刚建的资源牌下一轮才能买。', 'Selling costs the neighbour nothing, and both sides can buy at once. A resource card built this turn can be bought from only next turn.'],
    ['本轮卖资源收到的钱，下一轮才能花。', 'Coins you earn from neighbours this turn can be spent from the next turn.'],
    ['大家都选完之前可以改主意。最后一个人一选完就立刻结算。', 'You can change your choice until everyone has chosen. The round resolves the instant the last person picks.'],
    ['限时 60 秒，超时电脑帮你出。交战画面 10 秒，大家都按「准备好了」可以提前继续。掉线的人由电脑代出。', '60 seconds a turn, then the computer plays for you. The war screen lasts 10 seconds, or less if everyone taps Ready. The computer also covers disconnected players.'],
  ],
}

// ================= istanbul =================
const IB_MORE = {
  fountain: ['开局位置。到这里把场上所有助手收回手里。不放助手，回合直接结束。手里没助手也能来。', 'Where everyone starts. Recalls all your assistants; you drop none and your turn ends. You can come with none in hand.'],
  fabric: ['布匹直接装到车的上限。', 'Fills your fabric to your cart limit.'],
  spice: ['香料直接装到车的上限。', 'Fills your spice to your cart limit.'],
  fruit: ['鲜果直接装到车的上限。', 'Fills your fruit to your cart limit.'],
  tea: ['随机得 3、4、5 或 6 铜钱。', 'Gain 3, 4, 5 or 6 coins at random.'],
  post: ['得 2 铜钱，再随机 1 件货（那种货满了就拿不到）。', 'Gain 2 coins and 1 random good (lost if that good is full).'],
  caravan: ['随机两种货各 +1（满的那种拿不到）。', '+1 of each of two random goods (a full one is lost).'],
  black: ['任选一种货 +1，并得 2 铜钱。选了已满的货只拿到钱。', 'Choose a good for +1 and gain 2 coins. Choosing a full good gives only the coins.'],
  small: ['按门口的需求自动卖货。卖 1/2/3/4/5 件得 2/5/9/14/20 铜钱。', 'Sells what it asks for, automatically. 1/2/3/4/5 goods pay 2/5/9/14/20 coins.'],
  large: ['按门口的需求自动卖货。卖 1/2/3/4/5 件得 3/7/12/18/25 铜钱。', 'Sells what it asks for, automatically. 1/2/3/4/5 goods pay 3/7/12/18/25 coins.'],
  gem: ['付当前价买 1 颗灵玉。起价 9，全场每卖出一颗涨 1。', 'Pay the current price for a ruby. Starts at 9 and rises by 1 after every sale to anyone.'],
  palace: ['交齐要求的货换 1 颗灵玉。起初三种各 1 件；每有人换一次，要求依次在布匹、香料、鲜果上 +1（每种最多 3）。', 'Hand over the listed goods for a ruby. Starts at 1 of each; after every trade the demand rises by 1 on fabric, then spice, then fruit, in turn (3 max each).'],
  cart: ['付 6 铜钱，每种货的上限 +1（从 2 最多到 5）。扩到 5 时得 1 颗灵玉。', 'Pay 6 coins: your limit for each good +1 (from 2 up to 5). Reaching 5 earns a ruby.'],
  shrine: ['交 2 件同种货，永久多 1 名助手。每人整局一次。', 'Give 2 of one good for 1 extra assistant. Once per player per game.'],
  great: ['交 3 件同种货换 1 颗灵玉。每种货每人只能用一次，所以最多 3 颗。车要先扩到至少 3。', 'Give 3 of one good for a ruby. Once per good per player, so 3 rubies at most. You need a limit of at least 3 first.'],
  changer: ['选一种货全部卖掉，每件 3 铜钱。', 'Sell all of one good at 3 coins each.'],
}

const istanbul = {
  win: [
    ['在自己回合结束时灵玉达到目标（默认 5，可设 3 或 4），马上赢，不再让别人补回合。', 'If you have the target number of rubies (5 by default, or 3 or 4) when your turn ends, you win at once. Others get no extra turn.'],
    [`保底：总回合数到「人数×90」也结束。比灵玉数，再比铜钱，再看座位靠前。`, 'Safety limit: the game also ends after players × 90 turns. Then most rubies, then most coins, then the earlier seat.'],
    ['灵玉来源：宝石商、王宫、大灵庙、车匠铺。', 'Rubies come from the Gem Dealer, the Palace, the Great Shrine and the Cartwright.'],
  ],
  items: [
    ['你的东西', 'What you carry'],
    ['铜钱', 'Coins', '按座位开局 3、4、5、6、7 个。', 'You start with 3, 4, 5, 6 or 7 by seat.'],
    ...IB.GOODS.map((g) => [`${IB.GOOD_INFO[g][2]} ${IB.GOOD_INFO[g][0]}`, `${IB.GOOD_INFO[g][2]} ${IB.GOOD_INFO[g][1]}`, '三种货之一。开局 0，最多装到车的上限（起初 2）。', 'One of the three goods. You start with 0 and can hold up to your cart limit (2 at first).']),
    ['助手', 'Assistant', '开局手里 4 名。到摊位时放下 1 名，或收回原来留在那里的 1 名。', '4 in hand at the start. At a stall you drop 1, or pick up the one you left there.'],
    ['灵玉', 'Ruby', '胜利目标。', 'What you are racing for.'],
    ['16 个摊位（每局随机摆成 4×4）', 'The 16 stalls (a new 4×4 layout every game)'],
    ...Object.entries(IB.TILES).map(([k, v]) => [`${v[2]} ${v[0]}`, `${v[2]} ${v[1]}`, ...IB_MORE[k]]),
    ['手机上的按钮', 'Buttons on your phone'],
    ['发亮的摊位', 'Lit stall', '这回合能走到的地方。点一下就走，不能反悔。', 'Where you can go this turn. A tap moves you; there is no undo.'],
    ['交易按钮', 'Trade buttons', '到有选择的摊位时出现（黑市、宝石商、王宫、车匠铺、两座灵庙、钱庄）。', 'Shown at stalls with a choice: Black Market, Gem Dealer, Palace, Cartwright, both shrines, Money Changer.'],
    ['不交易', 'Do nothing', '在那个摊位什么都不换，回合结束。', 'Trade nothing there and end your turn.'],
    ['无处可走，跳过', 'No move, pass', '只有完全走不了时才出现。', 'Appears only if you cannot move at all.'],
    ['设置：胜利灵玉数', 'Setting: rubies to win', '3、4 或 5（默认）。', '3, 4 or 5 (default).'],
    ...hostButtons('帮当前玩家走一步或做一次交易（可能会花掉钱或货）。', 'Moves or trades for the current player, which may spend their coins or goods.'),
  ],
  hidden: [
    ['2-5 人，按加入房间的顺序轮流，第一个加入的人先走（钱最少）。', '2-5 players in the order they joined. The first to join goes first (with the fewest coins).'],
    ['每回合走 1 或 2 步（上下左右，可以中途拐弯），不能原地不动。路过的摊位不用管。', 'Move 1 or 2 steps up, down or sideways (you may turn a corner). You cannot stay put. Stalls you pass through do nothing.'],
    ['手里没有助手时，只能去留着自己助手的摊位，或灵泉。', 'With no assistant in hand you can only go to a stall holding one of yours, or the Fountain.'],
    ['不管是放下还是收回助手，摊位都照样生效。', 'The stall works whether you drop an assistant or pick one up.'],
    ['多人可以停在同一摊位，没有过路费。', 'Several merchants can share a stall; there is no toll.'],
    ['集市会自动卖掉所有符合需求的货，想留也留不住。每个集市的需求共 5 件，卖出过货后换一组新的。', 'A market sells every good it wants, even ones you meant to keep. Each market asks for 5 items in total and changes after any sale.'],
    ['买不起或货不够时，摊位没有按钮，走到就结束回合。', 'If you cannot afford a choice stall, there is nothing to press and your turn ends on arrival.'],
    ['走棋限时 45 秒，交易再 45 秒。超时电脑替你走或替你换。掉线也一样。', '45 seconds to move and another 45 to trade. On timeout the computer does it for you, also if you disconnect.'],
  ],
}

// ================= smallworld =================
const swCount = (n) => openFor(n).filter(Boolean).length
const terrainCount = (k) => TERRAIN.filter((x) => x === k).length
const RACE_MORE = {
  dwarf: ['现役或衰落时，每块丘陵和高山收入 +1 金。', 'Active or in decline, +1 coin for each of its hills and mountains.'],
  elf: ['现役时被攻占，兵全部撤回，一个不少。', 'When an active territory is taken, every token comes back.'],
  orc: ['每攻下 1 块原本有人的地（含任何人的衰落地），本回合收入 +1 金。', 'Each territory you take that someone held (any declined land included) is +1 coin this turn.'],
  halfling: ['这个种族最先占下的 2 块地有洞穴，现役期间没人能进攻。之后占的地不再有洞穴。', 'The first 2 territories this race takes get burrows: nobody can attack them while active. No more burrows later.'],
  human: ['现役时每块平原收入 +1 金。', 'While active, +1 coin per plain.'],
  giant: ['进攻与你现役高山相邻的地区，费用 −1。', 'Attacking a territory next to your active mountain costs 1 less.'],
  ratfolk: ['没有异能，只是兵多。', 'No ability, just many tokens.'],
  troll: ['别人进攻石怪的地费用 +1，衰落后仍有效。', 'Attacking their land costs 1 more, even in decline.'],
}
const POWER_MORE = {
  flying: ['可以进攻地图上任何地区（洞穴除外），不用相邻，首次也不用从边缘进。', 'Attack any territory (burrows excepted), no adjacency and no need to start at the edge.'],
  berserk: [`每次进攻前先掷骰（${SW.DIE.join(',')}），掷到几费用减几。不能用「最后一掷」。`, `A die (${SW.DIE.join(',')}) is rolled before each attack and lowers that cost. No last-chance roll.`],
  wealthy: ['这个种族第一次结算收入时多得 7 金，只一次。', '+7 coins the first time this race collects income, once only.'],
  commando: ['每次进攻费用 −1。', 'Every attack costs 1 less.'],
  mounted: ['进攻平原和丘陵费用 −1。', 'Attacks on plains and hills cost 1 less.'],
  merchant: ['现役时每块现役地多收 1 金。', 'While active, each active territory earns 1 extra coin.'],
  forest: ['现役时每块森林收入 +1 金。', 'While active, +1 coin per forest.'],
  swamp: ['现役时每块沼泽收入 +1 金。', 'While active, +1 coin per marsh.'],
}

const smallworld = {
  win: [
    [`打满设定轮数（${SW.ROUND_CHOICES.join(' / ')}，默认 ${SW.defaults.rounds}）结束。金币最多的人赢。`, `The game ends after the set number of rounds (${SW.ROUND_CHOICES.join(' / ')}, default ${SW.defaults.rounds}). Most coins wins.`],
    ['每个自己回合结束时收入：每块地 1 金（现役和衰落都算）+ 种族、能力奖励。', 'At the end of each of your turns: 1 coin per territory (active and declined) plus race and power bonuses.'],
    ['平手比占地总数（现役+衰落），再看座位靠前。', 'Ties: most territories held (active + declined), then the earlier seat.'],
  ],
  items: [
    ['地图', 'The map'],
    ['地区', 'Territories', `2 人 ${swCount(2)} 块，3 人 ${swCount(3)} 块，4-5 人 ${swCount(4)} 块。开局全部无人。`, `${swCount(2)} with 2 players, ${swCount(3)} with 3, ${swCount(4)} with 4-5. All start empty.`],
    ...Object.entries(SW.TERRAINS).map(([k, [zh, en]]) => [zh, en,
      `全图 ${terrainCount(k)} 块（人少时更少）。${k === 'mountain' ? '进攻高山费用 +1。' : '地形本身不加费用。'}`,
      `${terrainCount(k)} on the full map (fewer with 2-3). ${k === 'mountain' ? 'Attacking a mountain costs 1 more.' : 'No extra cost to attack.'}`]),
    ['兵力和金币', 'Tokens and coins'],
    ['兵', 'Tokens', '组合上写的数量 = 种族兵数 + 能力兵数。占地时付费用的兵留在那块地上。', 'A combo gives race tokens + power tokens. The tokens you pay to attack stay on that territory.'],
    ['金币', 'Coins', `开局 ${SW.START_COINS} 金。既是分数，也用来跳过组合。`, `Start with ${SW.START_COINS}. They are your score and also pay to skip combos.`],
    ['组合栏', 'Combo row', `${SW.ROW_SIZE} 个「能力+种族」明牌。拿第 1 个免费；拿更后面的，要在跳过的每个上放 1 金。拿走时得到它上面积累的金币。`, `${SW.ROW_SIZE} face-up Power + Race combos. The first is free; to take a later one, leave 1 coin on each you skip. You collect the coins on the one you take.`],
    ['种族（数字 = 带来的兵）', 'Races (number = tokens)'],
    ...Object.entries(SW.RACES).map(([k, r]) => [`${r.zh}（${r.n} 兵）`, `${r.en} (${r.n})`, ...RACE_MORE[k]]),
    ['能力（数字 = 带来的兵）', 'Powers (number = tokens)'],
    ...Object.entries(SW.POWERS).map(([k, p]) => [`${p.zh}（${p.n} 兵）`, `${p.en} (${p.n})`, ...POWER_MORE[k]]),
    ['动作', 'Actions'],
    ['进攻', 'Attack', '费用（兵数）= 2 + 守军数；高山 +1；守方是石怪 +1；再减你的折扣。最少 1。点亮框地区一次选中，再点一次进攻。', 'Cost in tokens = 2 + defenders; +1 mountain; +1 against Trolls; minus your discounts; at least 1. Tap a lit territory once to select, again to attack.'],
    ['🎲 最后一掷', '🎲 Last-chance roll', `还差 1-3 兵时可以试。掷 ${SW.DIE.join(',')}，够了就占下（手里的兵全放上去），不够什么也不损失。无论成败，征服阶段结束。`, `Available when 1-3 tokens short. Roll ${SW.DIE.join(',')}: if enough, you take it with all your remaining tokens; if not, you lose nothing. Either way your attacks end.`],
    ['结束征服', 'Finish', '不再进攻，转入部署。', 'Stop attacking and go to placement.'],
    ['衰落', 'Decline', '放弃现役种族：每块现役地留 1 兵变灰继续收金，手里的兵丢掉，回合立刻结束，下回合挑新组合。要按两次确认。', 'Give up your race: 1 token stays on each of its territories and keeps earning, spare tokens are lost, the turn ends at once, and you pick anew next turn. Press twice to confirm.'],
    ['点地区放兵', 'Tap to place', '部署阶段点自己的现役地，每点一次 +1 兵。', 'In placement, each tap on your active territory adds 1 token.'],
    ['自动部署并结束回合', 'Auto-place and end turn', '剩下的兵自动分到兵少的前线地，回合结束。', 'Spreads the rest onto your thinnest front-line territories and ends the turn.'],
    ['设置：游戏轮数', 'Setting: rounds', `${SW.ROUND_CHOICES.join('、')} 轮。`, `${SW.ROUND_CHOICES.join(', ')} rounds.`],
    ...hostButtons('电脑帮当前玩家把整个回合打完（不会替他衰落）。', 'The computer finishes the current player’s whole turn (it never declines for them).'),
  ],
  hidden: [
    ['2-5 人，按加入房间的顺序轮流，第一个加入的人先走。', '2-5 players in the order they joined; the first to join starts.'],
    ['首次进攻要从地图边缘开始，之后只能打与自己现役地相邻的地。衰落地不能当跳板。', 'Your first attack must be on the map edge; after that only next to your active land. Declined land is no stepping stone.'],
    ['回合开始时，每块现役地只留 1 兵，其余收回手里重新进攻。', 'At the start of your turn each active territory keeps 1 token and the rest return to your hand to attack with.'],
    ['现役地被攻下：守方丢 1 兵（林精灵不丢），其余回手，在进攻者回合结束时自动放回守方剩下的地。衰落地被攻下：兵直接没了。', 'Losing an active territory costs 1 token (Elves none); the rest return and are placed on your remaining land when the attacker’s turn ends. A lost declined territory loses its tokens.'],
    ['丢光所有地但手里还有兵：种族还在，下回合从边缘重新打入。地和兵都没了：直接挑新组合。', 'With no territory but tokens in hand you keep the race and re-enter from the edge. With neither, you pick a new combo.'],
    ['衰落只能在征服阶段、本回合还没进攻过、且这个种族至少结算过一回合收入时选。和兵多兵少无关。', 'You may decline only before attacking this turn, and only once the race has collected income at least once. Token count does not matter.'],
    ['同时最多 1 个衰落种族：再次衰落时，旧的衰落地全部清空。衰落后能力失效（石矮人、石怪的种族特性除外）。', 'Only one declined race: declining again clears the old one. Powers stop in decline (only the Dwarf and Troll race traits continue).'],
    ['可以进攻自己的衰落地，让现役种族接管。', 'You may attack your own declined land to hand it to your active race.'],
    ['限时：挑组合 45 秒；每次进攻 60 秒；部署 30 秒（每次操作重计）。超时电脑帮你打完本回合。掉线也一样。', 'Clocks: 45s to pick, 60s per attack, 30s to place (each action restarts it). On timeout the computer finishes your turn, also if you disconnect.'],
    ['没打出去的兵不会丢，回合末自动放到你自己的现役地上。', 'Unplaced tokens are never lost; at turn end they go onto your active land.'],
  ],
}

// ================= territory =================
const zoneName = (ids) => ids.map((i) => i + 1).join('、')
const zonesWith = (b) => ZONES.filter((z) => z.bonus === b).map((z) => z.id)

const territory = {
  win: [
    ['打完设定轮数（6、7 或 8，默认 7），最后一轮结算后游戏结束。', 'The game ends after the last round is resolved (6, 7 or 8 rounds, default 7).'],
    ['你占的每块地按它的分数相加，总分最高的人赢。地块数量本身不算分。', 'Add up the points of the zones you own; the highest total wins. The number of zones alone scores nothing.'],
    ['平手比剩下的能量。再平手，按开局随机排的顺序靠前者赢。', 'Ties: most energy left. If still tied, the earlier one in the random order drawn at the start wins.'],
  ],
  items: [
    [`地图：15 块地（5 列 ×3 行，编号从左到右、从上到下，总分 ${ZONES.reduce((s, z) => s + zonePoints(z.id), 0)}）`, `The map: 15 zones (5 by 3, numbered left to right, top to bottom, ${ZONES.reduce((s, z) => s + zonePoints(z.id), 0)} points in all)`],
    ...ZONES.map((z) => [
      `区域 ${z.id + 1}`, `Zone ${z.id + 1}`,
      `${zonePoints(z.id)} 分${z.bonus ? `，${BONUS_INFO[z.bonus].icon} ${BONUS_INFO[z.bonus].zh}` : ''}。相邻：${zoneName(z.adj)}。`,
      `${zonePoints(z.id)} points${z.bonus ? `, ${BONUS_INFO[z.bonus].icon} ${BONUS_INFO[z.bonus].en}` : ''}. Next to: ${z.adj.map((i) => i + 1).join(', ')}.`]),
    ['特殊地', 'Special zones'],
    ['⚡ 能量地', '⚡ Energy zone', `第 ${zoneName(zonesWith('energy'))} 块。占着它，每轮多得 2 能量。`, `Zones ${zonesWith('energy').map((i) => i + 1).join(' and ')}. Owning one gives +2 energy every round.`],
    ['🛡️ 护盾地', '🛡️ Shield zone', `第 ${zoneName(zonesWith('shield'))} 块。有主时防守自动 +2（不花能量）。无人占时没有护盾。`, `Zones ${zonesWith('shield').map((i) => i + 1).join(' and ')}. When owned, defence is +2 for free. No shield while unowned.`],
    ['✨ 双倍地', '✨ Double zone', `第 ${zoneName(zonesWith('double'))} 块。分数翻倍，值 ${zonePoints(zonesWith('double')[0])} 分。`, `Zone ${zonesWith('double')[0] + 1}. Double points: worth ${zonePoints(zonesWith('double')[0])}.`],
    ['能量和出价', 'Energy and bids'],
    ['⚡ 能量', '⚡ Energy', `开局 ${TR.START_ENERGY}。从第 2 轮起，每轮开始加：4 + 领地数÷2（舍去余数）+ 每块能量地 2。没花的一直留着。`, `Start with ${TR.START_ENERGY}. From round 2, each round adds 4 + zones ÷ 2 (rounded down) + 2 per ⚡ zone. Unspent energy carries over.`],
    ['进攻出价', 'Attack bid', '给相邻的别人地或空地出价。出价最高者占领。只有赢的人付钱。', 'Bid on a neighbouring zone you do not own. The highest bid takes it. Only the winner pays.'],
    ['防守出价', 'Defence bid', '给自己的地出价加固。只有被进攻且守住时才扣；没人打或被攻破都不扣。', 'Bid on your own zone to defend it. Charged only if it is attacked and you hold it; not if nobody attacks or you lose it.'],
    ['🪤 陷阱', '🪤 Trap', `花 ${TR.TRAP_COST} 能量放在自己的地上，别人看不到。有人向它出价时，每个出价者扣 ${TR.TRAP_PENALTY} 能量，陷阱消失。`, `Pay ${TR.TRAP_COST} energy to hide one on your zone. When someone bids on it, every bidder loses ${TR.TRAP_PENALTY} energy and the trap is gone.`],
    ['按钮和设置', 'Buttons and settings'],
    ['点地图区域', 'Tap a zone', '看分数、主人和特效。亮的地区才能出价。', 'Shows its points, owner and effect. Only bright zones can be bid on.'],
    ['− / + / +3', '− / + / +3', '调整这块地的出价。所有出价加陷阱不能超过你的能量。', 'Adjust the bid here. All bids plus the trap cannot exceed your energy.'],
    ['放置陷阱 / 取消陷阱', 'Place / remove trap', '只在自己的地上出现。锁定前可以取消。', 'Only on your own zones. Removable until you lock.'],
    ['🔒 锁定出价', '🔒 Lock in', '提交本轮出价和陷阱。锁定后不能改。一分不出也要按。', 'Submits your bids and trap. No changes afterwards. Press it even if you bid nothing.'],
    ['强制结算（房主）', 'Force reveal (host)', '马上结算，没锁定的人算弃权。', 'Resolves now; anyone not locked in bids nothing.'],
    ['跳到下一轮 ▶（房主）', 'Next round ▶ (host)', '跳过电视揭晓画面。', 'Skips the reveal on the TV.'],
    ['再来一局 / 回到大厅（房主）', 'Play again / Back to lobby (host)', '重新开局，或结束游戏回大厅。', 'Starts over, or ends the game and returns to the lobby.'],
    ['设置：回合数', 'Setting: rounds', '6、7（默认）或 8。', '6, 7 (default) or 8.'],
  ],
  hidden: [
    ['2-8 人。所有人同时秘密出价，没有先后手。', '2-8 players. Everyone bids in secret at the same time; nobody goes first.'],
    [`开局每人 1 块地，座位随机。可能的起始地是第 ${zoneName(START_ORDER)} 块（按这个顺序发），分值不一样。`, `Each player starts with 1 zone in a random order. The start zones, in the order dealt, are ${START_ORDER.map((i) => i + 1).join(', ')}; their values differ.`],
    [`每轮限时 ${TR.PLAN_SECONDS} 秒。时间到还没按锁定的人，选好的出价和陷阱全部作废。掉线也一样。所有人锁定就立即揭晓。`, `${TR.PLAN_SECONDS} seconds a round. If you have not locked in, everything you selected is thrown away; the same if you disconnect. The reveal starts as soon as all have locked.`],
    ['相邻只算上下左右，斜角不算。所有地都丢光后，你再也不能出价。', 'Neighbours are up, down, left and right only. If you lose every zone, you can never bid again.'],
    ['进攻出价要严格大于「守方出价 + 护盾」才能攻下；相等算守住。没人防守的普通地，出 1 就能拿下。', 'An attack must be strictly higher than the defence bid plus shield; equal means held. An undefended ordinary zone falls to a bid of 1.'],
    ['两个进攻者出价并列最高时，本轮结算前领地少的人赢；一样多就随机抛硬币。', 'If attackers tie for highest, the one with fewer zones before this round’s results wins; if equal, a random coin flip.'],
    ['守方出价没守住时不扣能量；守住时扣自己的出价（护盾的 2 点不扣）。', 'A defence bid that fails costs nothing; one that holds is paid (the free +2 shield is never charged).'],
    ['陷阱没人踩就一直留到以后的轮次。每轮最多新放 1 个，一块地不能叠两个。', 'An untriggered trap stays for later rounds. You can set at most 1 new trap a round and only one per zone.'],
    ['踩陷阱的人照样可能赢下那块地。扣能量最多扣到 0。', 'A bidder who hits a trap can still win the zone. Energy never drops below 0.'],
    ['出价总和不能超过现有能量，即使有些出价最后不用付。', 'Your bids must fit your energy all at once, even though losing bids are never paid.'],
    [`电视逐块揭晓，每块约 ${TR.REVEAL_STEP_MS / 1000} 秒，之后自动进下一轮。`, `The TV reveals one contested zone at a time, about ${TR.REVEAL_STEP_MS / 1000} seconds each, then the next round starts by itself.`],
  ],
}

export default { glasswindow, island, land, architects, everdell, wonders, istanbul, smallworld, territory }
