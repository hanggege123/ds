import {initTraversal,rise,fall,clears} from './traversal.mjs';
import {initAction,melee,strikeRoll,encounters,eliteAttack,resolveMark,isChief} from './action.mjs';
import {initPack,collectGear} from './inventory.mjs';
import {initFeedback,onSlay,onSeal,onAwakeHit,onDodge} from './feedback.mjs';
import {AWAKEN_LEVEL,ENERGY,beginAwakening,advanceAwakening} from './awakening.mjs';
import {difficulties,rollOmens,quality} from './rules.mjs';
import {profile,bonus,heroes,TRIAL,items,rareKeys,timedKeys,arsenal} from './progress.mjs';
import {DURATION,BOSS_AT,DASH,STAMP,waves,foes,catalog,techniques,types,category,weapons,relics,mate,evolved} from './catalog.mjs';
export const step = 1/60;
const tau=Math.PI*2, sq=x=>x*x;
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const near=(a,b,d)=>sq(a.x-b.x)+sq(a.y-b.y)<=d*d;
const offset=(p,a,d)=>({x:p.x+d*Math.cos(a),y:p.y+d*Math.sin(a)});
const pos=p=>({x:p.x,y:p.y});
function cross(a,b,p){return (b.x-a.x)*(p.y-a.y)-(p.x-a.x)*(b.y-a.y)}
function lineHit(a,b,p,r){
  const x=b.x-a.x,y=b.y-a.y;
  const t=Math.min(1,Math.max(0,((p.x-a.x)*x+(p.y-a.y)*y)/(x*x+y*y||1)));
  return sq(p.x-a.x-x*t)+sq(p.y-a.y-y*t)<=r*r;
}
export function inside([a,b,c],p,r=0){
  const u=cross(a,b,p),v=cross(b,c,p),w=cross(c,a,p);
  if((u>0&&v>0&&w>0)||(u<0&&v<0&&w<0))return true;
  return lineHit(a,b,p,r)||lineHit(b,c,p,r)||lineHit(c,a,p,r);
}
export class Run {
  constructor(seed=1,m=profile(),trialId=null) {
    this.trial=trialId!==null;
    initFeedback(this,m,seed);initPack(this,m);initAction(this,seed);
    this.difficulty=difficulties[m.difficulty]||difficulties[1];
    this.omens=rollOmens(seed,this.difficulty.count);
    this.mods=new Set(this.omens.map(o=>o.key));
    this.barrier=0;this.charge=0;this.releaseAt=0;
    this.nextRain=7;
    this.heroIndex=trialId??m.active;
    this.energy=0;this.casts=0;this.ultimate=null;this.unlockedAt=null;
    this.spawnFactor=this.difficulty.rate*2;
    this.hero=heroes[trialId??m.active]; this.stats=bonus(m);
    this.dropSeed=(seed^0x65c401eb)>>>0;
    this.drops=[];this.buffs={};this.rare={blood:0,heart:0,wing:0};this.itemCount=0;
    this.since={gear:0,rare:0,boost:0};this.paid=false;
    const hp=this.hero.hp+this.stats.life;
    this.seed=seed>>>0; this.mode='play'; this.ticks=0; this.time=0; this.wave=0;
    this.p={x:0,y:0,hp,max:hp,vx:1,vy:0,dir:1,moving:false,shield:0,dash:0,cool:0};
    initTraversal(this.p);this.strike=null;this.autoBasic=m.autoBasic!==false;this.attackBuffer=-1;this.vaults=0;
    this.level=1; this.xp=0; this.need=4; this.kills=0; this.seals=0; this.sealKills=0;
    this.skills={[this.hero.weapon]:1}; this.choices=[]; this.rerolls=2+this.stats.roll; this.enemies=[]; this.orbs=[];
    this.shots=[]; this.pools=[]; this.risks=[]; this.bolts=[]; this.events=[];
    this.trail=[pos(this.p)]; this.walk=0; this.id=0; this.timer={}; this.untilSpawn=.6; this.blades=[];
    this.portals=[];this.nextPortal=10;this.boss=null; this.nextGift=32; this.gifts=[]; this.fury=false; this.reason='';
    for(let i=0;i<7;i++) this.spawn(0,i*tau/7+.4,155+i*27);
  }
  random(){this.seed=(Math.imul(1664525,this.seed)+1013904223)>>>0;return this.seed/4294967296}
  get radius(){return 1+.18*(this.skills.fan||0)}
  get pierce(){return this.stats.pierce+(this.skills.pierce||0)}
  get reach(){return this.stats.reach+20*(this.skills.reach||0)}
  get range(){return Math.round(310*(1+this.reach/100))}
  get pull(){return this.stats.pull+35*(this.skills.pull||0)+45*(this.skills.compass||0)}
  get armor(){return evolved(this.skills,'iron')?6:this.skills.iron||0}
  get mitigation(){return this.stats.guard+(evolved(this.skills,'burn')?24:4*(this.skills.burn||0))}
  get barrierMax(){return evolved(this.skills,'aegis')?45:8*(this.skills.aegis||0)}
  get burnRadius(){return (64+8*(this.skills.burn||0))*this.radius*(1+this.reach/100)}
  get combatRank(){return Math.min(27,this.level<=8?this.level:8+Math.floor((this.level-8)/3))}
  get power(){return (1+.003*(this.level-1)+.2*(this.skills.ink||0)+.08*(this.skills.boost||0))*
    (1+.01*this.stats.attack+.04*this.rare.blood)*(this.active('fury')?1.30:1)*(this.active('fever')?1.20:1)}
  get chief(){return this.boss?.hp>0?this.boss:this.mid?.hp>0?this.mid:null}
  get baseDamage(){return [21,18,26][this.heroIndex]+this.combatRank*2}
  get critChance(){return Math.min(.8,([12,18,8][this.heroIndex]+this.stats.critical+9*(this.skills.keen||0))*.01)}
  get critPower(){return [1.8,1.65,2.05][this.heroIndex]+.01*this.stats.multiplier+.4*(this.skills.rend||0)}
  get moveSpeed(){return this.hero.speed*(1+.1*(this.skills.boots||0)+this.stats.speed*.01)}
  get attackSpeed(){return [1,1.12,.93][this.heroIndex]+.18*(this.skills.tempo||0)+.01*this.stats.haste}
  get castSpeed(){return 1+.25*(this.skills.mantra||0)+.01*this.stats.casting}
  get cdFactor(){return (1-.1*(this.skills.clock||0))*(1-.01*this.stats.cool)*(this.active('rush')?.75:1)}
  get dashTime(){return DASH*(1-.1*(this.skills.boots||0))*(this.hero.art===6?.8:1)*(1-.01*this.stats.dash-.04*this.rare.wing)}
  emit(type,data={}){this.events.push({type,...data})}
  spawn(type,a=this.random()*tau,d=730+this.random()*90){
    const f=foes[type],boss=type===4||type===6;
    const hp=Math.round(f.life*this.difficulty.life*(!boss&&this.mods.has('iron')?1.2:1)*(boss?1:1.3*(1+this.time*.0115)));
    const e={...offset(this.p,a,d),id:++this.id,chief:boss,type,hp,max:hp,r:f.size,dir:1,
      speed:f.speed*this.difficulty.speed*(this.mods.has('fast')?1.12:1)*(boss?1:(.92+this.random()*.16)*(1+this.time*.00285)),
      cast:boss?1.6:1+this.random()*2, flash:0, pushX:0,pushY:0, lastBlade:-1};
    this.enemies.push(e); if(type===4)this.boss=e;else if(type===6)this.mid=e;
    return e;
  }
  director(){
    encounters(this,BOSS_AT);
    if(this.mods.has('rain')&&this.time>=this.nextRain){
      this.nextRain+=7;
      const p=this.p;
      this.risks.push({...pos(p),kind:'rain',r:66,ttl:1.1,harm:15},
        {...offset(p,Math.atan2(p.vy,p.vx),143),kind:'rain',r:60,ttl:1.24,harm:15});
    }
    if(this.time>=BOSS_AT&&!this.boss){
      this.spawn(4,-Math.PI/2,305); this.emit('boss');
      this.portals=[];
    }
    // The new pack is telegraphed around the runner. Backtracking closes a seal on it.
    if(!this.boss&&this.time>=this.nextPortal) {
      this.nextPortal+=(this.time<120?14:9)/this.spawnFactor;
      const theta=this.random()*tau,n=(this.time<120?6:10)+(this.mods.has('ambush')?3:0);
      for(let j=0;j<n;j++){
        const a=theta+j*tau/n;
        this.portals.push({...offset(this.p,a,115),ttl:1.1,kind:this.time>60&&j%3===0?2:0});
      }
      this.emit('ambush');
    }
    this.portals=this.portals.filter(pt=>{
      pt.ttl-=step;if(pt.ttl>0)return true;
      const e=this.spawn(pt.kind,0,0);
      Object.assign(e,pos(pt));e.ward=true;
      return false;
    });
    if(!this.mods.has('famine')&&this.time>=this.nextGift){
      this.nextGift+=35;
      this.gifts.push(offset(this.p,this.random()*tau,150));
    }
    while(waves[this.wave+1]?.[0]<=this.time) this.wave++;
    const [,rate,weights]=waves[this.wave];
    this.untilSpawn-=step;
    if(this.untilSpawn<=0){
      this.untilSpawn+=1/(rate*this.spawnFactor*(this.mods.has('swarm')?1.25:1)*(this.time>=60?1.06:1));
      let roll=this.random()*100,kind=0;
      while(kind<3&&roll>=weights[kind])roll-=weights[kind++];
      if(this.enemies.length<380)this.spawn(kind);
    }
  }
  hurt(e,amount,source){
    if(e.hp<=0)return;
    const ward=e.ward&&source!=='seal'?.28:1;
    const sealMult=(e.chief?5:2)*(1+this.stats.seal*.01+(this.hero.art===0?.15:0));
    const crit=strikeRoll(this);
    const n=Math.round(amount*this.power*ward*(crit?this.critPower:1)*(source==='seal'?sealMult:1)*(e.chief?1+this.stats.boss*.01:1));
    const effective=Math.min(e.hp,n);
    this.damageTotal+=effective;this.topHit=Math.max(this.topHit,n);if(crit)this.crits++;
    e.hp-=n;e.flash=.085;this.emit('hit',{x:e.x,y:e.y,height:e.chief?94:38+(e.lift||0),n,source,crit,hot:this.active('fever')});
    if(source==='awaken')onAwakeHit(this,effective,e.hp<=0);
    if(e.hp>0)return;
    if(!e.chief&&this.level>=AWAKEN_LEVEL&&this.energy<ENERGY){
      this.energy++;
      if(this.energy===ENERGY)this.emit('charged');
    }
    this.kills++;onSlay(this);if(source==='seal')this.sealKills++;
    this.emit('kill',{x:e.x,y:e.y,big:e.chief});
    if(this.mods.has('cinders')&&this.kills%9===0&&e.type!==4)
      this.risks.push({...pos(e),r:61,ttl:1.05,harm:12});
    if(e.type===4)collectGear(this,this.rollGear(Math.max(1,this.difficulty.count)),'boss');
    else if(e.type===6){
      this.midResult='defeated';this.emit('midDown');
      collectGear(this,this.rollGear(Math.max(1,this.difficulty.count)),'mid');
    }else this.drop(e);
    if(!e.chief&&this.level<99)this.orbs.push({...pos(e),xp:foes[e.type].xp,pull:source==='seal'});
  }
  // An independent RNG keeps the spawn sequence stable when loot is retuned.
  lootRoll(){this.dropSeed=(Math.imul(1664525,this.dropSeed)+1013904223)>>>0;return this.dropSeed/4294967296}
  rollGear(min=0){
    const id=Math.floor(this.lootRoll()*arsenal.length),v=this.lootRoll();
    return {id,tier:quality(this.difficulty.count,v,min)};
  }
  drop(e){
    const roll=this.lootRoll(),f=e.ward||e.type>=2?1.45:1;
    const possible=rareKeys.filter(k=>this.rare[k]<3);
    let drop=null;
    // Guaranteed opening drops, then a guaranteed item after a dry spell.
    for(const k in this.since)this.since[k]++;
    if(this.kills===6)drop={kind:'boost'};
    else if(this.kills===15)drop={kind:'rare'};
    else if(this.kills===24)drop={kind:'gear'};
    else if(this.kills>24){
      if(this.since.gear>=180||roll<.005*f)drop={kind:'gear'};
      else if(possible.length&&(this.since.rare>=138||roll<.011*f))drop={kind:'rare'};
      else if(this.since.boost>=90||roll<.023*f)drop={kind:'boost'};
    }
    if(!drop)return;
    this.since[drop.kind]=0;
    if(drop.kind==='gear')Object.assign(drop,this.rollGear());
    else {
      const pool=drop.kind==='rare'?possible:timedKeys;
      drop.key=pool[Math.floor(this.lootRoll()*pool.length)];
    }
    this.drops.push({...pos(e),...drop,ttl:28,age:0});
  }
  active(key){return this.buffs[key]>this.time}
  take(d){
    if(d.kind==='gear'){
      collectGear(this,d);return;
    }
    this.itemCount++;
    let k=d.key;
    if(d.kind==='rare'){
      if(this.rare[k]>=3)k=rareKeys.find(a=>this.rare[a]<3);
      if(k){
        this.rare[k]++;
        if(k==='heart'){this.p.max+=8;this.p.hp+=8}
      }else k='fury';
    }
    const it=items[k];
    if(it.duration)this.buffs[k]=this.time+it.duration;
    this.emit('treasure',{title:it.name+' · '+it.desc+(it.duration?' '+it.duration+'秒':'')});
  }
  loot(){
    const p=this.p;
    this.drops=this.drops.filter(d=>{
      d.age+=step;d.ttl-=step;
      const l=dist(p,d);
      if(d.ttl<=0&&!d.pull)return false;
      if(l<125+this.pull||this.active('magnet'))d.pull=true;
      if(d.age<(d.kind==='gear'?.9:.36)||!d.pull)return true;
      if(l<27){this.take(d);return false}
      d.x+=(p.x-d.x)/l*460*step;d.y+=(p.y-d.y)/l*460*step;
      return true;
    });
  }
  damage(n){
    const p=this.p;
    if(p.shield>0||p.hp<=0||this.active('ward'))return;
    // Resolve a hit only once. Counter energy cannot be converted from shield points twice.
    n=Math.max(1,Math.round(n*this.difficulty.harm*(1-this.mitigation*.01))-this.armor);
    const lv=this.skills.mirror;
    if(lv){
      const ratio=evolved(this.skills,'mirror')?.55:.25+.05*lv;
      const absorbed=Math.min(18-this.charge,Math.floor(n*ratio));
      if(absorbed){
        if(!this.charge)this.releaseAt=this.time+6;
        this.charge+=absorbed;n-=absorbed;
        if(this.charge>=18)this.reflect();
      }
    }
    const blocked=Math.min(this.barrier,n);
    this.barrier-=blocked;n-=blocked;
    if(blocked)this.emit('bell',{...pos(p),r:58,color:'#84daff'});
    p.shield=.72+(evolved(this.skills,'iron')?.2:0);
    if(!n)return;
    p.hp=Math.max(0,p.hp-n);this.emit('damage',{n});
    if(this.hero.art===7&&p.hp>0){
      p.shield+=.15;
      for(const e of this.enemies){
        if(e.hp<=0||!near(e,p,138+e.r))continue;
        const d=dist(e,p)||1;
        if(!e.chief){e.pushX=(e.x-p.x)/d*650;e.pushY=(e.y-p.y)/d*650}
        this.hurt(e,34+this.combatRank*4,'counter');
      }
      this.emit('bell',{...pos(p),r:138});
    }
  }
  reflect(){
    const p=this.p,lv=this.skills.mirror,energy=this.charge;
    if(!energy)return;
    this.charge=0;this.releaseAt=0;
    const r=(173+11*lv)*this.radius;
    this.emit('bell',{...pos(p),r,color:'#e7aaff'});
    for(const e of this.enemies)if(near(e,p,r+e.r))this.hurt(e,energy*(5+2*lv),'mirror');
    if(evolved(this.skills,'mirror')){
      for(let i=0;i<8;i++)this.shoot(tau*i/8,energy*4,2,'mirror');
    }
  }
  defend(){
    const s=this.skills;
    if(this.charge&&this.time>=this.releaseAt)this.reflect();
    if(s.aegis&&this.time>=this.timer.aegis){
      const adv=evolved(s,'aegis');
      this.barrier=Math.min(this.barrierMax,this.barrier+(adv?12:6));
      this.timer.aegis=this.time+(adv?8:10);
    }
    if(s.herb&&this.time>=this.timer.herb){
      this.p.hp=Math.min(this.p.max,this.p.hp+s.herb);
      this.timer.herb=this.time+8;
    }
  }
  seal(){
    const points=this.trail,before=this.sealKills;this.seals++;
    for(const e of this.enemies)if(inside(points,e,48*this.radius+e.r))this.hurt(e,55+this.combatRank*9,'seal');
    for(const o of this.orbs)if(inside(points,o,(this.hero.art===0?150:120)*this.radius))o.pull=true;
    for(const d of this.drops)if(inside(points,d,60*this.radius))d.pull=true;
    const kills=this.sealKills-before;
    this.emit('seal',{points,kills});this.trail=[];
    onSeal(this,kills);
  }
  move({x=0,y=0,dash=false,jump=false}){
    const p=this.p, m=Math.hypot(x,y);
    p.cool=Math.max(0,p.cool-step);p.shield=Math.max(0,p.shield-step);
    if(m&&p.dash<=0){p.vx=x/m;p.vy=y/m;if(x)p.dir=Math.sign(x)}
    rise(this,jump,step);
    if(dash&&p.cool<=0){
      this.dodged=false;p.dash=.15;p.shield=Math.max(.28,p.shield);p.cool=this.dashTime;this.emit('dash',{...pos(p),z:p.z});
      if(this.hero.art===6){
        const path=[pos(p)],used=new Set();
        let t=this.boss?.hp>0&&near(this.boss,p,550)?this.boss:this.target(p,360);
        for(let i=0;t&&i<4;i++){
          used.add(t);path.push(pos(t));this.hurt(t,(32+this.combatRank*3)*(t.chief?4:1),'dash');
          t=this.target(t,198*this.radius,used);
        }
        if(path.length>1)this.emit('lightning',{path});
      }
    }
    p.moving=!!m||p.dash>0;
    const ds=p.moving?step*(p.dash>0?780:this.moveSpeed*(p.grounded?1:1.18)):0;
    if(p.grounded&&p.dash<=0)p.stride=p.moving?p.stride+ds/14:0;
    p.dash=Math.max(0,p.dash-step);
    p.x+=p.vx*ds;p.y+=p.vy*ds;
    fall(this,step);this.walk+=ds;
    if(this.walk>=STAMP){
      this.walk-=STAMP;this.trail.push(pos(p));this.emit('stamp',pos(p));
      if(this.trail.length===3)this.seal();
    }
  }
  // Spatial hash keeps local repulsion independent of distant crowds.
  chase(){
    const grid=new Map(),p=this.p;
    for(const e of this.enemies){
      if(e.hp<=0)continue;
      e.flash-=step;
      let d=dist(e,p)||.001;
      if(d>1030&&!e.chief){
        Object.assign(e,offset(p,this.random()*tau,745));d=745;
      }
      const dx=(p.x-e.x)/d,dy=(p.y-e.y)/d;
      if(Math.abs(dx)>.025)e.dir=dx>0?1:-1;
      let v=eliteAttack(this,e,d,step);
      if(e.rising>0)e.rising-=step;
      if(e.hold>0){v=0;e.hold-=step}
      // Crows climb toward the player's last height, so camping is unsafe.
      if(e.type===1)e.lift=(e.lift||0)+Math.max(-3,Math.min(3,p.z-(e.lift||0)));
      if(e.type===3){
        if(d<265)v=d<165?-35:0;
        e.cast-=step;
        if(d<390&&e.cast<=0){
          e.cast=3.4;
          const a=Math.atan2(p.y+85*p.vy*Number(p.moving)-e.y,p.x+85*p.vx*Number(p.moving)-e.x);
          this.emit('hex',{...pos(e),a});
          for(const angle of this.mods.has('barrage')?[a-.27,a,a+.27]:[a]){
            this.bolts.push({...pos(e),dx:Math.cos(angle)*147,dy:Math.sin(angle)*147,z:30,vz:(p.z-6)*147/Math.max(d,60),ttl:3.6,red:false});
          }
        }
      }
      e.x+=(dx*v+e.pushX)*step;e.y+=(dy*v+e.pushY)*step;
      e.pushX*=.86;e.pushY*=.86;
      const u=Math.floor(e.x/64),w=Math.floor(e.y/64);
      for(let i=u-1;i<=u+1;i++)for(let j=w-1;j<=w+1;j++){
        const bucket=grid.get(i+','+j);if(!bucket)continue;
        for(const z of bucket){
          const separation=(e.r+z.r)*.86;
          if(!near(z,e,separation))continue;
          const len=dist(e,z)||1, k=(separation-len)*.19/len;
          const sx=(e.x-z.x)*k,sy=(e.y-z.y)*k;
          if(!e.chief){e.x+=sx;e.y+=sy}
          if(!z.chief){z.x-=sx;z.y-=sy}
        }
      }
      const key=u+','+w;
      if(!grid.has(key))grid.set(key,[]);
      grid.get(key).push(e);
      if(!(e.hold>0)&&near(p,e,e.r+10)&&Math.abs(p.z-(e.lift||0))<(e.chief?65:41)){
        if(p.shield<=0&&!this.active('ward'))this.emit('clash',{...pos(e),a:Math.atan2(dy,dx)});
        this.damage(foes[e.type].harm);
      }
    }
    this.bolts=this.bolts.filter(b=>{
      b.ttl-=step;b.x+=b.dx*step;b.y+=b.dy*step;
      b.z=(b.z??20)+(b.vz||0)*step;
      if(near(p,b,18)&&b.z+10>=p.z&&b.z-10<=p.z+73){onDodge(this);this.damage(b.red?14:9);return false}
      return b.ttl>0;
    });
    // New blasts caused by a counter during this loop start on the next frame.
    const risks=this.risks;
    this.risks=[];
    for(const r of risks){
      if(r.owner?.hp<=0)continue;
      r.total??=r.ttl;r.ttl-=step;if(r.ttl>1e-8){this.risks.push(r);continue}
      if(resolveMark(this,r)&&!clears(this,r)){onDodge(this);this.damage(r.harm||24)}
    }
  }
  target(from,range,exclude){
    let result=null,best=range*range;
    for(const e of this.enemies){
      if(e.hp<=0||exclude?.has(e))continue;
      const s=sq(e.x-from.x)+sq(e.y-from.y);
      if(s<best){result=e;best=s}
    }
    return result;
  }
  shoot(a,power,targets,source='sword'){
    this.shots.push({...pos(this.p),a,source,power,z:this.p.z,travel:this.range*1.94,
      hit:new Set(),left:targets+this.pierce});
  }
  attack(){
    const p=this.p,s=this.skills,R=this.radius,cd=this.cdFactor;
    for(const k of weapons){
      const lv=s[k];if(!lv)continue;
      const evo=evolved(s,k);
      if(k==='iron'||k==='aegis'||k==='mirror')continue;
      if(k==='burn'){
        if(!(this.timer.burn>this.time)){
          this.timer.burn=this.time+(evo?.2:.4)*cd/this.castSpeed;
          const r=this.burnRadius;
          for(const e of this.enemies)if(near(p,e,r+e.r))this.hurt(e,6+lv*5,k);
        }
        continue;
      }
      if(k==='blade'){
        this.blades=[];this.bladeAngle+=step*this.attackSpeed/cd;
        for(let j=0;j<(evo?2:1);j++){
          for(let i=0;i<lv;i++){
            const a=this.bladeAngle*(j?-3.2:4.1)+tau*i/lv,blade=offset(p,a,(j?114:70)*R);
            this.blades.push({...blade,a});
            for(const e of this.enemies){
              if(this.time-e.lastBlade>.24*cd/this.attackSpeed&&near(e,blade,e.r+20*R)){
                e.lastBlade=this.time;this.hurt(e,14+lv*4,k);
              }
            }
          }
        }
        continue;
      }
      // Spells release immediately on first acquisition. Later repeats have
      // separate cooldown and wind-up stages. Motion never interrupts a cast.
      if(this.timer[k]>0){this.timer[k]-=step;if(this.timer[k]>0)continue}
      if(this.winds[k]>0){this.winds[k]-=step*this.castSpeed;if(this.winds[k]>0)continue}
      let t=this.target(p,k==='bell'?155*R*(evo?1.42:1):this.range);
      if(!t)continue;
      if(k==='sword'){
        this.timer[k]=(.535-.02*lv)*cd/this.attackSpeed;
        const n=evo?7:lv;
        for(let i=0;i<n;i++){
          const a=Math.atan2(t.y-p.y,t.x-p.x)+(i-(n-1)/2)*.147;
          this.shoot(a,22+lv*2,evo?12:lv>2?2:1);
        }
        this.emit('sword');
      } else if(k==='spark'){
        this.timer[k]=1.08*cd;this.winds[k]=.64;const path=[pos(p)],used=new Set();
        for(let i=0;i<(evo?10:lv+2)+this.pierce&&t;i++){
          used.add(t);path.push(pos(t));this.hurt(t,(22+lv*11)*(evo?2:1),k);
          t=this.target(t,178*R*(1+this.reach/100),used);
        }
        this.emit('lightning',{path});
      } else if(k==='flame'){
        this.timer[k]=1.5*cd;this.winds[k]=.85;
        for(let i=0;i<(evo?2:1);i++){
          this.pools.push({...pos(t),r:(66+lv*13)*R,ttl:evo?3:1.95,next:0,power:7+lv*4});
          t=this.target(p,this.range,new Set([t]))||t;
        }
        this.emit('fire');
      } else if(k==='bell'){
        this.timer[k]=(2.13-.22*lv)*cd;this.winds[k]=.72;const r=155*R*(evo?1.42:1);
        for(const e of this.enemies)if(near(e,p,r+e.r)){
          const d=dist(e,p)||1;
          if(!e.chief){e.pushX=(e.x-p.x)/d*510;e.pushY=(e.y-p.y)/d*510}
          this.hurt(e,(16+16*lv)*(evo?2:1),k);
        }
        this.emit('bell',{...pos(p),r});
      }
    }
    this.shots=this.shots.filter(b=>{
      const d=Math.min(b.travel,715*step);b.z=Math.max(0,(b.z||0)-step*570);b.travel-=d;b.x+=Math.cos(b.a)*d;b.y+=Math.sin(b.a)*d;
      for(const e of this.enemies){
        if(e.hp>0&&!b.hit.has(e.id)&&near(e,b,e.r+9)){
          this.hurt(e,b.power,b.source);b.hit.add(e.id);
          if(--b.left<=0)return false;
        }
      }
      return b.travel>0;
    });
    this.pools=this.pools.filter(f=>{
      f.ttl-=step;f.next-=step;
      if(f.next<=0){
        f.next=.27;
        for(const e of this.enemies)if(near(e,f,f.r+e.r))this.hurt(e,f.power,'flame');
      }
      return f.ttl>0;
    });
  }
  collect(){
    const p=this.p,range=130+this.pull;
    this.orbs=this.orbs.filter(o=>{
      const d=dist(o,p);
      if(d>1050)return false;
      if(d<range||this.active('magnet'))o.pull=true;
      if(!o.pull)return true;
      if(d<20){this.xp+=o.xp;this.emit('xp');return false}
      o.x+=(p.x-o.x)/d*565*step;o.y+=(p.y-o.y)/d*565*step;
      return true;
    });
    this.gifts=this.gifts.filter(g=>{
      if(near(g,p,40)&&p.hp<p.max){
        p.hp=Math.min(p.max,p.hp+25);this.emit('heal');return false;
      }
      return near(g,p,780);
    });
  }
  deal(){
    const s=this.skills, pool=[];
    for(const list of [weapons,relics]){
      const filled=list.filter(k=>s[k]).length>=3;
      for(const k of list){
        if((!filled||s[k])&&(s[k]||0)<(list===weapons?4:3))pool.push(k);
      }
    }
    this.choices=[];
    const draw=options=>{
      if(!options.length)return;
      const k=options[Math.floor(this.random()*options.length)];
      this.choices.push(k);pool.splice(pool.indexOf(k),1);
    };
    // Teach the three roles on the opening draft, then offer a ranged attribute.
    if(this.level===2&&Object.keys(s).length===1){
      for(const type of types)draw(pool.filter(k=>category(k)===type));
    }else{
      if(this.level===3)draw(pool.filter(k=>k==='pierce'||k==='reach'));
      draw(pool.filter(k=>s[k]));
      if(this.choices.length<2)draw(pool.filter(k=>!s[k]&&s[mate(k)]));
    }
    if(this.level>=4&&this.choices.length<3){
      const available=techniques.filter(k=>(s[k]||0)<4);
      pool.push(...available);
      if(available.length&&(this.level===4||this.level===7||this.level%6===5))draw(available);
    }
    for(const k of ['boost','heal','pull'])if(pool.length+this.choices.length<3)pool.push(k);
    while(this.choices.length<3)this.choices.push(pool.splice(Math.floor(this.random()*pool.length),1)[0]);
    const i=Math.floor(this.random()*3);[this.choices[0],this.choices[i]]=[this.choices[i],this.choices[0]];
  }
  reroll(){
    if(this.mode!=='choice'||!this.rerolls)return;
    const old=[...this.choices].sort().join();
    for(let i=0;i<10;i++){this.deal();if([...this.choices].sort().join()!==old)break}
    this.rerolls--;
  }
  choose(index){
    if(this.mode!=='choice'||!this.choices[index])return;
    const k=this.choices[index],s=this.skills,w=weapons.includes(k)?k:mate(k);
    const old=w&&evolved(s,w),max=this.barrierMax;
    if(k!=='heal')s[k]=(s[k]||0)+1;
    if(this.barrierMax>max){
      this.barrier+=this.barrierMax-max;
      this.timer.aegis=Math.min(this.timer.aegis??Infinity,this.time+(evolved(s,'aegis')?8:10));
    }
    if(k==='herb')this.timer.herb??=this.time+8;
    if(k==='jade')this.p.max+=25;
    if(k==='heal'||k==='jade')this.p.hp=Math.min(this.p.max,this.p.hp+35);
    if(!old&&w&&evolved(s,w))this.emit('evolve',{title:catalog[w].evo});
    this.choices=[];this.mode='play';
  }
  tick(input={}){
    if(this.mode!=='play'||this.pendingGear.length)return;
    this.time=++this.ticks*step;
    if(this.chain&&this.time>=this.chainEnd)this.chain=0;
    this.director();this.move(input);this.defend();
    if(input.awaken)beginAwakening(this);
    advanceAwakening(this);melee(this,input.attack);this.attack();this.chase();
    this.enemies=this.enemies.filter(e=>e.hp>0);
    if(this.p.hp<=0){this.mode='lost';this.reason='灵脉耗尽'}
    else if(this.boss&&this.boss.hp<=0){this.mode='won';this.reason='魇王已封印'}
    else if(this.trial&&this.time>=TRIAL){this.mode='demo';this.reason='试用结束'}
    else if(this.time>=DURATION){this.mode='lost';this.reason='破晓前未能封印魇王'}
    else {
      this.loot();this.collect();
      if(this.xp>=this.need&&this.level<99){
        this.xp-=this.need;this.level++;this.need=4+Math.floor((this.level-1)*.74+Math.max(0,this.level-60)*1.8);
        const draft=this.level<=8||(this.level<60&&(this.level-8)%3===0);
        this.p.hp=Math.min(this.p.max,this.p.hp+(draft?4+this.stats.heal:Number(this.level%2===0)));
        if(this.level===AWAKEN_LEVEL){
          this.unlockedAt=this.time;
          this.emit('unlock');
        }else if(draft&&!this.boss){
          this.mode='choice';this.deal();this.emit('level');
        }
      }
    }
  }
}
