// English for the word games. The game state keeps the Chinese word; each screen
// shows it in its own language, and typed answers are accepted in either.
const parse = (s) => Object.fromEntries(s.trim().split(/[|\n]/).filter(Boolean).map((p) => p.split('=')))

// what computer players type: drawing prompts, guesses, lies, quips and clues
const BOT_EN = parse(`
会飞的猪=A flying pig|一只穿西装的猫=A cat in a suit|半夜偷吃火锅=A midnight hotpot raid|外星人买菜=An alien buying vegetables|倒立的长颈鹿=A giraffe doing a handstand|骑自行车的鱼=A fish on a bicycle
是一只猫吧？=Is that a cat?|香蕉？=Banana?|大概是火锅=Probably hotpot|一个怪物=A monster|外星人！=Aliens!|我也不知道哈哈=No idea, haha|一座山=A mountain
房子=House|汽车=Car|小狗=Puppy
一只会说话的鹦鹉=a talking parrot|1987年=1987|蓝色的企鹅=blue penguins|因为太好吃了=it was too tasty|法国国王=the King of France|三百个鸡蛋=three hundred eggs|外星人发明的=aliens invented it|一种古老的魔法=an ancient spell|会唱歌的石头=a singing rock|不告诉你=not telling
我妈说的=My mum said so|先别急，我再想想=Hang on, still thinking|这个问题的答案是：外卖=The answer is: takeaway|拉黑，立刻，马上=Blocked. Right now.|不是我干的=Wasn't me|一个字：绝=One word: wow|大概是因为周一吧=Probably because it's Monday|听我解释……算了=Let me explain… never mind|666，下一个=Nice. Next!|这波我在大气层=I was five moves ahead|我选择躺平=I choose to lie flat|想当年我也是个孩子=I was a child once too|蚌埠住了=I can't even|给我一包辣条就行=A bag of spicy sticks will do|这很社死=So embarrassing|原来你是这样的人=So that's who you are|别问，问就是玄学=Don't ask. It's mystic.|我的钱包：？？？=My wallet: ???|老板：你被优化了=Boss: you've been optimised|猫：喵（翻译：不干）=Cat: meow (means no)|宇宙的尽头是火锅=The universe ends in hotpot|请叫我戏精本精=Call me Drama Queen|破防了家人们=I'm crying, folks|重在参与，主要是吃=Here to take part, mainly to eat|这届人类不行=Humans these days…
线索=Clue|联想=Link|神秘=Mystery|快乐=Happy|冒险=Adventure|旅行=Travel|运气=Luck|味道=Taste|梦想=Ambition
`)

// codenames, just one and the drawing game
const BOARD_EN = parse(`
苹果=Apple|银行=Bank|火箭=Rocket|医院=Hospital|公主=Princess|钻石=Diamond|老虎=Tiger|月亮=Moon|电脑=Computer|学校=School
咖啡=Coffee|桥=Bridge|龙=Dragon|雪=Snow|宝剑=Sword|医生=Doctor|钥匙=Key|国王=King|台灯=Desk lamp|巫师=Wizard
海盗=Pirate|蛋糕=Cake|火车=Train|大象=Elephant|飞机=Airplane|手机=Phone|眼镜=Glasses|皇冠=Crown|冰箱=Fridge|西瓜=Watermelon
乌龟=Turtle|警察=Police|泡面=Instant noodles|电影=Movie|篮球=Basketball|钢琴=Piano|魔术=Magic trick|沙漠=Desert|森林=Forest|岛屿=Island
火山=Volcano|彩虹=Rainbow|星星=Star|太阳=Sun|云=Cloud|雨伞=Umbrella|铃铛=Bell|镜子=Mirror|书包=Schoolbag|蜡烛=Candle
剪刀=Scissors|戒指=Ring|地图=Map|城堡=Castle|骑士=Knight|忍者=Ninja|机器人=Robot|外星人=Alien|僵尸=Zombie|天使=Angel
恶魔=Devil|吸血鬼=Vampire|超人=Superman|熊猫=Panda|企鹅=Penguin|海豚=Dolphin|蝙蝠=Bat|蜜蜂=Bee|蜘蛛=Spider|青蛙=Frog
狐狸=Fox|兔子=Rabbit|老鼠=Mouse|猴子=Monkey|狮子=Lion|鲨鱼=Shark|章鱼=Octopus|螃蟹=Crab|鸭子=Duck|公鸡=Rooster
马=Horse|牛=Cow|羊=Sheep|猪=Pig|狗=Dog|猫=Cat|鸟=Bird|蛇=Snake|火锅=Hotpot|饺子=Dumpling
西红柿=Tomato|面包=Bread|巧克力=Chocolate|冰淇淋=Ice cream|啤酒=Beer|茶=Tea|牛奶=Milk|辣椒=Chili|月饼=Mooncake|汉堡=Burger
披萨=Pizza|寿司=Sushi|糖=Sugar|盐=Salt|米饭=Rice|鸡蛋=Egg|洋葱=Onion|香蕉=Banana|葡萄=Grape|柠檬=Lemon
椰子=Coconut|足球=Football|游泳=Swimming|滑雪=Skiing|拳击=Boxing|赛车=Racing|跳舞=Dancing|唱歌=Singing|画画=Painting|摄影=Photography
电视=Television|游戏=Game|扑克=Poker|骰子=Dice|气球=Balloon|烟花=Fireworks|鞭炮=Firecracker|红包=Red packet|灯笼=Lantern|长城=Great Wall
故宫=Forbidden City|熊猫馆=Panda house|北京=Beijing|上海=Shanghai|香港=Hong Kong|巴黎=Paris|伦敦=London|纽约=New York|日本=Japan|美国=America
中国=China|非洲=Africa|北极=North Pole|南极=South Pole|海洋=Ocean|河流=River|瀑布=Waterfall|山洞=Cave|草原=Grassland|花园=Garden
公园=Park|商店=Shop|餐厅=Restaurant|酒店=Hotel|机场=Airport|车站=Station|监狱=Prison|教堂=Church|寺庙=Temple|工厂=Factory
农场=Farm|马戏团=Circus|博物馆=Museum|图书馆=Library|剧院=Theatre|老师=Teacher|厨师=Chef|律师=Lawyer|演员=Actor|歌手=Singer
作家=Writer|画家=Painter|工人=Worker|司机=Driver|士兵=Soldier|间谍=Spy|小偷=Thief|侦探=Detective|皇后=Queen|王子=Prince
宇航员=Astronaut|潜水员=Diver|消防员=Firefighter|护士=Nurse|记者=Reporter|锁=Lock|门=Door|窗=Window|桌子=Table|椅子=Chair
床=Bed|沙发=Sofa|枕头=Pillow|毛巾=Towel|牙刷=Toothbrush|肥皂=Soap|梳子=Comb|帽子=Hat|手套=Glove|鞋子=Shoe
裙子=Skirt|领带=Necktie|手表=Watch|项链=Necklace|背包=Backpack|雨衣=Raincoat|帐篷=Tent|绳子=Rope|锤子=Hammer|钉子=Nail
螺丝=Screw|梯子=Ladder|电池=Battery|灯泡=Light bulb|磁铁=Magnet|望远镜=Telescope|显微镜=Microscope|指南针=Compass|火柴=Match|蜡笔=Crayon
橡皮=Eraser|尺子=Ruler|铅笔=Pencil|信=Letter|邮票=Stamp|钱=Money|金子=Gold|银子=Silver|宝藏=Treasure|秘密=Secret
梦=Dream|魔法=Magic|幽灵=Ghost|影子=Shadow|时间=Time|风=Wind|火=Fire|水=Water|冰=Ice|雷=Thunder
电=Electricity|光=Light|声音=Sound|颜色=Colour|数字=Number|字母=Alphabet|音乐=Music|诗=Poem|故事=Story|谜语=Riddle
战争=War|和平=Peace|爱情=Love|朋友=Friend|家=Home|婚礼=Wedding|生日=Birthday|假期=Holiday|夏天=Summer|冬天=Winter|春天=Spring|秋天=Autumn
长颈鹿=Giraffe|蝴蝶=Butterfly|鲸鱼=Whale|蜗牛=Snail|孔雀=Peacock|棒棒糖=Lollipop|面条=Noodles|糖葫芦=Candied haws|爆米花=Popcorn
电风扇=Electric fan|闹钟=Alarm clock|拖鞋=Slippers|吹风机=Hair dryer|茶壶=Teapot|自行车=Bicycle|帆船=Sailboat|热气球=Hot air balloon|公交车=Bus
摩托车=Motorcycle|潜水艇=Submarine|直升机=Helicopter|滑板=Skateboard|三轮车=Tricycle|埃菲尔铁塔=Eiffel Tower|金字塔=Pyramid|灯塔=Lighthouse
风车=Windmill|游乐园=Theme park|摩天轮=Ferris wheel|仙人掌=Cactus|向日葵=Sunflower|闪电=Lightning|雪人=Snowman|龙卷风=Tornado|椰子树=Coconut tree|蘑菇=Mushroom|星空=Starry sky
魔术师=Magician|农夫=Farmer|小丑=Clown|吉他=Guitar|风筝=Kite|射箭=Archery|乒乓球=Table tennis|跳绳=Skipping rope|麻将=Mahjong
`)
export const WORD_EN = { ...BOT_EN, ...BOARD_EN }
export const CATEGORY_EN = parse(`
动物=Animals|食物=Food|日常用品=Everyday things|交通工具=Vehicles|地点建筑=Places|自然=Nature|职业=Jobs|运动娱乐=Sport & fun
美食=Food|日常生活=Daily life|娱乐影视=Entertainment|品牌科技=Brands & tech|地点旅游=Places & travel|动物自然=Animals & nature
`)

// Spy Among Us: "a/b=A/B", same order as the pair
export const PAIR_EN = parse(`
包子/馒头=Stuffed bun/Plain steamed bun|豆浆/牛奶=Soy milk/Milk|饺子/馄饨=Dumpling/Wonton|米饭/稀饭=Rice/Porridge|面条/米粉=Noodles/Rice noodles|可乐/雪碧=Coke/Sprite
咖啡/奶茶=Coffee/Milk tea|火锅/麻辣烫=Hotpot/Malatang|烧烤/烤肉=Skewer barbecue/Grilled meat|汉堡/三明治=Burger/Sandwich|披萨/馅饼=Pizza/Pie|薯条/薯片=French fries/Potato chips
冰淇淋/雪糕=Ice cream/Popsicle|蛋糕/面包=Cake/Bread|巧克力/糖果=Chocolate/Candy|月饼/汤圆=Mooncake/Glutinous rice balls|粽子/年糕=Rice dumpling/Rice cake|油条/麻花=Fried dough stick/Dough twist
煎饼/烙饼=Crepe/Flatbread|炒饭/炒面=Fried rice/Fried noodles|红烧肉/东坡肉=Braised pork/Dongpo pork|糖醋排骨/糖醋里脊=Sweet and sour ribs/Sweet and sour pork|宫保鸡丁/鱼香肉丝=Kung Pao chicken/Yuxiang pork|麻婆豆腐/家常豆腐=Mapo tofu/Home-style tofu
西红柿炒蛋/韭菜炒蛋=Tomato scrambled eggs/Chive scrambled eggs|寿司/饭团=Sushi/Rice ball|拉面/乌冬面=Ramen/Udon|牛排/猪排=Steak/Pork chop|烤鸭/烧鹅=Roast duck/Roast goose|肠粉/凉皮=Rice noodle roll/Cold skin noodles
螺蛳粉/酸辣粉=Snail noodles/Hot and sour noodles|小笼包/生煎包=Soup dumpling/Pan-fried bun|煎饺/锅贴=Fried dumpling/Potsticker|酸奶/奶酪=Yoghurt/Cheese|啤酒/白酒=Beer/Baijiu|红酒/香槟=Red wine/Champagne
果汁/汽水=Juice/Soda|绿茶/红茶=Green tea/Black tea|苹果/梨=Apple/Pear|西瓜/哈密瓜=Watermelon/Cantaloupe|香蕉/芭蕉=Banana/Plantain|橙子/橘子=Orange/Tangerine
草莓/蓝莓=Strawberry/Blueberry|葡萄/提子=Grapes/Raisins|榴莲/菠萝蜜=Durian/Jackfruit|芒果/木瓜=Mango/Papaya|土豆/红薯=Potato/Sweet potato|玉米/小米=Corn/Millet
辣椒/花椒=Chili/Sichuan pepper|酱油/醋=Soy sauce/Vinegar|白糖/冰糖=White sugar/Rock sugar|海带/紫菜=Kelp/Nori|虾/蟹=Shrimp/Crab|鱼丸/牛丸=Fish ball/Beef ball|烤红薯/烤玉米=Roasted sweet potato/Grilled corn
牙刷/牙膏=Toothbrush/Toothpaste|毛巾/浴巾=Hand towel/Bath towel|洗发水/沐浴露=Shampoo/Body wash|肥皂/洗手液=Bar soap/Hand wash|雨伞/雨衣=Umbrella/Raincoat|手机/电话=Mobile phone/Landline
钥匙/门卡=Key/Access card|钱包/卡包=Wallet/Card holder|眼镜/墨镜=Glasses/Sunglasses|手表/手环=Watch/Fitness band|枕头/抱枕=Pillow/Cushion|被子/毯子=Quilt/Blanket
床/沙发=Bed/Sofa|桌子/椅子=Table/Chair|冰箱/冷柜=Fridge/Freezer|洗衣机/烘干机=Washing machine/Dryer|空调/风扇=Air conditioner/Fan|电视/投影仪=Television/Projector
遥控器/鼠标=Remote control/Computer mouse|台灯/吊灯=Desk lamp/Chandelier|拖鞋/凉鞋=Slippers/Sandals|运动鞋/皮鞋=Sneakers/Leather shoes|袜子/丝袜=Socks/Stockings|帽子/头巾=Hat/Headscarf
围巾/领带=Scarf/Necktie|外套/大衣=Jacket/Overcoat|牛仔裤/休闲裤=Jeans/Casual trousers|裙子/短裤=Skirt/Shorts|口红/唇膏=Lipstick/Lip balm|香水/花露水=Perfume/Mosquito lotion
镜子/梳子=Mirror/Comb|剪刀/小刀=Scissors/Knife|筷子/勺子=Chopsticks/Spoon|碗/盘子=Bowl/Plate|杯子/水壶=Cup/Kettle|锅/煲=Frying pan/Clay pot
扫把/拖把=Broom/Mop|垃圾桶/收纳盒=Rubbish bin/Storage box|行李箱/背包=Suitcase/Backpack|自行车/电动车=Bicycle/E-scooter|公交车/地铁=Bus/Subway|出租车/网约车=Taxi/Ride-hailing car
红绿灯/斑马线=Traffic light/Zebra crossing|闹钟/秒表=Alarm clock/Stopwatch|日历/台历=Wall calendar/Desk calendar|笔记本/日记本=Notebook/Diary|铅笔/钢笔=Pencil/Fountain pen|橡皮/修正液=Eraser/Correction fluid
书包/公文包=Schoolbag/Briefcase|图书馆/书店=Library/Bookshop|医院/诊所=Hospital/Clinic|银行/邮局=Bank/Post office|超市/便利店=Supermarket/Convenience store|快递/外卖=Parcel delivery/Food delivery
微信/QQ=WeChat/QQ|密码/验证码=Password/Verification code|红包/压岁钱=Red packet/New Year money|结婚/订婚=Marriage/Engagement|相亲/约会=Blind date/Date
电影/电视剧=Movie/TV series|综艺/脱口秀=Variety show/Stand-up comedy|演唱会/音乐节=Concert/Music festival|歌手/演员=Singer/Actor|偶像/网红=Idol/Influencer|导演/编剧=Director/Screenwriter
动画/漫画=Cartoon/Comic|哈利波特/魔戒=Harry Potter/Lord of the Rings|复仇者联盟/正义联盟=Avengers/Justice League|泰坦尼克号/阿凡达=Titanic/Avatar|流浪地球/星际穿越=The Wandering Earth/Interstellar|甄嬛传/延禧攻略=Empresses in the Palace/Story of Yanxi Palace
三国演义/水浒传=Romance of the Three Kingdoms/Water Margin|西游记/封神榜=Journey to the West/Investiture of the Gods|红楼梦/围城=Dream of the Red Chamber/Fortress Besieged|灌篮高手/足球小将=Slam Dunk/Captain Tsubasa|海贼王/火影忍者=One Piece/Naruto|名侦探柯南/哆啦A梦=Detective Conan/Doraemon
蜡笔小新/樱桃小丸子=Crayon Shin-chan/Chibi Maruko-chan|米老鼠/唐老鸭=Mickey Mouse/Donald Duck|喜羊羊/熊出没=Pleasant Goat/Boonie Bears|奥特曼/假面超人=Ultraman/Kamen Rider|变形金刚/高达=Transformers/Gundam|王者荣耀/英雄联盟=Honor of Kings/League of Legends
和平精英/绝地求生=Game for Peace/PUBG|原神/崩坏=Genshin Impact/Honkai|我的世界/泰拉瑞亚=Minecraft/Terraria|马里奥/索尼克=Mario/Sonic|俄罗斯方块/贪吃蛇=Tetris/Snake|斗地主/麻将=Dou Dizhu/Mahjong
狼人杀/剧本杀=Werewolf/Murder mystery|扑克/UNO=Poker/UNO|象棋/围棋=Chinese chess/Go|跳棋/五子棋=Chinese checkers/Gomoku|抖音/快手=Douyin/Kuaishou|微博/小红书=Weibo/RedNote
B站/YouTube=Bilibili/YouTube|直播/录播=Live stream/Recorded video|弹幕/评论=Bullet comments/Comments|周杰伦/林俊杰=Jay Chou/JJ Lin|邓紫棋/张韶涵=G.E.M./Angela Chang|五月天/苏打绿=Mayday/Sodagreen
流行乐/摇滚乐=Pop music/Rock music|钢琴/电子琴=Piano/Electronic keyboard|吉他/尤克里里=Guitar/Ukulele|小提琴/大提琴=Violin/Cello|KTV/酒吧=Karaoke/Bar|相声/小品=Crosstalk/Comedy sketch
魔术/杂技=Magic show/Acrobatics|话剧/歌剧=Stage play/Opera|春晚/跨年晚会=Spring Festival Gala/New Year countdown|奥斯卡/金鸡奖=Oscars/Golden Rooster Awards|电影院/剧院=Cinema/Theatre|偶像剧/都市剧=Idol drama/City drama
恐怖片/悬疑片=Horror film/Thriller|喜剧片/爱情片=Comedy film/Romance film|综艺节目/真人秀=Variety programme/Reality show
苹果/华为=Apple/Huawei|小米/OPPO=Xiaomi/OPPO|三星/索尼=Samsung/Sony|微信/支付宝=WeChat/Alipay|淘宝/京东=Taobao/JD|拼多多/闲鱼=Pinduoduo/Xianyu
美团/饿了么=Meituan/Ele.me|滴滴/高德=DiDi/Amap|百度/谷歌=Baidu/Google|抖音/TikTok=Douyin/TikTok|腾讯/阿里巴巴=Tencent/Alibaba|特斯拉/比亚迪=Tesla/BYD
奔驰/宝马=Mercedes-Benz/BMW|丰田/本田=Toyota/Honda|大众/奥迪=Volkswagen/Audi|法拉利/兰博基尼=Ferrari/Lamborghini|耐克/阿迪达斯=Nike/Adidas|李宁/安踏=Li-Ning/Anta
优衣库/ZARA=Uniqlo/ZARA|星巴克/瑞幸=Starbucks/Luckin|麦当劳/肯德基=McDonald's/KFC|必胜客/达美乐=Pizza Hut/Domino's|可口可乐/百事可乐=Coca-Cola/Pepsi|农夫山泉/怡宝=Nongfu Spring/C'estbon
华为/荣耀=Huawei/Honor|联想/戴尔=Lenovo/Dell|惠普/华硕=HP/ASUS|安卓/iOS=Android/iOS|苹果手机/苹果电脑=iPhone/MacBook|iPad/Kindle=iPad/Kindle
AirPods/蓝牙耳机=AirPods/Bluetooth earphones|充电宝/充电器=Power bank/Charger|无线鼠标/键盘=Wireless mouse/Keyboard|显示器/电视机=Monitor/TV set|路由器/调制解调器=Router/Modem|WiFi/蓝牙=Wi-Fi/Bluetooth
5G/4G=5G/4G|人工智能/机器人=Artificial intelligence/Robot|ChatGPT/文心一言=ChatGPT/ERNIE Bot|虚拟现实/增强现实=Virtual reality/Augmented reality|无人机/遥控飞机=Drone/Remote-control plane|扫地机器人/洗碗机=Robot vacuum/Dishwasher
智能音箱/收音机=Smart speaker/Radio|电动牙刷/剃须刀=Electric toothbrush/Electric shaver|吹风机/卷发棒=Hair dryer/Curling iron|微波炉/烤箱=Microwave/Oven|电饭煲/高压锅=Rice cooker/Pressure cooker|榨汁机/豆浆机=Juicer/Soy milk maker
相机/摄像机=Camera/Video camera|单反/微单=DSLR/Mirrorless camera|打印机/复印机=Printer/Photocopier|U盘/硬盘=USB stick/Hard drive|内存卡/SIM卡=Memory card/SIM card|二维码/条形码=QR code/Barcode
支付宝/云闪付=Alipay/UnionPay|网易云音乐/QQ音乐=NetEase Music/QQ Music|爱奇艺/腾讯视频=iQIYI/Tencent Video|小红书/大众点评=RedNote/Dianping|携程/飞猪=Trip.com/Fliggy|顺丰/中通=SF Express/ZTO
北京/上海=Beijing/Shanghai|广州/深圳=Guangzhou/Shenzhen|成都/重庆=Chengdu/Chongqing|杭州/苏州=Hangzhou/Suzhou|西安/洛阳=Xi'an/Luoyang|香港/澳门=Hong Kong/Macau
台北/高雄=Taipei/Kaohsiung|东京/大阪=Tokyo/Osaka|首尔/釜山=Seoul/Busan|曼谷/普吉岛=Bangkok/Phuket|新加坡/吉隆坡=Singapore/Kuala Lumpur|巴黎/伦敦=Paris/London
纽约/洛杉矶=New York/Los Angeles|悉尼/墨尔本=Sydney/Melbourne|故宫/天坛=Forbidden City/Temple of Heaven|长城/兵马俑=Great Wall/Terracotta Army|西湖/洱海=West Lake/Erhai Lake|黄山/泰山=Mount Huang/Mount Tai
张家界/九寨沟=Zhangjiajie/Jiuzhaigou|三亚/海口=Sanya/Haikou|厦门/鼓浪屿=Xiamen/Gulangyu|丽江/大理=Lijiang/Dali|拉萨/西宁=Lhasa/Xining|哈尔滨/长春=Harbin/Changchun
迪士尼/环球影城=Disneyland/Universal Studios|海洋公园/动物园=Ocean park/Zoo|游乐场/水上乐园=Amusement park/Water park|海边/湖边=Seaside/Lakeside|沙滩/沙漠=Beach/Desert|森林/草原=Forest/Grassland
瀑布/温泉=Waterfall/Hot spring|雪山/火山=Snow mountain/Volcano|机场/高铁站=Airport/Railway station|飞机/火车=Airplane/Train|酒店/民宿=Hotel/Homestay|帐篷/房车=Tent/Camper van
露营/野餐=Camping/Picnic|滑雪/滑冰=Skiing/Ice skating|潜水/冲浪=Diving/Surfing|登山/徒步=Mountaineering/Hiking|护照/签证=Passport/Visa|导游/司机=Tour guide/Driver
地图/导航=Map/Sat nav|明信片/纪念品=Postcard/Souvenir|免税店/商场=Duty-free shop/Mall|夜市/庙会=Night market/Temple fair|咖啡馆/茶馆=Cafe/Teahouse|电影院/KTV=Cinema/Karaoke
公园/广场=Park/Public square|博物馆/美术馆=Museum/Art gallery|教堂/寺庙=Church/Temple|埃菲尔铁塔/比萨斜塔=Eiffel Tower/Leaning Tower of Pisa|自由女神像/凯旋门=Statue of Liberty/Arc de Triomphe|金字塔/狮身人面像=Pyramid/Sphinx
马尔代夫/巴厘岛=Maldives/Bali|夏威夷/关岛=Hawaii/Guam
猫/狗=Cat/Dog|老虎/狮子=Tiger/Lion|豹子/猎豹=Leopard/Cheetah|熊猫/考拉=Panda/Koala|大象/犀牛=Elephant/Rhino|长颈鹿/斑马=Giraffe/Zebra
猴子/猩猩=Monkey/Gorilla|兔子/仓鼠=Rabbit/Hamster|乌龟/鳄鱼=Turtle/Crocodile|蛇/蜥蜴=Snake/Lizard|青蛙/蟾蜍=Frog/Toad|蝴蝶/蜜蜂=Butterfly/Bee
蚂蚁/蟑螂=Ant/Cockroach|蚊子/苍蝇=Mosquito/Fly|蜘蛛/蝎子=Spider/Scorpion|老鹰/猫头鹰=Eagle/Owl|鸽子/麻雀=Pigeon/Sparrow|鸭子/鹅=Duck/Goose
鸡/火鸡=Chicken/Turkey|孔雀/凤凰=Peacock/Phoenix|企鹅/海豹=Penguin/Seal|鲸鱼/鲨鱼=Whale/Shark|海豚/海狮=Dolphin/Sea lion|章鱼/鱿鱼=Octopus/Squid
螃蟹/龙虾=Crab/Lobster|金鱼/锦鲤=Goldfish/Koi|狼/狐狸=Wolf/Fox|北极熊/棕熊=Polar bear/Brown bear|骆驼/羊驼=Camel/Alpaca|马/驴=Horse/Donkey
牛/水牛=Cow/Buffalo|猪/野猪=Pig/Wild boar|羊/山羊=Sheep/Goat|鹿/麋鹿=Deer/Moose|松鼠/刺猬=Squirrel/Hedgehog|蝙蝠/燕子=Bat/Swallow
玫瑰/月季=Rose/China rose|荷花/睡莲=Lotus/Water lily|向日葵/菊花=Sunflower/Chrysanthemum|樱花/桃花=Cherry blossom/Peach blossom|梅花/兰花=Plum blossom/Orchid|松树/柏树=Pine/Cypress
竹子/芦苇=Bamboo/Reed|仙人掌/芦荟=Cactus/Aloe|彩虹/极光=Rainbow/Aurora|太阳/月亮=Sun/Moon|星星/流星=Star/Shooting star|云/雾=Cloud/Fog
雨/雪=Rain/Snow|台风/龙卷风=Typhoon/Tornado|地震/海啸=Earthquake/Tsunami|河流/小溪=River/Stream|海洋/湖泊=Ocean/Lake|岛屿/半岛=Island/Peninsula
`)

export const UC_EN = Object.fromEntries(Object.entries(PAIR_EN).flatMap(([zh, en]) => {
  const e = en.split('/')
  return zh.split('/').map((w, i) => [w, e[i]])
}))

// show a game word in the screen's language; words the players typed themselves stay as they are
export function word(t, w, map = WORD_EN) {
  if (w == null) return w
  const [, base, n = ''] = String(w).match(/^(.*?)(\d?)$/s) || []
  const en = map[w] ?? (n && map[base] ? `${map[base]} ${n}` : null)
  return t(w, en ?? w)
}
const flat = (s) => String(s || '').replace(/\s+/g, '').toLowerCase()
// is `text` this word, in either language?
export const isWord = (text, w, map = WORD_EN) => !!flat(text) && (flat(text) === flat(w) || flat(text) === flat(map[w]))
// does a clue give the word away (or the other way round), in either language?
export function clashes(clue, w, map = WORD_EN) {
  const c = flat(clue), zh = flat(w), en = flat(map[w])
  const inside = (a, b, min) => a === b || (a.length >= min && b.includes(a))
  if (inside(zh, c, 2) || inside(c, zh, 2)) return true
  return !!en && (inside(en, c, 3) || inside(c, en, 3))
}
