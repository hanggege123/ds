import {resolveLoot} from './loot-policy.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {Run,step} from '../dist/js/sim.mjs';
import {profile,bonus,wear,settle,forging,arsenal,grades,slots} from '../dist/js/progress.mjs';
import {difficulties,lootTables,quality,omens} from '../dist/js/rules.mjs';
import {AWAKEN_LEVEL,ENERGY,beginAwakening,advanceAwakening,awakenings} from '../dist/js/awakening.mjs';
import {foes} from '../dist/js/catalog.mjs';

function run(active=0,difficulty=1){
  const g=new Run(64,profile({total:500,active,difficulty}));
  g.enemies=[];g.mods.clear();return g;
}
function bank(m,arr){return settle(m,{mode:'retreat',bag:arr.map(([id,tier])=>({id,tier})),kills:0})}
test('Level 60 unlocks once, without replacing an ability. Charge requires minion kills after unlock',()=>{
  const g=run();
  g.level=AWAKEN_LEVEL-1;
  const e=g.spawn(0,0,80);g.hurt(e,999,'seal');assert.equal(g.energy,0);
  g.energy=ENERGY;assert.ok(!beginAwakening(g));g.energy=0;
  const held={...g.skills};g.xp=g.need;g.tick();
  assert.equal(g.level,60);assert.deepEqual(g.skills,held);
  assert.equal(g.events.filter(e=>e.type==='unlock').length,1);
  assert.ok(!beginAwakening(g));
  const b=g.spawn(4,0,220);g.hurt(b,1e6,'seal');assert.equal(g.energy,0);
  for(let i=0;i<ENERGY+12;i++){
    const minion=g.spawn(i%4,0,50);g.hurt(minion,1e5,'seal');g.hurt(minion,1e5,'seal');
    assert.equal(g.energy,Math.min(ENERGY,i+1));
  }
  assert.equal(g.events.filter(e=>e.type==='charged').length,1);
  assert.ok(beginAwakening(g));assert.equal(g.energy,0);assert.equal(g.casts,1);assert.ok(!beginAwakening(g));
  assert.equal(run().energy,0);
});
test('Three portraits, three attacks, 5 sword volleys, 18 lightning chains and 3 shock waves. All recharge',()=>{
  assert.equal(new Set(awakenings.map(a=>a.name)).size,3);
  for(let i=0;i<3;i++){
    const g=run(i);g.level=60;g.energy=ENERGY;
    const boss=g.spawn(4,0,150);
    g.bolts=[{x:0,y:10}];g.mode='choice';assert.equal(beginAwakening(g),false);g.mode='play';
    assert.ok(beginAwakening(g));assert.equal(g.events.at(-1).hero,i);
    for(let frame=0;frame<200;frame++){g.time=frame*step;advanceAwakening(g)}
    assert.equal(g.ultimate,null);assert.ok(boss.hp<boss.max);
    const kind=['swordRain','lightning','quake'][i];
    assert.equal(g.events.filter(e=>e.type===kind).length,[5,18,3][i]);
    if(i!==0)assert.equal(g.bolts.length,0);
    if(i===2)assert.equal(g.p.shield,5);
    for(let k=0;k<ENERGY;k++)g.hurt(g.spawn(1,0,25),999,'sword');
    resolveLoot(g);g.tick({awaken:true});assert.equal(g.casts,2);
  }
});
test('Life is 130% of prior minion life and normal spawn cadence is twice as fast, both increase by difficulty',()=>{
  let prevHP=0,prevRate=0;
  for(const [i,d] of difficulties.entries()){
    const g=run(0,i);
    for(let k=0;k<4;k++){
      const e=g.spawn(k,0,100);
      assert.equal(e.hp,Math.round(foes[k].life*1.3*d.life));
    }
    const hp=g.enemies[2].hp;
    assert.equal(g.spawn(4,0,200).hp,Math.round(foes[4].life*d.life));
    g.untilSpawn=step;g.director();
    assert.ok(Math.abs(1/g.untilSpawn-3*d.rate)<1e-8);
    assert.ok(hp>prevHP&&g.spawnFactor>prevRate);
    prevHP=hp;prevRate=g.spawnFactor;
  }
});
test('All eight affixes are negative and do not change hero bonuses, equipment rarity or attack speed',()=>{
  const base=run(),g=run();g.mods=new Set(omens.map(o=>o.key));
  for(const o of omens)assert.equal(o.gift,undefined);
  for(const k of ['power','range','reach','pull','pierce','dashTime','armor','mitigation'])assert.equal(g[k],base[k]);
  for(let i=0;i<150;i++)assert.deepEqual(g.rollGear(),base.rollGear());
});
test('All allowed colors appear at their tier, no higher drops from minions or bosses',()=>{
  assert.equal(grades.length,5);assert.deepEqual(slots,['武器','衣服','饰品']);
  for(let i=0;i<4;i++){
    const counts=grades.map(()=>0);
    for(let j=0;j<100;j++)counts[quality(i,(j+.5)/100)]++;
    assert.deepEqual(counts,lootTables[i]);assert.equal(counts.filter(Boolean).length,i+2);
    const g=run(0,i);
    for(let j=0;j<300;j++)assert.ok(g.rollGear().tier<=i+1);
    g.hurt(g.spawn(4,0,150),1e6,'sword');
    assert.ok(g.pendingGear[0].tier<=i+1&&g.pendingGear[0].tier>=1);assert.equal(g.rollGear(4).tier,i+1);
  }
});
test('V0.3 save migration keeps all nine stats, grades and slots and runs exactly once',()=>{
  const m=profile({gear:[0,1,2,0,1,2,0,1,2],worn:[2,4,6]});
  assert.deepEqual(m.gear,[2,3,4,2,3,4,2,3,4]);
  assert.equal(bonus(m).boss,16);assert.equal(bonus(m).life,14);assert.equal(bonus(m).pull,20);
  assert.deepEqual(m,profile(JSON.parse(JSON.stringify(m))));
});
test('Same-name duplicates combine across runs regardless of quality, with no downgrade or forced re-equip',()=>{
  const m=profile();
  bank(m,[[0,1],[0,0],[1,2],[3,2],[7,3]]);
  assert.deepEqual(m.worn,[0,3,7]);assert.deepEqual(forging(m,0),{level:1,count:1,need:2});
  const r=bank(m,[[0,3],[0,0]]);
  assert.deepEqual(r.levels,[0]);assert.equal(m.gear[0],3);assert.equal(bonus(m).attack,6);
  assert.deepEqual(forging(m,0),{level:2,count:1,need:3});
  assert.ok(wear(m,1));assert.deepEqual(m.worn,[1,3,7]);assert.equal(bonus(m).attack,0);
  assert.ok(wear(m,1));bank(m,[[2,3],[0,4]]);assert.deepEqual(m.worn,[-1,3,7]);
  assert.equal(m.gear[0],4);assert.equal(forging(m,0).count,2);
  bank(m,Array.from({length:70},()=>[0,0]));assert.equal(forging(m,0).level,10);
  assert.equal(forging(m,1).level,1);assert.equal(m.copies.length,arsenal.length);
  assert.deepEqual(profile(JSON.parse(JSON.stringify(m))),m);
});
