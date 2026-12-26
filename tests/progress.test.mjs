import test from 'node:test';
import assert from 'node:assert/strict';
import {Run,step} from '../dist/js/sim.mjs';
import {profile,unlocked,learn,points,bonus,wear,settle,heroes,items,TRIAL} from '../dist/js/progress.mjs';
function fight(i=0){return new Run(95,profile({active:i,total:250}))}
function result(mode,kills,bag=[]){return {mode,kills,bag,trial:false}}
test('Migration credits previous best, preserves sound and wins, blocks locked choices',()=>{
  const m=profile({record:68,sound:false,active:2});
  assert.equal(m.total,68);assert.equal(m.sound,false);assert.equal(m.active,0);
  assert.ok(unlocked(m,1));assert.ok(!unlocked(m,2));assert.ok(unlocked(profile({wins:1}),2));
  assert.deepEqual(profile(JSON.parse(JSON.stringify(m))),m);
});
test('Unlock progress accumulates, retreat and loss settle once, trials pay nothing',()=>{
  const m=profile();const r=result('lost',49);assert.equal(settle(m,r).unlocks.length,0);assert.equal(settle(m,r),null);
  assert.equal(settle(m,{...result('lost',500),trial:true}),null);assert.equal(m.total,49);
  assert.deepEqual(settle(m,result('retreat',1)).unlocks,[heroes[1].name]);
  assert.deepEqual(settle(m,result('lost',150)).unlocks,[heroes[2].name]);assert.equal(points(m),2);
  assert.equal(settle(m,result('won',1)).points,2);
});
test('Talent costs, preconditions, full refund, and maximum budget',()=>{
  const m=profile();assert.equal(points(m),1);assert.equal(learn(m,1,1),false);
  assert.ok(learn(m,1,0));assert.equal(new Run(10,m).p.hp,110);assert.ok(!learn(m,0,0));
  m.ranks.fill(0);assert.equal(points(m),1);
  m.total=6000;assert.equal(points(m),18);
  for(let i=0;i<3;i++)for(let j=0;j<3;j++)assert.ok(learn(m,i,j));
  assert.equal(points(m),0);assert.equal(new Run(1,m).rerolls,3);assert.equal(bonus(m).pull,25);
});
test('Gear keeps best grade, swaps exclusively, persists, and applies next run',()=>{
  const m=profile(),before=new Run(7,m);
  const rewards=settle(m,result('lost',27,[{id:0,tier:0},{id:1,tier:1},{id:0,tier:2},{id:0,tier:1},{id:4,tier:2},{id:6,tier:1}]));
  assert.equal(rewards.improved.length,4);assert.equal(m.gear[0],2);
  assert.deepEqual(m.worn,[0,4,6]);assert.equal(before.p.max,100);
  const g=new Run(11,profile(JSON.parse(JSON.stringify(m))));
  assert.equal(g.p.max,108);assert.equal(g.stats.pull,15);assert.equal(g.power,1.04);
  assert.ok(wear(m,1));assert.equal(bonus(m).attack,0);assert.equal(bonus(m).seal,6);
  assert.ok(wear(m,1));assert.equal(m.worn[0],-1);assert.ok(!wear(m,2));
});
test('Each character has distinct gear-independent stats, starting art and passive',()=>{
  const a=fight(0),b=fight(1),c=fight(2);
  assert.deepEqual([a,b,c].map(g=>g.p.max),[100,90,135]);
  assert.deepEqual([a,b,c].map(g=>Object.keys(g.skills)[0]),['sword','spark','bell']);
  assert.equal(b.dashTime,a.dashTime*.8);
  for(const g of [a,b]){g.enemies=[];g.hurt(g.spawn(2,0,0),10,'seal')}
  assert.equal(a.enemies[0].hp,b.enemies[0].hp-3);
  const boss=b.spawn(4,0,440);b.move({dash:true});assert.equal(boss.max-boss.hp,140);
  const e=c.spawn(2,0,60);c.damage(10);assert.ok(e.hp<e.max&&e.pushX>0);assert.equal(c.p.shield,.87);
});
test('First 24 kills yield a random buff, rare treasure and gear, all collectible',()=>{
  const g=fight();for(let i=0;i<24;i++)g.hurt(g.spawn(0,0,15),100,'sword');
  assert.deepEqual(g.drops.map(d=>d.kind),['boost','rare','gear']);
  for(let i=0;i<26;i++)g.loot();
  assert.equal(g.drops[0].kind,"gear");assert.equal(g.bag.length,0);
  for(let i=0;i<30;i++)g.loot();
  assert.equal(g.itemCount,2);assert.equal(g.pendingGear.length,1);assert.equal(g.bag.length,0);assert.equal(g.drops.length,0);
  assert.equal(Object.values(g.rare).reduce((a,b)=>a+b),1);
});
test('Timed buffs expire, rare boosts stack only for the current run',()=>{
  const g=fight();g.take({kind:'boost',key:'ward'});g.damage(25);assert.equal(g.p.hp,100);
  g.time=items.ward.duration;g.damage(25);assert.equal(g.p.hp,75);
  g.take({kind:'rare',key:'heart'});assert.equal(g.p.max,108);assert.equal(g.p.hp,83);
  g.take({kind:'boost',key:'magnet'});g.orbs.push({x:700,y:0,xp:1});g.collect();assert.ok(g.orbs[0].pull);
  for(let i=0;i<10;i++)g.take({kind:'rare',key:'blood'});
  assert.deepEqual(Object.values(g.rare),[3,3,3]);assert.deepEqual(Object.values(fight().rare),[0,0,0]);
});
test('Guaranteed rare boss loot and independent loot randomness',()=>{
  const a=fight(),b=fight();const gear=new Set();
  for(let i=0;i<200;i++)gear.add(a.rollGear().id);
  assert.equal(gear.size,9);assert.equal(a.random(),b.random());
  a.hurt(a.spawn(4,0,230),1e6,'sword');assert.equal(a.pendingGear.length,1);assert.ok(a.pendingGear[0].tier>=1);
});
test('Trial ends after 45 simulation seconds, no permanent gear or kills',()=>{
  const m=profile(),g=new Run(6,m,2);
  g.ticks=TRIAL/step-1;g.bag.push({id:2,tier:1});g.tick();
  assert.equal(g.mode,'demo');assert.equal(settle(m,g),null);assert.deepEqual(m,profile());
});
