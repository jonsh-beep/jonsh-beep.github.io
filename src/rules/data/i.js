// Full rules for 金銮晨会 (court). See ./README.md.
import * as E from '../../mini/court/engine'
import { ROLE, STAT, GATE } from '../../mini/court'

const role = (k) => [ROLE[k][1], ROLE[k][2], ROLE[k][3], ROLE[k][4]]

export default {
  court: {
    win: [
      [`朝廷胜：熬过第 ${E.DAYS} 天的夜晚（4 人局是第 ${E.daysFor(4)} 天）；或表决定罪时点中任何一名内奸。`, `The court wins by getting through the night of day ${E.DAYS} (day ${E.daysFor(4)} with four players), or by convicting any traitor.`],
      [`内奸胜：国库、军力、民心任一项降到 0；敌军涨到 ${E.ENEMY_MAX}；或朝堂定错了人。`, `The traitors win if the treasury, army or morale drops to 0, if the enemy meter reaches ${E.ENEMY_MAX}, or if the court convicts the wrong person.`],
      [`定罪要过半数，从第 ${E.accuseDay(4)} 天起（7–10 人从第 ${E.accuseDay(7)} 天起）。一旦过半立刻开牌，游戏结束。`, `A conviction needs a majority, from day ${E.accuseDay(4)} (day ${E.accuseDay(7)} at 7–10 players). Once it passes the game ends at once.`],
      ['有两名或三名内奸时，抓到任何一名就算朝廷胜。', 'With two or three traitors, catching any one of them wins for the court.'],
    ],
    items: [
      ['身份', 'Seats'],
      role('chancellor'), role('eunuch'), role('civil'), role('martial'),
      ['内奸', 'Traitor', `暗身份，加在某位官员身上。4–5 人 1 名，6–8 人 2 名，9–10 人 3 名，内奸彼此知道。办差时可以「通敌」：摸到的点作废，专长的 1 点还在，看起来像手气差。`, `A hidden side given to an official. One at 4–5 players, two at 6–8, three at 9–10; the traitors know each other. They may sabotage a task: the draw is thrown away but a specialty point still counts, so it looks like bad luck.`],
      ['朝廷数值', 'The realm'],
      [STAT.gold[1], STAT.gold[2], `开局 ${E.START}（4 人局为 ${E.startFor(4).gold}，9 人局为 ${E.START + 1}），最高 ${E.MAX_STAT}。文臣擅长。`, `Starts at ${E.START} (${E.startFor(4).gold} with four, ${E.START + 1} at nine players), at most ${E.MAX_STAT}. Scholars are good at it.`],
      [STAT.army[1], STAT.army[2], `开局 ${E.START - 1}（4 人局为 ${E.startFor(4).army}，7、9、10 人局为 ${E.START}），最高 ${E.MAX_STAT}。武臣擅长。`, `Starts at ${E.START - 1} (${E.startFor(4).army} with four, ${E.START} at seven, nine and ten players), at most ${E.MAX_STAT}. Generals are good at it.`],
      [STAT.heart[1], STAT.heart[2], `开局 ${E.START}（6 人局为 ${E.START - 1}），最高 ${E.MAX_STAT}。文臣擅长。`, `Starts at ${E.START} (${E.START - 1} at six players), at most ${E.MAX_STAT}. Scholars are good at it.`],
      ['敌军', 'Enemy', `开局 0。每次夜袭得手 +1，到 ${E.ENEMY_MAX} 内奸胜。`, `Starts at 0. Each raid that gets through adds 1; at ${E.ENEMY_MAX} the traitors win.`],
      ['急报', 'Urgent news'],
      ...Object.values(E.BULLETINS).map((b) => [`${b[0]} ${b[1]}`, b[2], `${b[3]}。`, `${b[4]}.`]),
      ['城门', 'Gates'],
      [GATE.army[1], GATE.army[2], '夜里被攻破：军力 -1。', 'Raided at night: army -1.'],
      [GATE.gold[1], GATE.gold[2], '夜里被攻破：国库 -1。', 'Raided at night: treasury -1.'],
      [GATE.heart[1], GATE.heart[2], '夜里被攻破：民心 -1。', 'Raided at night: morale -1.'],
      ['每天的动作', 'Each day'],
      ['值日', 'On duty', '没有皇帝：按座位每天轮一位官员拟旨。挑两张奏折、派所有人（含自己）、点更夫。不计时。', 'There is no emperor: officials take turns by seat. Whoever is on duty picks two petitions, sends everyone including themselves, and names the watch. No clock.'],
      ['奏折', 'Petitions', '每天三张（国库、军力、民心各一张）。值日挑两张办，没挑的那项 -1。每张至少派 2 人，一人只办一张。', 'Three a day, one for each stat. Two are picked; the third stat loses 1. At least two officials on each, one task each.'],
      ['表决', 'The vote', `全体投「准」或「驳」。过半驳回，换下一位重拟；每天只能驳一次。值日自己算「准」。投了什么全部公开。`, 'Everyone votes yes or no. A majority no passes the duty to the next official, once a day at most. The duty officer counts as yes. All ballots are shown.'],
      ['下狱', 'Lock up', `第 ${E.JAIL_DAY} 天起，可投一人下狱。过半则那人今天不能办差、不能点门，仍可喊话和投票。不能连续两天关同一人。`, `From day ${E.JAIL_DAY} you may vote to lock someone up. With a majority they neither work nor tap a gate today, but still talk and vote. Never the same person two days running.`],
      ['办差点数', 'Work points', '每位官员摸 0–3 点，专长再 +1。总点数达到「人数 × 2」算办成 +1，否则办砸 -1。回奏时公布总点数。', 'Each official draws 0–3, plus 1 for a specialty. The task passes (+1) on 2 points per member, else it fails (-1). The total is read out.'],
      ['更夫', 'Night watch', '值日每天点 2 名（月黑风高时 1 名）。更夫晚上点的那座门就是守着的门。', 'The duty officer names two a day (one on a moonless night). The gate a watchman taps is the gate they guard.'],
      ['密查', 'Secret check', `宰相从第 ${E.CHECK_DAY} 天起，在晨会查一位官员昨天实际出了几点：4–5 人全场 1 次，6 人以上 2 次。可以藏着，也可以当天宣读一次（数字可以改）。`, `From day ${E.CHECK_DAY}, in the morning, the Chancellor sees what one official really gave yesterday: once per game up to five players, twice from six. Keep it, or announce it that same morning, changing the number if you like.`],
      ['盯梢', 'Night tail', '太监每晚选一位官员，天亮后私下知道 TA 点了哪座门。', 'Each night the Eunuch picks an official and privately learns afterwards which gate they tapped.'],
      ['栽赃', 'Frame', '内奸整局一次，夜里指定今天办过差的一人：宰相明天密查到 TA 出的是 0。', 'Once a game, at night, the traitors may frame someone who worked today: tomorrow the Chancellor’s check reads 0.'],
      ['喊话', 'Calls', '晨会上可以报「昨天我出了几点」「我守了哪座门」或弹劾某人。想说什么都行，可以撒谎。', 'In the morning officials may say what they gave yesterday, which gate they guarded, or accuse someone. They may lie.'],
      ['称号', 'Titles'],
      ['首功 / 最会撒谎 / 最冤', 'Three titles', '终局时颁，只是好玩，不影响胜负。', 'Read out at the end, just for fun. They do not change who wins.'],
    ],
    hidden: [
      ['公布的只有每件差事的总点数，不说是谁出了几点。各人的说法加起来对不上总数，就有人撒谎。', 'Only each task’s total is read out, not who gave what. If the claims do not add up to it, somebody is lying.'],
      ['只有当天有人「通敌」，当晚才会有夜袭。反过来说：有夜袭，就说明今天有人通敌。', 'There is a raid only on a day someone sabotaged. So a raid means someone did.'],
      ['内奸晚上点的门就是敌军目标；内奸当更夫时也不算守门。几名内奸点得不一样，敌军随机挑一个。', 'The gate a traitor taps is the enemy’s target, even if that traitor is on watch. If the traitors differ, one is chosen at random.'],
      ['7–10 人局：更夫第一次守住城门时抓到密使，电视公布两个名字，其中恰好一个是内奸。', 'At 7–10 players, the first time a watchman holds a gate a messenger is caught: the TV names two officials, exactly one of them a traitor.'],
      ['「存疑」只看公开信息：口供加起来超过总点数（或人人都说了却对不上），或自称守住的门当晚被攻破。没有标记不代表说了真话。', '“Doubtful” uses public facts only: claims that come to more than the total (or do not add up once all have spoken), or a guarded gate that fell. No mark does not mean it is true.'],
      [`拟旨和表决不计时（房主按「跳过」会代拟、代结束表决）。办差和夜里有时间限制：办差（${E.TASK_MS / 1000} 秒）算尽力；夜里（${E.NIGHT_MS / 1000} 秒）没点门的人不算数。`, `Writing the decree and voting have no clock (the host’s skip writes it, or closes the vote). Work and night are timed: work (${E.TASK_MS / 1000} s) counts as honest; at night (${E.NIGHT_MS / 1000} s) a missing tap counts for nothing.`],
    ],
  },
}
