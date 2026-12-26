import {awakenings} from './awakening.mjs';
import {icon} from './icons.mjs';
import {difficulties} from './rules.mjs';
import {catalog} from './catalog.mjs';
import {heroes,branches,slots,arsenal,grades,gradeColors,forging,gearLine,earned,MERIT,points,unlocked,bonus,TRIAL} from './progress.mjs';

const names=['巡夜人','天赋树','装备库'];
function roster(m,sel){
  const b=bonus(m);
  return '<div class="party">'+heroes.map((h,i)=>{
    const ok=unlocked(m,i),v=catalog[h.weapon];
    const status=ok?(m.active===i?'当前出战':'已解锁'):icon('lock')+m.total+' / '+h.unlock;
    return '<button data-hero="'+i+'" class="hero '+(sel===i?'selected':'')+'" style="--hue:'+h.hue+'" aria-pressed="'+(sel===i)+'">'+
      '<span class="artbox"><i class="orbit"></i><i class="actor actor'+h.art+'"></i><span class="badge">'+status+'</span></span>'+
      '<span class="ch-name">'+h.name+'<small>'+h.role+'</small></span>'+
      '<span class="values">'+icon(v.icon)+v.name+'<i></i>生命 '+(h.hp+b.life)+'</span>'+
      '<span class="skill"><b>'+h.gift+'</b>'+h.desc+'</span>'+
      '<span class="signature">觉醒　'+awakenings[i].name+'</span></button>';
  }).join('')+'</div><div class="difficulty" role="group" aria-label="巡夜难度">'+
    difficulties.map((d,i)=>'<button data-diff="'+i+'" aria-pressed="'+(m.difficulty===i)+'" style="--tone:'+d.color+'">'+
      '<b>'+d.name+'</b><small>'+(d.count?d.count+' 条负面词条':'无负面词条')+'</small>'+
      '<span class="topgrade" style="color:'+gradeColors[i+1]+'">最高'+grades[i+1][0]+'装</span></button>').join('')+'</div>';
}
function tree(m){
  return '<div class="tree">'+branches.map((b,i)=>{
    return '<section class="branch" style="--hue:'+b.hue+'"><h3>'+b.title+'</h3>'+b.nodes.map(([pic,name,txt],depth)=>{
      const has=m.ranks[i]>depth,locked=m.ranks[i]<depth,available=points(m)>depth;
      return '<button data-learn="'+i+','+depth+'" class="node '+(has?'owned':locked?'locked':'')+'" '+(has||locked||!available?'disabled':'')+'>'+
        '<i>'+icon(pic)+'</i><span><b>'+name+'</b><small>'+txt+'</small></span>'+
        '<em>'+(has?icon('tick'):locked?icon('lock'):(depth+1)+' 点')+'</em></button>';
    }).join('')+'</section>';
  }).join('')+'</div>';
}
function vault(m){
  return '<div class="tree">'+slots.map((slot,i)=>{
    return '<section class="branch equip"><h3>'+slot+'</h3>'+arsenal.slice(i*3,i*3+3).map(([name,pic],j)=>{
      const id=i*3+j,t=m.gear[id],got=t!==-1,wearing=m.worn[i]===id;
      const {level,count,need}=forging(m,id);
      const progress=need?'强化 '+count+' / '+need:'已满级';
      const style=' style="--hue:'+(got?gradeColors[t]:'#a3acb0')+'"';
      return '<button data-gear="'+id+'" '+style+' class="node '+(wearing?'owned':'')+'" '+(got?'':'disabled')+' aria-pressed="'+wearing+'">'+
        '<i class="gear-art gear'+id+'"></i><span><b>'+name+(got?' <strong>Lv.'+level+'</strong>':'')+'</b>'+
        '<small>'+(got?grades[t]+' · '+gearLine(id,t,level):'未获得 · '+gearLine(id,0).replace(/ (?:−|\+)\d+%?/g,''))+'</small></span>'+
        '<em>'+(wearing?'卸下':got?'穿戴':icon('lock'))+'</em>'+
        (got?'<span class="forge">'+progress+'<span><i style="width:'+(need?100*count/need:100)+'%"></i></span></span>':'')+'</button>';
    }).join('')+'</section>';
  }).join('')+'</div>';
}
export function lobbyContent(m,tab,sel,msg,refund){
  const ok=unlocked(m,sel),h=heroes[sel];
  const sub=[
    ok?'累计斩鬼 '+m.total+'　·　斩鬼 50 / 200 只分别解锁沈霁和岳峥，首次通关解锁全部。':
    '再斩 '+(h.unlock-m.total)+' 只鬼或通关一次即可解锁。试用不计入战绩与奖励。', 
    '可用 '+points(m)+' 点　·　累计每斩 '+MERIT+' 只鬼得 1 点，每次通关得 2 点。沿各列从上至下点亮。',
    '收集 '+m.gear.filter(n=>n>=0).length+' / 9　·　每个部位限穿一件。同名装备合并强化，保留最高品质，最高 10 级。'
  ];
  const nav='<div class="hall-top"><div class="hall-tabs" id="heading">'+names.map((n,i)=>
    '<button class="'+(tab===i?'chosen':'')+'" data-tab="'+i+'">'+icon(['sword','tree','case'][i])+n+'</button>').join('')+'</div><button aria-label="关闭" class="round close">'+icon('close')+'</button></div>';
  let action='<button class="brush" id="deploy">'+icon(ok?'sword':'clock')+(ok?'出战巡夜':'试用 '+TRIAL+' 秒')+'</button>';
  if(tab===1)action='<button class="plain" id="reset" '+(m.ranks.some(Boolean)?'':'disabled')+'>'+icon('retry')+(refund?'确认退还全部点数':'重置天赋')+'</button>';
  if(tab===2)action="";
  if(tab!==0)action+='<button class="brush" data-tab="0">选择角色</button>';
  let info=msg;
  if(!info){
    if(tab===0)info=ok?'已选 '+h.name+'　·　'+(points(m)>0?'还有 '+points(m)+' 点天赋可用':'出战将记住选择'):'当前试用 '+h.name;
    if(tab===1)info=earned(m)>=18?'已集齐全部天赋点':'再斩 '+(MERIT-m.total%MERIT)+' 只鬼可获 1 点';
    if(tab===2)info='已穿戴 '+m.worn.filter(i=>i>=0).length+' / 3　·　出战后按 B 管理包裹';
  }
  return nav+'<div class="hall-inner"><p class="hint">'+sub[tab]+'</p>'+[roster,tree,vault][tab](m,sel)+
    '<div class="hall-bottom"><span role="status">'+info+'</span><div>'+action+'</div></div></div>';
}
