// The vault is immutable during a run. The pack contains one reference per spare
// type. Only copies still attached to carried equipment count at settlement.
import {arsenal,grades,bonus,mergeGear} from './progress.mjs';

export const PACK_SIZE=4;
const snapshot=m=>({ranks:m.ranks.slice(),gear:m.gear.slice(),copies:m.copies.slice(),worn:m.worn.slice()});
export function initPack(g,m){
  g.baseGear=snapshot(m);g.previewGear=snapshot(m);
  g.pack=[];g.bag=[];g.pendingGear=[];g.passed=0;
}
export function collectGear(g,{id,tier},origin='field'){
  const gear={id,gear:id,tier,title:grades[tier]+' · '+arsenal[id][0],origin,detail:'待选择'};
  g.pendingGear.push(gear);
  return gear;
}
function describe(delta,tier){
  const {oldTier,oldLevel,level,count,need}=delta,details=[];
  if(oldTier<0)details.push('首次获得');
  else if(tier>oldTier)details.push('升品 '+grades[oldTier][0]+' → '+grades[tier][0]);
  if(level>oldLevel&&oldTier>=0)details.push('强化 Lv.'+oldLevel+' → '+level);
  if(!details.length)details.push(need?'强化 '+count+' / '+need:'已满级');
  return details.join('　');
}
// Inspecting a drop is pure, including when several items arrived in one tick.
export function inspectPickup(g){
  const offer=g.pendingGear[0];if(!offer)return null;
  const {id,tier}=offer,slot=Math.floor(id/3);
  const next=snapshot(g.previewGear),old=next.worn[slot];
  const delta=mergeGear(next,id,tier);
  next.worn[slot]=old; // the player decides where it goes
  const carried=g.pack.includes(id)||old===id;
  const full=g.pack.length>=PACK_SIZE&&!carried;
  return {offer,id,tier,slot,old,carried,next,delta,detail:describe(delta,tier),
    equipFull:full&&old>=0,storeFull:full};
}
function refresh(g){
  const prev=g.stats;g.stats=bonus(g.previewGear);
  g.p.max+=g.stats.life-prev.life;
  // Repeated swaps cannot create health or reset an active cooldown.
  g.p.hp=Math.min(g.p.hp,g.p.max);
  g.p.cool=Math.min(g.p.cool,g.dashTime);
}
function discard(g,m,id){
  g.pack=g.pack.filter(i=>i!==id);
  const slot=Math.floor(id/3);
  if(m.worn[slot]===id)m.worn[slot]=-1;
  m.gear[id]=g.baseGear.gear[id];m.copies[id]=g.baseGear.copies[id];
  g.bag=g.bag.filter(d=>{
    if(d.id!==id)return true;
    d.skipped=true;d.detail='已舍弃';g.passed++;
    return false;
  });
}
function equip(g,m,id){
  const slot=Math.floor(id/3),old=m.worn[slot],index=g.pack.indexOf(id);
  if(old===id)return;
  if(index>=0){
    if(old>=0)g.pack[index]=old;
    else g.pack.splice(index,1);
  }else if(old>=0)g.pack.push(old);
  m.worn[slot]=id;
}
// When full, removing a target and securing the new gear are one transaction.
export function decideGear(g,action,remove=-1){
  const p=inspectPickup(g);
  if(!p||g.paid||!['equip','store','pass'].includes(action))return false;
  const {offer,id,next,old,carried,equipFull,storeFull,detail,delta}=p;
  const full=action==='equip'?equipFull:action==='store'&&storeFull;
  if(full){
    if(remove<0||!(g.pack.includes(remove)||(action==='equip'&&old===remove)))return false;
  }else if(remove!==-1)return false;
  if(action==='pass'){
    offer.skipped=true;offer.detail='已放弃';g.passed++;
  }else{
    if(full)discard(g,next,remove);
    if(action==='equip')equip(g,next,id);
    else if(!carried)g.pack.push(id);
    offer.improved=delta.improved;
    offer.detail=detail;
    g.previewGear=next;g.bag.push(offer);refresh(g);
    if(offer.origin==='field')g.emit('treasure',{...offer});
  }
  g.pendingGear.shift();
  return true;
}
export function manageGear(g,action,id){
  if(g.paid||g.mode!=='play'||g.pendingGear.length||!Number.isInteger(id)||id<0||!arsenal[id])return false;
  const m=g.previewGear,slot=Math.floor(id/3),worn=m.worn[slot]===id,inPack=g.pack.includes(id);
  if(action==='equip'&&inPack)equip(g,m,id);
  else if(action==='store'&&worn&&g.pack.length<PACK_SIZE){
    m.worn[slot]=-1;g.pack.push(id);
  }else if(action==='discard'&&inPack)discard(g,m,id);
  else return false;
  refresh(g);return true;
}
