import {resolveLoot} from './loot-policy.mjs';
import {Run} from '../dist/js/sim.mjs';
import {profile} from '../dist/js/progress.mjs';
for(const id of [0,1,2])for(const dash of [false,true])for(const seed of [1,2,3]){
 const g=new Run(seed,profile({active:id,total:200}));
 const order=[['sword','ink','spark','clock','bell','jade'],['spark','clock','sword','ink','blade','boots'],['bell','jade','sword','ink','flame','fan']][id];
 let input={};
 for(let i=0;i<18000;i++){
   if(g.mode==='choice'){
     const rank=g.choices.map(k=>order.includes(k)?order.indexOf(k):9);
     g.choose(rank.indexOf(Math.min(...rank)));
   }
   if(g.mode!=='play')break;
   if(i%10===0)input={x:Math.cos(g.time*.95),y:Math.sin(g.time*.95),dash:dash&&i%180===0};
   g.tick(input);input.dash=false;resolveLoot(g);g.events.length=0;
 }
 console.log(g.hero.name,seed,dash?'冲刺':'走位',g.mode,~~g.time,'HP',g.p.hp,'Lv',g.level,'items',g.itemCount,'gear',g.bag.length,JSON.stringify(g.skills));
}
