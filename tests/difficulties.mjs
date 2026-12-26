import {resolveLoot} from './loot-policy.mjs';
import {Run,dist} from '../dist/js/sim.mjs';
import {profile} from '../dist/js/progress.mjs';
const priorities=[
 ['sword','ink','pierce','spark','clock','mirror','reach'],
 ['spark','clock','burn','reach','aegis','compass','ink'],
 ['bell','jade','iron','herb','burn','reach','ink']
];
for(let difficulty=0;difficulty<=3;difficulty++)for(let active=0;active<3;active++){
  const seed=538+active*991;
  const g=new Run(seed,profile({total:200,difficulty,active}));
  let next={},slain=null;
  for(let i=0;i<18001;i++){
    if(g.mode==='choice'){
      const rank=k=>priorities[active].includes(k)?priorities[active].indexOf(k):g.skills[k]?10:11;
      const ordered=g.choices.map(rank);
      if(Math.min(...ordered)>9&&g.rerolls)g.reroll();
      g.choose(g.choices.indexOf([...g.choices].sort((a,b)=>rank(a)-rank(b))[0]));
    }
    if(g.mode!=='play')break;
    if(i%10===0){
      next={x:Math.cos(g.time*.95),y:Math.sin(g.time*.95)};
      if(g.boss&&dist(g.p,g.boss)>195){next.x=g.boss.x-g.p.x;next.y=g.boss.y-g.p.y}
      if(g.risks.some(r=>r.ttl<.32&&dist(g.p,r)<r.r+5)||i%190===0)next.dash=true;
    }
    next.awaken=true;g.tick(next);next.dash=false;if(!slain&&g.midResult==='defeated')slain=Math.floor(g.time);resolveLoot(g);g.events.length=0;
  }
  console.log(g.difficulty.name,g.hero.name,g.omens.map(o=>o.name).join('、')||'无',g.mode,Math.floor(g.time),g.p.hp,g.kills,g.level,'觉醒',g.unlockedAt===null?'-':Math.floor(g.unlockedAt),'秒',g.casts,'次','连斩',g.best.chain,'百斩',g.fevers,'最佳结阵',g.best.seal,'单次觉醒',g.best.awakening,'闪避',g.dodges,'功绩',g.feats.filter(Boolean).length,'收下',g.bag.length,'放弃',g.passed,'包裹',g.pack.length,'牛将',slain,'暴击',g.crits,'伤害',g.damageTotal);
}
