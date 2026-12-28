// Full rules for 金銮晨会 (court). See ./README.md.
import * as E from '../../mini/court/engine'
import { ROLE, STAT, GATE } from '../../mini/court'

const role = (k) => [ROLE[k][1], ROLE[k][2], ROLE[k][3], ROLE[k][4]]

export default {
  court: {
    win: [
      [`朝廷胜：熬过第 ${E.DAYS} 天的夜晚；或皇帝定罪时点中任何一名内奸。`, `The court wins by getting through the night of day ${E.DAYS}, or when the Emperor convicts any traitor.`],
      [`内奸胜：国库、军力、民心任一项降到 0；敌军涨到 ${E.ENEMY_MAX}；或皇帝定错了人。`, `The traitor wins if the treasury, army or morale drops to 0, if the enemy meter reaches ${E.ENEMY_MAX}, or if the Emperor convicts the wrong person.`],
      [`定罪从第 ${E.ACCUSE_DAY} 天的晨会起可以用，全局只有这一次机会：一定罪，游戏立刻结束。`, `The Emperor may convict from the morning of day ${E.ACCUSE_DAY}. There is only one try: the game ends at once.`],
      ['有两名内奸时，抓到任何一名就算朝廷胜。', 'With two traitors, catching either one wins for the court.'],
    ],
    items: [
      ['身份', 'Seats'],
      role('emperor'), role('chancellor'), role('eunuch'), role('civil'), role('martial'),
      ['内奸', 'Traitor', `暗身份，加在某位官员身上（皇帝永远不是）。4–6 人 1 名，7–8 人 2 名，两人互相知道。办差时可以「通敌」出 0 点。`, `A hidden side given to an official, never the Emperor. One at 4–6 players, two at 7–8, who know each other. They may give 0 on a task.`],
      ['朝廷数值', 'The realm'],
      [STAT.gold[1], STAT.gold[2], `开局 ${E.START}（5 人以上从 ${E.START + 1} 开始），最高 ${E.MAX_STAT}。文臣擅长。`, `Starts at ${E.START} (${E.START + 1} from five players up), at most ${E.MAX_STAT}. Scholars are good at it.`],
      [STAT.army[1], STAT.army[2], `开局 ${E.START}，最高 ${E.MAX_STAT}。武臣擅长。`, `Starts at ${E.START}, at most ${E.MAX_STAT}. Generals are good at it.`],
      [STAT.heart[1], STAT.heart[2], `开局 ${E.START}，最高 ${E.MAX_STAT}。文臣擅长。`, `Starts at ${E.START}, at most ${E.MAX_STAT}. Scholars are good at it.`],
      ['敌军', 'Enemy', `开局 0。每次夜袭得手 +1，到 ${E.ENEMY_MAX} 内奸胜。`, `Starts at 0. Each raid that gets through adds 1; at ${E.ENEMY_MAX} the traitor wins.`],
      ['城门', 'Gates'],
      [GATE.army[1], GATE.army[2], '夜里被攻破：军力 -1。', 'Raided at night: army -1.'],
      [GATE.gold[1], GATE.gold[2], '夜里被攻破：国库 -1。', 'Raided at night: treasury -1.'],
      [GATE.heart[1], GATE.heart[2], '夜里被攻破：民心 -1。', 'Raided at night: morale -1.'],
      ['每天的动作', 'Each day'],
      ['奏折', 'Petitions', '每天三张（国库、军力、民心各一张）。皇帝挑两张办，没挑的那项 -1。', 'Three a day, one for each stat. The Emperor picks two; the third stat loses 1.'],
      ['派差', 'Sending officials', '每位官员都要派出去，每张至少 2 人。只有 3 位官员时（4 人局），其中一位两张都办。', 'Every official is sent, at least two per petition. With only three officials (four players), one of them works on both.'],
      ['办差点数', 'Work points', '每位官员每张差事摸 0–3 点，专长再 +1。总点数达到「人数 × 2」算办成 +1，否则办砸 -1。', 'Each official rolls 0–3 per task, plus 1 for a specialty. The task passes (+1) on 2 points per member, else it fails (-1).'],
      ['更夫', 'Night watch', '皇帝每天点 2 名。更夫晚上点的那座门就是守着的门。', 'The Emperor names two a day. The gate a watchman taps is the gate they guard.'],
      ['密查', 'Secret check', `宰相从第 ${E.CHECK_DAY} 天起，在晨会查一位官员昨天实际出了几点：4 人局全场 1 次，5 人以上 2 次。可以藏着，也可以当天宣读一次（数字可以改）。`, `From day ${E.CHECK_DAY}, in the morning, the Chancellor sees what one official really gave yesterday: once per game at four players, twice from five. Keep it, or announce it that same morning, changing the number if you like.`],
      ['盯梢', 'Night tail', '太监每晚选一位官员，天亮后私下知道 TA 点了哪座门。', 'Each night the Eunuch picks an official and privately learns afterwards which gate they tapped.'],
      ['喊话', 'Calls', '晨会上官员可以报「昨天我出了几点」「我守了哪座门」或弹劾某人。想说什么都行，可以撒谎。', 'In the morning officials may say what they gave yesterday, which gate they guarded, or accuse someone. They may lie.'],
    ],
    hidden: [
      ['电视只公布每件差事办成或办砸，从不公布点数，也不说是谁拖了后腿。', 'The TV only shows whether each task passed. It never shows points or who held it back.'],
      ['只有当天有人「通敌」，当晚才会有夜袭。反过来说：有夜袭，就说明今天有人通敌。', 'There is a raid only on a day someone gave the enemy nothing on purpose. So a raid means someone did.'],
      ['内奸晚上点的门就是敌军目标；内奸当更夫时也不算守门。两名内奸点得不一样，敌军随机挑一个。', 'The gate a traitor taps is the enemy’s target, even if that traitor is on watch. If two traitors differ, one is chosen at random.'],
      ['7–8 人局：更夫第一次守住城门时抓到密使，电视公布两个名字，其中恰好一个是内奸。', 'At 7–8 players, the first time a watchman holds a gate a messenger is caught: the TV names two officials, exactly one of them a traitor.'],
      ['「存疑」只看公开信息：一件办砸的差事，口供加起来却够过关；或自称守住的门当晚被攻破。没有标记不代表说了真话。', '“Doubtful” uses public facts only: claims that add up to a pass on a failed task, or a guarded gate that fell. No mark does not mean it is true.'],
      [`晨会不计时，皇帝想好了再下旨（房主按「跳过」会代派且不定罪）。办差和夜里有时间限制：办差（${E.TASK_MS / 1000} 秒）算尽力；夜里（${E.NIGHT_MS / 1000} 秒）没点门的人不算数。`, `The morning has no clock: the Emperor decides when ready (the host’s skip sends officials out with no conviction). Work and night are timed: work (${E.TASK_MS / 1000} s) counts as honest; at night (${E.NIGHT_MS / 1000} s) a missing tap counts for nothing.`],
      ['皇帝从真人里随机抽；电脑玩家只当官员。', 'The Emperor is drawn from the real people; computer players are always officials.'],
    ],
  },
}
