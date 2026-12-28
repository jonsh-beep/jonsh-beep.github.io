// Full rules: crew (云舟寻宝). Shape: ./README.md
import * as C from '../../mini/crew/engine'
import { DOES, BOARD_RULES } from '../../mini/crew/index.jsx'

const crew = {
  win: [
    ['终局铜钱最多的船长赢。终局铜钱 = 手上铜钱 + 桨手 + 木匠 + 瞭望手 − 纸鹤（竹筏再加列奖励）。', 'Most coins at the end wins: coins held, plus Rowers, Carpenters and Lookouts, minus Paper Cranes (plus the raft column prizes).'],
    [`有人填满自己船上任意 ${C.FULL_TO_END} 列，打完这一轮（到最后一个座位）就结束。袋里的板块抽光，当前回合结束后也结束。`, `When someone fills any ${C.FULL_TO_END} columns, the round is played to the last seat. An empty bag ends the game after the current turn.`],
    [`终局朝上的爆竹匠有 ${C.BOMBS} 个或更多，整船出局，铜钱再多也不算。`, `${C.BOMBS} or more Firework Makers showing at the end: the ship is out, however rich.`],
    ['同分：拿着藏宝图的人赢；都没图就一起赢。所有船都炸了就没有赢家。', 'Tie: the map holder wins; with no map among them they share. If every ship blew up, nobody wins.'],
  ],
  items: [
    ['船员（每种在 72 块板块里出现 16 次）', 'Crew (each on 16 of the 72 tiles)'],
    ...C.KEYS.map((k) => [C.CREW[k].zh, C.CREW[k].en, DOES[k][0] + '。', DOES[k][1] + '.']),
    ['四种船（房主在设置里选）', 'Four ships (the host picks in settings)'],
    ...Object.entries(C.BOARDS).map(([k, b]) => [b.zh, b.en, BOARD_RULES[k][0] + '。', BOARD_RULES[k][1] + '.']),
    ['按钮', 'Buttons'],
    ['🔄 翻一次看另一面', '🔄 Flip to the other side', '换成背面的船员。背面事先看不到，翻了就必须用背面。', 'Switches to the back. You cannot see it beforehand, and once flipped you must use it.'],
    ['点一列', 'Tap a column', '把板块放进这一列最下面的空位。亮起来的列才能放。', 'Puts the tile in the lowest free place of that column. Only lit columns are open.'],
    ['点发光的船员', 'Tap a glowing crew member', '灵狐上船或被翻出时，选它上下左右的一名翻面。', 'When a Spirit Fox arrives or is turned up, pick a neighbour (up, down, left or right) to flip.'],
  ],
  hidden: [
    ['翻开的新船员只发动“上船时”的效果；终局效果看最后朝上的那一面。', 'A turned-up crew member acts only its arrival effect; end scoring looks at whichever face is showing at the end.'],
    ['横排是整条船的同一高度，中间隔着空位也算同一排。云舟和浮岛有些列是从半空开始的。', 'A row is one height across the whole ship, gaps and all. On the Cloud Ship and Floating Isle some columns start part way up.'],
    ['顺序：先船员效果，再满列奖励，再抽纸鹤给的那张，最后藏宝图。', 'Order: the crew effect, then a full-column prize, then the Crane draw, and the map last.'],
    [`藏宝图只在持有人自己回合结束时给 +${C.MAP_COIN}，每回合一次。`, `The map pays +${C.MAP_COIN} only at the end of the holder's own turn, once per turn.`],
    [`灵狐旁边没有人就只拿 ${C.COIN.fox} 铜钱。翻出另一只灵狐，可以接着翻。`, `A Fox with no neighbour just earns ${C.COIN.fox}. Turning up another Fox lets you flip again.`],
    [`第 3 个爆竹匠照样给 ${C.COIN.firework} 铜钱。终局前被灵狐翻走就不算，已经拿的铜钱不退。`, `A third Firework Maker still pays ${C.COIN.firework}. Flipped away by a Fox before the end it no longer counts, and the coins are kept.`],
    [`浮岛第 5 列放入前要付 ${C.ISLE.pay.coins} 铜钱，没钱就不能放，就算放的是爆竹匠也一样。`, `The Floating Isle's column 5 costs ${C.ISLE.pay.coins} to enter; with no coin you cannot, even with a Firework Maker.`],
    ['超时：系统按当前这一面放到它认为最好的列，不会替你翻面。', 'On timeout the game places the showing face in the column it likes best; it never flips for you.'],
  ],
}

export default { crew }
