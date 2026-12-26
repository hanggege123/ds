// Profile and loot have no DOM dependency. The run holds a snapshot of the loadout.
export const heroes=[
  {name:'陆玄',role:'符剑道士',gift:'天罡印',desc:'三符阵伤害提高 15%，结阵时吸取更远的灵晶。',hp:100,speed:195,weapon:'sword',unlock:0,art:0,hue:'#ffd387'},
  {name:'沈霁',role:'奔雷女侠',gift:'惊鸿',desc:'冲刺冷却缩短 20%，冲刺引雷连击 4 个目标，优先重击魇王。',hp:90,speed:210,weapon:'spark',unlock:50,art:6,hue:'#82ede1'},
  {name:'岳峥',role:'金刚力士',gift:'撼山',desc:'受击时反震近敌并将其推开，免伤时间增加 0.15 秒。',hp:135,speed:184,weapon:'bell',unlock:200,art:7,hue:'#ffa783'}
];
export const branches=[
 {title:'破邪',hue:'#ffb189',nodes:[
   ['sword','开锋','伤害 +4%','attack',4],['seal','篆刻','阵伤 +12%','seal',12],['bolt','诛魇','对魇王伤害 +10%','boss',10]]},
 {title:'护身',hue:'#89dfcf',nodes:[
   ['jade','固本','生命上限 +10','life',10],['drop','养气','升级多回 2 点','heal',2],['shield','铁壁','减伤 8%','guard',8]]},
 {title:'御风',hue:'#a8cbff',nodes:[
   ['star','聚灵','拾取距离 +25','pull',25],['wind','凌波','冲刺冷却 −10%','dash',10],['retry','问卜','每局多换牌 1 次','roll',1]]}
];
// Keep the nine saved IDs stable. The former seal slot becomes the weapon slot.
export const slots=['武器','衣服','饰品'];
export const arsenal=[
  ['赤霄剑','sword','伤害','attack',[1,2,3,5,8],1],
  ['玄月刀','seal','符阵伤害','seal',[4,6,8,13,20],2],
  ['镇妖锤','bolt','对魇王伤害','boss',[2,4,6,10,16],2],
  ['玄铁甲','shield','减伤','guard',[1,2,3,5,8],1],
  ['赤霞衣','jade','生命上限','life',[4,6,8,14,20],3],
  ['逐月袍','wind','移速','speed',[1,2,3,5,7],1],
  ['引魂铃','bell','拾取距离','pull',[10,15,20,35,50],5],
  ['流光珠','clock','术法冷却','cool',[1,2,3,5,8],1],
  ['追风结','star','冲刺冷却','dash',[2,4,6,10,15],1]
];
export const grades=['白色','绿色','蓝色','紫色','橙色'];
export const gradeColors=['#f1f2f5','#8cef96','#7bbdff','#d299ff','#ff9a47'];
const extras={0:['pierce','贯穿',1],1:['critical','暴击率',5],2:['multiplier','暴击倍率',25],5:['haste','攻速',10],6:['reach','射程',15],7:['casting','施法速度',15]};
// Quality and reinforcement advance independently. A higher quality copy never erases progress.
export function forging(m,id){
  let level=1,count=m.copies[id];
  while(level<10&&count>=level+1){count-=level+1;level++}
  return {level,count,need:level===10?0:level+1};
}
const gearValue=(id,tier,level)=>arsenal[id][4][tier]+arsenal[id][5]*(level-1);
export const gearLine=(id,tier,level=1)=>{
  const [, ,label,key]=arsenal[id],extra=extras[id];
  return label+(['cool','dash'].includes(key)?' −':' +')+gearValue(id,tier,level)+(['life','pull'].includes(key)?'':'%')+
    (extra?' · '+extra[1]+' +'+extra[2]+(id===0?'':'%'):'');
};
export const items={
  fury:{name:'烈阳符',desc:'伤害提高 30%',duration:9,glyph:'烈',color:'#ffab70'},
  rush:{name:'疾咒符',desc:'术法冷却缩短 25%',duration:10,glyph:'疾',color:'#96daff'},
  ward:{name:'护身符',desc:'抵挡所有伤害',duration:4,glyph:'护',color:'#a7ffb5'},
  magnet:{name:'聚宝符',desc:'吸取全部灵晶与战利品',duration:3,glyph:'聚',color:'#87fff0'},
  blood:{name:'赤髓',desc:'本局伤害 +4%',glyph:'力',color:'#e9acff'},
  heart:{name:'灵芝',desc:'本局生命上限 +8，回复 8',glyph:'命',color:'#e9acff'},
  wing:{name:'风羽',desc:'本局冲刺冷却 −4%',glyph:'羽',color:'#e9acff'}
};
export const rareKeys=['blood','heart','wing'];
export const timedKeys=['fury','rush','ward','magnet'];
export const TRIAL=45, MERIT=150;
const num=(n,cap=1e9)=>Number.isSafeInteger(n)&&n>=0?Math.min(n,cap):0;
export const earned=m=>Math.min(18,1+Math.floor(m.total/MERIT)+m.wins*2);
export const points=m=>earned(m)-m.ranks.reduce((a,n)=>a+n*(n+1)/2,0);
export const unlocked=(m,i)=>!!heroes[i]&&(m.wins>0||m.total>=heroes[i].unlock);
export function profile(data={}){
  data=data||{};
  const m={version:4,
    best:Object.fromEntries(['chain','seal','awakening','damage'].map(k=>[k,num(data.best?.[k])])),
    record:num(data.record),wins:num(data.wins),sound:data.sound!==false,autoBasic:data.autoBasic!==false,
    difficulty:[0,1,2,3].includes(data.difficulty)?data.difficulty:1,
    total:Math.max(num(data.total),num(data.record)),active:0,
    ranks:branches.map((_,i)=>num(data.ranks?.[i],3)),
    gear:arsenal.map((_,i)=>{
      const q=data.gear?.[i];
      if(!Number.isInteger(q)||q<0||q>4)return -1;
      return data.version===4?q:Math.min(4,q+2);
    }),
    copies:arsenal.map((_,i)=>num(data.copies?.[i],54)),
    worn:slots.map(()=>-1)};
  if(points(m)<0)m.ranks.fill(0);
  for(const i of data.worn instanceof Array?data.worn:[])if(Number.isInteger(i)&&m.gear[i]>=0)m.worn[Math.floor(i/3)]=i;
  if(Number.isInteger(data.active)&&unlocked(m,data.active))m.active=data.active;
  return m;
}
export function learn(m,b,depth){
  if(!branches[b]?.nodes[depth]||m.ranks[b]!==depth||points(m)<depth+1)return false;
  m.ranks[b]++;return true;
}
export function wear(m,id){
  if(!Number.isInteger(id)||!(m.gear[id]>=0))return false;
  const slot=Math.floor(id/3);
  m.worn[slot]=m.worn[slot]===id?-1:id;return true;
}
export function bonus(m){
  const b={critical:0,multiplier:0,haste:0,casting:0,reach:0,pierce:0,attack:0,life:0,guard:0,seal:0,speed:0,cool:0,dash:0,boss:0,pull:0,heal:0,roll:0};
  branches.forEach(({nodes},i)=>nodes.slice(0,m.ranks[i]).forEach(([,,,key,v])=>b[key]+=v));
  for(const i of m.worn)if(i>=0){const [,,,key]=arsenal[i];b[key]+=gearValue(i,m.gear[i],forging(m,i).level);
    if(extras[i]){const [stat,,value]=extras[i];b[stat]+=value}
  }
  return b;
}
// Shared by pickup previews and final settlement. A run only mutates its own copy.
export function mergeGear(m,id,tier){
  const slot=Math.floor(id/3),oldTier=m.gear[id],oldLevel=forging(m,id).level;
  if(oldTier>=0)m.copies[id]=Math.min(54,m.copies[id]+1);
  else if(m.gear.slice(slot*3,slot*3+3).every(q=>q<0))m.worn[slot]=id;
  m.gear[id]=Math.max(oldTier,tier);
  const progress=forging(m,id);
  return {...progress,oldTier,oldLevel,improved:tier>oldTier||progress.level>oldLevel};
}
export function settle(m,g){
  if(g.paid||g.trial||g.pendingGear?.length||!['won','lost','retreat'].includes(g.mode))return null;
  g.paid=true;
  const before=earned(m),locked=heroes.filter((_,i)=>!unlocked(m,i));
  m.total+=g.kills;m.wins+=Number(g.mode==='won');m.record=Math.max(m.record,g.kills);
  const improved=new Set(),levels=new Set(),records=[];
  for(const k in m.best)if((g.best?.[k]||0)>m.best[k]){
    records.push(k);m.best[k]=g.best[k];
  }
  let consumed=0;
  for(const {id,tier} of g.bag){
    const d=mergeGear(m,id,tier);
    if(d.oldTier>=0)consumed++;
    if(d.improved)improved.add(id);
    if(d.level>d.oldLevel)levels.add(id);
  }
  if(g.previewGear)m.worn=g.previewGear.worn.slice();
  return {points:earned(m)-before,unlocks:locked.filter(h=>m.wins||m.total>=h.unlock).map(h=>h.name),improved:[...improved],levels:[...levels],consumed,records};
}
