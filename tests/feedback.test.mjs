import {decideGear} from '../dist/js/inventory.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {Run,step} from '../dist/js/sim.mjs';
import {profile,settle,forging} from '../dist/js/progress.mjs';
import {ENERGY,beginAwakening,advanceAwakening} from '../dist/js/awakening.mjs';
import {chainWindow,onSeal} from '../dist/js/feedback.mjs';
import {honors,nextGoal} from '../dist/js/praise.mjs';

function game(m=profile(),trial=null){
  const g=new Run(15,m,trial);
  g.mods.clear();g.enemies=[];g.skills={};return g;
}
const kill=(g,n=1)=>{
  for(let i=0;i<n;i++){
    const foe=g.spawn(0,0,80);
    g.hurt(foe,999,'sword');g.hurt(foe,999,'sword');
  }
};
function seal(g,n){
  for(let i=0;i<n;i++)g.spawn(0,0,30);
  g.trail=[{x:-10,y:-20},{x:70,y:30},{x:100,y:-100}];g.seal();
}
test('Consecutive kills count once, attract loot and award only one reroll per run',()=>{
  const g=game(),before=g.rerolls;
  kill(g,9);assert.equal(g.chain,9);assert.ok(!g.active('magnet'));
  g.buffs.magnet=2.7;kill(g);assert.equal(g.buffs.magnet,2.7);
  const o={x:500,y:0,xp:2};g.orbs=[o];g.collect();assert.ok(o.pull);
  kill(g,20);assert.equal(g.chain,30);assert.equal(g.rerolls,before+1);
  g.time=g.chainEnd;kill(g);assert.equal(g.chain,1);
  kill(g,29);assert.equal(g.rerolls,before+1);assert.equal(g.best.chain,30);
  assert.equal(g.events.filter(e=>e.type==='feat').length,1);
});
test('Combo window shrinks with streaks and only expires on the combat clock',()=>{
  const g=game();kill(g,60);
  assert.deepEqual([1,10,30,60].map(chainWindow),[2.5,1.5,1,.7]);
  g.mode='choice';for(let i=0;i<600;i++)g.tick();assert.equal(g.chain,60);
  g.mode='play';g.orbs=[];g.drops=[];
  for(let i=0;i<43;i++)g.tick();
  assert.equal(g.chain,0);assert.equal(g.best.chain,60);
});
test('Every hundredth consecutive kill starts four seconds of 20% more damage and never stacks',()=>{
  const g=game();kill(g,99);assert.equal(g.power,1);
  kill(g);assert.equal(g.power,1.2);assert.equal(g.fevers,1);
  g.time=.4;kill(g,100);assert.equal(g.power,1.2);assert.equal(g.fevers,2);
  g.time=4.4;assert.equal(g.power,1);assert.ok(!g.active('fever'));
});
test('Only a single qualifying seal refreshes dash, repeat seals cannot duplicate the bonus item',()=>{
  for(const difficulty of [0,1,2,3]){
    const g=game(profile({difficulty}));g.p.cool=1.9;
    seal(g,3);seal(g,3);assert.equal(g.pendingGear.length,0);assert.equal(g.p.cool,1.9);
    seal(g,5);assert.equal(g.pendingGear.length,1);assert.equal(g.p.cool,0);
    g.p.cool=1.5;seal(g,7);assert.equal(g.pendingGear.length,1);assert.equal(g.p.cool,0);
    assert.equal(g.best.seal,7);assert.ok(g.pendingGear[0].tier>=1&&g.pendingGear[0].tier<=difficulty+1);
    const same=game(profile({difficulty}));kill(same,18);
    assert.deepEqual(g.rollGear(),same.rollGear());
  }
});
test('Avoiding a bolt and a timed explosion together issues only one refund per dash',()=>{
  const g=game();
  g.bolts=[{x:0,y:0,dx:0,dy:0,ttl:1}];g.risks=[{x:10,y:5,r:65,ttl:step}];
  g.tick({dash:true,x:1});
  assert.equal(g.dodges,1);assert.equal(g.p.hp,100);assert.equal(g.p.cool,g.dashTime-.6);
  assert.equal(g.events.filter(e=>e.type==='perfect').length,1);
  g.p.dash=0;g.p.shield=0;g.bolts=[{x:g.p.x,y:0,dx:0,dy:0,ttl:1}];g.chase();
  assert.equal(g.dodges,1);assert.equal(g.p.hp,91);
});
test('Awakening tallies exclude overkill and award a single bonus for either quota',()=>{
  const g=game(profile({difficulty:0}));g.level=60;g.energy=ENERGY;
  assert.ok(beginAwakening(g));
  for(let i=0;i<15;i++){
    const e=g.spawn(0,0,100);e.hp=2;g.hurt(e,9999,'awaken');
  }
  assert.equal(g.ultimate.damage,30);assert.equal(g.ultimate.kills,15);
  assert.equal(g.pendingGear.length,1);assert.equal(g.pendingGear[0].tier,1);
  for(let i=0;i<5;i++){g.time+=.5;advanceAwakening(g)}
  assert.equal(g.events.find(e=>e.type==='castResult').damage,30);
  g.energy=ENERGY;beginAwakening(g);const boss=g.spawn(4,0,200);g.hurt(boss,4000,'awaken');
  assert.equal(g.pendingGear.length,1);assert.equal(g.best.awakening,15);assert.ok(g.best.damage>=4000);
  const other=game();other.level=60;other.energy=ENERGY;beginAwakening(other);
  other.hurt(other.spawn(4,0,200),3000,'awaken');
  assert.ok(other.feats[2]);assert.equal(other.pendingGear[0].tier,2);
});
test('Pickup preview and settlement agree even when a new grade and level arrive together',()=>{
  const m=profile(),g=game(m);
  for(const tier of [0,0,2])g.take({kind:'gear',id:0,tier});
  assert.equal(g.pendingGear.length,3);
  while(g.pendingGear.length)assert.ok(decideGear(g,'equip'));
  const loot=g.events.filter(e=>e.type==='treasure');
  assert.match(loot[0].detail,/首次/);assert.match(loot[1].detail,/1 \/ 2/);
  assert.match(loot[2].detail,/升品/);assert.match(loot[2].detail,/强化 Lv.1 → 2/);
  assert.equal(m.gear[0],-1);g.mode='retreat';settle(m,g);
  assert.equal(forging(m,0).level,2);assert.deepEqual(g.previewGear.copies,m.copies);
  assert.deepEqual(g.previewGear.gear,m.gear);assert.deepEqual(g.previewGear.worn,m.worn);
});
test('A defeat preserves the best performance only once and trials never write permanent rewards',()=>{
  const m=profile(),g=game(m);kill(g,30);seal(g,6);assert.ok(decideGear(g,'equip'));g.mode='lost';
  const result=settle(m,g);
  assert.deepEqual(result.records,['chain','seal']);assert.equal(m.best.chain,36);
  assert.match(honors(g,result.records),/新纪录/);assert.match(nextGoal(m),/沈霁/);
  assert.equal(settle(m,g),null);assert.deepEqual(m,profile(JSON.parse(JSON.stringify(m))));
  const demo=game(m,1);onSeal(demo,44);demo.mode='retreat';assert.equal(settle(m,demo),null);
  assert.equal(demo.bag.length,0);assert.equal(m.best.seal,6);
  const worse=game(m);kill(worse,2);worse.mode='lost';assert.equal(settle(m,worse).records.length,0);
  assert.equal(m.best.chain,36);
});
