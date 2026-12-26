import test from 'node:test';
import assert from 'node:assert/strict';
import {Run,step} from '../dist/js/sim.mjs';
import {profile,gearLine} from '../dist/js/progress.mjs';
import {types,category,weapons} from '../dist/js/catalog.mjs';
import {omens,rollOmens,difficulties} from '../dist/js/rules.mjs';
import {lobbyContent} from '../dist/js/lobby.mjs';

function field(mod=''){
  const g=new Run(122,profile());g.mods=new Set(mod?[mod]:[]);g.enemies=[];
  g.skills={};return g;
}
function choose(g,k){g.choices=[k];g.mode='choice';g.choose(0)}
test('Four tiers persist and draw exactly 0/1/2/3 distinct rules without perturbing the loot stream',()=>{
  assert.equal(profile({difficulty:98}).difficulty,1);
  const first=[];
  for(const [i,d] of difficulties.entries()){
    const m=profile({difficulty:i});
    const g=new Run(590,profile(JSON.parse(JSON.stringify(m))));
    assert.equal(g.difficulty,d);assert.equal(g.mods.size,i);
    assert.deepEqual(g.omens,rollOmens(590,i));first.push(g.rollGear().id);
    const sets=new Set();
    for(let seed=1;seed<=4096;seed++){
      const keys=rollOmens(seed,d.count).map(o=>o.key);
      assert.equal(new Set(keys).size,i);sets.add(keys.sort().join());
    }
    assert.equal(sets.size,[1,8,28,56][i]);
  }
  for(const d of first)assert.deepEqual(d,first[0]);
});
test('First choice shows all three skill classes, next offers a range or pierce upgrade',()=>{
  assert.deepEqual(types.map(t=>weapons.filter(k=>category(k)===t).length),[4,3,2]);
  for(let i=0;i<30;i++){
    const g=new Run(i,profile({total:200,active:i%3}));g.xp=10;g.tick();
    assert.deepEqual(new Set(g.choices.map(category)),new Set(types));
    g.choose(1);g.tick();assert.ok(g.choices.some(k=>['reach','pierce'].includes(k)));
  }
});
test('Increasing range affects acquisition and flight, pierce adds distinct victims only',()=>{
  for(const pierce of [0,1,2]){
    const g=field();g.skills={sword:1,pierce};
    const es=[350,495,670].map(d=>g.spawn(2,0,d));
    g.attack();assert.equal(g.shots.length,0);
    choose(g,'reach');assert.equal(g.range,372);
    g.attack();assert.equal(g.shots.length,1);g.timer.sword=20;
    for(let i=0;i<69;i++)g.attack();
    assert.equal(g.shots.length,0);
    assert.deepEqual(es.map(e=>e.max-e.hp),[24,pierce?24:0,pierce===2?24:0]);
  }
});
test('Pierce and range from worn equipment stack with relics without omen bonuses',()=>{
  const g=new Run(5,profile({gear:[0,-1,-1,-1,-1,-1,2],worn:[0,6]}));
  g.mods=new Set(['ambush','iron']);g.skills={pierce:2,reach:2};
  assert.equal(g.pierce,3);assert.equal(g.reach,55);
  assert.match(gearLine(0,0),/贯穿/);assert.match(gearLine(6,2),/射程/);
  g.enemies=[];g.skills.spark=1;
  for(let i=0;i<8;i++)g.spawn(2,0,400+i*240);
  g.attack();assert.equal(g.enemies.filter(e=>e.hp<e.max).length,6);
});
test('Fire armor pulses at intervals and reduces damage even between pulses',()=>{
  const g=field();choose(g,'burn');const e=g.spawn(2,0,83);
  g.attack();assert.equal(e.max-e.hp,11);
  g.time=.39;g.attack();assert.equal(e.max-e.hp,11);
  g.time=.41;g.attack();assert.equal(e.max-e.hp,22);
  g.damage(25);assert.equal(g.p.hp,76);
});
test('Mirror releases the accumulated damage once, six seconds after the initial hit',()=>{
  const g=field();choose(g,'mirror');const e=g.spawn(2,0,50);
  g.damage(10);assert.equal(g.charge,3);assert.equal(g.p.hp,93);
  g.damage(10);assert.equal(g.charge,3);
  g.p.shield=0;g.time=2;g.damage(10);g.time=5.99;g.defend();
  assert.equal(g.charge,6);assert.equal(e.hp,e.max);
  g.time=6;g.defend();g.defend();assert.equal(g.charge,0);assert.equal(e.max-e.hp,42);
  assert.equal(g.events.filter(e=>e.source==='mirror').length,1);
});
test('Full evolved mirror fires one ring and eight penetrating shards immediately',()=>{
  const g=field();g.skills={mirror:4,pierce:2};const e=g.spawn(2,0,110);
  g.damage(40);assert.equal(g.charge,0);assert.equal(g.p.hp,78);
  assert.ok(e.hp<0);assert.equal(g.shots.length,8);assert.ok(g.shots.every(b=>b.left===4));
});
test('Pure defense hits no enemies, absorbs overflow correctly and recharges at the cap',()=>{
  const g=field();choose(g,'iron');choose(g,'aegis');const e=g.spawn(2,0,10);
  g.damage(8);assert.equal(g.barrier,1);assert.equal(g.p.hp,100);
  g.p.shield=0;g.damage(7);assert.equal(g.barrier,0);assert.equal(g.p.hp,95);g.attack();
  assert.equal(e.hp,e.max);g.time=10;g.defend();assert.equal(g.barrier,6);
  g.time=20;g.defend();assert.equal(g.barrier,8);
  for(const k of ['aegis','aegis','aegis','compass','compass'])choose(g,k);
  assert.equal(g.barrierMax,45);assert.equal(g.barrier,45);
});
test('Invulnerability, percentage reduction, flat armor, absorption and barrier apply in order',()=>{
  const g=field();g.skills={burn:2,iron:3,mirror:3};choose(g,'aegis');
  g.p.shield=.1;g.damage(25);assert.equal(g.charge,0);assert.equal(g.barrier,8);
  g.p.shield=0;g.damage(25); // 25 -> 23 -> 20 -> 12 -> 4
  assert.equal(g.charge,8);assert.equal(g.barrier,0);assert.equal(g.p.hp,96);
});
test('Rain and cinders warn before damage. Famine removes health pickups without compensation',()=>{
  const g=field('rain');g.nextBurrow=Infinity;g.time=7;g.director();assert.equal(g.risks.length,2);assert.equal(g.p.hp,100);
  for(let i=0;i<70;i++)g.chase();
  assert.equal(g.p.hp,85);assert.equal(g.dashTime,field().dashTime);
  const c=field('cinders');for(let i=0;i<9;i++)c.hurt(c.spawn(0,0,100),200,'sword');
  assert.equal(c.risks.length,1);c.orbs.push({x:180,y:0,xp:1});c.collect();assert.ok(!c.orbs.at(-1).pull);
  const f=field('famine');f.time=33;f.director();assert.equal(f.gifts.length,0);
  f.p.hp=95;f.trail=[f.p,f.p,f.p];f.seal();assert.equal(f.p.hp,95);
});
test('Barrage, fast enemies, iron hide, ambush and swarm change live simulation',()=>{
  const g=field('barrage'),base=field();g.spawn(3,0,200).cast=0;g.chase();
  assert.equal(g.bolts.length,3);g.time=25;g.director();assert.equal(g.bolts.length,3);
  const fast=field('fast');assert.ok(fast.spawn(2,0,50).speed>base.spawn(2,0,50).speed);
  fast.skills.sword=base.skills.sword=1;fast.attack();base.attack();assert.equal(fast.timer.sword,base.timer.sword);
  assert.ok(field('iron').spawn(2,0,90).hp>base.enemies[0].hp);
  const trap=field('ambush');trap.time=10;trap.director();assert.equal(trap.portals.length,9);
  const swarm=field('swarm');swarm.lootRoll=()=>.14;assert.equal(swarm.rollGear().tier,0);
  swarm.untilSpawn=0;swarm.director();assert.ok(swarm.untilSpawn<1/3);
  assert.equal(omens.length,8);
});
test('Roster and vault render active difficulty and all nine distinct equipment sprites',()=>{
  const m=profile({difficulty:3});
  assert.match(lobbyContent(m,0,0),/data-diff="3" aria-pressed="true"/);
  const html=lobbyContent(m,2,0);
  for(let i=0;i<9;i++)assert.ok(html.includes('gear-art gear'+i));
});
