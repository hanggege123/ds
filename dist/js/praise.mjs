import {chainWindow,feats} from './feedback.mjs';
import {gradeColors,heroes,MERIT,earned,unlocked} from './progress.mjs';

const medal=i=>'<i aria-hidden="true" class="medal medal'+i+'"></i>';
const line=(el,text)=>{if(el.textContent!==text)el.textContent=text};
const fmt=n=>n.toLocaleString('zh-CN');
export function honors(g,records=[],history=null){
  const b=g.best;
  const stats=['最高 '+fmt(b.chain)+' 连斩','单阵最多 '+b.seal+' 斩',b.awakening<15&&b.damage>=3000?'单次 '+fmt(b.damage)+' 伤害':'单次最多 '+b.awakening+' 斩'];
  const values=[b.chain/30,b.seal/5,Math.max(b.awakening/15,b.damage/3000)];
  const keys=['chain','seal','awakening'];
  const cards=feats.map((f,i)=>{
    const won=g.feats[i],prize=g.prizes[i],best=records.includes(keys[i]);
    const goal=won?stats[i]:f.goal;
    const extra=prize?'<em style="color:'+gradeColors[prize.tier]+'">'+prize.title+(prize.skipped?' · '+prize.detail:'')+'</em>':
      '<em>'+(won&&i&&g.trial?'试用已达成':won?f.reward:'奖励 · '+f.reward)+'</em>';
    return '<div class="honor '+(won?'won':'')+'" style="--medal:'+f.color+'">'+medal(i)+
      '<div><b>'+f.title+'</b><span>'+goal+'</span>'+extra+'</div>'+
      (best?'<small>新纪录</small>':'')+
      '<div class="goalbar"><i style="width:'+Math.min(100,values[i]*100)+'%"></i></div></div>';
  });
  return '<div class="honors">'+cards.join('')+'</div>'+
    '<div class="highs">'+[!g.feats[0]?'最高连斩 '+b.chain:'',!g.feats[1]?'单阵 '+b.seal+' 斩':'',
      '精准闪避 '+g.dodges+' 次','百斩 '+g.fevers+' 次',
      b.damage?'觉醒最高伤害 '+fmt(b.damage)+(records.includes('damage')?' · 新纪录':''):''].filter(Boolean).join('　')+'</div>'+
    (history?'<div class="personal">历史最佳　'+fmt(history.chain)+' 连斩　·　单阵 '+history.seal+' 斩　·　觉醒 '+history.awakening+' 斩</div>':'');
}

export function nextGoal(m){
  const locked=heroes.find((h,i)=>!unlocked(m,i));
  const remaining=locked?locked.unlock-m.total:MERIT-m.total%MERIT;
  const target=locked?'解锁'+locked.name:'获得 1 点天赋';
  if(!locked&&earned(m)>=18)return '';
  const pct=locked?100*m.total/locked.unlock:100*(m.total%MERIT)/MERIT;
  return '<div class="nextgoal"><span>再斩 <b>'+remaining+'</b> 只鬼可'+target+'</span><i><b style="width:'+pct+'%"></b></i></div>';
}

// Independent positions keep boss warnings, pickups and skill feedback readable together.
export class Praise {
  constructor(){
    this.panel=document.querySelector('#chain');
    this.number=this.panel.querySelector('b');
    this.bar=this.panel.querySelector('i');this.unit=this.panel.querySelector('em');
    this.note=this.panel.querySelector('small');
    this.badge=document.querySelector('#commend');
    this.flash=document.querySelector('#burst');
    this.reset();
  }
  reset(){
    this.queue=[];this.badgeEnd=0;this.flashEnd=0;this.priority=0;
    this.panel.hidden=this.badge.hidden=this.flash.hidden=true;
  }
  effect(e,g){
    if(e.type==='feat'){this.queue.push(e);return}
    let title,detail,col,priority,life;
    switch(e.type){
      case 'castResult':
        title=e.kills?'觉醒 · '+e.kills+' 斩':'觉醒命中';detail=fmt(e.damage)+' 有效伤害';col=g.hero.hue;priority=4;life=1.85;break;
      case 'vault':
        title='凌空闪避';detail='越过地面攻击';col='#90ffe4';priority=2;life=.9;break;
      case 'perfect':
        title='精准闪避';detail='冲刺冷却 −'+e.refund.toFixed(1)+' 秒';col='#8decff';priority=3;life=1.35;break;
      case 'greatSeal':
        title='一阵 '+e.kills+' 斩';detail=e.refreshed?'冲刺已就绪':'结阵破敌';col='#90ffe4';priority=2;life=1.25;break;
      case 'gather':
        title='十连斩';detail='全场拾取 2 秒';col='#a6e9dd';priority=1;life=1.15;break;
      case 'fever':
        title=fmt(e.count)+' 连斩';detail='破军 · 伤害 +20%';col='#ffd181';priority=3;life=1.35;break;
      default:return;
    }
    if(this.flashEnd>g.time&&priority<this.priority)return;
    this.priority=priority;this.flashEnd=g.time+life;
    this.flash.style.setProperty('--pulse',col);
    this.flash.innerHTML='<b>'+title+'</b><span>'+detail+'</span>';
    this.flash.hidden=false;
  }
  update(g){
    const n=g.chain,hot=g.active('fever');
    this.panel.hidden=n<2&&!hot;
    if(!this.panel.hidden){
      this.panel.classList.toggle('hot',hot);
      this.panel.classList.toggle('flow',n>=30);
      const held=n<2&&hot;
      line(this.number,held?'+20%':String(n));
      line(this.unit,held?'伤害':'连斩');
      const remaining=held?(g.buffs.fever-g.time)/4:(g.chainEnd-g.time)/chainWindow(n);
      this.bar.style.transform='scaleX('+Math.max(0,Math.min(1,remaining))+')';
      line(this.note,hot?(held?'破军 · ':'破军 +20% · ')+Math.ceil(g.buffs.fever-g.time)+' 秒':
        n<10?'10 斩 · 聚灵':n<30&&!g.feats[0]?'30 斩 · 换牌 +1':
        (Math.floor(n/100)+1)*100+' 斩 · 破军');
    }
    if(g.time>=this.flashEnd)this.flash.hidden=true;
    if(g.time>=this.badgeEnd){
      if(!this.queue.length){this.badge.hidden=true;return}
      const event=this.queue.shift(),i=event.index,f=feats[i],gear=event.gear;
      this.badge.style.setProperty('--medal',f.color);
      this.badge.innerHTML='<div>'+medal(i)+'<div><b>'+f.title+'</b><span>'+
        (gear?'<em style="color:'+gradeColors[gear.tier]+'">'+gear.title+'</em> · '+gear.detail:
         i&&g.trial?'试用功绩达成':f.reward)+'</span></div></div>';
      this.badge.hidden=false;this.badgeEnd=g.time+2.2;
    }
  }
}
