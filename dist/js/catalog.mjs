export const DURATION = 300, BOSS_AT = 240, STAMP = 185, DASH = 2.4;
export const foes = [
  {name:'纸伥', life:24, speed:74, size:16, harm:10, xp:1, note:'结群追踪，绕到侧面把它们引入阵中。'},
  {name:'血鸦', life:18, speed:130, size:14, harm:8, xp:1, note:'飞得快，稍作停顿就可能被追上。'},
  {name:'石狮', life:106, speed:55, size:24, harm:18, xp:3, note:'缓慢而坚硬，别被逼进狮群。'},
  {name:'咒僧', life:64, speed:72, size:18, harm:12, xp:2, note:'在远处放出紫火，横向移动闪避。'},
  {name:'魇王', life:62000, speed:82, size:41, harm:22, xp:0, note:'咒印会预判走位，见红圈及时转向，半血后加速，并轮流使用三道裂地斩、扇形横扫和陨火。'},
  {name:'掘骨兽',life:66,speed:102,size:18,harm:11,xp:3,note:'先出现裂地红圈，再破土钻出。避开脚下裂痕，绕到利爪后方。'},
  {name:'狱门牛将',life:12500,speed:110,size:37,harm:18,xp:0,note:'第 95 秒出现。沿矩形冲锋，近处挥刀横扫。打倒它可获额外装备。'}
];
export const waves = [
  // 起始秒、每秒刷新量、四种敌人的相对权重
  [0,1.5,[100,0,0,0]], [22,2.5,[76,24,0,0]],
  [60,3.5,[70,22,8,0]], [95,4.4,[65,20,15,0]],
  [120,5.2,[60,20,13,7]], [155,6,[56,24,13,7]],
  [180,6.8,[48,26,17,9]], [210,7.5,[48,22,20,10]],
  [240,2.6,[62,25,8,5]]
];
export const weapons=['sword','spark','flame','blade','bell','burn','mirror','iron','aegis'];
export const relics=['ink','clock','fan','boots','jade','reach','pierce','herb','compass'];
export const types=['纯攻击','攻防一体','纯防御'];
export const category=k=>['iron','aegis'].includes(k)?types[2]:['bell','burn','mirror'].includes(k)?types[1]:weapons.includes(k)?types[0]:relics.includes(k)?'法器':techniques.includes(k)?'心法':'额外奖励';
export const techniques=['keen','rend','tempo','mantra'];
export const catalog={
  keen:{name:'洞明',color:'#ffb377',icon:'reach',detail:'暴击率提高 9 个百分点，最高 80%。'},
  rend:{name:'裂魂',color:'#ff896b',icon:'bolt',detail:'暴击倍率提高 0.4 倍。'},
  tempo:{name:'疾刃',color:'#7ce9d9',icon:'sword',detail:'攻击速度提高 18%，加快近战三连击、飞剑和星刃。'},
  mantra:{name:'瞬诀',color:'#bda4ff',icon:'clock',detail:'施法速度提高 25%，缩短术法前摇，加快炎甲和觉醒连击。'},
  sword:{name:'飞剑',color:'#ffdb8d',icon:'sword',evo:'万剑归宗',detail:'锁定近敌，每阶多射一剑。',power:'每轮七剑，每剑可命中 12 个敌人，另计贯穿。'},
  spark:{name:'引雷',color:'#9ee2ff',icon:'bolt',evo:'九霄神雷',detail:'雷击在近敌间跳跃，每阶多传一人。',power:'双倍雷伤，基础连锁十人。'},
  flame:{name:'流火',color:'#ff9777',icon:'fire',evo:'焚天劫火',detail:'在敌群脚下燃起火圈，逐阶扩大。',power:'同时点燃两地，火焰持续更久。'},
  blade:{name:'星刃',color:'#7be9ce',icon:'star',evo:'周天星斗',detail:'刀刃环绕自身，每阶增加一把。',power:'内外两圈星刃反向旋转。'},
  bell:{name:'震铃',color:'#e6b1ff',icon:'bell',evo:'荡魂钟',detail:'周期震退身边敌人，逐阶增伤。',power:'震波加宽，伤害翻倍。'},
  burn:{name:'炎甲',color:'#ff9665',icon:'burn',evo:'赤莲真身',detail:'每 0.4 秒灼烧身边敌人，每阶减伤 4%。',power:'灼烧间隔减半，减伤升至 24%。'},
  mirror:{name:'归元镜',color:'#e4abff',icon:'mirror',evo:'碎星返照',detail:'吸收 30% 伤害，每阶再加 5%。蓄满 18 点或满 6 秒后反击一次。',power:'吸收 55% 伤害，反击同时射出八道贯穿镜光。'},
  iron:{name:'铁骨',color:'#f2cd8f',icon:'iron',evo:'金刚不坏',detail:'每阶增加 1 点防御，每次受击扣减等量伤害。',power:'防御升至 6 点，受击后无敌延长 0.2 秒。'},
  aegis:{name:'玄水盾',color:'#8ecfff',icon:'shield',evo:'沧海壁',detail:'每阶增加 8 点护盾。每 10 秒回复 6 点，先抵伤再扣血。',power:'护盾上限升至 45 点，每 8 秒回复 12 点。'},
  reach:{name:'望远符',color:'#8ecfff',icon:'reach',detail:'每阶射程 +20%，扩大远程锁敌、飞行距离和炎甲半径。'},
  pierce:{name:'破阵锥',color:'#ffcf88',icon:'pierce',detail:'每阶贯穿 +1。飞剑和镜光多穿过一人，引雷多跳一次。'},
  herb:{name:'长生草',color:'#96e5a9',icon:'herb',detail:'每 8 秒回复生命，每阶回复 1 点。'},
  compass:{name:'聚灵盘',color:'#85eadf',icon:'seal',detail:'每阶使灵晶与战利品拾取距离增加 45。'},
  ink:{name:'朱砂',color:'#fd987d',icon:'drop',detail:'每阶使所有伤害提高 20%。'},
  clock:{name:'寸晷',color:'#ffdb8d',icon:'clock',detail:'每阶使术法冷却缩短 10%。'},
  fan:{name:'芭蕉扇',color:'#9ee2ff',icon:'fan',detail:'每阶使范围术法和符阵边宽增加 18%。'},
  boots:{name:'踏云',color:'#7be9ce',icon:'wind',detail:'每阶移速提高 10%，冲刺冷却缩短 10%。'},
  jade:{name:'玉佩',color:'#e6b1ff',icon:'jade',detail:'每阶增加 25 点生命上限，立即回复 35 点。'},
  heal:{name:'回春',color:'#7be9ce',icon:'jade',detail:'回复 35 点生命。'},
  boost:{name:'蓄势',color:'#ffdb8d',icon:'bolt',detail:'本局所有伤害额外提高 8%。'},
  pull:{name:'招灵',color:'#9ee2ff',icon:'star',detail:'本局拾取距离增加 35。'}
};
export const mate = k => weapons.includes(k)?relics[weapons.indexOf(k)]:weapons[relics.indexOf(k)];
export const evolved = (skills,k) => (skills[k]||0)>=4 && (skills[mate(k)]||0)>=2;
export const clock = t => [Math.floor(t/60),Math.floor(t%60)].map(n=>String(n).padStart(2,'0')).join(':');
