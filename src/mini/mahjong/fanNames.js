// English names of the scoring patterns in scoring.js
export const FAN_EN = {
  大四喜: 'Big Four Winds', 大三元: 'Big Three Dragons', 绿一色: 'All Green', 九莲宝灯: 'Nine Gates', 四杠: 'Four Kongs', 十八罗汉: 'Four Kongs', 连七对: 'Seven Shifted Pairs', 十三幺: 'Thirteen Orphans',
  清幺九: 'All Terminals', 小四喜: 'Little Four Winds', 小三元: 'Little Three Dragons', 字一色: 'All Honors', 四暗刻: 'Four Concealed Pungs', 一色双龙会: 'Pure Terminal Chows', 一色四同顺: 'Quadruple Chow', 一色四节高: 'Four Pure Shifted Pungs',
  一色四步高: 'Four Pure Shifted Chows', 三杠: 'Three Kongs', 混幺九: 'All Terminals and Honors', 七对: 'Seven Pairs', 七星不靠: 'Greater Knitted Tiles', 全双刻: 'All Even Pungs', 清一色: 'Full Flush', 一色三同顺: 'Pure Triple Chow', 一色三节高: 'Pure Shifted Pungs',
  全大: 'Upper Tiles', 全中: 'Middle Tiles', 全小: 'Lower Tiles', 清龙: 'Pure Straight', 三色双龙会: 'Three-Suited Terminal Chows', 一色三步高: 'Pure Shifted Chows', 全带五: 'All Fives', 三同刻: 'Triple Pung', 三暗刻: 'Three Concealed Pungs',
  全不靠: 'Lesser Knitted Tiles', 组合龙: 'Knitted Straight', 大于五: 'Upper Four', 小于五: 'Lower Four', 三风刻: 'Big Three Winds', 花龙: 'Mixed Straight', 推不倒: 'Reversible Tiles', 三色三同顺: 'Mixed Triple Chow', 三色三节高: 'Mixed Shifted Pungs',
  无番和: 'Chicken Hand', 妙手回春: 'Last Tile Draw', 海底捞月: 'Last Tile Claim', 河底捞鱼: 'Last Tile Claim', 杠上开花: 'Out on Replacement Tile', 抢杠和: 'Robbing the Kong', 抢杠: 'Robbing the Kong', 碰碰和: 'All Pungs', 混一色: 'Half Flush', 三色三步高: 'Mixed Shifted Chows',
  五门齐: 'All Types', 全求人: 'Melded Hand', 双暗杠: 'Two Concealed Kongs', 双箭刻: 'Two Dragon Pungs', 全带幺: 'Outside Hand', 不求人: 'Fully Concealed Hand', 双明杠: 'Two Melded Kongs', 和绝张: 'Last of its Kind',
  箭刻: 'Dragon Pung', 圈风刻: 'Prevalent Wind', 门风刻: 'Seat Wind', 门前清: 'Concealed Hand', 平和: 'All Chows', 平胡: 'All Chows', 四归一: 'Tile Hog', 双同刻: 'Double Pung', 双暗刻: 'Two Concealed Pungs', 暗杠: 'Concealed Kong', 断幺: 'All Simples',
  一般高: 'Pure Double Chow', 喜相逢: 'Mixed Double Chow', 连六: 'Short Straight', 老少副: 'Two Terminal Chows', 幺九刻: 'Pung of Terminals or Honors', 明杠: 'Melded Kong', 缺一门: 'One Voided Suit', 无字: 'No Honors', 边张: 'Edge Wait', 坎张: 'Closed Wait', 单钓将: 'Single Wait', 自摸: 'Self-drawn', 花牌: 'Flower Tiles',
  一台花: 'Flower Set', 正花: 'Seat Flower', 无花: 'No Flowers', 红中: 'Red Dragon', 发财: 'Green Dragon', 白板: 'White Dragon', 圈风: 'Prevalent Wind', 门风: 'Seat Wind', 鸡胡: 'Chicken Hand', 清一色碰碰和: 'Full Flush Pungs', 对对胡: 'All Pungs',
}
// a name may carry a count or a tile after it ("花牌×2"), so fall back to its start
export const fanEn = (n) => FAN_EN[n] ?? String(n).replace(/^[\u3400-\u9fff]+/, (z) => FAN_EN[z] ?? z)
