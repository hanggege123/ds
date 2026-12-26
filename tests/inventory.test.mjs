import {test} from 'node:test';
import assert from 'node:assert/strict';
import {profile,settle,bonus,forging} from '../dist/js/progress.mjs';
import {Run} from '../dist/js/sim.mjs';
import {PACK_SIZE,collectGear,decideGear,inspectPickup,manageGear} from '../dist/js/inventory.mjs';
import {packView,pickupView} from '../dist/js/packview.mjs';
import {onSeal} from '../dist/js/feedback.mjs';
function take(g,id,act='equip',tier=1){
  g.take({kind:'gear',id,tier});
  assert.ok(decideGear(g,act));
}
function fill(g){
  for(const id of [2,4,5,7])take(g,id,'store');
  assert.equal(g.pack.length,PACK_SIZE);
}
test('Ground pickup freezes the clock, a timed buff and a streak before selection',()=>{
  const g=new Run();
  g.chain=8;g.chainEnd=.3;g.buffs.ward=.3;
  g.drops.push({kind:'gear',id:0,tier:2,x:0,y:0,age:1,ttl:28});
  g.tick();const t=g.time;assert.equal(g.pendingGear.length,1);
  for(let i=0;i<90;i++)g.tick({dash:true});
  assert.equal(g.time,t);assert.equal(g.chain,8);assert.ok(g.active('ward'));assert.equal(g.p.cool,0);
  assert.equal(g.bag.length,0);assert.equal(g.pierce,0);
  assert.ok(decideGear(g,'equip'));assert.equal(g.pierce,1);
  assert.equal(g.stats.attack,3);g.tick();assert.ok(g.time>t);
});
test('Storing gear never equips it implicitly, even the first item in a slot',()=>{
  const m=profile(),g=new Run(5,m);
  take(g,0,'store');assert.equal(g.pierce,0);assert.deepEqual(g.pack,[0]);
  g.mode='retreat';settle(m,g);
  assert.equal(m.worn[0],-1);assert.equal(m.gear[0],1);
});
test('Compare exact stat gains and losses and swap a weapon back through the pack',()=>{
  const g=new Run();
  take(g,0);collectGear(g,{id:1,tier:2});
  const view=pickupView(g);
  for(const txt of ['赤霄剑','玄月刀','伤害 −2%','贯穿 −1','符阵伤害 ＋8%','替换穿戴'])assert.ok(view.includes(txt));
  assert.ok(decideGear(g,'equip'));assert.deepEqual(g.pack,[0]);
  assert.equal(g.stats.seal,8);assert.equal(g.pierce,0);
  assert.ok(manageGear(g,'equip',0));assert.deepEqual(g.pack,[1]);
  assert.equal(g.pierce,1);assert.equal(g.stats.seal,0);
});
test('Full pack rejects overflow, supports an atomic exchange or passing without loss',()=>{
  const m=profile({version:4,gear:[3],copies:[3],worn:[0]}),g=new Run(5,m);
  fill(g);collectGear(g,{id:1,tier:2});
  const before=JSON.stringify(g);
  for(const act of ['store','equip']){
    assert.equal(decideGear(g,act),false);
    assert.equal(decideGear(g,act,8),false);
    assert.equal(manageGear(g,'discard',7),false);
  }
  assert.equal(decideGear(g,'store',0),false);
  assert.equal(JSON.stringify(g),before);
  assert.match(pickupView(g,'equip',0),/原有的赤霄剑仍在装备库/);
  assert.ok(decideGear(g,'equip',4));assert.deepEqual(g.pack,[2,5,7,0]);
  assert.ok(manageGear(g,'equip',0));assert.deepEqual(g.pack,[2,5,7,1]);
  assert.ok(!manageGear(g,'store',0));
  take(g,8,'pass');assert.equal(g.pack.length,4);
  g.mode='lost';settle(m,g);
  assert.deepEqual(m.gear,[3,2,1,-1,-1,1,-1,1,-1]);assert.equal(m.copies[0],3);
});
test('Full pack can relinquish old weapon while vault and its prior reinforcement stay intact',()=>{
  const m=profile({version:4,gear:[1],copies:[1],worn:[0]}),g=new Run(1,m);
  fill(g);take(g,0,'equip',3);assert.equal(g.previewGear.gear[0],3);
  collectGear(g,{id:1,tier:1});assert.ok(decideGear(g,'equip',0));
  assert.equal(g.previewGear.gear[0],1);assert.equal(g.stats.attack,0);
  g.mode='won';settle(m,g);assert.equal(m.copies[0],1);assert.equal(m.gear[0],1);assert.equal(m.worn[0],1);
});
test('Stash trade removes only chosen stack and does not modify worn items',()=>{
  const g=new Run();take(g,0);fill(g);take(g,7,'store',2);
  collectGear(g,{id:8,tier:4});
  assert.ok(decideGear(g,'store',7));assert.deepEqual(g.pack,[2,4,5,8]);
  assert.equal(g.previewGear.worn[0],0);assert.equal(g.previewGear.gear[7],-1);assert.equal(g.passed,2);
  assert.ok(manageGear(g,'discard',8));assert.equal(g.bag.length,4);
});
test('Same name is a single stack, upgraded immediately and applied exactly once to the vault',()=>{
  const m=profile(),g=new Run(2,m);take(g,0);fill(g);
  take(g,0,'equip',2);collectGear(g,{id:0,tier:0});
  const p=inspectPickup(g);assert.ok(!p.equipFull);assert.equal(p.next.gear[0],2);
  for(let n=0;n<10;n++)pickupView(g);
  assert.equal(g.previewGear.copies[0],1);
  assert.ok(decideGear(g,'equip'));assert.equal(g.stats.attack,4);
  take(g,2,'equip',2);assert.deepEqual(g.pack,[0,4,5,7]);assert.equal(g.stats.attack,0);
  g.mode='retreat';settle(m,g);assert.equal(forging(m,0).level,2);assert.equal(m.copies[0],2);
  assert.deepEqual(bonus(m),g.stats);assert.equal(settle(m,g),null);
});
test('Changing clothes cannot heal, erase a separate health bonus or refill a dash',()=>{
  const g=new Run();g.take({kind:'rare',key:'heart'});g.p.hp=83;
  take(g,4,'equip',2);assert.equal(g.p.max,116);
  for(let i=0;i<20;i++){
    assert.ok(manageGear(g,'store',4));assert.equal(g.p.max,108);
    assert.ok(manageGear(g,'equip',4));assert.equal(g.p.max,116);
  }
  assert.equal(g.p.hp,83);g.p.hp=115;take(g,3);assert.equal(g.p.hp,108);
  g.p.cool=g.dashTime;take(g,8);assert.ok(g.p.cool>0&&g.p.cool<=g.dashTime);
});
test('Multiple drops preserve the level-up choice, skip a merit item and hold boss settlement',()=>{
  const m=profile(),g=new Run(8,m);
  g.xp=g.need;
  for(const id of [0,6])g.drops.push({kind:'gear',id,tier:1,x:0,y:0,age:1,ttl:28});
  g.tick();assert.equal(g.mode,'choice');assert.equal(g.pendingGear.length,2);
  const choices=g.choices.slice();assert.ok(decideGear(g,'equip'));assert.ok(decideGear(g,'store'));
  assert.deepEqual(g.choices,choices);g.choose(0);
  onSeal(g,7);assert.ok(decideGear(g,'pass'));assert.equal(g.prizes[1].skipped,true);
  g.boss=g.spawn(4,0,200);g.hurt(g.boss,1e6,'sword');g.mode='won';
  assert.equal(settle(m,g),null);assert.equal(m.wins,0);assert.ok(decideGear(g,'equip'));
  assert.ok(settle(m,g));assert.equal(m.wins,1);assert.equal(g.bag.length,3);
});
test('Trial permits local equipment management only, and every gear and empty slot renders',()=>{
  const m=profile(),g=new Run(2,m,1);assert.match(packView(g,-1),/暂无装备/);
  for(let id=0;id<9;id++){
    collectGear(g,{id,tier:id%5});assert.ok(pickupView(g).includes('gear'+id));
    decideGear(g,'equip',inspectPickup(g).equipFull?g.pack[0]:-1);
    assert.match(packView(g,id),/卸入包裹/);
  }
  g.mode='demo';assert.equal(settle(m,g),null);assert.deepEqual(m,profile());
});
