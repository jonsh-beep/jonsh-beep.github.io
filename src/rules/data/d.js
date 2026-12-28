// Full rules for siege, mine, sky, gate, ducks, guessnum, battleship, stack and incan. See ./README.md.
import { BUILDINGS, UNITS, NUDGES, BUILD_LVL, TROOP_LVL, MAX_LVL, SELL, RAZE_PAY, troopUpCost } from '../../mini/siege/cards'
import * as S from '../../mini/siege/engine'
import * as M from '../../mini/mine/engine'
import * as K from '../../mini/sky/engine'
import { CITIES, ROUTES, TICKETS, COLORS, WILD, POINTS } from '../../mini/sky/map'
import * as G from '../../mini/gate/engine'
import * as D from '../../mini/ducks/engine'
import * as N from '../../mini/guessnum/engine'
import * as B from '../../mini/battleship/engine'
import * as H from '../../mini/stack/engine'

const num = (n) => String(Math.round(n * 100) / 100)
const LEVELS = [1, 2, 3].slice(0, MAX_LVL)

// ---------- siege ----------
// how often a tower really fires: the clock only moves in whole ticks
const bHp = (k) => LEVELS.map((l) => Math.round(BUILDINGS[k].hp * BUILD_LVL[l].hp)).join(' / ')
const bDmg = (k) => LEVELS.map((l) => num(BUILDINGS[k].dmg * BUILD_LVL[l].dmg)).join(' / ')
const building = (k, zh, en) => {
  const b = BUILDINGS[k]
  return [`${b.zh}（${b.cost} 币）`, `${b.en} (${b.cost} coins)`,
    `${zh}血量 1/2/3 级：${bHp(k)}。每升一级再付 ${b.cost} 币。`,
    `${en} Health at level 1/2/3: ${bHp(k)}. Each upgrade costs ${b.cost} more.`]
}
const tower = (k, zh, en) => building(k,
  `${zh}伤害 ${bDmg(k)}，约每 ${num(BUILDINGS[k].every)} 秒打一次，射程是路长的 ${num(BUILDINGS[k].range * 100)}%（只打本路敌兵）。`,
  `${en} Damage ${bDmg(k)}, one shot about every ${num(BUILDINGS[k].every)} s, range ${num(BUILDINGS[k].range * 100)}% of the lane (its own lane only).`)
const camp = (k) => {
  const u = UNITS[BUILDINGS[k].unit]
  return building(k, `每回合开战时免费出${u.zh}，1/2/3 级出 1/2/3 队。`, `Sends free ${u.en} troops at every clash: 1/2/3 squads at level 1/2/3.`)
}
const unit = (k, zh, en) => {
  const u = UNITS[k]
  const lv = (f) => LEVELS.map((l) => f(TROOP_LVL[l])).join(' / ')
  const hp = lv((m) => Math.round(u.hp * m)), core = lv((m) => Math.round(u.core * m)), dps = lv((m) => num(u.dps * m)), raze = lv((m) => num(u.raze * m))
  return [`${u.zh}（${u.cost} 币）`, `${u.en} (${u.cost} coins)`,
    `${zh}血量 ${hp}；打到敌灯扣 ${core} 点；每秒打敌兵 ${dps}；每秒拆建筑 ${raze}（以上为 1/2/3 级）。走完一条路约 ${Math.round(1 / u.speed)} 秒。击杀它得 ${u.bounty} 币。升 2 级 ${troopUpCost(k, 1)} 币，升 3 级 ${troopUpCost(k, 2)} 币。`,
    `${en} Health ${hp}; lantern damage ${core}; damage to troops ${dps} a second; damage to buildings ${raze} a second (level 1/2/3). Crosses a lane in about ${Math.round(1 / u.speed)} s. Killing it pays ${u.bounty}. Level 2 costs ${troopUpCost(k, 1)}, level 3 costs ${troopUpCost(k, 2)}.`]
}
const sell = num(SELL * 100), raze = num(RAZE_PAY * 100)

const siege = {
  win: [
    [`每队有一盏灯（灯心），血量是 ${S.PAY.core} × 路数。敌兵走到你这一头就扣血。`, `Each team has a lantern (Core) with ${S.PAY.core} × lanes health. Enemy troops that reach your end take health off.`],
    ['任何一盏灯到 0，游戏马上结束，剩得多的队赢。两盏灯在同一瞬间到 0 算平手。', 'The game ends as soon as a lantern reaches 0; the team with more left wins. Both at 0 at the same instant is a draw.'],
    [`打满回合数（${S.ROUND_CHOICES.join('/')}，默认 ${S.defaults.rounds}）后，灯心多的队赢。`, `After the last round (${S.ROUND_CHOICES.join('/')}, default ${S.defaults.rounds}) the team with more Core wins.`],
    [`灯心一样多就加时，最多 ${S.OVERTIME} 回合。还是一样就平手。`, `If level, there is overtime, up to ${S.OVERTIME} extra rounds. Still level means a draw.`],
    ['输赢只看灯心。击杀、拆毁、打灯伤害只在结算表显示，不决胜负。', 'Only Core decides. Kills, buildings razed and lantern damage are shown at the end but do not break ties.'],
  ],
  items: [
    ['开局与设置', 'Setup and settings'],
    ['红队 / 蓝队', 'Red / Blue', '开局在手机上点一下选队。每队最多一半人（单数时向上取整）。', 'Tap to pick a side at the start. A team holds at most half the players, rounded up.'],
    ['路', 'Lanes', '每个玩家一条路，最少 3 路，最多 10 路。3 路时叫上路、中路、下路。任何人都能在任何一路建造和出兵。', 'One lane per player, at least 3, at most 10. With 3 lanes they are Top, Mid and Bottom. Anyone can build and send on any lane.'],
    ['建造格子', 'Build spots', '每队在每条路自己那半边有 3 个格子。第 1 格最靠近自己的灯，第 3 格最靠前。一格放一座建筑。', 'Each team has 3 spots per lane on its own side. Spot 1 is nearest your lantern, spot 3 is furthest forward. One building per spot.'],
    ['灯心', 'Core', `你的灯的血量，整局不回复。满血是 ${S.PAY.core} × 路数。`, `Your lantern's health. It never heals. Full is ${S.PAY.core} × lanes.`],
    ['最多回合（房主）', 'Rounds (host)', `可选 ${S.ROUND_CHOICES.join(' / ')}，默认 ${S.defaults.rounds}。`, `${S.ROUND_CHOICES.join(' / ')}, default ${S.defaults.rounds}.`],
    ['布阵时间（房主）', 'Prepare time (host)', `可选 ${S.PREP_CHOICES.join(' / ')} 秒，默认 ${S.defaults.prep} 秒。`, `${S.PREP_CHOICES.join(' / ')} seconds, default ${S.defaults.prep}.`],

    ['灯币从哪来', 'Where coins come from'],
    ['回合收入', 'Round income', `每队每回合一笔钱，队内平分。第 1 回合是路数 × ${S.PAY.base + S.PAY.start}；第 2 回合起是路数 × (${S.PAY.base} + ${S.PAY.up} ×（回合数 − 1）)。`, `Each team gets a pot each round, shared equally. Round 1: lanes × ${S.PAY.base + S.PAY.start}. From round 2: lanes × (${S.PAY.base} + ${S.PAY.up} × (round − 1)).`],
    ['落后补贴', 'Catch-up', `回合开始时，如果你方灯心比对方少超过满血的 20%，全队再分路数 × ${S.PAY.catchUp}。`, `At the start of a round, if your Core trails by more than 20% of full, your team also shares lanes × ${S.PAY.catchUp}.`],
    ['击杀赏金', 'Takedowns', '你的兵或你建的塔打出最后一击，你拿这个兵的赏金。', 'If your troop or your tower deals the last hit, you get that troop\'s bounty.'],
    ['拆掉敌方建筑', 'Buildings razed', `你的兵拆掉一座敌方建筑，你拿它总花费（含升级）的 ${raze}%。`, `When your troop destroys an enemy building you get ${raze}% of everything spent on it, upgrades included.`],
    ['攻到敌灯', 'Lantern damage', `你的兵每扣敌灯 1 点，你得 ${S.PAY.perDamage} 币。`, `You get ${S.PAY.perDamage} coins for each point your troops take off the enemy lantern.`],
    ['我的收支', 'My money', '手机上的小账本，记最近 3 回合你的钱从哪来。', 'A small log on your phone of where your coins came from in the last 3 rounds.'],

    ['防御塔', 'Towers'],
    tower('pulse', '快打单个敌兵。', 'Fast single shots.'),
    tower('mortar', `范围爆炸：目标前后 ${num(BUILDINGS.mortar.splash * 100)}% 路长内的敌兵全挨打。打小鬼群伤害 ×2.2。`, `Splash: hits every enemy within ${num(BUILDINGS.mortar.splash * 100)}% of the lane around its target. Does 2.2× damage to swarms.`),
    tower('frost', `打一个目标，并让目标身边的敌兵减速约 ${BUILDINGS.frost.slows} 秒（速度变 55%）。减速时间不随等级变。`, `Damages one target and slows enemies around it to 55% speed for about ${BUILDINGS.frost.slows} s. The slow does not grow with level.`),
    building('wall', '立在路上，不会攻击。敌兵必须先拆掉它才能过去。', 'Stands on the road and does not attack. Enemy troops must break it to get past.'),

    ['兵营', 'Camps'],
    camp('campRunner'), camp('campSwarm'), camp('campBruiser'), camp('campSapper'),

    ['光环与经济', 'Auras & coins'],
    building('drum', `这一路你队的兵：打兵和拆建筑伤害每级 +${num(BUILDINGS.drum.power * 100)}%，走路每级快 ${num(BUILDINGS.drum.power * 50)}%。不加打灯的伤害和血量。多面旗可叠加。`, `Your team's troops on this lane: +${num(BUILDINGS.drum.power * 100)}% damage to troops and buildings and +${num(BUILDINGS.drum.power * 50)}% speed per level. No change to health or lantern damage. Banners stack.`),
    building('ward', `这一路你队的塔伤害每级 +${num(BUILDINGS.ward.power * 100)}%。这一路你队的建筑（护灵阵自己除外）受到的拆毁伤害每级 −${num(BUILDINGS.ward.power * 100)}%，最多 −50%。`, `Your towers on this lane do +${num(BUILDINGS.ward.power * 100)}% damage per level. Your buildings there, except wards, take ${num(BUILDINGS.ward.power * 100)}% less damage per level, at most 50% less.`),
    building('mint', `每回合开始给建它的人 ${BUILDINGS.mint.coins} × 等级 币（不分给队友）。`, `At the start of each round pays its builder ${BUILDINGS.mint.coins} × level coins (not shared).`),

    ['兵种', 'Troops'],
    unit('runner', '快而脆。', 'Fast and fragile.'),
    unit('bruiser', `厚甲：受到伤害减 ${num(UNITS.bruiser.armor * 100)}%。走到敌方建筑旁会停下，拆完才走。`, `Armoured: takes ${num(UNITS.bruiser.armor * 100)}% less damage. Stops at an enemy building until it is destroyed.`),
    unit('swarm', `塔的单发最多只能扣它 ${UNITS.swarm.pack} 点；臼炮对它 2.2 倍；敌兵近身打它是全额。打到敌灯的伤害按剩下的血量打折（至少 1）。`, `A single-target tower shot does at most ${UNITS.swarm.pack} to it; mortars do 2.2×; troops hit it for full. Its lantern damage shrinks with the health it has lost (at least 1).`),
    unit('sapper', `走近敌方攻击塔时让它停火 ${UNITS.sapper.zaps} 秒（电视上显示 ⚡）。每个雷貉对每座塔只能一次。`, `Silences an enemy shooting tower for ${UNITS.sapper.zaps} s as it gets near (⚡ on the TV). Once per tower for each saboteur.`),

    ['号令（开战时）', 'Commands (during a clash)'],
    [NUDGES.rally.zh, NUDGES.rally.en, `选一条路：你队在这条路的兵加速到 1.7 倍，持续 ${NUDGES.rally.secs} 秒。`, `Pick a lane: your team's troops there move at 1.7× speed for ${NUDGES.rally.secs} s.`],
    [NUDGES.shield.zh, NUDGES.shield.en, `选一条路：你队在这条路的兵每个得到 ${NUDGES.shield.hp} 点护盾，护盾先挨打。`, `Pick a lane: each of your team's troops there gets a ${NUDGES.shield.hp}-point shield that soaks damage first.`],

    ['手机按钮', 'Phone buttons'],
    ['建造', 'Build', '先点地图上自己的一个格子，再选建筑，再点“建…”按钮。', 'Tap one of your spots on the map, pick a building, then press the Build button.'],
    ['升级', 'Upgrade', `把选中的建筑升一级，最高 ${MAX_LVL} 级，血量回满。队友的建筑也能升。`, `Raises the chosen building one level, up to ${MAX_LVL}, and refills its health. You can upgrade a teammate's building too.`],
    ['拆掉', 'Sell', `只能拆自己建的。每个出过钱的人拿回自己那份的 ${sell}%。`, `Only the builder can sell. Everyone who paid gets back ${sell}% of their own share.`],
    ['打最前', 'First', '攻击塔瞄准离你灯最近的敌兵。这是默认。', 'The tower aims at the enemy closest to your lantern. This is the default.'],
    ['打最壮', 'Strongest', '瞄准现在血最多的敌兵。', 'Aims at the enemy with the most health right now.'],
    ['打最近', 'Closest', '瞄准离这座塔最近的敌兵。', 'Aims at the enemy nearest the tower.'],
    ['出兵', 'Send', `选一条路，点兵种就排进队伍。每队每路每回合最多排 ${S.PAY.queue} 队。`, `Pick a lane and tap a troop to queue it. Up to ${S.PAY.queue} queued squads per team per lane each round.`],
    ['撤销上一队', 'Undo last', '取消你最后排的一队，全额退钱。只限布阵时。', 'Cancels your last queued squad for a full refund. Prepare time only.'],
    ['升级兵', 'Troops', `升级你自己的兵种，整局有效。2 级血量和伤害 ×${TROOP_LVL[2]}，3 级 ×${TROOP_LVL[3]}。`, `Upgrades your own troop type for the whole match. Level 2 is ×${TROOP_LVL[2]} health and damage, level 3 is ×${TROOP_LVL[3]}.`],
    ['✓ 准备完成', '✓ Done', '告诉大家你好了。再点一下可以取消。', 'Says you are ready. Tap again to take it back.'],
    ['跳过 / 下一步（房主）', 'Skip / next (host)', '选队或布阵时直接进下一步。开战时把这场打到底。', 'In team pick or prepare it moves on. In a clash it plays the clash out at once.'],

    ['电视上的记号', 'Marks on the screen'],
    ['❗', '❗', '布阵时：某队在这一路排的兵最多（至少值 60 币）。开战时：这一路有兵快打到灯了。', 'While preparing: a team is massing most on this lane (at least 60 coins of troops). In a clash: troops on this lane are close to a lantern.'],
    ['2★ / 3★', '2★ / 3★', '建筑或兵的等级。', 'The level of a building or troop.'],
    ['蓝光 / 黄光', 'Blue glow / yellow glow', '蓝光＝被减速。黄光＝有护盾。', 'Blue means slowed. Yellow means shielded.'],
  ],
  hidden: [
    [`选队限时 ${S.SECS.pick} 秒。没选的人补进人少的队（一样多补红队）。全部人选完立刻开始，之后不能换队。`, `Team pick lasts ${S.SECS.pick} s. Anyone who did not pick joins the smaller team (red if level). It starts as soon as all have picked; no switching after.`],
    ['全部真人点“准备完成”就马上开战，电脑玩家立刻做完。时间到也开战。', 'The clash starts as soon as every real player taps Done; bots finish instantly. It also starts when time runs out.'],
    [`一场开战最多 ${S.SECS.clash} 秒，场上没兵就提前结束。时间到时还在路上的兵直接消失，不扣灯、不退钱。`, `A clash lasts at most ${S.SECS.clash} s and ends early when no troops are left. Troops still walking at the end vanish: no damage, no refund.`],
    ['出场顺序：先兵营的兵，再手动排的兵。同队同路每 0.8 秒出一队。', 'Camp troops march first, then queued ones. One squad every 0.8 s per team per lane.'],
    ['两队的兵相遇就停下对打，一次打一个，双方同时掉血。', 'Enemy troops that meet stop and fight, one target each, and damage lands on both at once.'],
    ['铁牛和拒马以外，兵不停下：经过敌方建筑时边走边拆。', 'Apart from the bruiser (and any troop at a barricade), troops do not stop for buildings: they damage them as they walk past.'],
    ['打掉的建筑直接没了，不退钱。没打掉的下回合血量回满。', 'A destroyed building is gone with no refund. Survivors are fully repaired next round.'],
    ['没花完的灯币留到下回合。收入是按队算的，人少的队每人分得更多。', 'Unspent coins carry over. Income is per team, so a smaller team gets more per player.'],
    ['号令每人每场 1 次，不用就作废。它对这路全队的兵有效（含队友的、还没出场的）。同样的号令不叠加。', 'One command per player per clash, lost if unused. It covers all your team\'s troops on that lane, teammates\' and not-yet-marching ones too. The same command does not stack.'],
    ['兵种升级只对自己的兵有效（包括自己兵营出的兵），不帮队友。', 'Troop upgrades only boost your own troops, including those from your camps, not your teammates\'.'],
    ['队友的塔可以升级、改打法，但不能拆。瞄准方式在布阵时改。', 'You may upgrade or re-aim a teammate\'s tower, but not sell it. Change aim while preparing.'],
    ['对方看不到你排了什么兵，只能看到 ❗。兵营的兵不算进 ❗。', 'The other team cannot see your queue, only the ❗ warning. Camp troops do not count towards it.'],
    ['掉线的人还在队里：照样分钱，兵营照样出兵。别人点了准备也要等时间到。', 'A disconnected player stays on the team: still paid, camps still send. The team then waits for the prepare timer.'],
  ],
}

// ---------- mine ----------
const SHAPE = {
  5: ['上下直道', 'Straight up–down'], 10: ['左右直道', 'Straight left–right'], 15: ['十字路口', 'Crossroads'],
  7: ['上右下三岔', 'T: up, right, down'], 11: ['上右左三岔', 'T: up, right, left'], 3: ['上右弯道', 'Bend: up, right'],
  9: ['上左弯道', 'Bend: up, left'], 1: ['单口（上）', 'One opening (up)'], 2: ['单口（右）', 'One opening (right)'],
}
const tunnel = ([m, dead, copies]) => dead
  ? [`死路：${SHAPE[m][0]}（${copies} 张）`, `Dead end: ${SHAPE[m][1]} (×${copies})`, '有落石记号。可以接上去，但路到这里断了，不能穿过。', 'Marked with rubble. It can be joined to, but nothing passes through it.']
  : [`通道：${SHAPE[m][0]}（${copies} 张）`, `Tunnel: ${SHAPE[m][1]} (×${copies})`, '铺一段通路，开口之间互相连通。可翻转 180°。', 'Lays open tunnel; its openings connect. It can be flipped 180°.']
const sabText = (lang) => {
  const groups = []
  for (let n = 3; n <= 10; n++) {
    const [lo, hi] = M.sabRange(n), r = lo === hi ? `${lo}` : `${lo}–${hi}`, last = groups.at(-1)
    if (last && last.r === r) last.to = n; else groups.push({ from: n, to: n, r })
  }
  return groups.map((g) => { const p = g.from === g.to ? `${g.from}` : `${g.from}–${g.to}`; return lang === 'zh' ? `${p} 人：${g.r} 个` : `${p} players: ${g.r}` }).join(lang === 'zh' ? '；' : '; ')
}

const mine = {
  win: [
    ['一共打几局（1/3/5，默认 3）。每局重新发身份和牌。金币累计，最后最多的人赢。', 'The game is 1, 3 or 5 rounds (default 3), with new roles and cards each round. Gold adds up; most gold wins.'],
    ['通道接到藏灵石的那扇门：矿工胜。每个矿工 +3，放最后一张牌的矿工再 +1。', 'If the tunnel reaches the door hiding the spirit stone, miners win: +3 each, and +1 more to the miner who placed the last piece.'],
    ['所有人手里的牌都出完还没接到：捣蛋鬼胜。1 个捣蛋鬼得 4；2–3 个各得 3；4 个各得 2。矿工 0 分。', 'If every hand runs out first, saboteurs win: a lone saboteur gets 4; 2–3 get 3 each; 4 get 2 each. Miners get 0.'],
    ['最高分相同没有加赛。电视只写出并列者中最先加入的那个名字。', 'There is no tie-break. The TV names only the first-joined of the tied leaders.'],
  ],
  items: [
    ['身份', 'Roles'],
    ['矿工', 'Miner', '目标：把通道从入口挖到灵石门。', 'Goal: dig from the entrance to the door with the stone.'],
    ['捣蛋鬼', 'Saboteur', `目标：让矿工挖不到。人数：${sabText('zh')}。`, `Goal: stop the miners. How many: ${sabText('en')}.`],
    ['看身份 / 藏身份', 'Show / hide role', '手机左上角的按钮。藏起时偷看记录也一起藏起。', 'The button at the top left of your phone. Hiding also hides your peek notes.'],

    ['地图', 'The cave'],
    ['地图格子', 'Grid', `${M.W} 列 × ${M.H} 行。`, `${M.W} columns × ${M.H} rows.`],
    ['入口', 'Entrance', '通道从这里开始，四面都开口。塌方炸不掉它。', 'Tunnels start here; open on all four sides. It cannot be collapsed.'],
    ['石门（上门、中门、下门）', 'Stone doors (top, middle, bottom)', '三扇关着的门，只有一扇后面有灵石。接通的通道把门口对准它，门就打开。', 'Three closed doors; only one hides the stone. A door opens when a connected tunnel points into it.'],
    ['亮色通道', 'Lit tunnel', '和入口连通的部分。新牌只能接在这部分上。', 'The part joined to the entrance. New pieces must join this part.'],

    ['通道牌', 'Tunnel cards'],
    ...M.PATHS.filter((p) => !p[1]).map(tunnel),
    ...M.PATHS.filter((p) => p[1]).map(tunnel),

    ['行动牌', 'Action cards'],
    ['弄坏镐子 / 灯笼 / 矿车（各 3 张）', 'Break pickaxe / lantern / cart (×3 each)', '选一个别人，弄坏对方这件工具。有任何一件坏着就不能铺通道。同一件不能弄坏两次。', 'Pick another player and break that tool. With any tool broken you cannot lay tunnel. A tool cannot be broken twice.'],
    ['修镐子 / 灯笼 / 矿车（各 2 张）', 'Fix pickaxe / lantern / cart (×2 each)', '修好任意一人（可以是自己）坏掉的这件工具。', 'Repairs that tool for anyone, yourself included.'],
    ['双工具修理（3 张）', 'Double repair (×3)', '镐/灯、镐/车、灯/车。只修其中一件，不是两件。', 'Pick/lantern, pick/cart or lantern/cart. It fixes only one of the two.'],
    ['塌方（3 张）', 'Rockfall (×3)', '拆掉地图上任意一张已放的通道或死路（入口和石门除外）。', 'Removes any placed tunnel or dead end (not the entrance or a door).'],
    ['地图（6 张）', 'Map (×6)', '偷看一扇没打开的门，只有你知道有没有灵石。', 'Peek at one closed door. Only you learn whether the stone is there.'],

    ['按钮与设置', 'Buttons and settings'],
    ['🔄 翻转 180°', '🔄 Flip 180°', '出通道牌前把它倒过来。', 'Turns your tunnel card upside down before placing it.'],
    ['绿格子 / 红格子', 'Green / red squares', '绿格子是能放通道的地方；红格子是能炸的通道。点一下就出牌。', 'Green squares are legal placements; red ones can be collapsed. Tapping plays the card.'],
    ['🗑 弃掉这张', '🗑 Discard it', '不用它，直接扔掉。也算你的回合。', 'Throw the card away. It uses your turn.'],
    ['局数（房主）', 'Rounds (host)', '1、3、5，默认 3。', '1, 3 or 5, default 3.'],
    ['每回合秒数（房主）', 'Seconds per turn (host)', `30、45、75，默认 ${M.defaults.turnSec}。`, `30, 45 or 75, default ${M.defaults.turnSec}.`],
    ['下一局 / 准备好了', 'Next round / Ready', '房主点“下一局”，或全部真人点准备，马上开下一局。', 'The host taps Next round, or every person taps Ready, to start the next round at once.'],
    ['跳过 / 下一步（房主）', 'Skip / next (host)', '当前玩家随机弃一张牌。', 'The current player discards a random card.'],
  ],
  hidden: [
    ['超时：系统替你随机弃一张牌。掉线的人每次都这样。', 'Time out: a random card is discarded for you. This happens every turn to a disconnected player.'],
    [`手牌：3–5 人 ${M.handSize(3)} 张，6–7 人 ${M.handSize(6)} 张，8–10 人 ${M.handSize(8)} 张。出或弃一张后补一张，牌堆空了就不补。`, `Hand size: 3–5 players ${M.handSize(3)}, 6–7 players ${M.handSize(6)}, 8–10 players ${M.handSize(8)}. Draw one after playing or discarding, until the deck is empty.`],
    ['没牌的人会被跳过。', 'A player with no cards is skipped.'],
    ['身份牌比人数多 1 张，所以没人知道确切有几个捣蛋鬼。每局至少 1 个矿工和 1 个捣蛋鬼。', 'There is one more role card than players, so nobody knows the exact number of saboteurs. There is always at least one of each role.'],
    ['第 1 局随机决定谁先手，之后每局往下轮一位。', 'The first starter is random; the start moves one seat each round.'],
    ['新通道要和所有相邻牌的边对得上（开口对开口，墙对墙），还要接上亮色通道。关着的石门旁边不用对边。', 'A new piece must match every neighbour (opening to opening, wall to wall) and join the lit tunnel. A closed door next to it does not need to match.'],
    ['打开的空门变成十字路口，可以继续从那里挖。', 'An opened empty door becomes a crossroads you can dig on from.'],
    ['塌方断开的通道还留在地图上但变暗，重新接上才能用。', 'Tunnel cut off by a rockfall stays on the map, unlit, until reconnected.'],
    ['就算是捣蛋鬼放下了接通灵石的那张牌，也算矿工胜，捣蛋鬼得 0。', 'Even if a saboteur places the piece that reaches the stone, the miners win and that saboteur gets nothing.'],
    ['坏工具仍然可以出行动牌或弃牌。坏工具和偷看记录每局清零。', 'With broken tools you can still play action cards or discard. Broken tools and peeks reset each round.'],
    ['大家能看到谁偷看了哪扇门、谁弃了牌、谁的工具坏了、各人手牌数；看不到偷看结果和弃掉的是什么。', 'Everyone sees who peeked at which door, who discarded, whose tools are broken and hand sizes; not the peek result or the discarded card.'],
    ['每局结束停 15 秒后自动开下一局。', 'After a round there is a 15 s pause, then the next one starts.'],
  ],
}

// ---------- sky ----------
const HUE = {
  jade: ['翠', 'Jade'], cobalt: ['蓝', 'Cobalt'], amber: ['金', 'Amber'], crimson: ['赤', 'Crimson'], ink: ['墨', 'Ink'],
  white: ['白', 'White'], violet: ['紫', 'Violet'], orange: ['橙', 'Orange'], rainbow: ['虹', 'Wild'], gray: ['任意', 'Any'],
}
const routeRows = CITIES.map((c, i) => {
  const list = ROUTES.map((r, j) => ({ r, j })).filter(({ r, j }) => r.a === i && (r.twin === null || j < r.twin))
  if (!list.length) return null
  const say = ({ r }, k) => {
    const other = r.twin === null ? null : ROUTES[r.twin]
    const colour = HUE[r.color][k] + (other ? '/' + HUE[other.color][k] : '')
    return k ? `${CITIES[r.b].en} (${colour} ${r.len}${other ? ', double' : ''})` : `${CITIES[r.b].zh}（${colour} ${r.len}${other ? '，双航线' : ''}）`
  }
  return [`${c.zh}出发`, `From ${c.en}`, list.map((x) => say(x, 0)).join('、'), list.map((x) => say(x, 1)).join('; ')]
}).filter(Boolean)
const ticketRows = CITIES.map((c, i) => {
  const list = TICKETS.filter((x) => x.a === i)
  if (!list.length) return null
  return [`秘券：${c.zh} ⇄`, `Tickets: ${c.en} ⇄`, list.map((x) => `${CITIES[x.b].zh} ${x.v} 分`).join('、'), list.map((x) => `${CITIES[x.b].en} ${x.v} pt`).join('; ')]
}).filter(Boolean)
const scoreZh = [2, 3, 4, 6].map((n) => `${n} 格 ${POINTS[n]} 分`).join('，')
const scoreEn = [2, 3, 4, 6].map((n) => `length ${n} = ${POINTS[n]}`).join(', ')

const sky = {
  win: [
    ['最后总分＝航线分 ＋ 完成的秘券 − 没完成的秘券 ＋ 最长航线奖励。总分最高者胜，分数可以是负的。', 'Total = route points + finished tickets − unfinished tickets + longest path bonus. Highest total wins; it can be negative.'],
    [`航线分：${scoreZh}。开通时马上加。`, `Route points: ${scoreEn}. Added as soon as you open it.`],
    [`最长航线 +${K.BONUS}：你自己的航线连成的最长一条路（按长度相加，每段只走一次，地点可重复经过）。并列都得。`, `Longest path +${K.BONUS}: your longest unbroken chain of your own routes (lengths added, each route used once, places may repeat). All tied players get it.`],
    [`有人回合结束时只剩 ${K.LOW} 把飞剑或更少，开始最后一轮：每人（包括这个人）再走一次。`, `When a turn ends with that player on ${K.LOW} swords or fewer, the last round starts: everyone, that player too, gets one more turn.`],
    ['总分相同没有加赛。电视只把并列者中最先加入的排第一。', 'There is no tie-break. The TV lists the first-joined of the tied leaders on top.'],
  ],
  items: [
    ['设置与东西', 'Setup and pieces'],
    ['每人飞剑数（房主）', 'Swords each (host)', `短局 ${K.PIECES[0]}，标准 ${K.PIECES[1]}（默认），长局 ${K.PIECES[2]}。开航线要用掉和长度一样多的剑。`, `Short ${K.PIECES[0]}, Standard ${K.PIECES[1]} (default), Long ${K.PIECES[2]}. Opening a route uses swords equal to its length.`],
    ['起手', 'Starting hand', '4 张行旅牌，外加 3 张秘券（至少留 2）。', '4 travel cards and 3 tickets (keep at least 2).'],
    ['明牌', 'Face-up cards', '桌上公开的 5 张行旅牌，拿走一张马上补。', 'Five travel cards shown to all; a taken one is replaced at once.'],

    ['行旅牌', 'Travel cards'],
    ...COLORS.map((c) => [`${HUE[c][0]}牌（12 张）`, `${HUE[c][1]} (×12)`, `开${HUE[c][0]}色航线，或任意色航线。`, `Pays for ${HUE[c][1]} routes or Any routes.`]),
    [`${HUE[WILD][0]}牌（14 张）`, `${HUE[WILD][1]} / rainbow (×14)`, '万能牌，代替任何颜色。从明牌拿它，这回合只能抽这 1 张。', 'Stands for any colour. Taking a face-up one is your only draw that turn.'],

    ['回合动作', 'Turn actions'],
    ['点明牌', 'Tap a face-up card', '拿走那张。通常一回合抽 2 张。第二张不能拿明面的虹牌。', 'Take it. A turn is usually 2 cards. The second cannot be a face-up rainbow.'],
    ['盲抽', 'Blind draw', '从牌堆顶抽一张，别人看不到。抽到虹牌也只算普通一张。', 'Draw the top card, unseen by others. A rainbow drawn this way counts as a normal card.'],
    ['抽秘券', 'Tickets', '抽 3 张秘券（牌堆不够就少），至少留 1，没留的放到底部。占掉整个回合。', 'Draw 3 tickets (fewer if running out), keep at least 1; the rest go to the bottom. Takes your whole turn.'],
    ['可以开通的航线', 'Routes you can open', '从列表选一条，再选用哪种颜色付。张数＝长度，不够的用虹牌补。占掉整个回合，不能和抽牌同时做。', 'Choose a route, then the colour to pay with. Cards = length, rainbows fill the gap. It takes your whole turn; you cannot also draw.'],
    ['无法行动，跳过', 'Nothing to do, pass', '只有不能抽牌、不能抽秘券、也开不了航线时才出现。', 'Appears only when you cannot draw, take tickets or open anything.'],
    ['保留 N 张', 'Keep N', '勾选要留的秘券后确认。', 'Confirms the tickets you ticked.'],
    ['我的秘密航线 / 看地图 / 收起地图', 'My secret tickets / Show map / Hide map', '点秘券在地图上圈出两端。✅＝已连通，⏳＝还没有。', 'Tap a ticket to circle its two ends. ✅ connected, ⏳ not yet.'],
    ['跳过 / 下一步（房主）', 'Skip / next (host)', '当作超时处理。', 'Treated like running out of time.'],

    ['航线类型', 'Kinds of route'],
    ['有色航线', 'Coloured route', '只能用该颜色（加虹牌）付。也可以全用虹牌。', 'Pay with that colour (plus rainbows), or all rainbows.'],
    ['任意色航线', 'Any-colour route', '用任意一种颜色（同一色，加虹牌）付。', 'Pay with any one colour, plus rainbows.'],
    ['双航线', 'Double route', '两点间并排两条。一人只能占一条。2–3 人时，一条被占，另一条就关闭。', 'Two parallel lanes. You may own only one. With 2–3 players, the other closes once one is taken.'],

    ['地点与航线（颜色和长度）', 'Places and routes (colour and length)'],
    ...routeRows,

    ['全部秘券', 'All secret tickets'],
    ...ticketRows,
  ],
  hidden: [
    ['按加入顺序轮流，最先加入的人先走。', 'Turns follow join order; the first to join starts.'],
    ['限时：开局选秘券 60 秒，回合 45 秒，抽第二张 30 秒，回合中选秘券 60 秒。', 'Time limits: opening tickets 60 s, a turn 45 s, second card 30 s, tickets mid-game 60 s.'],
    ['开局超时：系统替你留分值最小的 2 张秘券。', 'Opening time-out: you keep your 2 lowest-value tickets.'],
    ['回合超时：系统替你盲抽（盲抽不了才拿明牌），不会替你开航线。正在选秘券就留最便宜的 1 张。完全不能抽牌时才开最长的航线、抽秘券或跳过。', 'Turn time-out: cards are blind-drawn for you (face-up only if no deck), and no route is opened. If choosing tickets, the cheapest one is kept. Only when no card can be drawn does it open your longest route, draw tickets or pass.'],
    ['没完成的秘券会扣分，所以别乱抽。别人看不到你的秘券，结束时才公开。', 'Unfinished tickets cost points. Tickets stay secret until the end.'],
    ['秘券只能靠自己开的航线连通，不能借别人的。', 'A ticket counts only through your own routes, never a rival\'s.'],
    ['剑不够长度的航线开不了。', 'You cannot open a route longer than your swords left.'],
    ['所有人都开不了任何航线时（剑不够或航线没了），也开始最后一轮。', 'The last round also starts when nobody can fit any remaining route.'],
    ['明牌里虹牌达到 3 张，5 张全部弃掉重翻。', 'If 3 or more rainbows are face up, all five are discarded and dealt again.'],
    ['牌堆空了，弃牌洗回去。抽第一张后没有合法的第二张，回合直接结束。', 'When the deck empties the discards are reshuffled. If there is no legal second card, the turn ends.'],
    ['所有人接连跳过，游戏直接结算。为防无限进行，400 回合也会结算。', 'The game also ends if everyone passes in a row, or at 400 turns as a safety net.'],
    ['掉线的人每回合按超时处理。', 'A disconnected player is handled by the time-out rule each turn.'],
  ],
}

// ---------- gate ----------
const goods = (k) => {
  const g = G.GOODS[k]
  return [`${g.zh}（${g.legal ? '合法' : '违禁'}，${g.copies} 张）`, `${g.en} (${g.legal ? 'legal' : 'banned'}, ×${g.copies})`,
    `结束时值 ${g.value} 金，罚金 ${g.penalty}。${g.legal ? `垄断奖：第一 ${g.bonus[0]}，第二 ${g.bonus[1]}。` : '不能申报，只能冒充别的货。没有垄断奖。'}`,
    `Worth ${g.value} at the end, fine ${g.penalty}. ${g.legal ? `Majority bonus: ${g.bonus[0]} first, ${g.bonus[1]} second.` : 'Cannot be declared; it must be passed off as something else. No majority bonus.'}`]
}

const gate = {
  win: [
    [`每人当两次守卫后结束。${G.TWO_GATES - 1} 人以下总轮数＝人数 × 2；${G.TWO_GATES} 人起每轮两位守卫，总轮数＝人数。总分最高者胜。`, `The game ends after everyone has been guard twice. Up to ${G.TWO_GATES - 1} players, rounds = players × 2; from ${G.TWO_GATES} players there are two guards a round and rounds = players. Highest total wins.`],
    ['总分＝手头金币 ＋ 摊位上所有货物的价值（暗货也算）＋ 垄断奖。没装出去的手牌不算。', 'Total = gold + value of every good in your stall (hidden ones too) + majority bonuses. Cards still in hand count nothing.'],
    ['垄断奖按每种合法货分别算：数量最多得第一奖，次多得第二奖。一张没有的人拿不到。', 'Majority bonus is per legal good: most cards gets the first prize, next most the second. You need at least one card.'],
    ['并列第一：第一＋第二奖合起来平分，没有第二名。并列第二：平分第二奖。除不尽的舍掉。', 'Tie for first: first + second prizes are split, with no second place. Tie for second: the second prize is split. Fractions are dropped.'],
    ['总分相同没有加赛。', 'There is no tie-break on total.'],
  ],
  items: [
    ['货物牌', 'Goods cards'],
    ...G.KINDS.map(goods),

    ['身份与东西', 'Roles and things'],
    ['守卫', 'Guard', '这一轮不装货。决定自己城门前每个商人的货袋放行还是开袋。', 'Does not pack this round. Decides to pass or open the bag of each merchant at their gate.'],
    ['东门 / 西门', 'East / West gate', `${G.TWO_GATES} 人起，每轮两位守卫：座次上相隔半桌的两人。每个商人排在座次上自己前面最近的那位守卫那里。`, `From ${G.TWO_GATES} players there are two guards a round, half the table apart in seat order. Each merchant queues with the nearest guard before them in seat order.`],
    ['商人', 'Merchants', `守卫以外的人。装 1–${G.BAG} 张牌，申报一种合法货物。`, `Everyone else. Bags 1–${G.BAG} cards and names one legal good.`],
    ['金币', 'Gold', `每人开局 ${G.START_GOLD}。用来付贿赂、罚金和赔偿。`, `Everyone starts with ${G.START_GOLD}. Used for bribes, fines and compensation.`],
    ['手牌', 'Hand', `每轮开始补到 ${G.HAND} 张。一副 ${G.DECK_SIZE} 张；${G.TWO_DECKS} 人起用两副（上面的张数都翻倍）。`, `Topped up to ${G.HAND} at the start of each round. One set is ${G.DECK_SIZE} cards; from ${G.TWO_DECKS} players two sets are shuffled together (double the counts above).`],
    ['货袋 / 封袋', 'Bag / Seal', '封袋后牌和申报都不能改。张数一定是真的。', 'Once sealed, cards and declaration cannot change. The count is always true.'],
    ['摊位', 'My stall', '过关的货。合法货公开数量；违禁货盖着，只公开“暗货”张数。', 'Goods that got through. Legal counts are public; banned cards stay face down, only their number shows.'],

    ['按钮', 'Buttons'],
    ['−5 / −1 / +1 / +5', '−5 / −1 / +1 / +5', '调整贿赂金额，不能超过你的金币。守卫处理你的袋子之前随时能改。', 'Set your bribe, up to your gold. You may change it until the guard rules on your bag.'],
    ['换掉选中的牌（每轮一次）', 'Swap picked cards (once)', '封袋前扔掉任意几张手牌，抽同样多的新牌。', 'Before sealing, throw any number of hand cards and draw as many.'],
    ['放行', 'Pass', '不看货。守卫收下贿赂，整袋进商人的摊位。', 'No look. The guard takes the bribe and the whole bag goes to the merchant\'s stall.'],
    ['开袋！', 'Open!', '不收贿赂。全对：守卫按整袋每张的罚金赔商人，货全进摊位。有假：假的每张按自己的罚金赔给守卫并没收，真的照样进摊位。', 'No bribe is paid. All true: the guard pays the merchant the fine of every card and the goods are kept. Any lie: the merchant pays the fine of each wrong card, those are seized, and the true ones are kept.'],
    ['准备好了，继续', 'Ready, carry on', '轮末全部真人点了就马上进下一轮。', 'At the end of a round, the next starts at once when every person taps it.'],
    ['跳过 / 下一步（房主）', 'Skip / next (host)', '当作超时处理。', 'Treated like running out of time.'],
  ],
  hidden: [
    ['和申报不同的任何牌都算撒谎，即使它是另一种合法货。', 'Any card that differs from the declared good is a lie, even another legal good.'],
    ['钱不够时只赔到 0 为止，欠的不用补。', 'Gold never goes below 0; the unpaid part is forgiven.'],
    ['装货限时 75 秒。超时系统替你装：手里最多的那种合法货（并列取贵的），最多 5 张，如实申报，贿赂 0。', 'Packing lasts 75 s. On time-out your most numerous legal good (the dearer on a tie) is bagged, up to 5, declared truthfully, bribe 0.'],
    ['超时时手里一张合法货都没有：交一个空袋子，系统不会替你走私。', 'If you time out with no legal goods, an empty bag goes up: the game never smuggles for you.'],
    ['守卫每决定一袋限时 45 秒。超时就放行自己门前还没处理的人里最先加入的那位，贿赂照收。两个城门各自计时。', 'A guard has 45 s per decision. On time-out the first-joined merchant waiting at that gate is passed, and the bribe is taken. Each gate has its own clock.'],
    ['守卫可以按任意顺序处理自己门前的袋子。两个城门同时查，两边都查完这一轮才结束。', 'A guard may rule on the bags at their own gate in any order. Both gates work at once; the round ends when both are done.'],
    ['装货时看不到别人的袋子；开始查验后大家都能看到张数、申报和贿赂。', 'Bags are secret while packing; during inspection everyone sees count, declaration and bribe.'],
    ['按加入顺序轮流当守卫。守卫的手牌保留到下一轮。', 'The guard duty goes in join order. Guards keep their hands.'],
    ['换牌时先抽新牌再弃旧牌，扔掉的牌不会马上回来。牌堆空了用弃牌重洗。', 'A swap draws before discarding, so thrown cards cannot come straight back. Discards are reshuffled when the deck empties.'],
    ['游戏中的分数只算金币和公开的合法货；暗货最后才加，名次可能大翻盘。', 'The live score shows only gold and legal goods. Banned goods are added at the end and can flip the ranking.'],
    ['每轮结束停 10 秒后自动进下一轮。', 'After a round there is a 10 s pause, then the next one starts.'],
    ['掉线的人按超时规则处理。', 'A disconnected player is handled by the time-out rules.'],
  ],
}

// ---------- ducks ----------
const ducks = {
  win: [
    ['所有回合的分加起来，最高者胜。每回合时间到就结束。', 'Scores add up over all rounds; highest wins. A round ends when time runs out.'],
    ['同分没有加赛，电视只写出并列者中最先加入的那个名字。', 'There is no tie-break. The TV names only the first-joined of the tied leaders.'],
  ],
  items: [
    ['水里游的', 'In the pond'],
    ['野鸭', 'Mallard', `+${D.POINTS.duck} 分。速度普通。最常见。`, `+${D.POINTS.duck}. Normal speed. The most common.`],
    ['小黄鸭', 'Duckling', `+${D.POINTS.duckling} 分。游得最快（野鸭的 2 倍）。`, `+${D.POINTS.duckling}. The fastest, twice a mallard's speed.`],
    ['金鸭', 'Golden duck', `+${D.POINTS.gold} 分。游得快（野鸭的 1.7 倍），会发光。`, `+${D.POINTS.gold}. Quick (1.7× a mallard) and glowing.`],
    ['小鳄鱼', 'Baby crocodile', `${D.POINTS.croc} 分。游得慢，捞到它还会断连捞。`, `${D.POINTS.croc}. Slow. It also breaks your streak.`],

    ['操作', 'Controls'],
    ['触摸板', 'Steering pad', '手机上的小池塘。手指滑动，电视上你的网跟着走。', 'The small pond on your phone. Slide your finger and your net moves on the TV.'],
    ['捞！', 'SCOOP', `下网一次，圈里最近的一只归你。每 ${D.COOLDOWN / 1000} 秒才能捞一次，扑空也要等。`, `Dips the net; you get the nearest swimmer inside the circle. Once every ${D.COOLDOWN / 1000} s, misses included.`],
    ['网', 'Net', '电视上带你名字的虚线圈，圈的大小就是能捞到的范围。', 'The dashed circle with your name on the TV. Its size is your reach.'],
    ['🔥 x2、x3…', '🔥 x2, x3…', '连续捞到鸭子的次数。只是显示，不加分。', 'Ducks caught in a row. For show only; no bonus points.'],

    ['设置与按钮', 'Settings and buttons'],
    ['时间（房主）', 'Seconds (host)', `45、60、90 秒，默认 ${D.defaults.seconds}。`, `45, 60 or 90, default ${D.defaults.seconds}.`],
    ['回合（房主）', 'Rounds (host)', `1、2、3，默认 ${D.defaults.rounds}。`, `1, 2 or 3, default ${D.defaults.rounds}.`],
    ['下一回合 / 准备好了', 'Next round / Ready', '房主点“下一回合”，或全部真人点准备，马上继续。', 'The host taps Next round, or every person taps Ready, to carry on at once.'],
    ['跳过 / 下一步（房主）', 'Skip / next (host)', '马上结束当前回合或等待画面。', 'Ends the current round or break at once.'],
  ],
  hidden: [
    ['分数最低是 0，扣不成负数。', 'Your score never drops below 0.'],
    ['一网只捞一只。同一只鸭子，谁先按到归谁。', 'One swimmer per scoop. Whoever presses first gets it.'],
    ['池里的数量＝6 ＋ 人数（最多按 8 人算，即最多 14 只）。开局保证有 1 金鸭、1 鳄鱼、1 小黄鸭。', 'Swimmers = 6 + players (players counted up to 8, so at most 14). Each round starts with at least 1 golden duck, 1 crocodile and 1 duckling.'],
    ['捞走一只马上补一只：金鸭 8%，鳄鱼 12%，小黄鸭 18%，野鸭 62%。', 'A caught one is replaced at once: golden 8%, crocodile 12%, duckling 18%, mallard 62%.'],
    ['鸭子碰到岸会弹回来。', 'Swimmers bounce off the banks.'],
    ['回合之间停 7 秒。连捞数和本回合只数每回合清零，分数保留。', 'There is a 7 s break between rounds. Streak and caught count reset; scores stay.'],
    ['掉线的人网停住不动，不会扣分。', 'A disconnected player\'s net just stops; nothing is deducted.'],
  ],
}

// ---------- guessnum ----------
const guessnum = {
  win: [
    ['打完设定的回合数，总分最高者胜。同分就是并列，没有加赛。', 'After the set number of rounds, most points wins. Equal scores are a tie; no tie-break.'],
    ['数字炸弹：猜中秘密数字的人“爆炸”得 0 分，其他每人 +1。', 'Number bomb: whoever guesses the hidden number explodes and scores 0; everyone else gets +1.'],
    [`破译密码：第一个猜出全部（全 A）的人 +3。每人最多 ${N.TRIES} 次，全用完没人中就没人得分。`, `Code mode: the first to get all A scores +3. After ${N.TRIES} turns each with no success, nobody scores.`],
  ],
  items: [
    ['玩法（房主选）', 'Modes (host picks)'],
    ['💣 数字炸弹', '💣 Number bomb', '默认。轮流猜一个数，每猜一次范围缩小。', 'The default. Take turns guessing; the range closes in after each guess.'],
    ['🔐 破译密码 1A2B', '🔐 1A2B', '猜一串数字不重复的密码。大家看得到所有人的猜测和结果。', 'Guess a code with no repeated digits. Everyone sees all guesses and results.'],

    ['提示与记号', 'Clues and marks'],
    ['范围', 'Range', '只能猜屏幕上显示的两个数之间（含两端）。', 'You may only guess from the two numbers shown, ends included.'],
    ['A', 'A', '数字对，位置也对。', 'Right digit in the right place.'],
    ['B', 'B', '数字对，位置错。', 'Right digit in the wrong place.'],
    ['超时', 'Timed out', '破译模式里，超时的那一次会记在列表上。', 'In code mode a missed turn is listed as timed out.'],
    ['⭐', '⭐', '你的总分。', 'Your total score.'],

    ['按钮与设置', 'Buttons and settings'],
    ['数字键 0–9', 'Keys 0–9', '输入猜测。破译模式里用过的数字会变灰。', 'Type your guess. In code mode a used digit is greyed out.'],
    ['⌫', '⌫', '删掉最后一位。', 'Deletes the last digit.'],
    ['猜！', 'Guess!', '提交。范围外或位数不够时按不了。', 'Submits. Disabled if out of range or too short.'],
    ['范围（房主）', 'Range (host)', '1–100（默认）、1–500、1–1000。', '1–100 (default), 1–500 or 1–1000.'],
    ['位数（房主）', 'Digits (host)', `3 或 4，默认 ${N.defaults.digits}。`, `3 or 4, default ${N.defaults.digits}.`],
    ['回合（房主）', 'Rounds (host)', `3、5、8，默认 ${N.defaults.rounds}。`, `3, 5 or 8, default ${N.defaults.rounds}.`],
    ['下一回合 / 准备好了', 'Next round / Ready', '房主点“下一回合”，或全部真人点准备，马上继续。', 'The host taps Next round, or every person taps Ready, to carry on.'],
    ['跳过 / 下一步（房主）', 'Skip / next (host)', '当作超时处理。', 'Treated like running out of time.'],
  ],
  hidden: [
    ['每次限时 30 秒。', 'Each turn lasts 30 s.'],
    ['数字炸弹超时：系统在范围内随机替你猜一个，可能就把你炸了。', 'Bomb time-out: a random number in range is guessed for you, and it can blow you up.'],
    ['只剩 1 个数时，轮到的人只能猜它。', 'With one number left, the player on turn can only guess it.'],
    ['破译超时：跳过，但算掉 1 次机会。', 'Code time-out: the turn is skipped and still counts as one of the tries.'],
    ['密码可以用 0 开头，数字不重复。', 'A code may start with 0; no digit repeats.'],
    ['第 1 回合最先加入的人先猜。数字炸弹：下一回合由被炸的人先猜。破译：按顺序换下一位开头。', 'The first to join starts round 1. In bomb mode the one who exploded starts the next round; in code mode the start moves one seat.'],
    ['公布答案停 7 秒后继续。', 'The answer is shown for 7 s, then play goes on.'],
    ['掉线的人轮到时按超时处理。', 'A disconnected player gets the time-out rule on their turn.'],
  ],
}

// ---------- battleship ----------
const fleet = (n) => B.fleetFor(n).join('、')
const battleship = {
  win: [
    ['船全沉就出局。最后还有船的人获胜。', 'Lose every ship and you are out. The last player with a ship afloat wins.'],
    ['胜负只看谁活到最后，不看 ⭐ 分。不会平手。', 'Survival decides, not ⭐ points. There are no draws.'],
    ['⭐：打中 +1；击沉那一炮 +3（不再另加 1）；最后胜者 +20。', '⭐: a hit +1; the sinking shot +3 (instead of 1); the winner +20.'],
  ],
  items: [
    ['海域和船', 'Seas and ships'],
    ['2–3 人', '2–3 players', `${B.sizeFor(2)}×${B.sizeFor(2)} 海域，${B.fleetFor(2).length} 艘船，长度 ${fleet(2)} 格。`, `${B.sizeFor(2)}×${B.sizeFor(2)} sea, ${B.fleetFor(2).length} ships of ${B.fleetFor(2).join(', ')} squares.`],
    ['4–8 人', '4–8 players', `${B.sizeFor(4)}×${B.sizeFor(4)} 海域，${B.fleetFor(4).length} 艘船，长度 ${fleet(4)} 格。`, `${B.sizeFor(4)}×${B.sizeFor(4)} sea, ${B.fleetFor(4).length} ships of ${B.fleetFor(4).join(', ')} squares.`],
    ['坐标', 'Coordinates', '横排字母 A 起，竖排数字 1 起，例如 C5。', 'Columns are letters from A, rows are numbers from 1, e.g. C5.'],
    ['打中', 'Hit', '爆炸记号。那一格有船。', 'Explosion mark: a ship is there.'],
    ['落空', 'Miss', '水花记号。那一格没船。', 'Splash mark: empty water.'],
    ['击沉', 'Sunk', '一艘船每一格都被打中。整艘船公开给所有人。', 'Every square of a ship is hit. The whole ship is then shown to all.'],

    ['布阵', 'Placing'],
    ['点船，再点格子', 'Tap a ship, then a square', '移动选中的船。不能重叠或出界；可以贴在一起。', 'Moves the chosen ship. No overlap and no leaving the sea; ships may touch.'],
    ['🔄 旋转', '🔄 Rotate', '选中的船横竖对调。', 'Turns the chosen ship.'],
    ['🎲 随机布阵', '🎲 Randomize', '整支舰队重新随机摆。', 'Re-places the whole fleet at random.'],
    ['⚔️ 确认开战', '⚔️ Ready', '锁定阵型，之后不能改。全员确认就开打。', 'Locks your layout. Play starts when everyone is ready.'],

    ['开火', 'Firing'],
    ['进攻海图', 'Attack Radar', '选一个对手，看对方海域上大家打过的格子。', 'Pick a rival and see every shot anyone has made on their sea.'],
    ['我方舰队', 'My Fleet', '看自己的船和挨过的炮。', 'Your ships and the shots they have taken.'],
    ['开炮！', 'FIRE', '先点一个没打过的格子，再按它。', 'Tap an untried square, then press it.'],
    ['打中再打一次（房主）', 'Shoot again on a hit (host)', '默认开。开：打中继续打，落空换人。关：每次只打一炮。', 'On by default. On: keep firing while you hit. Off: one shot per turn.'],
    ['跳过 / 下一步（房主）', 'Skip / next (host)', '布阵时直接开战；轮到某人时系统替对方开一炮。', 'While placing, starts play; on a turn, fires one automatic shot.'],
  ],
  hidden: [
    ['布阵限时 90 秒。开局已随机摆好，超时就用当时的阵型。', 'Placing lasts 90 s. A random layout is already there and is used on time-out.'],
    ['谁先开炮是随机的，之后按加入顺序，跳过出局的人。', 'The first shooter is random; then join order, skipping players who are out.'],
    ['每炮限时 30 秒。超时系统自动挑一个对手开炮（会追着打过的船打）。打中算你的分。', 'Each shot has 30 s. On time-out the game fires for you, chasing existing hits, and the points are yours.'],
    ['同一片海的炮痕所有人共享，别人打过的格子你也不能再打。', 'Shots on a sea are shared: a square anyone has tried cannot be shot again.'],
    ['你可以接着别人打中的船补最后一炮，抢击沉的分。', 'You can finish a ship someone else damaged and take the sinking points.'],
    ['出局后只能观战，分数保留。', 'Once out you only watch; your points stay.'],
    ['结束时所有舰队公开。掉线的人按超时自动开炮。', 'All fleets are revealed at the end. A disconnected player auto-fires on time-out.'],
  ],
}

// ---------- stack ----------
const stack = {
  win: [
    ['每回合大家同时各盖各的房子。回合结束时，每盖一层得 1 分。', 'Each round everyone builds their own house at the same time. At the end you get 1 point per floor.'],
    [`本回合最高的房子额外 +5，并列都得（大家都是 0 层就没有）。`, 'The tallest house of the round gets +5, all tied players included (not if everyone is at 0).'],
    ['全部回合的总分最高者胜。同分没有加赛。', 'Highest total over all rounds wins. No tie-break.'],
  ],
  items: [
    ['房子', 'The house'],
    ['底座', 'Base', `第 0 层，宽度是屏幕的 ${H.BASE_W}%。不算分。`, `Floor 0, ${H.BASE_W}% of the screen wide. It scores nothing.`],
    ['摆动的楼层', 'Swinging floor', '左右来回摆，和下面一层一样宽。房子越高摆得越快。', 'Swings left and right, as wide as the floor below. It gets faster as you rise.'],
    ['放下楼层', 'DROP', '点一下放下摆动的楼层。', 'Tap to drop the swinging floor.'],
    ['切掉', 'Trim', '超出下面一层的部分被切掉，以后的楼层就变窄。', 'Whatever hangs over is cut off, so later floors are narrower.'],
    ['完美！', 'Perfect!', '对得几乎正（偏差不超过屏幕宽的 1.6%），自动对齐，不切。', 'Almost exactly lined up (within 1.6% of the screen): it snaps into place with no cut.'],
    ['金色楼层', 'Gold floor', `连续第 ${H.GOLD_STREAK} 次及以后的完美：楼层变金色，宽度加回最多 3%（不超过原来的宽度）。`, `From the ${H.GOLD_STREAK}rd perfect in a row, each one is gold and adds back up to 3% width (never wider than the start).`],
    ['💥 倒塌', '💥 Collapse', '几乎完全没搭上（重叠不到 0.5%）。房子这回合不能再盖。', 'Barely or no overlap (0.5% or less). You cannot build any more this round.'],
    ['封顶', 'Topped out', `盖到 ${H.ROOF} 层就完工。`, `The house is finished at ${H.ROOF} floors.`],
    ['🔥x', '🔥x', '连续完美次数。', 'Your perfect streak.'],
    ['👑', '👑', '进行中是本回合现在最高的房子；游戏结束时是总分第一的人。', 'During a round: the tallest house right now. At the end: the top total score.'],

    ['设置与按钮', 'Settings and buttons'],
    ['回合（房主）', 'Rounds (host)', `1、3、5，默认 ${H.defaults.rounds}。`, `1, 3 or 5, default ${H.defaults.rounds}.`],
    ['下一回合 / 准备好了', 'Next round / Ready', '房主点“下一回合”，或全部真人点准备，马上继续。', 'The host taps Next round, or every person taps Ready, to carry on.'],
    ['跳过 / 下一步（房主）', 'Skip / next (host)', '马上结束当前回合或等待画面。', 'Ends the current round or break at once.'],
  ],
  hidden: [
    ['倒塌不会清零：已经盖好的层数照样得分，也可能还是最高。', 'A collapse does not wipe your score: floors already built still count and can still be the tallest.'],
    [`每回合限时 ${H.ROUND_MS / 1000} 秒。时间到，还没放下的那层不算。`, `A round lasts ${H.ROUND_MS / 1000} s. A floor not yet dropped does not count.`],
    [`所有人都倒塌或封顶就提前结束。结果停 ${H.REVEAL_MS / 1000} 秒。`, `The round ends early once everyone has collapsed or topped out. Results show for ${H.REVEAL_MS / 1000} s.`],
    ['完美连击一旦切掉任何一点就归零。', 'Any trim resets the perfect streak.'],
    ['每回合房子从头盖，分数保留。', 'Each round starts a new house; scores stay.'],
    ['掉线的人房子停住，回合末按已有层数计分。', 'A disconnected player\'s house just stops and scores what it has.'],
  ],
}

// ---------- incan ----------
const hazard = (zh, en, icon) => [`${icon} ${zh}（3 张）`, `${icon} ${en} (×3)`, `第一次出现只是警告。同一趟第二张${zh}出现，还在洞里的人口袋清空。`, `The first is a warning. A second ${en} in the same expedition empties the pockets of everyone still inside.`]

const incan = {
  win: [
    ['打完 3 或 5 趟探险，帐篷里宝石最多的人赢。', 'After 3 or 5 expeditions, the most gems banked in your tent wins.'],
    ['只有存进帐篷的才算。同分没有加赛。', 'Only banked gems count. There is no tie-break.'],
  ],
  items: [
    ['牌（每趟 30 张起）', 'Cards (30 to start)'],
    ['💎 宝石牌（15 张）', '💎 Gem cards (×15)', '数值：1、2、3、4、5、5、7、7、9、11、11、13、14、15、17。洞里的人平分，除不尽的留在路上。', 'Values: 1, 2, 3, 4, 5, 5, 7, 7, 9, 11, 11, 13, 14, 15, 17. Split equally among those inside; the remainder stays on the path.'],
    hazard('毒蛇', 'Snake', '🐍'),
    hazard('蜘蛛', 'Spider', '🕷️'),
    hazard('烈火', 'Fire', '🔥'),
    hazard('落石', 'Rockfall', '🪨'),
    hazard('僵尸', 'Zombie', '🧟'),

    ['你的宝石', 'Your gems'],
    ['口袋', 'Pocket', '本趟拿到、还没存的。出事就没了。', 'Gems from this expedition, not yet safe. A disaster loses them.'],
    ['帐篷', 'Tent', '已经存好的，永远安全。', 'Banked gems, safe for good.'],
    ['路上宝石', 'On the path', '平分剩下的零头，留给离开的人。', 'Leftovers from the splits, waiting for leavers.'],
    ['已见危险', 'Hazards', '这一趟已经出现过一次的危险。', 'Hazards already seen once this expedition.'],

    ['按钮与设置', 'Buttons and settings'],
    ['🔦 继续探险', '🔦 Stay', '留在洞里，看下一张牌。', 'Stay inside for the next card.'],
    ['🏃 见好就收', '🏃 Leave', '存口袋进帐篷，和同时离开的人平分路上宝石。本趟不再参加。', 'Bank your pocket and split the path gems with others leaving now. You are out until the next expedition.'],
    ['探险次数（房主）', 'Expeditions (host)', '3 或 5，默认 5。', '3 or 5, default 5.'],
    ['准备好了，继续', 'Ready, carry on', '一趟结束后全部真人点了就马上开下一趟。', 'After an expedition, the next starts at once when every person taps it.'],
    ['跳过 / 下一步（房主）', 'Skip / next (host)', '抉择时：没选的人算离开。', 'During a choice: anyone undecided leaves.'],
  ],
  hidden: [
    ['每次抉择限时 12 秒。超时没选＝自动离开。掉线的人也这样。', 'Each choice has 12 s. No choice means you Leave. The same goes for a disconnected player.'],
    ['每趟第一张牌直接翻开，翻完才第一次选。所以第一张不会出事。', 'The first card of an expedition is flipped before any choice. It can never wipe you out.'],
    ['选了还能改，直到洞里最后一个人选完，立刻结算。', 'You can change your choice until the last person inside chooses; then it resolves at once.'],
    ['选择是秘密的，电视只显示谁已经选了。口袋数量大家都看得到。', 'Choices are secret; the TV only shows who has chosen. Pocket amounts are public.'],
    ['离开的人先走，然后才翻下一张，所以离开的人绝对安全。', 'Leavers go before the next card is flipped, so leaving is completely safe.'],
    ['让你出事的那张危险牌，之后的探险会从牌堆里拿掉 1 张。', 'The hazard that ended an expedition has one copy removed from all later expeditions.'],
    ['路上分不完的零头，本趟结束就作废。只剩一人时，整张宝石牌都归这个人。', 'Path gems left when an expedition ends are lost. A lone explorer gets each whole gem card.'],
    ['每趟开始大家都回到洞里，牌重新洗。', 'Every expedition starts with everyone inside and a reshuffled deck.'],
  ],
}

export default { siege, mine, sky, gate, ducks, guessnum, battleship, stack, incan }
