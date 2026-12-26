import {PACK_SIZE,inspectPickup,decideGear,manageGear} from './inventory.mjs';
import {pickupView,packView} from './packview.mjs';
import {Praise,honors,nextGoal} from './praise.mjs';
import {awakenings,AWAKEN_LEVEL,ENERGY} from './awakening.mjs';
import {forging,profile,heroes,branches,items,rareKeys,timedKeys,arsenal,grades,gradeColors,points,learn,wear,settle,unlocked,TRIAL} from './progress.mjs';
import {lobbyContent} from './lobby.mjs';
import {Run,step} from './sim.mjs';
import {category,catalog,foes,techniques,weapons,relics,evolved,mate,clock,DURATION,BOSS_AT} from './catalog.mjs';
import {View,ready,portrait,battleArt} from './view.mjs';
import {Sound} from './audio.mjs';
import {icon} from './icons.mjs';

const $=s=>document.querySelector(s);
function write(selector,value){const el=$(selector);if(el.textContent!==String(value))el.textContent=value}
const canvas=$('#field'),hud=$('#hud'),overlay=$('#overlay'),title=$('#title'),card=$('#card');
const view=new View(canvas),praise=new Praise();
const db='nightward-v1';
let memory=profile();
try{memory=profile(JSON.parse(localStorage.getItem(db)||'{}'))}catch{}
const save=()=>{try{localStorage.setItem(db,JSON.stringify(memory))}catch{$('#saveWarning').hidden=false}};
const sound=new Sound(memory.sound);
let lastHud=0,game,waiting=false,page='home',prev=0,acc=0,toastEnd=0,levelAt=0,frameId=0;
const keys=new Set();
let stick=null,dash=false,awaken=false,cutUntil=0,jump=false,attack=false,attackPointer=null;
for(const b of document.querySelectorAll('[data-ico]'))b.insertAdjacentHTML('afterbegin',icon(b.dataset.ico));
for(let i=0;i<25;i++){
  const a=document.createElement('b');
  a.style.cssText='left:'+(40+Math.random()*65)+'%;animation-delay:-'+Math.random()*13+'s;animation-duration:'+(6+Math.random()*7)+'s';
  $('.embers').append(a);
}
function soundLabel(){
  const btn=$('#sound');
  btn.innerHTML=icon(sound.on?'sound':'mute');btn.title=sound.on?'关闭声音':'开启声音';
  btn.setAttribute('aria-label',btn.title);btn.setAttribute('aria-pressed',String(sound.on));
}
function stats(){
  $('#record').hidden=!memory.record;
  $('#talents').classList.toggle('new-point',points(memory)>0);
  $('#record').textContent='最佳斩鬼 '+memory.record+(memory.best.chain?'　·　最高连斩 '+memory.best.chain:'')+'　·　封印 '+memory.wins+' 次';
}
stats();soundLabel();save();
let selected=memory.active;
let assetsOK=false;
ready.then(()=>{
  assetsOK=true;
  const style=document.createElement('style');
  style.textContent=heroes.map(h=>'.actor'+h.art+',#portrait.actor'+h.art+'{background-image:url("'+portrait(h.art)+'")}').join('');
  style.textContent+=arsenal.map((_,i)=>'.gear'+i+'{background-image:url("'+portrait(8+i)+'")}').join('');
  style.textContent+=foes.map((_,i)=>'.monster.foe'+i+'{background:url("'+battleArt(i)+'") center/contain no-repeat}').join('');
  document.head.appendChild(style);
}).catch(()=>{});
function hall(tab=0,msg='',refund=false){
  const top=page==='hall'?card.scrollTop:0;
  dialog('hall',lobbyContent(memory,tab,selected,msg,refund));
  card.className='hall';card.scrollTop=top;
  $('.close').onclick=closeDialog;
  for(const a of card.querySelectorAll('[data-tab]'))a.onclick=()=>{
    sound.hit('ui');card.scrollTop=0;hall(+a.dataset.tab);
  };
  for(const a of card.querySelectorAll('[data-hero]'))a.onclick=()=>{
    selected=+a.dataset.hero;sound.hit('ui');hall();
  };
  for(const a of card.querySelectorAll('[data-diff]'))a.onclick=()=>{
    memory.difficulty=Number(a.dataset.diff);save();sound.hit('ui');hall();
    card.querySelector('[data-diff="'+memory.difficulty+'"]').focus({preventScroll:true,focusVisible:false});
  };
  if($('#deploy'))$('#deploy').onclick=()=>start(selected);
  if($('#reset'))$('#reset').onclick=()=>{
    if(!refund){hall(1,'可免费重置，保留全部已获点数。',true);return}
    memory.ranks.fill(0);save();sound.hit('ui');hall(1,'天赋已重置，点数全部退还');
  };
  for(const a of card.querySelectorAll('[data-learn]'))a.onclick=()=>{
    const [b,i]=a.dataset.learn.split(',').map(Number);
    if(learn(memory,b,i)){save();sound.hit('level');hall(1,'已点亮 · '+branches[b].nodes[i][1])}
  };
  for(const a of card.querySelectorAll('[data-gear]'))a.onclick=()=>{
    const i=+a.dataset.gear;
    if(wear(memory,i)){save();sound.hit('ui');hall(2,(memory.worn.includes(i)?'已穿戴 · ':'已卸下 · ')+arsenal[i][0])}
  };
}
function openHall(tab){selected=memory.active;sound.unlock();sound.hit('ui');hall(tab)}
$('#talents').onclick=()=>openHall(1);
$('#vault').onclick=()=>openHall(2);

$('#sound').onclick=()=>{sound.toggle();soundLabel();memory.sound=sound.on;save()};
if(!document.fullscreenEnabled)$('#full').hidden=true;
$('#full').onclick=async()=>{
  try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
  catch{$('#full').hidden=true}
};
document.addEventListener('fullscreenchange',()=>{
  const b=$('#full');b.title=document.fullscreenElement?'退出全屏':'全屏';b.setAttribute('aria-label',b.title);
});
function clearInput(){
  keys.clear();stick=null;jump=false;attack=false;attackPointer=null;dash=false;awaken=false;$('#stick').hidden=true;
}
function dialog(name,html){
  page=name;overlay.hidden=false;clearInput();
  card.className=name==='choice'?'pick':name==='hall'?'hall':'';
  card.innerHTML=html;card.scrollTop=0;
  hud.inert=true;title.inert=true;$('#system').inert=true;
  card.querySelector('button')?.focus({preventScroll:true,focusVisible:false});
}
function closeDialog(){
  card.innerHTML='';overlay.hidden=true;
  hud.inert=false;title.inert=false;$('#system').inert=false;
  page=game?'play':'home';prev=performance.now();acc=0;
}
function home(){
  cancelAnimationFrame(frameId);
  game=null;clearInput();closeDialog();stats();canvas.hidden=hud.hidden=$('#pause').hidden=true;title.hidden=false;$('#guide').hidden=false;
}
const closeButton='<button class="close round" title="关闭" aria-label="关闭">'+icon('close')+'</button>';
const row=(img,h,desc)=>'<div class="row">'+img+'<div><h3>'+h+'</h3><p>'+desc+'</p></div></div>';
function guide(){
  dialog('guide',closeButton+'<h2 id="heading">巡夜指南</h2><div class="rows">'+
    row(icon('clock'),'守住长街','1 分 35 秒狱门牛将冲入街道，击败可得额外装备。第 4 分钟魇王登场，牛将若尚未被击败将撤退。破晓前击败魇王即可通关。')+
    row(icon('wind'),'走位与冲刺','WASD、方向键或拖动屏幕跑步。空格可在地面或空中冲刺。按 Esc 暂停并调整自动普攻。')+
    row(icon('jump'),'跃上屋顶','向左右两侧的金边屋顶跑，按 K 起跳，空中再按 K 二段跳。脚下虚线指向落点。屋顶能落脚，落稳后恢复两次跳跃。可以从屋檐下穿行。')+
    row(icon('sword'),'普通攻击','开场就能按 J，长按连续普攻，第三击造成 185% 伤害并击退小怪。空中按 J 可向下攻击。默认会在近身时自动出招，按 T 切换。')+
    row(icon('fire'),'地面预警','红圈表示砸地或破土，长条表示冲锋和裂地斩，扇形表示横扫。跳到足够高处能避开贴地攻击。带下落箭头的陨火和鬼火雨会贯穿高处，需跑开或冲刺。血鸦和咒僧会追击屋顶上的人。')+
    row(icon('clock'),'攻速、施法与冷却','疾刃加快近战、飞剑和星刃。瞬诀缩短引雷、流火、震铃的施法前摇，加快炎甲与觉醒连击。寸晷缩短术法冷却。四种心法均不占术法或法器栏。')+
    row(icon('seal'),'三符成阵','沿途自动落符，第三符引爆阵内与边线的敌人。转弯扩大覆盖，借符阵破除金圈伏兵的护甲。')+
    row(icon('sword'),'术法进阶','各角色自带一门自动术法。拾取青色灵晶升级，绿色十字回血。8 级后每 3 级选卡一次，直到 59 级或魇王现身。数字键 1 / 2 / 3 或点击选择。最多携带三门术法和三件法器。')+
    row(icon('bolt'),'觉醒技','本局升至 60 级解锁。此后每击杀一只小怪蓄能 1 点，满 '+ENERGY+' 点按 Q 或点觉醒按钮。释放后可重新蓄能。')+
    row(icon('sword'),'连斩与破军','在右侧计时条耗尽前继续斩鬼。10 连斩自动拾取全场物品 2 秒，每局首次 30 连斩多一次换牌。每满 100 连斩，伤害提高 20%，持续 4 秒。')+
    row(icon('wind'),'精准闪避','冲刺穿过飞弹或爆炸可返还 0.6 秒冲刺冷却。一次结阵斩杀 5 只鬼，立刻刷新冲刺。')+
    row(icon('seal'),'巡夜功绩','单阵斩杀 5 只、单次觉醒斩杀 15 只或造成 3000 有效伤害，两项功绩每局各奖励一件装备。按 Esc 查看进度。')+
    row(icon('star'),'本局词条','简单无词条，普通、困难、地狱分别抽取 1、2、3 条。所有词条均为负面效果。暂停可查看详情。')+
    row(icon('reach'),'射程与贯穿','射程影响远程锁定、弹道距离、引雷跳跃距离及炎甲半径。每点贯穿让飞剑和镜光多命中一人，引雷多跳一次。三阶飞剑基础命中数增至两人。')+
    row(icon('shield'),'抵御伤害','先按比例减伤，再扣除防御值。归元镜吸收部分伤害后，玄水盾抵消剩余伤害。紫环表示蓄力，蓝环表示护盾。')+
    row(icon('case'),'拾取战利品','装备拾取时自动暂停，可查看换装前后的属性。按 E 穿戴或合并，R 放入包裹，也可放弃。紫装和橙装放弃前需确认。符纸和珍宝自动生效，不占格子。')+
    row(icon('case'),'随身包裹','按 B 或点击包裹管理 4 格备用装备。包满时可直接交换穿戴，或选一件移出。只有身上和包裹里的战利品会入库，舍弃不影响原有收藏。')+
    row(icon('shield'),'装备强化','武器、衣服、饰品各穿一件。收下同名装备立即合并，保留最高品质。换装提高生命上限时不会回复当前生命。首件为 1 级，再收集两件升到 2 级，此后每升一级多需一件。')+
    row(icon('tree'),'局外成长','累计斩鬼 50 / 200 只，分别解锁沈霁和岳峥。每斩 150 只得 1 点天赋，每次通关额外获得 2 点。试用不计奖励。')+
    '</div><div class="actions"><button class="brush" id="begin">'+icon('sword')+'开始巡夜</button></div>');
  $('.close').onclick=closeDialog;$('#begin').onclick=()=>openHall(0);
}
function illustration(i,caption){
  const tech=awakenings[i];
  return '<div class="splash splash'+i+'" style="--hue:'+tech.color+'"><div><small>'+caption+'</small><b>'+tech.name+'</b><span>'+tech.line+'</span></div></div>';
}
function codex(monsters=false){
  const loot=monsters==='loot';
  const rows=monsters==='awaken'?'<p class="gallery-note">每局 60 级解锁，斩鬼蓄能满 '+ENERGY+' 点后按 Q 释放。</p>'+
    awakenings.map((a,i)=>'<section class="page-art">'+illustration(i,heroes[i].name+'　·　'+heroes[i].role)+'<p>'+a.detail+'</p></section>').join(''):loot?[...timedKeys,...rareKeys].map(k=>{
    const x=items[k];
    return row('<span class="loot-mark" style="color:'+x.color+'">'+x.glyph+'</span>',x.name,x.desc+(x.duration?'，持续 '+x.duration+' 秒。':'，上限 3 层。'));
  }).join('')+row(icon('case'),'装备光柱','白、绿、蓝、紫、橙五种品质。简单最高绿，普通最高蓝，困难最高紫，地狱最高橙。魇王必掉一件本难度范围内的装备。'):monsters?foes.map((f,i)=>row('<i class="monster foe'+i+'"></i>',f.name,f.note)).join(''):
    weapons.map((k,i)=>{
      const s=catalog[k],r=catalog[relics[i]];
      return row('<span style="color:'+s.color+';font-size:29px">'+icon(s.icon)+'</span>',s.name+' ＋ '+r.name+'　·　'+s.evo+' <small class="tag">'+category(k)+'</small>',
      s.detail+r.detail+'<br><b>进化</b>　'+s.power);
    }).join('');
  dialog('codex',closeButton+'<h2 id="heading">巡夜图鉴</h2><div class="tabs"><button id="arts" class="'+(!monsters?'selected':'')+'">术法进化</button><button id="ghosts" class="'+(monsters===true?'selected':'')+'">百鬼录</button><button id="lootBook" class="'+(loot?'selected':'')+'">道具录</button><button id="awakeBook" class="'+(monsters==='awaken'?'selected':'')+'">觉醒录</button></div>'+
    (!monsters?'<p class="summary">四阶术法搭配对应的二阶法器，立即进化。</p>':'')+'<div class="rows">'+rows+'</div>');
  $('#awakeBook').onclick=()=>codex('awaken');$('#arts').onclick=()=>codex();$('#ghosts').onclick=()=>codex(true);$('#lootBook').onclick=()=>codex('loot');$('.close').onclick=closeDialog;
}
$('#guide').onclick=guide;$('#codex').onclick=()=>codex();
function banner(str,time=1.75){
  $('#message').hidden=false;$('#message').textContent=str;toastEnd=game.time+time;
}
const gearArt=id=>'<i class="gear-art gear'+id+'" aria-hidden="true"></i>';
function rollRun(id){
  let g;
  for(let i=0;i<12;i++){
    g=new Run((Math.random()*0x100000000)>>>0,memory,id);
    const pattern=g.omens.map(o=>o.key).sort().join();
    if(!pattern||pattern!==lastOmens)break;
  }
  lastOmens=g.omens.map(o=>o.key).sort().join();return g;
}
let lastOmens='';
function omenList(g){
  if(!g.omens.length)return '';
  return '<div class="omens">'+g.omens.map(o=>'<div class="omen"><span>'+icon(o.icon)+'</span><b>'+o.name+'</b><div><p>'+o.risk+'</p></div></div>').join('')+'</div>';
}
function actionStats(g){
  const rows=[['近战伤害',Math.round(g.baseDamage*g.power)],['伤害倍率','×'+g.power.toFixed(2)],
    ['暴击率',Math.round(g.critChance*100)+'%'],['暴击倍率',g.critPower.toFixed(2)+' 倍'],
    ['移动速度',Math.round(g.moveSpeed)],['攻速',Math.round(g.attackSpeed*100)+'%'],
    ['施法速度',Math.round(g.castSpeed*100)+'%'],['冷却缩减',Math.round((1-g.cdFactor)*100)+'%']];
  return '<div class="action-stats">'+rows.map(([k,v])=>'<div>'+k+'<b>'+v+'</b></div>').join('')+'</div>';
}
function actionReport(g){
  return '<div class="action-report"><span>有效伤害 <b>'+g.damageTotal.toLocaleString('zh-CN')+'</b></span><span>暴击 <b>'+g.crits+'</b> 次</span><span>单次最高 <b>'+g.topHit.toLocaleString('zh-CN')+'</b></span>'+
    (g.vaults?'<span>凌空闪避 <b>'+g.vaults+' 次</b></span>':'')+
    (g.midResult==='defeated'?'<span>狱门牛将 <b>已斩杀</b></span>':g.midResult==='escaped'?'<span>牛将已撤退</span>':'')+'</div>';
}
function attributes(g){
  const stats=['贯穿 +'+g.pierce,'射程 '+g.range+(g.reach?' (+'+g.reach+'%)':''),'防御 '+g.armor,'减伤 '+g.mitigation+'%'];
  if(g.barrierMax)stats.push('护盾 '+g.barrier+'/'+g.barrierMax);
  if(g.skills.mirror)stats.push('蓄力 '+g.charge+'/18');
  return '<div class="attributes">'+stats.map(v=>'<span>'+v+'</span>').join('')+'</div>';
}
function preview(g){
  dialog('omens','<p class="kicker">'+g.hero.name+'　·　'+g.difficulty.name+'　·　'+g.omens.length+' 条负面词条</p>'+
     '<h2 id="heading">今夜异象</h2>'+omenList(g)+
     '<p class="omen-hint">负面词条全程生效，暂停时可再次查看。</p>'+
     '<div class="actions"><button id="enter" class="brush">'+icon('sword')+'踏入长街</button><button id="returnHall" class="plain">返回整备</button></div>');
  $('#enter').onclick=()=>{sound.hit('ui');closeDialog()};
  $('#returnHall').onclick=()=>{home();openHall(0)};
}
async function start(id=memory.active){
  if(waiting)return;
  waiting=true;sound.unlock();sound.hit('ui');
  const label=$('#play').innerHTML;
  $('#play').textContent='点灯中…';
  const deploy=$('#deploy');
  if(deploy&&!assetsOK)deploy.textContent='点灯中…';
  try{await ready}
  catch{
    waiting=false;$('#play').innerHTML=label;
    dialog('error','<h2 id="heading">画面未能载入</h2><div class="actions"><button id="reload" class="brush">重新载入</button></div>');
    $('#reload').onclick=()=>location.reload();return;
  }
  waiting=false;$('#play').innerHTML=label;
  const trial=!unlocked(memory,id);
  if(!trial){memory.active=id;save()}
  game=rollRun(trial?id:null);view.reset();view.resize();
  $('#cutin').hidden=true;cutUntil=0;
  const btn=$('#awakening'),tech=awakenings[game.heroIndex];
  btn.style.setProperty('--hue',tech.color);btn.querySelector('b').textContent=tech.name;
  btn.title=tech.detail;
  $('#portrait').className='actor'+game.hero.art;
  $('#guide').hidden=true;$('#found').hidden=true;foundUntil=0;gearQueue=[];gearShowing=false;praise.reset();
  clearInput();closeDialog();title.hidden=true;canvas.hidden=hud.hidden=$('#pause').hidden=false;
  $('#message').hidden=true;toastEnd=0;$('#boss').hidden=true;
  loadout();updateHud();view.frame(game,0);cancelAnimationFrame(frameId);frameId=requestAnimationFrame(loop);
  if(game.omens.length)preview(game);
}
$('#play').onclick=()=>openHall(0);
function loadout(){
  const s=game.skills;
  $('#loadout').innerHTML=[weapons,relics].map((list,idx)=>list.filter(k=>s[k]).map((k,i)=>{
    const adv=evolved(s,k),title=(adv?catalog[k].evo:catalog[k].name)+' · '+s[k]+' 阶';
    return '<div title="'+title+'" aria-label="'+title+'" class="slot '+(adv?'advanced ':'')+(idx&&!i?'gap':'')+'" style="--accent:'+catalog[k].color+'">'+icon(catalog[k].icon)+'<b>'+(adv?'✦':s[k])+'</b></div>';
  }).join('')).join('');
}
let foundUntil=0,gearQueue=[],gearShowing=false;
function gained(v){
  if(gearShowing&&foundUntil>game.time){
    if(v.gear!==undefined)gearQueue.push(v);
    return;
  }
  gearShowing=v.gear!==undefined;
  const el=$('#found');el.hidden=false;el.textContent=v.title;
  if(gearShowing){
    el.insertAdjacentHTML('afterbegin',gearArt(v.gear));
    el.insertAdjacentHTML('beforeend','<small>'+(game.trial?'试用 · 不计入装备库':v.detail)+'</small>');
    sound.hit(v.tier>=3?'epic':v.improved?'forge':'heal');
  }else sound.hit('heal');
  el.style.color=gradeColors[v.tier]||'';foundUntil=game.time+(gearShowing?1.8:1.25);
}
function lootSummary(){
  const g=game;
  const rare=rareKeys.filter(k=>g.rare[k]).map(k=>items[k].name+' × '+g.rare[k]).join('　');
  const stacks=new Map();
  for(const d of g.bag){
    const item=stacks.get(d.id)||{id:d.id,tier:-1,count:0};
    item.count++;item.tier=Math.max(item.tier,d.tier);stacks.set(d.id,item);
  }
  const equipment=[...stacks.values()].map(d=>'<span style="color:'+gradeColors[d.tier]+'">'+gearArt(d.id)+grades[d.tier]+' · '+arsenal[d.id][0]+' ×'+d.count+'</span>').join('　');
  return '<div class="spoils">'+(rare?'<p>'+rare+'</p>':'')+(equipment?'<p>'+equipment+'</p>':'')+'</div>';
}
function updateHud(){
  const g=game,p=g.p;
  write('#lv','Lv. '+g.level);write('#vital',p.hp+' / '+p.max);
  $('#hp').style.transform='scaleX('+p.hp/p.max+')';
  $('#xp').style.transform='scaleX('+(g.level===99?1:Math.min(1,g.xp/g.need))+')';
  write('#time',clock(Math.ceil((g.trial?TRIAL:DURATION)-g.time)));
  write('#period',g.difficulty.name+' · '+(g.trial?'试用':g.boss?'封印':'距破晓'));
  write('#kills span',g.kills);
  write('#satchel b',g.pack.length+'/'+PACK_SIZE);
  $('#satchel').classList.toggle('limit',g.pack.length>=PACK_SIZE);
  const btn=$('#awakening'),locked=g.level<AWAKEN_LEVEL,full=!locked&&g.energy>=ENERGY&&!g.ultimate;
  btn.disabled=!full;btn.classList.toggle('ready',full);btn.classList.toggle('locked',locked);
  btn.style.setProperty('--fill',100*(locked?g.level/AWAKEN_LEVEL:g.energy/ENERGY)+'%');
  write('#awakening span',locked?'60 级解锁':full?'Q · 释放':g.ultimate?'觉醒中':g.energy+' / '+ENERGY);
  write('#awakening small',locked?'觉醒':full?'蓄能已满':'斩鬼蓄能');
  if(g.time>=cutUntil)$('#cutin').hidden=true;
  const count=Object.values(g.rare).reduce((a,b)=>a+b,0);
  const text=[g.barrierMax?'护盾 '+g.barrier+'/'+g.barrierMax:'',g.skills.mirror?'蓄力 '+g.charge+'/18'+(g.charge?' ('+Math.ceil(g.releaseAt-g.time)+'s)':''):'',count?'珍宝 '+count:'',...timedKeys.filter(k=>g.active(k)).map(k=>items[k].name+' '+Math.ceil(g.buffs[k]-g.time)+'s')].filter(Boolean).join('　');
  write('#runLoot',text);$('#runLoot').hidden=!text;
  if(foundUntil<=g.time){
    if(gearQueue.length)gained(gearQueue.shift());
    else $('#found').hidden=true;
  }
  praise.update(g);
  const chief=g.chief;
  $('#boss').hidden=!chief;
  if(chief){
    $('#boss i').style.transform='scaleX('+Math.max(0,chief.hp/chief.max)+')';
    write('#boss b',(chief.type===6?'狱门牛将':g.fury?'魇王 · 狂暴':'魇王')+'　'+Math.ceil(100*chief.hp/chief.max)+'%');
    $('#boss').classList.toggle('furious',g.fury);
  }
  const incoming=g.risks.filter(m=>m.owner?.chief||['burrow','meteor','rain','stomp','claw'].includes(m.kind)).sort((a,b)=>a.ttl-b.ttl)[0];
  $('#warning').hidden=!incoming;
  if(incoming)write('#warning',({rush:'冲锋',glaive:'横扫',reap:'斩魂',rift:'裂地斩',burrow:'破土',meteor:'陨火 · 横移',rain:'鬼火雨 · 横移',stomp:'践踏',claw:'挥爪'}[incoming.kind]||'危险')+'  '+incoming.ttl.toFixed(1)+' 秒');
  const next=g.swings%3+1;
  $('#air').hidden=!p.roof&&p.grounded;
  write('#air',p.roof?'屋顶 · 跳跃恢复':p.jumps<2?'腾空 · 可二段跳':'二段跳');
  $('#jump').classList.toggle('spent',p.jumps===2);
  $('#jump').classList.toggle('second',!p.grounded&&p.jumps<2);
  write('#jump small',p.grounded?'K · 跳跃':p.jumps<2?'K · 二段跳':'已腾空');
  $('#attack').classList.toggle('swinging',!!g.strike&&g.time<g.strike.end);
  write('#attack small',g.autoBasic?'J · 自动':'J · 手动');
  write('#combo b',next===3?'下次重击':'普攻连击');
  $('#combo').classList.toggle('heavy',next===3);
  $('#combo').style.setProperty('--meter',Math.min(1,Math.max(0,1-(g.nextSwing-g.time)*g.attackSpeed/(g.swings%3?.63:.86))));
  for(const [i,node] of [...$('#combo div').children].entries())node.classList.toggle('lit',next>i);
  $('#dash').style.setProperty('--progress',((1-p.cool/g.dashTime)*100)+'%');
  $('#dash').classList.toggle('busy',p.cool>0);
  write('#dash span',p.cool>0?p.cool.toFixed(1):'');
  if(g.time>toastEnd)$('#message').hidden=true;
  const touch=matchMedia('(pointer: coarse)').matches;
  const hint=g.time<5?(touch?'左右跑，点两次跳跃上屋顶':'向左右跑　·　K 跳跃，空中再按一次') :g.time<10?(touch?'跳过红圈　·　长按普攻':'跳过红圈　·　空格冲刺　·　J 普攻'):g.time<16?'转弯布下三张灵符　·　结阵破除金圈护甲':g.time<22?'10 连斩聚灵　·　首次 30 连斩多一次换牌':g.time<30?'靠近光柱暂停选装 · B 打开包裹':g.time>230&&g.time<BOSS_AT?'魇王将至　·　可保留觉醒技迎战':'';
  $('#brief').hidden=!hint||g.time<5&&g.firstRoof;write('#brief',hint);
}
let bagBack='play';
function showPickup(after,action='',selected=-1){
  const g=game,p=inspectPickup(g);
  if(!p){after();return}
  const {offer,equipFull,storeFull}=p;
  dialog('pickup',pickupView(g,action,selected));card.classList.add('satchel');
  if(!action)sound.hit(offer.tier>=3?'epic':'ui');
  for(const b of card.querySelectorAll('[data-select]'))b.onclick=()=>showPickup(after,action,+b.dataset.select);
  for(const b of card.querySelectorAll('[data-act]'))b.onclick=()=>{
    if(page!=='pickup'||g.pendingGear[0]!==offer||!card.contains(b))return;
    const act=b.dataset.act;
    if(act==='cancel'){showPickup(after);return}
    if(act==='equip'&&equipFull||act==='store'&&storeFull||act==='pass'&&offer.tier>=3){
      showPickup(after,act);return;
    }
    const decision=act==='confirm'?action:act;
    if(!decideGear(g,decision,selected))return;
    sound.hit(decision==='pass'?'ui':offer.improved?'forge':'heal');
    updateHud();showPickup(after);
  };
}
function leaveBag(){
  if(bagBack==='pause'){page='play';pause()}
  else closeDialog();
}
function showBag(sel=null,confirm=false,msg=''){
  const g=game;
  if(!g||g.mode!=='play'||g.pendingGear.length||!['play','pause','bag'].includes(page))return;
  if(page!=='bag')bagBack=page;
  if(sel===null)sel=g.pack[0]??g.previewGear.worn.find(id=>id>=0)??-1;
  dialog('bag',packView(g,sel,confirm,msg));card.classList.add('satchel');
  for(const b of card.querySelectorAll('[data-select]'))b.onclick=()=>showBag(+b.dataset.select);
  for(const b of card.querySelectorAll('[data-act]'))b.onclick=()=>{
    const act=b.dataset.act;
    if(page!=='bag'||!card.contains(b))return;
    if(act==='leave'){leaveBag();return}
    if(act==='cancel'){showBag(sel);return}
    if(act==='discard'){showBag(sel,true);return}
    if(!manageGear(g,act==='confirm'?'discard':act,sel))return;
    sound.hit('ui');updateHud();
    const label={equip:'已穿戴',store:'已卸入包裹',confirm:'已移出包裹'}[act];
    showBag(act==='confirm'?null:sel,false,label+' · '+arsenal[sel][0]);
  };
}
$('#satchel').onclick=()=>showBag();

function showChoice(){
  const g=game,s=g.skills;
  let html='<p class="kicker">修为提升　·　LV. '+g.level+'</p><h2 id="heading">择一修习</h2>'+attributes(g)+'<div class="choices">';
  for(const [i,k] of g.choices.entries()){
    const v=catalog[k],rank=(s[k]||0)+1,w=weapons.includes(k)?k:mate(k),m=mate(k);
    const evo=w&&!evolved(s,w)&&evolved({...s,[k]:rank},w);
    const info=w?category(k)+' · '+(rank>1?rank+' 阶':'新习'):techniques.includes(k)?'心法 · '+rank+' 阶':'额外奖励';
    let hint=techniques.includes(k)?'立即生效 · 不占栏位':'立即生效';
    if(w){
      const otherList=weapons.includes(m)?weapons:relics;
      const full=!s[m]&&otherList.filter(q=>s[q]).length>=3;
      hint=evo?'进化 · '+catalog[w].evo:evolved(s,w)?catalog[w].evo+' · 已进化':full?'配对栏位已满':'配对 · '+catalog[m].name+' '+Math.min(s[m]||0,m===w?4:2)+'/'+(m===w?4:2)+' 阶';
    }
    html+='<button class="option" style="--accent:'+v.color+'"><span class="numb">'+(i+1)+'</span><small>'+info+'</small><span class="symbol">'+icon(v.icon)+'</span><h3>'+v.name+'</h3><p>'+(evo?catalog[w].power:v.detail)+'</p><em>'+hint+'</em></button>';
  }
  html+='</div><button id="reroll" class="plain" '+(!g.rerolls?'disabled':'')+'>'+icon('retry')+'换一批（剩余 '+g.rerolls+' 次）</button>';
  dialog('choice',html);levelAt=performance.now();
  card.querySelectorAll('.option').forEach((b,i)=>b.onclick=()=>choose(i));
  $('#reroll').onclick=()=>{g.reroll();showChoice()};
}
function choose(i){
  if(page!=='choice'||performance.now()-levelAt<80)return;
  game.choose(i);sound.hit('ui');loadout();closeDialog();
}
function numbers(){
  return '<div class="ending">'+[['巡夜时长',clock(game.time)],['斩鬼',game.kills],['结阵',game.seals],['阵杀',game.sealKills]].map(([l,n])=>'<span>'+l+'<strong>'+n+'</strong></span>').join('')+'</div>';
}
function buildText(){
  const s=game.skills;return [...weapons,...relics,...techniques].filter(k=>s[k]).map(k=>evolved(s,k)?catalog[k].evo:catalog[k].name+' '+s[k]+'阶').join('　');
}
function finish(){
  const g=game,won=g.mode==='won',retreat=g.mode==='retreat',id=heroes.indexOf(g.hero);
  sound.hit(g.mode);
  const rewards=settle(memory,g);
  if(rewards)save();
  let report=g.trial?'试用不计入战绩与奖励。再斩 '+Math.max(0,g.hero.unlock-memory.total)+' 只鬼即可解锁。':
    '累计斩鬼 '+memory.total+'　·　获得 '+rewards.points+' 点天赋　·　装备新增或提升 '+rewards.improved.length+' 件';
  if(rewards)report+='<br>本局保留 '+g.bag.length+' 件　·　放弃 '+g.passed+' 件';
  if(rewards?.consumed)report+='<br>同名装备已合并 '+rewards.consumed+' 件';
  if(rewards?.levels.length)report+='　'+rewards.levels.map(i=>arsenal[i][0]+' Lv.'+forging(memory,i).level).join('、');
  if(rewards?.unlocks.length)report+='<br>新角色解锁　'+rewards.unlocks.join('、');
  if(rewards?.records.length)sound.hit('record');
  const heading=g.trial?'试用结束':won?'长街复明':retreat?'收队归司':'巡夜未竟';
  dialog('end','<p class="kicker">'+g.hero.name+'　·　'+g.reason+'</p><h2 id="heading">'+heading+'</h2>'+numbers()+actionReport(g)+honors(g,rewards?.records)+
    '<p class="omens-end">'+'Lv.'+g.level+'　·　觉醒 '+g.casts+' 次　·　'+g.difficulty.name+'　·　'+(g.omens.map(o=>o.name).join(' / ')||'无词条')+'</p>'+
    '<p class="summary">'+buildText()+'</p>'+lootSummary()+'<p class="reward">'+report+'</p>'+(g.trial?'':nextGoal(memory))+
    '<div class="actions"><button id="again" class="brush">'+(g.trial?'再试一次':'再巡一夜')+'</button><button id="prepare" class="plain">整备与选角</button><button id="back" class="plain">返回主界面</button></div>');
  card.classList.add('report-card');
  $('#back').onclick=home;$('#again').onclick=()=>start(id);$('#prepare').onclick=()=>{home();openHall(0)};
}
function pause(){
  if(page==='pause'){closeDialog();return}
  if(page!=='play')return;
  dialog('pause','<p class="kicker">'+game.hero.name+'　·　'+game.hero.gift+'　·　'+game.difficulty.name+(game.trial?'　试用':'')+'</p><h2 id="heading">巡夜暂停</h2>'+numbers()+actionStats(game)+actionReport(game)+honors(game,[],memory.best)+attributes(game)+omenList(game)+lootSummary()+'<p class="summary">'+buildText()+'</p><p>'+awakenings[game.heroIndex].name+'　·　'+(game.level<AWAKEN_LEVEL?'60 级解锁':game.energy+' / '+ENERGY+'　按 Q 释放')+'</p>'+
    '<p class="control-line">跑步 WASD　普攻 J　跳跃 K × 2　冲刺 空格　觉醒 Q　<button id="autoToggle" class="plain"></button></p>'+
    '<div class="actions"><button id="resume" class="brush">继续巡夜</button><button id="checkBag" class="plain">随身包裹　'+game.pack.length+'/'+PACK_SIZE+'</button><button id="exit" class="plain">提前收队</button></div>');
  card.classList.add('report-card');
  const autoLabel=()=>{write('#autoToggle','自动普攻 '+(game.autoBasic?'开':'关')+'　T');$('#autoToggle').setAttribute('aria-pressed',String(game.autoBasic))};
  $('#resume').focus({preventScroll:true});autoLabel();$('#autoToggle').onclick=()=>{toggleBasic();autoLabel()};
  $('#checkBag').onclick=()=>showBag();
  $('#resume').onclick=closeDialog;$('#exit').onclick=()=>{
    dialog('exit','<h2 id="heading">提前收队？</h2><p class="summary">'+(game.trial?'本次试用不计奖励。':'结束本局，保留已斩鬼数、穿戴方案和包裹里的装备。')+'</p><div class="actions"><button id="resume" class="brush">继续巡夜</button><button id="back" class="plain">确认收队</button></div>');
    $('#resume').onclick=closeDialog;$('#back').onclick=()=>{game.mode='retreat';game.reason='提前收队';finish()};
  };
}
$('#pause').onclick=pause;
overlay.addEventListener('click',e=>{if(e.target===overlay&&['guide','codex','hall'].includes(page))closeDialog()});
function toggleBasic(){
  game.autoBasic=memory.autoBasic=!game.autoBasic;save();
  if(page==='play')banner(game.autoBasic?'自动普攻开启':'手动普攻 · 长按 J 连击',1.2);
}
function input(){
  const down=(a,b)=>Number(keys.has(a)||keys.has(b));
  const d={x:down('KeyD','ArrowRight')-down('KeyA','ArrowLeft'),y:down('KeyS','ArrowDown')-down('KeyW','ArrowUp'),dash,awaken,jump,attack:attack||keys.has('KeyJ')||attackPointer!==null};
  if(stick&&Math.hypot(stick.x,stick.y)>5){d.x=stick.x;d.y=stick.y}
  dash=false;awaken=false;jump=false;attack=false;return d;
}
window.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  const code=e.code;
  if(page==='pickup'||page==='bag'){
    if(code==='Space'||e.repeat&&code==='Enter'){e.preventDefault();return}
    const cancel=card.querySelector('[data-act="cancel"]');
    if(code==='Escape'||code==='KeyB'){
      if(!e.repeat){
        if(cancel)cancel.click();
        else if(page==='bag')leaveBag();
      }
      e.preventDefault();return;
    }
    if(page==='pickup'&&!e.repeat&&!cancel&&['KeyE','KeyR'].includes(code)){
      e.preventDefault();card.querySelector(code==='KeyE'?'[data-act="equip"]':'[data-act="store"]')?.click();
    }
    return;
  }
  if(code==='KeyT'&&['play','pause'].includes(page)){
    e.preventDefault();if(!e.repeat){if(page==='pause')$('#autoToggle').click();else toggleBasic()}return;
  }
  if(code==='KeyB'&&['play','pause'].includes(page)){
    e.preventDefault();if(!e.repeat)showBag();return;
  }
  if(code==='Escape'||code==='KeyP'){
    if(!e.repeat){
      if(['play','pause'].includes(page))pause();
      else if(page==='omens')$('#returnHall').click();
      else if(['guide','codex','exit','hall'].includes(page))closeDialog();
    }
    e.preventDefault();return;
  }
  // Never let a dash key select whichever card just received focus.
  if((page==='choice'||page==='awoken')&&code==='Space'){e.preventDefault();return}
  if(page==='choice'&&/^(Digit|Numpad)[123]$/.test(code)){if(!e.repeat)choose(+code.slice(-1)-1);return}
  if(page!=='play')return;
  if(code==='KeyK'){e.preventDefault();if(!e.repeat)jump=true;return}
  if(code==='KeyJ'){e.preventDefault();if(!e.repeat){keys.add(code);attack=true}return}
  if(code==='KeyQ'&&!e.repeat){e.preventDefault();awaken=true;return}
  if(['Space','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyW','KeyA','KeyS','KeyD'].includes(code)){
    e.preventDefault();keys.add(code);if(code==='Space'&&!e.repeat)dash=true;
  }
});
window.addEventListener('keyup',e=>keys.delete(e.code));
canvas.onpointerdown=e=>{
  if(page!=='play'||stick||e.button!==0)return;
  canvas.setPointerCapture(e.pointerId);
  stick={id:e.pointerId,x0:e.clientX,y0:e.clientY,x:0,y:0};
  $('#stick').hidden=false;$('#stick').style.left=e.clientX+'px';$('#stick').style.top=e.clientY+'px';
  $('#stick i').style.transform='none';
};
canvas.onpointermove=e=>{
  if(stick?.id!==e.pointerId)return;
  const x=stick.x=e.clientX-stick.x0,y=stick.y=e.clientY-stick.y0;
  const scale=Math.min(1,35/(Math.hypot(x,y)||1));
  $('#stick i').style.transform='translate('+x*scale+'px,'+y*scale+'px)';
};
canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=e=>{
  if(stick?.id===e.pointerId){stick=null;$('#stick').hidden=true}
};
$('#awakening').onclick=()=>{if(page==='play')awaken=true};
const attackButton=$('#attack');
attackButton.onpointerdown=e=>{
  if(page!=='play'||e.button!==0||attackPointer!==null)return;
  e.preventDefault();attackButton.setPointerCapture(e.pointerId);attackPointer=e.pointerId;attack=true;
};
attackButton.onlostpointercapture=attackButton.onpointerup=attackButton.onpointercancel=e=>{
  if(attackPointer===e.pointerId)attackPointer=null;
};
attackButton.onclick=e=>{if(!e.detail&&page==='play')attack=true};
for(const action of ['dash','jump']){
  const trigger=()=>{if(page==='play'){if(action==='dash')dash=true;else jump=true}};
  const button=$('#'+action);
  button.onpointerdown=e=>{if(e.button===0){e.preventDefault();trigger()}};
  button.onclick=e=>{if(!e.detail)trigger()};
}
window.addEventListener('blur',()=>{clearInput();if(page==='play')pause()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&page==='play')pause()});
window.addEventListener('resize',()=>{view.resize();if(game)view.frame(game,0)});
function awakenNotice(){
  const i=game.heroIndex;
  dialog('awoken','<p class="kicker">等级 60　·　觉醒</p><h2 id="heading">'+game.hero.name+'</h2>'+
    illustration(i,'专属觉醒技')+'<p class="summary">'+awakenings[i].detail+'</p>'+
    '<p class="omen-hint">击杀小怪积攒 '+ENERGY+' 点能量。按 Q 或点击觉醒按钮释放，之后可再次蓄能。</p>'+
    '<div class="actions"><button class="brush" id="receive">继续巡夜</button></div>');
  $('#receive').onclick=closeDialog;
}
function loop(now){
  if(!game)return;
  if(page==='play'){
    // Catch up on slow frames without skipping an entire enemy wind-up after a stall.
    const dt=Math.min(.2,Math.max(0,(now-prev)/1000));
    if(!view.lowMotion&&view.stop>0){
      const stopped=Math.min(view.stop,dt);view.stop-=stopped;acc+=dt-stopped;
    }else acc+=dt;
    while(acc>=step&&game.mode==='play'&&!game.pendingGear.length){game.tick(input());acc-=step}
    let unlock=false;
    for(const e of game.events){
      view.effect(e);sound.hit(e.crit?'critical':e.heavy?'heavy':e.type);praise.effect(e,game);
      if(e.type==='land'&&e.z>0&&!game.firstRoof){game.firstRoof=true;banner('飞檐登楼 · 可再次起跳',1.2)}
      if(e.type==='midBoss')banner('狱门牛将 · 破阵而来',2);
      if(e.type==='midDown')banner('牛将伏诛 · 额外战利品',1.8);
      if(e.type==='rumble'&&game.time<7)banner('脚下裂开 · 躲开红圈',1.2);
      if(e.type==='unlock')unlock=true;
      if(e.type==='charged')banner('觉醒技就绪　·　按 Q 释放');
      if(e.type==='awaken'){
        if($('#message').textContent.startsWith('觉醒技就绪')){$('#message').hidden=true;toastEnd=0}
        const el=$('#cutin');el.innerHTML=illustration(e.hero,game.hero.name+'　·　觉醒');
        cutUntil=game.time+1.25;el.hidden=false;
      }
      if(e.type==='boss')banner('魇王降临 · 一分钟内封印',2.6);
      if(e.type==='fury')banner('魇王狂暴 · 当心咒印');
      if(e.type==='evolve')banner('进化 · '+e.title);
      if(e.type==='treasure')gained(e);
      if(e.type==='heal')banner('气血恢复',1);
      if(e.type==='ambush'&&game.time<12)banner('伏兵现身 · 走位结阵',1.6);
    }
    game.events.length=0;sound.music(game.time,!!game.chief);view.frame(game,dt);
    if(now-lastHud>40||game.mode!=='play'){updateHud();lastHud=now}
    if(game.pendingGear.length){
      showPickup(()=>{
        if(game.mode==='choice')showChoice();
        else if(game.mode!=='play')finish();
        else if(unlock)awakenNotice();
        else closeDialog();
      });
    }else if(game.mode==='choice')showChoice();
    else if(game.mode!=='play')finish();
    else if(unlock)awakenNotice();
  }
  prev=now;frameId=requestAnimationFrame(loop);
}
