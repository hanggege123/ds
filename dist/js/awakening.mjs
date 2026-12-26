// The rank-60 technique is separate from the three normal skill slots.
export const AWAKEN_LEVEL=60,ENERGY=200;
export const awakenings=[
  {name:'天门剑雨',color:'#ffdb89',line:'剑落九霄，万鬼伏诛',detail:'降下五轮剑雨，横扫身边大范围敌人，对魇王追加伤害。',pulses:5,interval:.48},
  {name:'雷凰掠影',color:'#7affed',line:'雷动千里，凤鸣长夜',detail:'清除敌方飞弹，连续引下十八道连锁神雷，优先锁定魇王。',pulses:18,interval:.16},
  {name:'狮王撼岳',color:'#ffad70',line:'一拳破阵，三震撼山',detail:'获得五秒无敌，连续打出三重扩散震波，击退敌群并震碎飞弹。',pulses:3,interval:.65}
];
export function beginAwakening(g){
  if(g.mode!=='play'||g.level<AWAKEN_LEVEL||g.energy<ENERGY||g.ultimate||g.p.hp<=0)return false;
  g.energy=0;g.casts++;
  g.ultimate={pulse:0,next:g.time,kills:0,damage:0};
  g.p.shield=Math.max(g.p.shield,g.heroIndex===2?5:1.6);
  if(g.heroIndex===1)g.bolts.length=0;
  g.emit('awaken',{hero:g.heroIndex});
  return true;
}
export function advanceAwakening(g){
  const u=g.ultimate;
  if(!u||g.time<u.next)return;
  const p=g.p,hero=g.heroIndex,spell=awakenings[hero];
  u.next+=spell.interval/g.castSpeed;u.pulse++;
  if(hero===1){
    const chain=[{x:p.x,y:p.y}],used=new Set();
    let e=g.boss?.hp>0?g.boss:g.target(p,720);
    while(e&&used.size<4){
      used.add(e);chain.push({x:e.x,y:e.y});
      g.hurt(e,e.chief?205:184,'awaken');
      e=g.target(e,320,used);
    }
    if(used.size)g.emit('lightning',{path:chain});
  }else{
    const r=hero===0?560:160+150*u.pulse;
    g.emit('bell',{x:p.x,y:p.y,r,color:spell.color});
    if(hero===2)g.bolts=g.bolts.filter(b=>Math.hypot(b.x-p.x,b.y-p.y)>r);
    const rain=[];
    for(const e of g.enemies){
      if(e.hp<=0)continue;
      const d=Math.hypot(e.x-p.x,e.y-p.y)||1;
      if(d>r+e.r)continue;
      if(hero===0){
        if(rain.length<24||e.type===4)rain.push({x:e.x,y:e.y});
        g.hurt(e,e.chief?570:156,'awaken');
      }else{
        if(!e.chief){e.pushX=850*(e.x-p.x)/d;e.pushY=850*(e.y-p.y)/d}
        g.hurt(e,e.chief?890:300,'awaken');
      }
    }
    if(hero===0)g.emit('swordRain',{rain});
    else g.emit('quake',{x:p.x,y:p.y,r});
  }
  if(u.pulse===spell.pulses){
    if(u.damage)g.emit('castResult',{kills:u.kills,damage:u.damage,hero});
    g.ultimate=null;
  }
}
