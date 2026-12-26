import test from 'node:test';
import assert from 'node:assert/strict';
import {Run,inside,step,dist} from '../dist/js/sim.mjs';
import {weapons,relics,evolved,mate,BOSS_AT,DURATION,foes} from '../dist/js/catalog.mjs';
const run=(g,n,dir={})=>{for(let i=0;i<n;i++)g.tick(dir)};
test('Triangle boundary, orientation and degenerate trail',()=>{
  const p=[{x:1,y:1},{x:10,y:1},{x:1,y:10}];
  for(const a of [p,[...p].reverse()]){
    assert.ok(inside(a,{x:4,y:3}));assert.ok(inside(a,{x:1,y:4}));
    assert.ok(!inside(a,{x:8,y:8}));assert.ok(inside(a,{x:8,y:8},4));
  }
  const q=[p[0],p[1],p[1]];
  assert.ok(!inside(q,{x:3,y:4},2));assert.ok(inside(q,{x:3,y:2},1));
});
test('Movement normalizes diagonals, third stamp closes seal; idle does not progress',()=>{
  const g=new Run(),p={x:0,y:0};run(g,60,{x:1,y:1});
  assert.ok(Math.abs(dist(p,g.p)-195)<.01);assert.equal(g.trail.length,2);
  run(g,60,{x:-1,y:1});assert.equal(g.seals,1);assert.equal(g.trail.length,0);
  const d=g.walk;g.move({});assert.equal(g.walk,d);
});
test('Ward blocks normal damage but seal kills and attracts shards',()=>{
  const g=new Run();g.enemies=[];const e=g.spawn(0,0,20);
  e.ward=true;g.hurt(e,24,'sword');assert.equal(e.hp,24);
  g.trail=[{x:0,y:0},{x:80,y:0},{x:10,y:60}];g.seal();
  assert.equal(g.sealKills,1);assert.equal(g.orbs[0].pull,true);
});
test('Dash grants invulnerability and cooldown',()=>{
  const g=new Run();g.tick({dash:true,x:1});g.damage(10);assert.equal(g.p.hp,100);
  run(g,25);const x=g.p.x;g.tick({dash:true});assert.equal(g.p.x,x);
  g.damage(10);assert.equal(g.p.hp,90);g.damage(10);assert.equal(g.p.hp,90);
});
test('Choice suspends simulation and rerolls are limited',()=>{
  const g=new Run();g.xp=5;g.tick();assert.equal(g.mode,'choice');assert.equal(g.xp,1);
  const old=g.time;run(g,90,{x:1});assert.equal(g.time,old);
  g.reroll();g.reroll();const cards=[...g.choices];g.reroll();
  assert.deepEqual(g.choices,cards);assert.equal(g.rerolls,0);
  g.choose(3);assert.equal(g.mode,'choice');g.choose(2);assert.equal(g.mode,'play');
});
test('Three slots per type and no duplicates or exceeded caps across 40 drafts',()=>{
  for(let seed=1;seed<=16;seed++){
    const g=new Run(seed);
    for(let i=0;i<40;i++){
      g.mode='choice';g.deal();assert.equal(new Set(g.choices).size,3);g.choose(i%3);
      assert.ok(weapons.filter(k=>g.skills[k]).length<=3&&relics.filter(k=>g.skills[k]).length<=3);
      for(const k of [...weapons,...relics])assert.ok((g.skills[k]||0)<=(weapons.includes(k)?4:3));
    }
  }
});
test('All skill evolutions resolve regardless of acquisition order',()=>{
  for(const w of weapons)for(const k of [w,mate(w)]){
    const g=new Run(),r=mate(w);g.skills={[w]:4,[r]:2};g.skills[k]--;
    assert.equal(evolved(g.skills,w),false);
    g.mode='choice';g.choices=[k];g.choose(0);
    assert.ok(evolved(g.skills,w));assert.equal(g.events.filter(e=>e.type==='evolve').length,1);
    run(g,10);assert.equal(g.mode,'play');
  }
});
test('End boss phase starts once, stops draft and enters fury',()=>{
  const g=new Run();g.ticks=BOSS_AT/step-1;g.xp=999;g.tick();
  assert.equal(g.boss.hp,foes[4].life);g.boss.hp/=2;run(g,120);assert.ok(g.fury);
  assert.equal(g.enemies.filter(e=>e.type===4).length,1);assert.equal(g.mode,'play');assert.ok(g.level>1);
  assert.ok(g.risks.length>=2);
});
test('Timeout, victory and early death are separate terminal states',()=>{
  const loss=new Run();loss.ticks=DURATION/step-1;loss.tick();assert.equal(loss.mode,'lost');
  const win=new Run();win.ticks=BOSS_AT/step;win.tick();win.boss.hp=0;win.tick();assert.equal(win.mode,'won');
  const early=new Run();early.p.hp=1;early.spawn(2,0,1);early.tick();assert.equal(early.mode,'lost');
  const t=early.time;early.tick();assert.equal(early.time,t);
});
test('Same seed and same controls replay identically',()=>{
  const a=new Run(93),b=new Run(93);
  for(const g of [a,b])for(let i=0;i<1600;i++){
    if(g.mode==='choice')g.choose(1);
    g.tick({x:Math.cos(i/39),y:Math.sin(i/39),dash:i%143===0});g.events.length=0;
  }
  assert.deepEqual(a,b);
});
