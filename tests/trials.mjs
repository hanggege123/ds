import {resolveLoot} from './loot-policy.mjs';
import {Run,dist} from '../dist/js/sim.mjs';
const order=['sword','ink','spark','clock','jade','bell'];
function tryGame(seed,route){
 const g=new Run(seed);let x=0,y=0,c=0,first=0,bossLv=0;const t=process.hrtime.bigint();
 for(let i=0;i<18500;i++){
   if(g.mode==='choice'){
     first=first||~~g.time;
     const rank=k=>order.includes(k)?order.indexOf(k):k==='heal'&&g.p.hp<60?7:10;
     let n=g.choices.map(rank);
     if(Math.min(...n)>=10&&g.rerolls){g.reroll();n=g.choices.map(rank)}
     g.choose(n.indexOf(Math.min(...n)));
   }
   if(g.mode!=='play')break;
   if(g.boss&&!bossLv)bossLv=g.level;
   if(i%10===0){
     if(route==='circle'){x=Math.cos(g.time*.95); y=Math.sin(g.time*.95)}
     if(route==='square'){x=Math.round(Math.cos(c*Math.PI/2));y=Math.round(Math.sin(c*Math.PI/2));if(i%100===0)c++}
     if(route==='steer'){
       let a=g.time*.84;
       x=Math.cos(a);y=Math.sin(a);
       const o=g.gifts.find(o=>dist(o,g.p)<240&&g.p.hp<65);
       if(o){const d=dist(o,g.p)||1;x=(o.x-g.p.x)/d;y=(o.y-g.p.y)/d}
       if(g.boss&&dist(g.p,g.boss)>215){x=g.boss.x-g.p.x;y=g.boss.y-g.p.y}
     }
   }
   g.tick({x,y});resolveLoot(g);g.events.length=0;
 }
 console.log(route,seed,g.reason,~~g.time,'K',g.kills,'阵杀',g.sealKills,'HP',g.p.hp,'Lv',g.level,'首升',first,'入王',bossLv,'王血',g.boss?.hp,JSON.stringify(g.skills),'ms',Number(process.hrtime.bigint()-t)/1e6|0);
}
for(const route of ['idle','circle','square','steer'])for(const seed of [1,2,3])tryGame(seed,route);
