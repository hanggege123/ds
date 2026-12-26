// All timers use the fixed-step combat clock, including the deadline for the next kill.
import {arsenal} from './progress.mjs';
import {collectGear} from './inventory.mjs';
import {quality} from './rules.mjs';

export const CHAIN_WINDOW=2.5;
export const chainWindow=n=>n<10?CHAIN_WINDOW:n<30?1.5:n<60?1:.7;
export const feats=[
  {title:'刀光不绝',goal:'达成 30 连斩',reward:'换牌次数 +1',color:'#ffb884'},
  {title:'一阵破敌',goal:'一阵斩杀 5 只',reward:'额外装备 ×1',color:'#91f4de'},
  {title:'觉醒无双',goal:'一次觉醒斩杀 15 只或造成 3000 伤害',reward:'额外装备 ×1',color:'#e3b2ff'}
];
export function initFeedback(g,m,seed){
  g.chain=0;g.chainEnd=0;
  g.best={chain:0,seal:0,awakening:0,damage:0};
  g.feats=[false,false,false];g.prizes=[];g.fevers=0;
  g.bonusSeed=(seed^0x57aa4d31)>>>0;
  g.dodges=0;g.dodged=false;
}
function unlockFeat(g,i){
  if(g.feats[i])return;
  g.feats[i]=true;
  let gear=null;
  if(!i)g.rerolls++;
  else if(!g.trial){
    // Prize rolls never advance the regular drop or enemy streams.
    const draw=()=>((g.bonusSeed=(Math.imul(1664525,g.bonusSeed)+1013904223)>>>0)/4294967296);
    const id=Math.floor(draw()*arsenal.length);
    gear=collectGear(g,{id,tier:quality(g.difficulty.count,draw(),i)},i===1?'seal':'awaken');
  }
  g.prizes[i]=gear;
  g.emit('feat',{index:i,gear});
}
export function onSlay(g){
  if(g.time>=g.chainEnd)g.chain=0;
  g.chain++;g.chainEnd=g.time+chainWindow(g.chain);
  g.best.chain=Math.max(g.best.chain,g.chain);
  const here={x:g.p.x,y:g.p.y};
  if(g.chain===10){
    g.buffs.magnet=Math.max(g.buffs.magnet||0,g.time+2);
    g.emit('gather',here);
  }else if(g.chain===30){
    unlockFeat(g,0);
  }else if(g.chain%100===0){
    g.buffs.fever=g.time+4;g.fevers++;
    g.emit('fever',{...here,count:g.chain});
  }
}
export function onSeal(g,kills){
  g.best.seal=Math.max(g.best.seal,kills);
  if(kills<5)return;
  const refreshed=g.p.cool>0;
  g.p.cool=0;
  g.emit('greatSeal',{x:g.p.x,y:g.p.y,kills,refreshed});
  unlockFeat(g,1);
}
export function onAwakeHit(g,damage,killed){
  const u=g.ultimate;if(!u)return;
  u.damage+=damage;u.kills+=Number(killed);
  g.best.awakening=Math.max(g.best.awakening,u.kills);
  g.best.damage=Math.max(g.best.damage,u.damage);
  if(u.kills>=15||u.damage>=3000)unlockFeat(g,2);
}
export function onDodge(g){
  if(g.p.dash<=0||g.dodged)return;
  g.dodged=true;g.dodges++;
  const refund=Math.min(.6,g.p.cool);g.p.cool-=refund;
  g.emit('perfect',{x:g.p.x,y:g.p.y,refund});
}
