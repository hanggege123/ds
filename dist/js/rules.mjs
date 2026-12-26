// Multipliers apply to background spawns, movement, life and incoming damage.
export const difficulties=[
  {name:'简单',count:0,rate:.85,speed:.92,life:.9,harm:.8,color:'#89dfcf'},
  {name:'普通',count:1,rate:1,speed:1,life:1,harm:1,color:'#f5d598'},
  {name:'困难',count:2,rate:1.12,speed:1.06,life:1.1,harm:1.1,color:'#ffb079'},
  {name:'地狱',count:3,rate:1.24,speed:1.12,life:1.22,harm:1.2,color:'#ff8171'}
];
// Order: white, green, blue, purple, orange. Zero probability excludes a grade, even for boss rewards.
export const lootTables=[
  [70,30,0,0,0], [48,35,17,0,0], [30,34,25,11,0], [18,27,27,21,7]
];
export function quality(difficulty,roll,min=0){
  const weights=lootTables[difficulty];
  const max=weights.findLastIndex(n=>n>0);
  let n=roll*100;
  for(let i=0;i<max;i++){
    n-=weights[i];
    if(n<0)return Math.min(max,Math.max(i,min));
  }
  return max;
}
export const omens=[
  {key:'cinders',name:'余烬',icon:'fire',risk:'每斩 9 只鬼，尸骸会延迟爆炸'},
  {key:'rain',name:'鬼火雨',icon:'drop',risk:'每 7 秒脚下出现两处爆炎'},
  {key:'iron',name:'铁衣',icon:'shield',risk:'小怪生命提高 20%'},
  {key:'swarm',name:'百鬼行',icon:'skull',risk:'常规刷怪速度提高 25%'},
  {key:'ambush',name:'十面埋伏',icon:'seal',risk:'每波金圈伏兵增加 3 只'},
  {key:'fast',name:'逆风',icon:'wind',risk:'敌人移速提高 12%'},
  {key:'famine',name:'枯泉',icon:'jade',risk:'不再出现地面回血十字'},
  {key:'barrage',name:'乱星',icon:'star',risk:'咒僧额外发射两枚散射紫火'}
];
// Dedicated stream. Adjacent seeds must not always draw the same first card.
export function rollOmens(seed,count){
  const pool=omens.slice(),drawn=[];
  let state=(seed^0xb5297a4d)>>>0;
  while(drawn.length<count&&pool.length){
    state^=state<<13;state^=state>>>17;state^=state<<5;
    const i=(state>>>0)%pool.length;
    drawn.push(pool.splice(i,1)[0]);
  }
  return drawn;
}
