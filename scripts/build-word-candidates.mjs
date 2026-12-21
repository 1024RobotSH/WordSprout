/**
 * 候选词池 CSV 生成器
 * 合并：现有词库（vocabulary.json）+ 主题候选词 + 自然拼读候选词 + 高频/故事词候选词
 * 输出：docs/word-candidates.csv（供教研勾选/补释义后再走批次导入）
 *
 * 用法：node scripts/build-word-candidates.mjs
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'docs');
mkdirSync(outDir, { recursive: true });
const existing = JSON.parse(readFileSync(join(root, 'src/data/curriculum/vocabulary.json'), 'utf8')).words;

const CATEGORY_NAMES = {
  C01: '问候与礼貌', C02: '文具与教室', C03: '颜色', C04: '形状', C05: '天气', C06: '数字', C07: '时间',
  C08: '动物', C09: '鸟类与虫', C10: '水果', C11: '蔬菜', C12: '食物与饮品', C13: '交通工具', C14: '家人与人物',
  C15: '身体', C16: '服饰', C17: '玩具与游戏', C18: '厨房与餐具', C19: '自然', C20: '场所', C21: '动作',
  C22: '家居', C23: '情绪', C24: '形容词', C25: '方位', C26: '学校生活', C27: '运动', C28: '节日与庆祝',
};

/** 主题候选词：word|中文|emoji（按 C01–C28 主题；优先 Twemoji 可表达的具象词） */
const THEME_WORDS = {
  C01: 'hi|嗨|👋;good morning|早上好|🌅;good night|晚安|🌙;sorry|对不起|🙇;welcome|欢迎|🤗;goodbye|再见|👋;excuse me|打扰一下|🙋;yes|是的|✅;no|不是|❌',
  C02: 'ruler|尺子|📏;eraser|橡皮|🧽;crayon|蜡笔|🖍️;glue|胶水|🧴;scissors|剪刀|✂️;notebook|笔记本|📒;school bag|书包|🎒;desk|书桌|🪑;chair|椅子|🪑;blackboard|黑板|⬛',
  C03: 'orange|橙色|🟠;purple|紫色|🟣;pink|粉色|🌸;brown|棕色|🟤;black|黑色|⚫;white|白色|⚪;gray|灰色|🩶',
  C04: 'circle|圆形|⭕;square|正方形|🟦;triangle|三角形|🔺;star|星形|⭐;heart|心形|❤️;rectangle|长方形|▬;diamond|菱形|🔷',
  C05: 'sunny|晴天|☀️;rainy|下雨|🌧️;windy|刮风|🌬️;cloudy|多云|☁️;snowy|下雪|❄️;hot|热|🥵;cold|冷|🥶;rainbow|彩虹|🌈',
  C06: 'five|五|5️⃣;six|六|6️⃣;seven|七|7️⃣;eight|八|8️⃣;nine|九|9️⃣;zero|零|0️⃣;hundred|一百|💯',
  C07: 'morning|早上|🌅;afternoon|下午|🌇;evening|晚上|🌆;night|夜晚|🌃;today|今天|📅;tomorrow|明天|⏭️;yesterday|昨天|⏮️;clock|时钟|🕐;week|一周|🗓️',
  C08: 'pig|猪|🐷;cow|奶牛|🐮;sheep|绵羊|🐑;horse|马|🐴;lion|狮子|🦁;tiger|老虎|🐯;monkey|猴子|🐵;elephant|大象|🐘;rabbit|兔子|🐰;bear|熊|🐻;panda|熊猫|🐼;frog|青蛙|🐸;duck|鸭子|🦆;turtle|乌龟|🐢;snake|蛇|🐍',
  C09: 'bee|蜜蜂|🐝;butterfly|蝴蝶|🦋;ant|蚂蚁|🐜;spider|蜘蛛|🕷️;owl|猫头鹰|🦉;chick|小鸡|🐤;bird|鸟|🐦;worm|虫子|🪱;ladybug|瓢虫|🐞',
  C10: 'pear|梨|🍐;peach|桃子|🍑;grape|葡萄|🍇;watermelon|西瓜|🍉;strawberry|草莓|🍓;lemon|柠檬|🍋;cherry|樱桃|🍒;pineapple|菠萝|🍍;mango|芒果|🥭;coconut|椰子|🥥',
  C11: 'carrot|胡萝卜|🥕;tomato|西红柿|🍅;potato|土豆|🥔;onion|洋葱|🧅;corn|玉米|🌽;mushroom|蘑菇|🍄;broccoli|西兰花|🥦;cucumber|黄瓜|🥒;pepper|辣椒|🌶️;pumpkin|南瓜|🎃',
  C12: 'bread|面包|🍞;rice|米饭|🍚;noodles|面条|🍜;cake|蛋糕|🎂;cookie|饼干|🍪;ice cream|冰淇淋|🍦;water|水|💧;tea|茶|🍵;coffee|咖啡|☕;fish|鱼|🐟;meat|肉|🥩;soup|汤|🍲;candy|糖果|🍬;chocolate|巧克力|🍫;pizza|披萨|🍕',
  C13: 'car|小汽车|🚗;bus|公交车|🚌;bike|自行车|🚲;train|火车|🚆;plane|飞机|✈️;boat|小船|⛵;ship|轮船|🚢;truck|卡车|🚚;taxi|出租车|🚕;helicopter|直升机|🚁;rocket|火箭|🚀;subway|地铁|🚇',
  C14: 'grandma|奶奶|👵;grandpa|爷爷|👴;brother|兄弟|👦;friend|朋友|🧑‍🤝‍🧑;teacher|老师|👩‍🏫;doctor|医生|👨‍⚕️;nurse|护士|👩‍⚕️;police officer|警察|👮;farmer|农民|👨‍🌾;cook|厨师|👨‍🍳',
  C15: 'hand|手|✋;foot|脚|🦶;mouth|嘴|👄;tooth|牙齿|🦷;hair|头发|💇;arm|手臂|💪;finger|手指|👆;knee|膝盖|🦵;back|背|🔙;face|脸|😊',
  C16: 'shirt|衬衫|👕;dress|连衣裙|👗;shoes|鞋子|👟;socks|袜子|🧦;coat|外套|🧥;pants|裤子|👖;skirt|裙子|👚;scarf|围巾|🧣;gloves|手套|🧤;glasses|眼镜|👓',
  C17: 'ball|球|⚽;doll|玩偶|🪆;blocks|积木|🧱;robot|机器人|🤖;kite|风筝|🪁;balloon|气球|🎈;puzzle|拼图|🧩;teddy bear|泰迪熊|🧸;car toy|玩具车|🚗;drum|鼓|🥁',
  C18: 'plate|盘子|🍽️;bowl|碗|🥣;spoon|勺子|🥄;fork|叉子|🍴;knife|刀|🔪;bottle|瓶子|🍼;cup|杯子|🥤;pot|锅|🍲;pan|平底锅|🍳',
  C19: 'tree|树|🌳;flower|花|🌸;grass|草|🌿;leaf|叶子|🍃;mountain|山|⛰️;river|河|🏞️;sea|大海|🌊;sun|太阳|☀️;moon|月亮|🌙;star|星星|🌟;cloud|云|☁️;fire|火|🔥;stone|石头|🪨;sand|沙子|🏖️',
  C20: 'home|家|🏠;school|学校|🏫;park|公园|🏞️;zoo|动物园|🦁;hospital|医院|🏥;shop|商店|🏪;library|图书馆|📚;playground|游乐场|🛝;restaurant|餐厅|🍽️;farm|农场|🚜;beach|海滩|🏖️;museum|博物馆|🏛️',
  C21: 'run|跑|🏃;walk|走|🚶;jump|跳|🤸;swim|游泳|🏊;fly|飞|🕊️;eat|吃|🍽️;drink|喝|🥤;sleep|睡觉|😴;read|读|📖;write|写|✍️;draw|画画|🎨;sing|唱歌|🎤;dance|跳舞|💃;play|玩|🎮;clap|拍手|👏;listen|听|👂;look|看|👀;open|打开|🔓;close|关闭|🔒',
  C22: 'bed|床|🛏️;sofa|沙发|🛋️;door|门|🚪;window|窗户|🪟;table|桌子|🪑;lamp|台灯|💡;mirror|镜子|🪞;bath|浴缸|🛁;toilet|马桶|🚽;key|钥匙|🔑',
  C23: 'happy|开心|😊;sad|难过|😢;angry|生气|😠;tired|累|😫;hungry|饿|😋;thirsty|渴|🥵;afraid|害怕|😨;surprised|惊讶|😲;excited|兴奋|🤩;calm|平静|😌',
  C24: 'big|大|🐘;small|小|🐭;long|长|📏;short|短|📐;tall|高|🦒;fast|快|⚡;slow|慢|🐌;new|新|✨;old|旧|🏚️;clean|干净|🧼;dirty|脏|🧹;happy|快乐|😊;hot|热|🔥;cold|冷|🧊;soft|柔软|🧸;hard|硬|🪨',
  C25: 'in|里面|📥;on|上面|⬆️;under|下面|⬇️;behind|后面|↩️;in front of|前面|➡️;next to|旁边|↔️;between|中间|↕️;up|向上|⤴️;down|向下|⤵️;here|这里|📍;there|那里|📌',
  C26: 'class|班级|🏫;lesson|课程|📖;homework|作业|📝;test|测验|📄;library book|图书|📚;pencil case|笔袋|👝;teacher desk|讲台|🪑;playtime|课间|⏰;friend|朋友|🤝;rule|规则|📋',
  C27: 'football|足球|⚽;basketball|篮球|🏀;tennis|网球|🎾;baseball|棒球|⚾;volleyball|排球|🏐;swimming|游泳|🏊;running|跑步|🏃;cycling|骑车|🚴;skating|滑冰|⛸️;climbing|攀爬|🧗',
  C28: 'birthday|生日|🎂;party|派对|🎉;gift|礼物|🎁;balloon|气球|🎈;candle|蜡烛|🕯️;cake|蛋糕|🎂;card|贺卡|💌;firework|烟花|🎆;dragon boat|龙舟|🐉;mooncake|月饼|🥮;Christmas|圣诞节|🎄;New Year|新年|🎊',
};

/** 自然拼读候选词（Letters and Sounds 规则顺序；word 仅英文，释义待教研补全） */
const PHONICS_WORDS = {
  'L2 CVC (a)': { level: 2, words: 'sat pat pan tap nap cat hat bat mat fan can man bag tag sad dad mad' },
  'L2 CVC (i)': { level: 2, words: 'sit sip tin pin tip dip pig big dig lid kid hid bin fin win' },
  'L2 CVC (e)': { level: 2, words: 'hen pen ten red bed leg peg men net wet jet pet get' },
  'L2 CVC (o)': { level: 2, words: 'dog log pot hot dot lot top mop hop pop box fox nod rod' },
  'L2 CVC (u)': { level: 2, words: 'sun bus cup nut cut hut run fun gun bun mud bug rug' },
  'L3 ch': { level: 3, words: 'chip chop chin chick chess chest lunch much rich such chat' },
  'L3 sh': { level: 3, words: 'ship shop fish dish wish wash shell brush flash crash' },
  'L3 th': { level: 3, words: 'thin thick bath path moth math this that then them with' },
  'L3 ng': { level: 3, words: 'ring king song long sing wing bang hang thing spring' },
  'L3 ck': { level: 3, words: 'duck sock clock lock kick back pack neck sick pick' },
  'L3 qu': { level: 3, words: 'queen quick quilt quiz quit squid quest liquid' },
  'L3 blends': { level: 3, words: 'stop step frog crab tree trip flag drum swim spin plan' },
  'L4 magic e (a_e)': { level: 4, words: 'cake name gate lake game face make late plate snake' },
  'L4 magic e (i_e)': { level: 4, words: 'bike kite five nine line time rice nice slide smile' },
  'L4 magic e (o_e)': { level: 4, words: 'nose home rose bone rope note hole hope close stone' },
  'L4 magic e (u_e)': { level: 4, words: 'cube cute tube June tune huge mule use' },
  'L4 vowel teams': { level: 4, words: 'rain train tail boat coat goat feet seed moon spoon star car bird girl' },
  'L5 story words': { level: 5, words: 'said was they were there where what who why how come some one once little again' },
};

/** 高频/故事词（Dolch/Fry 公有领域词表节选） */
const SIGHT_WORDS = 'a an the and is are am I you he she it we they my your his her our their this that these those here there where when what who why how look see like go come get make play run sit stand help can will do have has had said was were be been very too all some many much little big old new good bad yes no not up down in on under at to for with from by of or but if so then than as'.split(' ');

const rows = [];
const seen = new Map();
const norm = (w) => w.trim().toLowerCase().replace(/\s+/g, ' ');

for (const w of existing) {
  const key = norm(w.word);
  seen.set(key, true);
  rows.push({
    word: w.word, meaningZh: w.meaningZh ?? '', category: w.category, categoryName: CATEGORY_NAMES[w.category] ?? '',
    vocabularyType: w.vocabularyType, level: w.decodableAt?.match(/^kp:/) ? '' : '', phonicsRule: w.decodableAt ?? '',
    decodableAt: w.decodableAt ?? '', emoji: w.emoji ?? '', twemojiAvailable: w.emoji ? 'yes' : 'unknown',
    source: 'current vocabulary.json', status: 'existing', notes: w.reviewed ? 'reviewed' : 'pending review',
  });
}

const pushCandidate = (word, meaningZh, category, vocabularyType, level, phonicsRule, emoji, source) => {
  const key = norm(word);
  if (seen.has(key)) return;
  seen.set(key, true);
  rows.push({
    word: word.trim(), meaningZh, category, categoryName: CATEGORY_NAMES[category] ?? '', vocabularyType, level,
    phonicsRule, decodableAt: phonicsRule.startsWith('kp:') ? phonicsRule : '', emoji: emoji ?? '',
    twemojiAvailable: emoji ? 'yes' : 'unknown', source, status: 'candidate',
    notes: meaningZh ? '待审核' : '待补释义',
  });
};

for (const [cat, list] of Object.entries(THEME_WORDS)) {
  for (const item of list.split(';')) {
    const [word, zh, emoji] = item.split('|');
    pushCandidate(word, zh ?? '', cat, 'listening_only', '0', '', emoji ?? '', 'thematic curated (PRD C01–C28)');
  }
}

for (const [rule, info] of Object.entries(PHONICS_WORDS)) {
  for (const word of info.words.split(' ')) {
    pushCandidate(word, '', '', 'decodable', String(info.level), rule, '', 'Letters and Sounds (OGL) / phonics scope');
  }
}

for (const word of SIGHT_WORDS) {
  pushCandidate(word, '', '', 'taught_sight_word', '4', 'sight word', '', 'Dolch/Fry sight words (public domain)');
}

const header = ['word', 'meaningZh', 'category', 'categoryName', 'vocabularyType', 'level', 'phonicsRule', 'decodableAt', 'emoji', 'twemojiAvailable', 'source', 'status', 'notes'];
const esc = (v) => {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const csv = `\uFEFF${header.join(',')}\n${rows.map((r) => header.map((h) => esc(r[h])).join(',')).join('\n')}\n`;
const outFile = join(outDir, 'word-candidates.csv');
writeFileSync(outFile, csv, 'utf8');

const candidateCount = rows.filter((r) => r.status === 'candidate').length;
const byType = {};
for (const r of rows) byType[r.vocabularyType] = (byType[r.vocabularyType] ?? 0) + 1;
console.log(`[word-candidates] 输出 ${outFile}`);
console.log(`总行数 ${rows.length}（现有 ${rows.length - candidateCount}，候选 ${candidateCount}）`);
console.log('按类型：', byType);
