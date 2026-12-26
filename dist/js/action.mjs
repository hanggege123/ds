// The same ground shapes are consumed by strike resolution and the 3D projection.
export const MID_AT=95;
export const isChief=e=>e.type===4||e.type===6;
const tau=2*Math.PI;
const at=(p,a,r)=>({x:p.x+r*Math.cos(a),y:p.y+r*Math.sin(a)});
const terrain=(p,props)=>({x:p.x,y:p.y,...props});
export function contains(mark,p){
  const x=p.x-mark.x,y=p.y-mark.y;
  if(!mark.shape||mark.shape==='circle')return x*x+y*y<=mark.r*mark.r;
  const along=x*Math.cos(mark.a)+y*Math.sin(mark.a),cross=y*Math.cos(mark.a)-x*Math.sin(mark.a);
  if(mark.shape==='lane')return along>=0&&along<=mark.length&&Math.abs(cross)<=mark.width/2;
  return x*x+y*y<=mark.r*mark.r&&along>=Math.hypot(x,y)*Math.cos(mark.arc/2);
}
export function outline(mark,f=1){
  const n=mark.shape==='fan'?18:40;
  if(mark.shape==='lane'){
    const left=at(mark,mark.a+Math.PI/2,mark.width*.5),right=at(mark,mark.a-Math.PI/2,mark.width*.5);
    return [left,at(left,mark.a,mark.length*f),at(right,mark.a,mark.length*f),right];
  }
  const fan=mark.shape==='fan',arc=fan?mark.arc:tau,a=fan?mark.a-arc/2:0;
  const pts=fan?[mark]:[];
  for(let i=0;i<=n;i++)pts.push(at(mark,a+i*arc/n,mark.r*f));
  return pts;
}
export function initAction(g,seed){
  g.critSeed=(seed^0x7135bad1)>>>0;
  g.damageTotal=0;g.topHit=0;g.crits=0;g.swings=0;g.nextSwing=0;
  g.nextBurrow=5.5;g.nextStone=0;g.mid=null;g.midResult='waiting';
  g.winds={};g.bladeAngle=0;
}
export function strikeRoll(g){
  g.critSeed=(Math.imul(g.critSeed,1664525)+1013904223)>>>0;
  return g.critSeed/4294967296<g.critChance;
}
// J has a short input buffer. Both input paths commit the same attack once,
// and damage is resolved at the active frame, not when a key first goes down.
export function melee(g,pressed=false){
  const p=g.p;
  if(pressed)g.attackBuffer=g.time+.17;
  if(g.strike&&!g.strike.hit&&g.time+1e-8>=g.strike.at){
    g.strike.hit=true;connect(g,g.strike);
  }
  if(g.time+1e-8<g.nextSwing||p.dash>0)return;
  const manual=g.attackBuffer>=g.time;
  if(!manual&&(!g.autoBasic||!p.grounded))return;
  const t=g.target(p,120);
  if(!manual&&!t)return;
  g.attackBuffer=-1;
  const a=t?Math.atan2(t.y-p.y,t.x-p.x):Math.atan2(p.vy,p.vx);
  const dir=++g.swings%2?1:-1,heavy=g.swings%3===0;
  const speed=g.attackSpeed;
  g.nextSwing=g.time+(heavy?.86:.63)/speed;
  g.strike={a,dir,heavy,hit:false,at:g.time+(heavy?.14:.083)/speed,
    follow:g.time+(heavy?.295:.195)/speed,end:g.time+(heavy?.48:.34)/speed};
  if(Math.abs(Math.cos(a))>.1)p.dir=Math.sign(Math.cos(a));
}
function connect(g,{a,dir,heavy}){
  const p=g.p;
  const hit=terrain(p,{a,r:heavy?147:123,shape:'fan',arc:heavy?4.6:2.68,heavy,dir,hero:g.heroIndex,z:p.z});
  g.emit('cleave',hit);
  for(const e of g.enemies){
    if(e.hp<=0||!contains(hit,e))continue;
    g.hurt(e,g.baseDamage*(heavy?1.85:1),'melee');
    if(heavy&&!isChief(e)){
      const d=Math.hypot(e.x-p.x,e.y-p.y)||1;
      e.pushX=(e.x-p.x)/d*385;e.pushY=(e.y-p.y)/d*385;
    }
  }
}
function mark(g,center,ttl,harm,kind,data={}){
  const v=terrain(center,{ttl,total:ttl,harm,kind,...data});
  g.risks.push(v);return v;
}
export function encounters(g,endAt){
  const p=g.p;
  if(g.time>=endAt&&g.midResult==='fighting'){
    g.midResult='escaped';g.mid.hp=0;g.mid=null;
    g.risks=g.risks.filter(m=>m.kind!=='rush'&&m.kind!=='glaive');
  }
  if(g.time>=MID_AT&&g.time<endAt&&g.midResult==='waiting'&&!g.boss){
    g.mid=g.spawn(6,-.97,320);g.midResult='fighting';g.emit('midBoss');
  }
  if(g.time>=g.nextBurrow&&g.time<endAt){
    g.nextBurrow=g.time+(g.time<55?10.5:8.4)/g.difficulty.rate;
    const a=p.moving?Math.atan2(p.vy,p.vx):g.time*1.6;
    const n=g.time<40?1:g.time<115?2:3;
    for(let i=0;i<n;i++){
      const pos=at(p,a+(i===1?1.25:i===2?-1.25:0),i?147:p.moving?154:58);
      mark(g,pos,1.14+i*.18,14,'burrow',{r:73});
    }
    g.emit('rumble');
  }
}
export function eliteAttack(g,e,d,dt){
  const p=g.p,a=Math.atan2(p.y-e.y,p.x-e.x),to=Math.atan2(p.vy,p.vx);
  if(e.type===2||e.type===5){
    e.cast-=dt;
    if(e.cast<=0&&d<129&&g.time>=g.nextStone){
      const mole=e.type===5;
      g.nextStone=g.time+(mole?1.3:1.8);e.cast=4.6;e.hold=.74;
      mark(g,e,.72,mole?12:17,mole?'claw':'stomp',mole?
        {shape:'fan',r:145,a,arc:2.38,owner:e}:{r:116,owner:e});
      g.emit('windup');
    }
    return e.speed;
  }
  if(e.type!==6&&e.type!==4)return e.speed;
  const end=e.type===4;
  if(end&&!g.fury&&e.hp<=e.max/2){g.fury=true;e.cast=Math.min(e.cast,1.2);g.emit('fury')}
  const fury=end&&g.fury;
  e.cast-=dt;
  if(e.cast<=0){
    const turn=e.round||0;e.round=turn+1;
    e.cast=end?(fury?2.55:3.25):3.5;
    e.hold=fury?.8:1.04;
    if(!end){
      if(turn%2===0||d>270){
        mark(g,e,1,22,'rush',{shape:'lane',a,length:Math.min(560,Math.max(285,d+95)),width:98,owner:e});
      }else{
        mark(g,e,.98,24,'glaive',{shape:'fan',a,r:270,arc:3.82,owner:e});
      }
      g.emit('windup');
    }else{
      if(turn%3===0){
        mark(g,p,1.22,24,'meteor',{r:86});
        if(p.moving||fury)mark(g,at(p,to,174),1.04,21,'meteor',{r:82});
        const n=fury?15:10;
        for(let j=0;j<n;j++){
          const angle=a+tau*j/n;
          g.bolts.push(terrain(e,{dx:Math.cos(angle)*152,dy:Math.sin(angle)*152,ttl:3.8,red:true}));
        }
      }else if(turn%3===1){
        for(let j=-1;j<=1;j++)mark(g,e,(fury?.79:1.08)+Math.abs(j)*.18,23,'rift',
          {shape:'lane',a:a+j*.58,length:610,width:66,owner:e});
      }else{
        mark(g,e,fury?.83:1.04,26,'reap',{shape:'fan',a,r:Math.max(280,Math.min(435,d+45)),arc:2.72,owner:e});
        if(fury)mark(g,at(p,to,-88),1.28,19,'meteor',{r:85});
      }
      g.emit('windup');
    }
  }
  return e.speed*(fury?1.42:1)*(d>475?2.75:1);
}
export function resolveMark(g,m){
  if(m.owner?.hp<=0)return false;
  if(m.kind==='burrow'){
    const e=g.spawn(5,0,0);e.x=m.x;e.y=m.y;e.rising=.48;e.hold=.55;
  }else if(m.kind==='rush'){
    const e=m.owner,to=at(m,m.a,m.length);
    e.x=to.x;e.y=to.y;e.hold=.42;
  }
  const {owner,...data}=m;
  g.emit('blast',data);
  return contains(m,g.p);
}
