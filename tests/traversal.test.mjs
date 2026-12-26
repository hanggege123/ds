import test from 'node:test';
import assert from 'node:assert/strict';
import {Run,step} from '../dist/js/sim.mjs';
import {profile} from '../dist/js/progress.mjs';
import {rooftops,roofAt,poseIndex} from '../dist/js/traversal.mjs';
import {melee} from '../dist/js/action.mjs';
import {collectGear,decideGear} from '../dist/js/inventory.mjs';
const field=(active=0,autoBasic=true)=>{
  const g=new Run(713,profile({difficulty:1,total:300,active,autoBasic}));
  g.enemies=[];g.mods.clear();g.untilSpawn=g.nextPortal=g.nextBurrow=500;
  return g;
};
const walk=(g,n,x=0)=>{for(let i=0;i<n;i++)g.move({x})};
const takeoff=(g,x=0)=>g.move({jump:true,x});
const land=(g,x=0)=>{
  for(let i=0;i<130&&!g.p.grounded;i++)g.move({x});
  assert.ok(g.p.grounded);assert.equal(g.p.vz,0);assert.equal(g.p.jumps,0);
};
const stepOnRoof=(g,x=1)=>{takeoff(g,x);land(g,x);assert.ok(g.p.roof)};
const hit=(g,kind)=>{g.risks.push({x:g.p.x,y:g.p.y,kind,r:50,ttl:step,harm:20});g.chase()};

test('Projection and physics share the same rooftop footprints across negative and positive streets',()=>{
  for(const [x,y] of [[0,0],[2740,610],[-11030,-3900]]){
    const roofs=rooftops(x,y);assert.ok(roofs.length>=4);
    for(const b of roofs){
      const center={x:b.x+b.w*.5,y:b.y+b.d*.5};
      assert.deepEqual(roofAt(center),b);assert.equal(roofAt(center,b.z-.01),null);
      assert.deepEqual(roofAt({x:b.x+b.w,y:b.y+b.d}),b);
    }
  }
});
test('All heroes can reach both opening roofs with a running jump, stay, then walk off',()=>{
  for(let id=0;id<3;id++)for(const x of [-1,1]){
    const g=field(id);stepOnRoof(g,x);const z=g.p.z;assert.equal(z,x>0?78:90);
    walk(g,50);assert.equal(g.p.z,z);walk(g,100,x);
    assert.equal(g.p.z,0);assert.equal(g.p.roof,null);
  }
});
test('The upper tower requires a double jump from below and a landing restores both jumps',()=>{
  const g=field();g.p.x=554;
  takeoff(g);land(g);assert.equal(g.p.z,0);
  takeoff(g);walk(g,22);takeoff(g);walk(g,10);const v=g.p.vz;
  takeoff(g);assert.ok(g.p.vz<v);assert.equal(g.p.jumps,2);
  land(g);assert.equal(g.p.z,154);takeoff(g);assert.equal(g.p.jumps,1);
  walk(g,18);takeoff(g);assert.equal(g.p.jumps,2);land(g);assert.equal(g.p.z,154);
});
test('Launch from a low roof and use a second jump and air dash to cross onto a high roof',()=>{
  for(let id=0;id<3;id++){
    const g=field(id);stepOnRoof(g);walk(g,24,1);
    takeoff(g,1);walk(g,20,1);g.move({x:1,jump:true,dash:true});
    assert.equal(g.p.jumps,2);assert.ok(g.p.dash>0&&g.p.cool>0&&g.p.shield>0);
    land(g,1);assert.equal(g.p.z,154);
  }
});
test('Leaving an edge gives a short jump grace window, then only the air jump remains',()=>{
  for(const delay of [0,9]){
    const g=field();stepOnRoof(g);g.p.x=g.p.roof.x+g.p.roof.w-.01;
    walk(g,1+delay,1);assert.equal(g.p.grounded,false);takeoff(g,1);
    assert.equal(g.p.jumps,delay?2:1);assert.ok(g.p.vz>0);
  }
});
test('Jump height, not keypress, dodges ground attacks. Incoming sky attacks still connect',()=>{
  const early=field();takeoff(early);hit(early,'stomp');assert.ok(early.p.hp<early.p.max);
  for(const kind of ['rift','burrow','stomp','glaive','claw','reap']){
    const g=field();takeoff(g);walk(g,19);hit(g,kind);
    assert.equal(g.p.hp,g.p.max);assert.equal(g.vaults,1);
    if(kind==='burrow')assert.equal(g.enemies[0].type,5);
  }
  for(const kind of ['meteor','rain']){
    const g=field();stepOnRoof(g);takeoff(g);walk(g,22);hit(g,kind);assert.ok(g.p.hp<g.p.max);
  }
});
test('A rooftop avoids contact and rush damage but cannot protect against a climbing crow',()=>{
  const g=field();stepOnRoof(g);const a=g.spawn(6,0,110);a.cast=12;
  g.risks=[{x:g.p.x+110,y:g.p.y,owner:a,shape:'lane',kind:'rush',a:Math.PI,width:90,length:230,ttl:step}];
  g.spawn(0,0,1);g.chase();assert.equal(g.p.hp,g.p.max);assert.equal(g.vaults,0);
  const crow=g.spawn(1,Math.PI,5);
  for(let i=0;i<32;i++)g.chase();
  assert.ok(crow.lift>40&&g.p.hp<g.p.max);
});
test('The body clears low projectiles but aimed projectiles at the same elevation can hit',()=>{
  const g=field();takeoff(g);walk(g,19);
  const bolt={x:0,y:0,dx:0,dy:0,ttl:.6};
  g.bolts.push({...bolt,z:20});g.chase();assert.equal(g.p.hp,g.p.max);
  g.bolts.push({...bolt,z:g.p.z+22});g.chase();assert.ok(g.p.hp<g.p.max);
});
test('Manual basic attack is available on level 1, with anticipation, one hit and follow-through',()=>{
  for(let i=0;i<3;i++){
    const g=field(i,false),e=g.spawn(2,0,66);melee(g);assert.equal(g.swings,0);
    melee(g,true);assert.equal(poseIndex(g),9);assert.equal(e.max,e.hp);
    g.time=g.strike.at;melee(g);assert.equal(poseIndex(g),10);assert.ok(e.hp<e.max);
    const hp=e.hp;melee(g,true);assert.equal(e.hp,hp);
    g.time=g.strike.follow;melee(g);assert.equal(poseIndex(g),11);
    g.time=g.strike.end;melee(g);assert.equal(poseIndex(g),-1);
    assert.equal(g.events.filter(e=>e.type==='cleave').length,1);
  }
});
test('Held manual action and close-range automatic action do not duplicate the combo',()=>{
  const g=field();const e=g.spawn(2,0,50);e.hp=50000;
  for(let i=0;i<104;i++){g.time+=step;melee(g,true)}
  assert.deepEqual(g.events.filter(e=>e.type==='cleave').map(e=>e.heavy),[false,false,true]);
  assert.equal(g.swings,3);assert.ok(e.pushX>0);assert.equal(profile({autoBasic:false}).autoBasic,false);
});
test('Running cycles through six strides, then switches to jump, descent and dash poses',()=>{
  const g=field(),poses=new Set();
  for(let i=0;i<35;i++){walk(g,1,1);poses.add(poseIndex(g))}
  assert.deepEqual([...poses],[0,1,2,3,4,5]);takeoff(g);assert.equal(poseIndex(g),6);
  walk(g,25);assert.equal(poseIndex(g),7);g.move({x:1,dash:true});assert.equal(poseIndex(g),8);
});
test('Attack from the air is explicit, and a full awakening still waits for Q',()=>{
  const g=field();g.level=60;g.energy=200;g.skills={};
  const e=g.spawn(2,0,80);e.hp=e.max=2000;
  g.tick({jump:true});for(let i=0;i<12;i++)g.tick();assert.equal(g.swings,0);assert.equal(g.casts,0);
  g.tick({attack:true});for(let i=0;i<8;i++)g.tick();
  assert.ok(e.hp<e.max&&g.p.z>100);assert.equal(g.casts,0);
  g.tick({awaken:true});assert.equal(g.casts,1);assert.equal(g.energy,0);
});
test('Equipment comparisons freeze height, vertical speed and attack timing during a jump',()=>{
  const g=field();g.tick({jump:true,attack:true});
  const snap=()=>[g.p.z,g.p.vz,g.time,g.strike.hit,g.p.jumps];
  const at=snap();collectGear(g,{id:0,tier:1},'drop');
  for(let i=0;i<95;i++)g.tick({jump:true,dash:true});assert.deepEqual(snap(),at);
  decideGear(g,'pass');g.tick();assert.ok(g.p.z>at[0]);assert.equal(g.p.jumps,1);
});
