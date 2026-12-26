import test from 'node:test';
import assert from 'node:assert/strict';
import {Run,step} from '../dist/js/sim.mjs';
import {Camera,placeLabel} from '../dist/js/camera.mjs';
import {MID_AT,encounters,contains,outline,resolveMark,eliteAttack,melee} from '../dist/js/action.mjs';
import {BOSS_AT,techniques} from '../dist/js/catalog.mjs';
import {profile} from '../dist/js/progress.mjs';
import {decideGear,manageGear} from '../dist/js/inventory.mjs';
import {beginAwakening,advanceAwakening} from '../dist/js/awakening.mjs';
const field=(seed=4,m=profile())=>{const g=new Run(seed,m);g.mods.clear();g.enemies=[];return g};
test('Perspective projection and the inverse floor scan agree under camera shake and zoom',()=>{
  for(const [w,h] of [[1080,740],[575,1250],[1440,650]])for(const zoom of [.9,1,1.06]){
    const cam=new Camera(w,h,150,-380,zoom,2,-4);
    for(const y of [-1020,-520,-380,-165,40]){
      const q=cam.project({x:-10,y});
      const v=cam.inverse(q.y);
      assert.ok(Math.abs(v.world-y)<1e-8&&Math.abs(v.k-q.k)<1e-8);
    }
    assert.ok(cam.project({x:0,y:30}).k>cam.project({x:0,y:-610}).k);
  }
});
test('Exact circle, forward lane and sector test the same foot point as their rendered outlines',()=>{
  const s={x:100,y:100,a:Math.PI/2,r:100};
  assert.equal(contains(s,{x:200,y:100}),true);assert.equal(contains(s,{x:201,y:100}),false);
  const lane={...s,shape:'lane',width:60,length:180};
  assert.ok(contains(lane,{x:72,y:250}));assert.ok(!contains(lane,{x:69,y:250}));
  assert.ok(!contains(lane,{x:100,y:99}));assert.ok(!contains(lane,{x:100,y:281}));
  const fan={...s,shape:'fan',arc:Math.PI/2};
  assert.ok(contains(fan,{x:115,y:168}));assert.ok(!contains(fan,{x:145,y:120}));
  for(const r of [s,lane,fan])for(const pt of outline(r,.8)){
    const p={x:s.x+(pt.x-s.x)*.999,y:s.y+(pt.y-s.y)*.999};
    assert.ok(contains(r,{x:p.x,y:p.y+.00001}));
  }
});
test('A burrower cannot hurt the hero before the warning ends and emerges at the locked location',()=>{
  const g=field();g.time=g.nextBurrow;encounters(g,BOSS_AT);const v=g.risks[0];
  assert.equal(v.kind,'burrow');assert.equal(g.enemies.length,0);
  while(v.ttl>step)g.chase();assert.equal(g.p.hp,100);assert.equal(g.enemies.length,0);
  g.chase();assert.equal(g.p.hp,86);assert.equal(g.enemies[0].type,5);
  assert.equal(g.enemies[0].x,v.x);assert.ok(g.enemies[0].rising>0);
  g.p.shield=0;g.p.x=v.x;g.chase();assert.equal(g.p.hp,86);
});
test('Stepping out prevents damage. Dashing through the hit frame refunds cooldown',()=>{
  const a=field();a.time=a.nextBurrow;encounters(a,BOSS_AT);a.p.x=275;
  for(let i=0;i<70;i++)a.chase();assert.equal(a.p.hp,100);
  const b=field();b.risks=[{x:0,y:0,shape:'lane',width:80,length:210,a:0,ttl:step,harm:28}];
  b.tick({dash:true,x:1});assert.equal(b.p.hp,100);assert.equal(b.dodges,1);
});
test('Mid-boss fight is distinct from the final victory and awards one gear without charging awakening',()=>{
  const g=field();g.time=MID_AT;g.level=60;encounters(g,BOSS_AT);encounters(g,BOSS_AT);
  assert.equal(g.enemies.length,1);assert.equal(g.chief.type,6);assert.equal(g.boss,null);
  const m=g.mid;m.cast=0;eliteAttack(g,m,300,step);const v=g.risks.find(r=>r.kind==='rush');
  assert.ok(v);const old=m.x;resolveMark(g,v);assert.notEqual(old,m.x);
  g.hurt(m,1e6,'sword');g.hurt(m,1e6,'sword');assert.equal(g.midResult,'defeated');
  assert.equal(g.energy,0);assert.equal(g.pendingGear.length,1);assert.equal(g.pendingGear[0].origin,'mid');
  decideGear(g,'pass');g.ticks=BOSS_AT/step-1;g.tick();
  assert.equal(g.chief.type,4);assert.equal(g.mode,'play');assert.equal(g.midResult,'defeated');
});
test('Surviving general retreats before the final boss and dead casters lose their arcs',()=>{
  const g=field();g.time=MID_AT;encounters(g,BOSS_AT);const e=g.mid;e.round=1;e.cast=0;
  eliteAttack(g,e,100,step);assert.ok(g.risks.some(r=>r.shape==='fan'));
  g.ticks=BOSS_AT/step-1;g.tick();assert.equal(g.midResult,'escaped');assert.equal(g.chief.type,4);
  assert.ok(!g.risks.some(r=>r.owner===e));assert.equal(g.pendingGear.length,0);
  const z=field(),lion=z.spawn(2,0,99);lion.cast=0;z.chase();assert.equal(z.risks.length,1);
  lion.hp=0;z.chase();assert.equal(z.risks.length,0);
});
test('Final boss cycles through targeting, three lanes and sweep and accelerates at half life',()=>{
  const g=field(),b=g.spawn(4,0,220);
  const attacks=[];
  for(let i=0;i<4;i++){
    g.risks=[];b.cast=0;if(i===3)b.hp=b.max*.5;
    eliteAttack(g,b,220,step);attacks.push(g.risks.map(x=>x.kind));
  }
  assert.deepEqual(attacks,[['meteor'],['rift','rift','rift'],['reap'],['meteor','meteor']]);
  assert.ok(g.fury&&b.cast<3);
});
test('Critical multiplier is applied once and the damage report excludes overkill',()=>{
  const g=field(),base=field();g.critSeed=1972;
  g.skills={keen:4,rend:2};const enemy=g.spawn(0,0,20);
  g.hurt(enemy,50,'sword');assert.equal(g.crits,1);assert.equal(g.topHit,130);
  assert.equal(g.damageTotal,enemy.max);base.hurt(base.spawn(0,0,20),50,'sword');assert.deepEqual(g.rollGear(),base.rollGear());
  assert.ok(g.critChance>base.critChance&&g.critPower>base.critPower);
});
test('The third melee strike cleaves enemies, pushes minions but leaves bosses anchored',()=>{
  const g=field(),b=g.spawn(4,0,95),e=g.spawn(2,.3,105);e.hp=2000;
  for(let i=0;i<3;i++){g.time=i;melee(g);g.time+=.16;melee(g)}
  assert.equal(g.swings,3);assert.ok(e.pushX>0);assert.equal(b.pushX,0);
  assert.deepEqual(g.events.filter(a=>a.type==='cleave').map(e=>e.heavy),[false,false,true]);
});
test('Attack speed, spell wind-up, movement and cooldown are independently tunable',()=>{
  function times(s){
    const g=field();g.skills={sword:1,spark:1,...s};g.spawn(4,0,200);
    g.attack();const sword=g.timer.sword,rest=g.timer.spark;
    for(let i=0;i<180;i++){g.time+=step;g.attack();if(g.events.filter(e=>e.type==='lightning').length>1)break}
    return {sword,rest,spell:g.time,run:g.moveSpeed};
  }
  const a=times({}),b=times({tempo:2}),c=times({mantra:2}),d=times({clock:2}),e=times({boots:2});
  assert.ok(b.sword<a.sword&&b.spell===a.spell);assert.ok(c.sword===a.sword&&c.spell<a.spell&&c.rest===a.rest);
  assert.ok(d.rest<a.rest&&d.spell<a.spell&&e.run>a.run);
  const g=field();g.skills.mantra=4;g.level=60;g.energy=200;beginAwakening(g);advanceAwakening(g);
  assert.equal(g.ultimate.next,.24);
});
test('Heart arts can be drafted outside existing slots, and changing armor updates live bonuses',()=>{
  const g=field();g.level=4;g.deal();assert.ok(g.choices.some(k=>techniques.includes(k)));
  const old=g.attackSpeed;
  g.take({kind:'gear',id:5,tier:2});decideGear(g,'equip');assert.ok(g.attackSpeed>old);
  manageGear(g,'store',5);assert.equal(g.attackSpeed,old);
});
test('Critical damage labels separate, keep a stable offset and leave the mobile foot point clear',()=>{
  const cam=new Camera(618,1260,0,0),q=cam.project({x:36,y:-73},79);
  const boxes=[],hits=Array.from({length:6},()=>({crit:true,n:170,jitter:0}));
  for(const e of hits)placeLabel(cam,boxes,e,q,0);
  assert.ok(boxes.length>=4);
  for(const a of boxes)for(const b of boxes)if(a!==b)assert.ok(Math.abs(a.x-b.x)>=a.w-.001||Math.abs(a.y-b.y)>=a.h-.001);
  const second=placeLabel(cam,[],hits[1],q,.25);
  assert.equal(second.x,boxes[1].x);assert.ok(second.y<boxes[1].y);
  const feet=placeLabel(cam,[],{crit:true,n:20,jitter:0},cam.project({x:0,y:0}),0);
  assert.ok(Math.abs(feet.x-cam.cx)>=feet.w/2+22||feet.y<=cam.cy-74);
});
