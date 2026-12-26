import {PACK_SIZE,inspectPickup} from './inventory.mjs';
import {slots,arsenal,grades,gradeColors,gearLine,forging,bonus} from './progress.mjs';
import {icon} from './icons.mjs';

const piece=i=>'<i class="gear-art gear'+i+'" aria-hidden="true"></i>';
const name=i=>arsenal[i][0];
const count=(g,id)=>g.bag.filter(a=>a.id===id).length;
const origins={field:'战场掉落',mid:'牛将战利品',boss:'魇王战利品',seal:'一阵破敌',awaken:'觉醒无双'};
const keys={critical:'暴击率',multiplier:'暴击倍率',haste:'攻速',casting:'施法速度',attack:'伤害',seal:'符阵伤害',boss:'对魇王伤害',guard:'减伤',life:'生命上限',speed:'移速',pull:'拾取距离',cool:'术法冷却',dash:'冲刺冷却',pierce:'贯穿',reach:'射程'};
const kbd=key=>'<kbd>'+key+'</kbd>';
const button=(act,label,style='plain',disabled=false)=>'<button data-act="'+act+'" class="'+style+'"'+(disabled?' disabled':'')+'>'+label+'</button>';
function dropLoss(g,id){
  const n=count(g,id),owned=g.baseGear.gear[id]>=0;
  return (n?'舍弃本局获得的 '+n+' 件'+name(id)+'，不计入强化。':'')+
    (owned?'原有的'+name(id)+'仍在装备库。':'');
}
function tabHead(title,sub,side){
  return '<header class="satchel-head"><div><span>'+sub+'</span><h2 id="heading">'+title+'</h2></div>'+side+'</header>';
}
function capacity(g){
  const full=g.pack.length===PACK_SIZE;
  return '<b class="bag-count'+(full?' limit':'')+'">'+icon('case')+(full?'包裹已满':'随身包裹')+'　'+g.pack.length+' / '+PACK_SIZE+'</b>';
}
function item(m,id,slot,caption,special=false){
  const empty=id<0,tier=m.gear[id],c=empty?'#acb5b5':gradeColors[tier];
  const label=empty?'空'+slots[slot]+'位':name(id);
  let details='<p>暂无属性加成</p>';
  if(!empty){
    const f=forging(m,id);
    details='<p>'+gearLine(id,tier,f.level)+'</p>'+
     '<div class="reinforce"><span>'+(f.need?'强化 '+f.count+' / '+f.need:'强化已满')+'</span><i><b style="width:'+(f.need?100*f.count/f.need:100)+'%"></b></i></div>';
  }
  return '<article class="inspect'+(special?' incoming':'')+'" style="--tint:'+c+'">'+
    '<div class="inspect-top">'+caption+'<span>'+(empty?slots[slot]:grades[tier]+' · '+slots[slot])+'</span></div>'+
    '<div class="inspect-mid"><div class="plinth">'+(empty?icon(['sword','iron','jade'][slot]):piece(id))+'</div>'+
    '<div class="inspect-copy"><h3>'+label+(empty?'':' <small>Lv.'+forging(m,id).level+'</small>')+'</h3>'+details+'</div></div></article>';
}
function changes(g,m,slot,id,verb){
  const worn=m.worn.slice();worn[slot]=id;
  const b=bonus({...m,worn}),a=g.stats;
  const deltas=Object.keys(keys).filter(k=>a[k]!==b[k]).map(k=>{
    const v=b[k]-a[k],cool=k==='cool'||k==='dash';
    const num=(cool?-v:v)>0?'＋':'−';
    return '<span class="'+(v>0?'gain':'loss')+'">'+keys[k]+' '+num+Math.abs(v)+(['life','pull','pierce'].includes(k)?'':'%')+'</span>';
  });
  const hp=g.p.max+b.life-a.life;
  if(hp<g.p.hp)deltas.push('<span class="loss">当前生命降至 '+hp+'</span>');
  return '<div class="diffline"><b>'+verb+'</b>'+(deltas.join('')||'<span>属性不变</span>')+'</div>';
}
function pair(g,m,id,slot,label){
  const old=g.previewGear.worn[slot];
  return '<section class="compare">'+item(g.previewGear,old,slot,'当前穿戴')+
    item(m,id,slot,label,true)+'</section>'+changes(g,m,slot,id,id<0?'卸下后':id===old?'合并后':'穿戴后');
}
function cell(g,id,label,select,selected){
  const m=g.previewGear;
  if(id<0)return '<div class="pack-cell unused"><span>＋</span><small>'+label+'</small></div>';
  const inner=piece(id)+'<span><small>'+label+'</small><b>'+name(id)+'</b><small>'+grades[m.gear[id]]+' · Lv.'+forging(m,id).level+'</small></span>';
  const a='class="pack-cell" style="--tint:'+gradeColors[m.gear[id]]+'"';
  return select?'<button '+a+' data-select="'+id+'" aria-pressed="'+(id===selected)+'">'+inner+'</button>':'<div '+a+'>'+inner+'</div>';
}
function rack(g,select,sel=-1){
  return '<div class="pack-row">'+Array.from({length:PACK_SIZE},(_,i)=>cell(g,g.pack[i]??-1,g.pack[i]===undefined?'空格':slots[Math.floor(g.pack[i]/3)],select,sel)).join('')+'</div>';
}
function actionbar(actions){return '<div class="satchel-actions">'+actions+'</div>'}
function hint(txt){return '<p class="bag-info" role="status">'+txt+'</p>'}
function warning(txt){return '<p class="bag-warning" role="status">'+txt+'</p>'}
export function pickupView(g,action='',selected=-1){
  const p=inspectPickup(g),{offer,old,slot,id,next,tier,carried,detail,delta}=p;
  const equipped=id===old,merge=delta.oldTier>=0;
  const prefix=(g.trial?'试用暂停':g.mode==='won'?'封印成功':g.mode==='lost'?'结算前':'巡夜暂停')+' · '+origins[offer.origin]+(g.pendingGear.length>1?' <span class="remaining">· 待选 '+g.pendingGear.length+' 件</span>':'');
  const head=tabHead('拾获装备',prefix,capacity(g));
  if(action==='equip'||action==='store'){
    const replacing=action==='equip',listed=g.pack.concat(replacing?[old]:[]);
    const chosen=listed.includes(selected);
    const actionText=replacing?'换上':'收下';
    return head+'<div class="trade-title">要'+actionText+'<b style="color:'+gradeColors[tier]+'">'+name(id)+'</b>，请选择一件不再携带的装备</div>'+
      '<div class="replace-row">'+listed.map(i=>cell(g,i,i===old?'当前穿戴':'包裹 · '+slots[Math.floor(i/3)],true,selected)).join('')+'</div>'+
      (chosen?item(g.previewGear,selected,Math.floor(selected/3),'将移出随身装备')+warning(dropLoss(g,selected)):
        hint(replacing?'可直接舍下当前穿戴，或腾出一格收纳它。':'点选包裹内的装备查看属性和舍弃影响。'))+
      actionbar(button('cancel','重新选择')+button('confirm',chosen?'确认移出并'+actionText:'请先选择装备','brush',!chosen));
  }
  const pick=equipped?'合并强化':old<0?'立即穿戴':'替换穿戴';
  const f=forging(next,id);
  let info=equipped?(f.need?'再收集 '+(f.need-f.count)+' 件'+name(id)+'可升至 Lv.'+(f.level+1)+'。':'已达到最高等级，合并保留最高品质。'):
    old>=0?(p.equipFull?'替换时须选一件移出，也可以放弃这次掉落。':'换下的'+name(old)+'会放入包裹。'):'穿戴后属性立即生效，不占包裹格。';
  if(g.trial)info+=' 试用不入库。';
  const base=merge?'<span style="color:'+gradeColors[tier]+'">'+grades[tier]+name(id)+'</span>　'+
    (carried?'同名合并':'沿用库中进度')+'　·　'+detail:detail;
  const stash=carried?'合并到包裹':'放入包裹';
  const raw=merge&&tier!==next.gear[id]?'　·　掉落基础属性 '+gearLine(id,tier):'';
  return head+pair(g,next,id,slot,merge?'合并预览':'新装备')+
    '<p class="pickup-grade">'+base+raw+'</p>'+
    '<div class="gear-cap"><span>包裹</span><small>同名合并，不额外占格</small></div>'+rack(g,false)+
    (action==='pass'?warning('放弃这件'+grades[tier]+name(id)+'？本次掉落将不会入库。')+actionbar(button('cancel','重新选择')+button('confirm','确认放弃','brush')):
    hint(info)+actionbar(button('equip',pick+kbd('E'),'brush')+
      (equipped?'':button('store',stash+kbd('R'),'stow'))+button('pass','放弃拾取','plain decline')));
}
export function packView(g,sel,confirm=false,msg=''){
  const m=g.previewGear,stored=g.pack.includes(sel),valid=sel>=0&&(stored||m.worn.includes(sel)),slot=Math.floor(sel/3);
  const full=g.pack.length>=PACK_SIZE;
  const head=tabHead('随身包裹',(g.trial?'试用暂停':'巡夜暂停')+'　·　'+g.hero.name,capacity(g));
  const attire='<div class="worn-row">'+m.worn.map((id,i)=>cell(g,id,slots[i],true,sel)).join('')+'</div>';
  let detail='',acts='',note='';
  if(valid&&stored){
    detail=pair(g,m,sel,slot,'包裹内');
    acts=button('equip',m.worn[slot]<0?'立即穿戴':'交换穿戴','brush')+button('discard',count(g,sel)?'舍弃装备':'送回装备库','plain decline');
    note='穿戴与包裹内的装备可直接交换，不需要空格。';
  }else if(valid){
    detail=pair(g,m,-1,slot,'卸下预览');
    acts=button('store','卸入包裹','stow',full);
    note=full?'包裹已满，可选中包内装备直接交换或腾出一格。':'卸下后装备仍保留在本局包裹中。';
  }
  const intro='暂无装备，靠近战场上的装备光柱即可拾取。';
  return head+attire+'<div class="gear-cap"><span>备用装备</span><small>穿戴位不占包裹格</small></div>'+rack(g,true,sel)+
    detail+(confirm?warning(dropLoss(g,sel))+actionbar(button('cancel','取消')+button('confirm','确认移出','brush')):
    hint(msg||note||intro)+actionbar(acts+button('leave','返回'+kbd('Esc'),'plain')))+
    '<p class="pack-foot">'+(g.trial?'试用结束不保存本局变更。':'收队时保留穿戴方案，仅带走身上和包裹内的战利品。')+'</p>';
}
