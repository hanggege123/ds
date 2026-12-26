import {paintDistrict} from './district.mjs';
import {poseIndex,roofAt} from './traversal.mjs';
import {Camera,placeLabel} from './camera.mjs';
import {outline} from './action.mjs';
import {items,arsenal,gradeColors} from './progress.mjs';
import {STAMP} from './catalog.mjs';
const tau=Math.PI*2, gold='#ffdb87',aqua='#80ffeb',red='#fd6245';
const getImage=path=>{const img=new Image();img.src='art/'+path+'.png';return img};
const atlas=getImage('cast'),floor=getImage('rain'),duo=getImage('duo'),gear=getImage('gear'),arms=getImage('arms');
const skyline=getImage('city'),actors=getImage('duel'),demons=getImage('fiends');
const pixels=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
const roofTex=getImage('roofart'),motion=['runlu','runshen','runyue'].map(getImage);
const poses=[[],[],[]];
// Atlas foot baselines in source pixels. The three sheets have slightly
// different gutters. Pin the feet to avoid sliding in a held attack.
const bases=[
  [313,329,324,305,701,705,705,630,1053,1059,1057,1055],
  [331,344,338,329,711,707,690,638,1054,1056,1056,1057],
  [332,346,346,337,709,707,710,633,1055,1065,1060,1073]
];
function prepareMotion(){
  for(const [hero,img] of motion.entries()){
    for(let frame=0;frame<12;frame++){
      const j=frame%4,row=Math.floor(frame/4);
      const cols=hero===0&&row===2?[0,360,696,1113,1448]:hero===1&&row===0?[0,390,724,1086,1448]:[0,362,724,1086,1448];
      const rows=hero===1?[0,346,722,1086]:hero===2?[0,352,712,1086]:[0,350,724,1086];
      const x=cols[j],y=rows[row],w=cols[j+1]-x,h=rows[row+1]-y;
      const tile=pixels(w,h),ctx=tile.getContext('2d',{willReadFrequently:true});
      ctx.drawImage(img,x,y,w,h,0,0,w,h);
      const raw=ctx.getImageData(0,0,w,h);
      for(let a=3;a<raw.data.length;a+=4)raw.data[a]=(raw.data[a]-45)*1.36;
      ctx.putImageData(raw,0,0);
      const anchor=hero===0&&frame===10?.44:frame<8?.545:.5;
      poses[hero].push({tile,pivot:w*anchor,baseline:bases[hero][frame]-y});
    }
  }
}
const spriteBank=[],fieldArt=[];
const stone=pixels(3072,1024);
export const ready=Promise.all([roofTex.decode(),...motion.map(i=>i.decode()),atlas.decode(),floor.decode(),duo.decode(),gear.decode(),arms.decode(),skyline.decode(),actors.decode(),demons.decode()]).then(()=>{
  prepareMotion();
  for(let k=0;k<3;k++)stone.getContext('2d').drawImage(floor,k*1024,0,1024,1024);
  // The field uses its own battle poses. Keep the legacy portraits for the menus.
  for(let i=0;i<12;i++){
    const image=pixels(288,288),a=image.getContext('2d',{willReadFrequently:true});
    const lit=pixels(288,288),l=lit.getContext('2d'),j=i%6;
    a.imageSmoothingQuality='high';
    a.drawImage(i<6?actors:demons,j%3*512,Math.floor(j/3)*512,512,512,0,0,288,288);
    const pixelsRGBA=a.getImageData(0,0,288,288);
    for(let k=3;k<pixelsRGBA.data.length;k+=4){
      const alpha=pixelsRGBA.data[k];
      pixelsRGBA.data[k]=i<6?(alpha-36)*1.38:(alpha-158)*3.2;
    }
    a.putImageData(pixelsRGBA,0,0);
    l.drawImage(image,0,0);l.globalCompositeOperation='source-in';
    l.fillStyle='#fff0bf';l.fillRect(0,0,288,288);
    fieldArt.push([image,lit]);
  }
  // Decode atlas once at a useful display density, cleaning translucent gutter noise.
  for(let i=0;i<8;i++){
    const c=pixels(240,240),ctx=c.getContext('2d',{willReadFrequently:true});
    ctx.imageSmoothingQuality='high';
    if(i<6)ctx.drawImage(atlas,i%3*512,Math.floor(i/3)*512,512,512,0,0,240,240);
    else ctx.drawImage(duo,i===6?0:879,0,i===6?864:895,887,0,0,240,240);
    const raw=ctx.getImageData(0,0,240,240);
    if(i<6)for(let i=3;i<raw.data.length;i+=4)raw.data[i]=Math.max(0,(raw.data[i]-146)*2.65);
    ctx.putImageData(raw,0,0);
    const flash=pixels(240,240),fc=flash.getContext('2d');
    fc.drawImage(c,0,0);fc.globalCompositeOperation='source-in';fc.fillStyle='#fff4cd';fc.fillRect(0,0,240,240);
    spriteBank.push([c,flash]);
  }
  // Each item uses the same silhouette on the field, on pickup and in the vault.
  const cell=gear.naturalWidth/3;
  for(let i=0;i<arsenal.length;i++){
    const c=pixels(144,144),ctx=c.getContext('2d');
    ctx.imageSmoothingQuality='high';
    if(i<3)ctx.drawImage(arms,i*arms.naturalHeight,0,arms.naturalHeight,arms.naturalHeight,0,0,144,144);
    else ctx.drawImage(gear,i%3*cell+3,Math.floor(i/3)*cell+2,cell-6,cell-4,1,1,142,142);
    spriteBank.push([c]);
  }
});
const rad=(c,x,y,r,color,opacity=1)=>{
  c.save();c.globalAlpha*=opacity;
  const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,color+'00');
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);c.restore();
};
function ring(c,x,y,r,col,width=1,fill='',angle=tau){
  c.beginPath();c.arc(x,y,r,-Math.PI/2,angle-Math.PI/2);
  if(fill){c.fillStyle=fill;c.fill()}
  if(width){c.lineWidth=width;c.strokeStyle=col;c.stroke()}
}
function path(c,points,color,width=1,fill='',close=false){
  c.beginPath();c.lineJoin="round";c.moveTo(points[0].x,points[0].y);
  for(let i=1;i<points.length;i++)c.lineTo(points[i].x,points[i].y);
  if(close)c.closePath();
  if(fill){c.fillStyle=fill;c.fill()}
  if(width){c.strokeStyle=color;c.lineWidth=width;c.stroke()}
}
function line(c,x,y,x1,y1,color,w=1){
  c.beginPath();c.moveTo(x,y);c.lineTo(x1,y1);c.strokeStyle=color;c.lineWidth=w;c.stroke();
}
function seal(c,r,t){
  c.save();c.rotate(t);
  for(let i=0;i<3;i++)ring(c,0,0,r*(1-i*.065),gold,i===1?2:.8);
  for(let i=0;i<8;i++){
    c.rotate(Math.PI/4);
    for(let j=0;j<3;j++){
      const y=(.77-.055*j)*r;
      line(c,-r*.105,y,r*.105,y,gold,r*.028);
      if(i&(1<<j))line(c,-r*.018,y,r*.018,y,'#1f2830',r*.035);
    }
  }
  for(let j=0;j<2;j++){
    c.rotate(Math.PI/4);c.strokeStyle=gold;c.lineWidth=1.4;
    c.strokeRect(-r*.425,-r*.425,r*.85,r*.85);
  }
  c.restore();
}
function charm(c,x,y,scale=1){
  c.save();c.translate(x,y);c.rotate(.13);c.scale(scale,scale);
  rad(c,0,0,28,'#ff9626',.7);c.fillStyle='#ffde82';c.fillRect(-6,-14,12,28);
  c.lineWidth=1;c.strokeStyle='#b8351c';c.strokeRect(-4,-12,8,24);
  c.stroke(new Path2D('M-3 -5 L0 -11 3 -5 M-3 -7 H3 M-3 -3 L3 4 -2 8 M3 -3 L-3 4 2 8 M0 -6 V11'));
  c.restore();
}
function sword(c,x,y,a,color){
  c.save();c.translate(x,y);c.rotate(a);c.fillStyle=color;
  c.beginPath();c.moveTo(20,0);c.lineTo(-6,-4);c.lineTo(-10,0);c.lineTo(-6,4);c.closePath();c.fill();
  line(c,-10,-6,-10,6,color,2);line(c,-17,0,9,0,'#fffada',2);c.restore();
}
export function battleArt(i){return fieldArt[foeArt[i]][0].toDataURL()}
export function portrait(i){
  return spriteBank[i]?.[0].toDataURL();
}
function treasure(c,o,t){
  const equipment=o.kind==='gear',rare=o.kind==='rare';
  const col=equipment?gradeColors[o.tier]:items[o.key].color;
  c.save();c.translate(o.x,o.y-4+Math.sin(t*3+o.x)*3);
  if(o.ttl<4&&!o.pull)c.globalAlpha=.7+.3*Math.sin(t*10);
  const beam=c.createLinearGradient(0,0,0,-73);
  beam.addColorStop(0,col+'bb');beam.addColorStop(1,col+'00');
  c.fillStyle=beam;c.fillRect(-4,-73,8,73);rad(c,0,0,41,col,.55);
  if(equipment){
    const size=46+2*o.tier;
    rad(c,0,0,56,col,.66);
    ring(c,0,2,26,col,1.5,'#0d131abd');
    c.drawImage(spriteBank[8+o.id][0],-size/2,-size/2,size,size);
    c.font='bold 15px "Microsoft YaHei",sans-serif';c.textAlign='center';
    c.fillStyle='#09151def';c.fillRect(-33,27,66,22);c.fillStyle=col;
    c.fillText(arsenal[o.id][0],0,43);
    c.restore();return;
  }
  if(rare){
    c.save();c.rotate(t*.9);c.strokeStyle=col;c.lineWidth=1.2;
    c.strokeRect(-15,-15,30,30);c.restore();
  }
  ring(c,0,0,15,col,1.6,'#151b22');
  c.font='bold 16px serif';c.textAlign='center';c.fillStyle=col;c.fillText(items[o.key].glyph,0,6);
  c.restore();
}
const tint=['#ffc456','#52ffe9','#ff7135'];
const foeArt=[6,7,8,9,3,10,11],bodySize=[69,70,93,88,220,91,183];
const mod=(x,n)=>(x%n+n)%n;
const mix=(a,b,f)=>a+(b-a)*f;
const fxy=(p,a,r)=>({x:p.x+r*Math.cos(a),y:p.y+r*Math.sin(a)});
const visible=(cam,q,size=80)=>q.y>cam.edge-18&&q.y<cam.h+size*q.k&&q.x>-size*q.k&&q.x<cam.w+size*q.k;
function circle(c,cam,p,r,col,width=1,fill='',z=0){
  const pts=outline({x:p.x,y:p.y,r}).map(q=>cam.project(q,z));path(c,pts,col,width,fill,true);
}
function light(c,x,y,r,col,k=1){
  c.save();c.globalCompositeOperation='lighter';rad(c,x,y,r,col,k);c.restore();
}
function shadow(c,q,size){
  c.beginPath();c.ellipse(q.x,q.y,size*.33,size*.091,0,0,tau);
  c.fillStyle='#01060cb0';c.fill();
}
function body(c,index,q,size,face=1,flash=0,tilt=0,lift=0,rise=1){
  const r=size*q.k;
  c.save();c.translate(q.x,q.y);
  if(rise<1){c.beginPath();c.rect(-r,-r*rise,r*2,r*rise+1);c.clip()}
  c.translate(0,(.55-rise)*r-lift*q.k);c.scale(face,1);c.rotate(tilt);
  c.drawImage(fieldArt[index][0],-r*.5,-r*.5,r,r);
  if(flash>0){c.globalAlpha*=Math.min(.9,flash*10);c.drawImage(fieldArt[index][1],-r*.5,-r*.5,r,r)}
  c.restore();
}
function plaza(c,cam,t,economy){
  const {w,h,edge}=cam;
  const skyW=Math.max(w*1.1,h*1.55),skyH=h*.348;
  c.fillStyle='#061922';c.fillRect(0,0,w,h);
  c.drawImage(skyline,w*.5-skyW*.5+Math.sin(cam.x*.00048)*w*.043,-.004*h,skyW,skyH);
  const step=Math.max(3,Math.round(h/(economy?92:155)));
  for(let row=edge;row<h;row+=step){
    const {world,k}=cam.inverse(row),left=cam.x-cam.cx/k;
    const srcY=mod(world+512,1024),srcX=mod(left+512,1024),sw=w/k;
    const height=cam.inverse(row+step).world-world;
    const cut=Math.min(1,(1024-srcY)/height);
    // An ultra-wide camera may see more than two whole tiles near the horizon.
    for(let offset=0;offset<sw;){
      const sx=offset===0?srcX:0,span=Math.min(sw-offset,stone.width-sx);
      c.drawImage(stone,sx,srcY,span,height*cut,offset*k,row,span*k,step*cut+.8);
      if(cut<1)c.drawImage(stone,sx,0,span,height*(1-cut),offset*k,row+step*cut,span*k,step*(1-cut)+.8);
      offset+=span;
    }
  }
  const fog=c.createLinearGradient(0,edge,0,h);
  fog.addColorStop(0,'#092533');fog.addColorStop(.06,'#1854628a');fog.addColorStop(.24,'#11536332');fog.addColorStop(.6,'#07192a15');fog.addColorStop(1,'#00050c60');
  c.fillStyle=fog;c.fillRect(0,edge,w,h-edge);
  const haze=c.createLinearGradient(0,h*.14,0,edge+1);haze.addColorStop(0,'#09253300');haze.addColorStop(1,'#092533');c.fillStyle=haze;c.fillRect(0,h*.14,w,edge-h*.14+1);
  // Upright props recede toward the skyline. They are scenery, never colliders.
  const first=Math.floor((cam.x-w*1.12)/830),last=Math.ceil((cam.x+w*1.12)/830);
  for(let j=Math.floor((cam.inverse(edge).world-215)/640);j<=Math.ceil((cam.y+440)/640);j++)
    for(let i=first;i<=last;i++){
      const pt={x:i*830+417+(j%2)*207,y:j*640-185},q=cam.project(pt);
      if(!visible(cam,q,225)||roofAt(pt))continue;
      const tree=mod(i*3+j,4)===0,s=tree?237:152;
      c.save();c.globalAlpha=Math.min(1,Math.max(0,(q.y-edge)/44))*(q.y>cam.h*.68?.28:.92);
      shadow(c,q,s*q.k);body(c,tree?5:4,q,s);
      light(c,q.x,q.y-s*.62*q.k,s*q.k*.53,'#ff6e18',.53+.09*Math.sin(t*6+i));
      c.translate(q.x,q.y);c.scale(1,.36);light(c,0,0,s*q.k*.72,'#ff7624',.22);c.restore();
    }
}
function groundWarning(c,cam,v,t){
  const progress=1-Math.max(0,v.ttl)/(v.total||v.ttl),hot=v.ttl<.29;
  const edge=outline(v).map(p=>cam.project(p)),color=hot?'#fff0a3':'#ff7552';
  path(c,edge,'#250317ce',5,'#ff29243d',true);
  path(c,outline(v,progress).map(p=>cam.project(p)),'#ff482d',1.4,hot?'#ff391b9a':'#ff212459',true);
  path(c,edge,color,hot?3.2:2,'',true);
  const q=cam.project(v);
  if(v.kind==='meteor'||v.kind==='rain'){
    const target=cam.project(v,roofAt(v)?.z||0);
    const tip=target.y-27-116*(1-progress);
    line(c,q.x,q.y,target.x,tip,'#ff612787',6);
    path(c,[{x:q.x-9,y:tip-8},{x:q.x,y:tip+6},{x:q.x+9,y:tip-8}],'#fff3bf',2.5,'#ed4c1d',true);
  }
  if(v.shape==='lane'){
    for(let j=1;j<5;j++){
      const p=fxy(v,v.a,v.length*j/5);
      path(c,[fxy(p,v.a-2.25,18),p,fxy(p,v.a+2.25,18)].map(v=>cam.project(v)),color,2.5);
    }
  }else if(v.kind==='burrow'){
    for(let j=0;j<8;j++){
      const a=tau*j/8+rnd(j)*.4,d=v.r*(.37+progress*.58);
      const pts=[v,fxy(v,a,d*.29),fxy(v,a+.34,d*.54),fxy(v,a,d)].map(x=>cam.project(x));
      path(c,pts,'#160c10',7);path(c,pts,'#ffad4c',1.6);
    }
    rad(c,q.x,q.y,34*q.k,'#ff8422',.3+progress*.6);
  }
  if(!v.shape&&v.r>49){
    const h=q.y-(v.kind==='burrow'?19:12)*q.k;
    c.font='900 '+Math.round((hot?23:18)*q.k)+'px Georgia';c.textAlign='center';
    c.lineWidth=4;c.strokeStyle='#480f0a';c.strokeText('!',q.x,h);c.fillStyle='#fff1b2';c.fillText('!',q.x,h);
  }
}
const rnd=i=>mod(Math.sin(i*12.9898+1.34)*43758.545,1);
function sparks(c,q,u,seed,n,col,size){
  for(let i=0;i<n;i++){
    const a=seed+tau*i/n,d=(12+size*u*(.45+rnd(i)))*q.k;
    const x=q.x+Math.cos(a)*d,y=q.y+Math.sin(a)*d*.77+u*u*size*.42;
    line(c,x,y,x+Math.cos(a)*(1-u)*16,y+Math.sin(a)*(1-u)*13,i%3?col:'#fffbd9',1+i%3);
  }
}
function ribbon(c,cam,e,u,enemy=false){
  const sweep=Math.min(1,u*1.65),dir=e.dir||1;
  const hue=enemy?'#ff4226':tint[e.hero]||gold;
  const r=e.r*(.83+.23*sweep),z=enemy?22:31+(e.z||0)*(1-sweep);
  if(!enemy&&(e.z>15||e.hero>0)){
    const start=cam.project(e,(e.z||0)+51),end=cam.project(fxy(e,e.a,e.r*sweep),z);
    const width=e.heavy?19:10;
    line(c,start.x,start.y,end.x,end.y,hue+'80',width);
    line(c,start.x,start.y,end.x,end.y,'#fff3ca',width*.24);
    if(e.hero===2)ring(c,end.x,end.y,8+24*u,hue,4*(1-u),'#ff763f24');
    if(e.hero===1)sparks(c,end,u,e.a,8,hue,39);
  }
  const span=e.arc*(.36+.64*sweep);
  const tip=e.a+dir*e.arc*(sweep-.5);
  const pts=[];
  for(let i=0;i<=25;i++){
    const k=i/25,a=tip-dir*span*k;
    pts.push(cam.project(fxy(e,a,r*(1-.22*k)),z+Math.sin(k*4+u*3)*14));
  }
  const center=cam.project(e,z);
  const inner=pts.map((q,i)=>{
    const f=Math.sin(i/25*Math.PI)*(e.heavy?.42:.25);
    return {x:mix(q.x,center.x,f),y:mix(q.y,center.y,f)};
  }).reverse();
  c.save();c.globalCompositeOperation='lighter';
  path(c,[...pts,...inner],hue,0,hue+'95',true);
  path(c,pts,hue,e.heavy?13:7);path(c,pts,'#fff7c9',e.heavy?4:2.3);
  path(c,inner,hue,1.4);c.restore();
}
function blast(c,cam,e,u){
  const q=cam.project(e);
  if(e.shape==='lane'){
    const from=cam.project(e,22),to=cam.project(fxy(e,e.a,e.length),22);
    path(c,outline(e).map(p=>cam.project(p)),'#ffa942',2,'#ff732268',true);
    line(c,from.x,from.y,to.x,to.y,'#ff3216a5',23*(1-u));
    line(c,from.x,from.y,to.x,to.y,'#fff1ac',7*(1-u));
    for(let j=1;j<9;j++)sparks(c,cam.project(fxy(e,e.a,e.length*j/9)),u,j,4,gold,45);
  }else if(e.shape==='fan')ribbon(c,cam,{...e,heavy:true},u,true);
  else{
    circle(c,cam,e,e.r*(.62+.55*u),'#ffb556',5*(1-u),'#ff421a44');
    light(c,q.x,q.y,e.r*q.k,'#ff512b',.62);
    if(e.kind==='burrow'||e.kind==='stomp'){
      for(let i=0;i<13;i++){
        const k=rnd(i),a=i*2.4;
        const h=Math.max(0,(u-u*u)*350)*(.46+k*.76);
        const x1=cam.project(fxy(e,a,e.r*(.19+u*(.65+k))),h);
        const s=(6+k*7)*x1.k;
        path(c,[{x:x1.x-s,y:x1.y},{x:x1.x+3,y:x1.y-s*1.5},{x:x1.x+s,y:x1.y+3},{x:x1.x,y:x1.y+s}],'#ff9d44',1.4,'#503337',true);
      }
    }else{
      line(c,q.x,q.y,q.x-50,q.y-360,'#ff612a7d',26*(1-u));
      line(c,q.x,q.y,q.x-50,q.y-360,'#fff1bc',7*(1-u));
    }
    sparks(c,q,u,.2,14,gold,e.r);
  }
}
function enemyBody(c,e,q,t){
  const size=bodySize[e.type];
  shadow(c,q,size*q.k);
  if(e.ward){c.save();c.translate(q.x,q.y);c.scale(1,.46);ring(c,0,0,size*q.k*.4,gold,1.7,'#ffb24b31');c.restore()}
  const cast=e.hold>0||e.cast<.46&&e.type===3;
  const phase=t*(e.type===1?13:7.1)+e.id;
  if(e.chief||cast)light(c,q.x,q.y-size*q.k*.41,size*q.k*.67,e.type===3?'#aa45ff':'#ff471d',cast?.57:.33);
  const lift=(e.type===1?30+(e.lift||0)+Math.sin(phase)*9:e.type===0?8+Math.sin(phase)*5:Math.abs(Math.sin(phase))*4);
  const rise=e.rising>0?1-(e.rising/.48)**2:1;
  body(c,foeArt[e.type],q,size,e.dir,e.flash,cast?-.15:.057*Math.sin(phase),lift,rise);
  if(cast&&e.type===3)light(c,q.x+e.dir*24*q.k,q.y-46*q.k,39*q.k,'#dc61ff',.82);
  if(!e.chief&&e.hp<e.max&&rise>.86){
    const y=q.y-q.k*(size+lift+1),width=size*q.k*.53;
    c.fillStyle='#1c0912';c.fillRect(q.x-width/2-1,y-1,width+2,5);
    c.fillStyle=e.ward?gold:'#ff5f46';c.fillRect(q.x-width/2,y,width*e.hp/e.max,3);
  }
}
function paintPose(c,id,frame,q,face,size){
  const {tile,pivot,baseline}=poses[id][frame],k=size*q.k/322;
  c.save();c.translate(q.x,q.y);c.scale(face*k,k);c.drawImage(tile,-pivot,-baseline);c.restore();
}
function heroBody(c,cam,g){
  const p=g.p,q=cam.project(p,p.z),col=tint[g.heroIndex],t=g.time;
  const size=g.heroIndex===2?128:116;
  const surface=roofAt(p,p.z)?.z||0,foot=cam.project(p,surface);
  const frame=poseIndex(g);
  shadow(c,foot,(p.grounded?116:88)*foot.k);
  light(c,q.x,q.y-34,87,col,.22);
  if(g.active('fever'))light(c,q.x,q.y,110,'#ff7821',.54);
  c.save();c.translate(foot.x,foot.y);c.scale(foot.k,foot.k*.56);
  ring(c,0,0,29,'#15252c',6);ring(c,0,0,29,aqua,1,'#60ffe431');ring(c,0,0,29,aqua,4,'',g.walk/STAMP*tau);
  c.restore();
  if(!p.grounded){
    c.save();c.setLineDash([4,6]);line(c,q.x,q.y+8,foot.x,foot.y,aqua+'c0',1.9);c.restore();
    ring(c,q.x,q.y+3,4,aqua,1,'#46757c');
    if(p.jumps===2&&p.vz>0)light(c,q.x,q.y-15,68,aqua,.48);
  }
  if(p.dash>0){
    c.save();
    for(let i=4;i>=1;i--){
      const d=cam.project({x:p.x-24*i*p.vx,y:p.y-24*i*p.vy},p.z);
      c.globalAlpha=.46-i*.086;
      paintPose(c,g.heroIndex,8,d,p.dir,size);
    }
    c.restore();
  }
  if(frame===-1)body(c,g.heroIndex,q,size,p.dir,0,0,Math.sin(t*3)*2);
  else{
    const face=frame>=9&&Math.abs(Math.cos(g.strike.a))>.1?Math.sign(Math.cos(g.strike.a)):p.dir;
    const lunge=frame===10?15:frame===11?6:frame===9?-6:0;
    paintPose(c,g.heroIndex,frame,{...q,x:q.x+lunge*face},face,size);
    if(frame===9)light(c,q.x+15*face,q.y-62,42,col,.58);
  }
  if(p.shield>0||g.active('ward')||g.barrier>0){
    const clr=g.active('ward')?'#9affbd':g.barrier?'#82d9ff':p.dash>0?aqua:'#ffb599';
    ring(c,q.x,q.y-45,59,clr,1.7,clr+'21');
    if(g.barrier>0)ring(c,q.x,q.y-45,59,clr,4,'',tau*g.barrier/g.barrierMax);
  }
  if(g.charge>0)ring(c,q.x,q.y-45,64,'#d68aff',3,'',tau*g.charge/18);
  const charge=Object.keys(g.winds).find(k=>g.timer[k]<=0&&g.winds[k]>0);
  if(charge){
    const progress=1-g.winds[charge]/({spark:.64,bell:.72,flame:.85}[charge]);
    const x=q.x+p.dir*40,y=q.y-55;
    light(c,x,y,32,col,.45);ring(c,x,y,14,'#ffffff61',1);ring(c,x,y,14,col,3,'',tau*progress);
  }
}
function ground(c,cam,g){
  const t=g.time,p=g.p;
  const rune=cam.project({x:0,y:0});
  if(visible(cam,rune,240)){
    c.save();c.globalAlpha=.28;c.translate(rune.x,rune.y);c.scale(rune.k,rune.k*rune.k*.62);seal(c,210,t*.04);c.restore();
  }
  for(const f of g.pools){
    circle(c,cam,f,f.r,'#ffab52',1.7,'#ff571756');
    const q=cam.project(f);light(c,q.x,q.y,101*q.k,'#ff5008',.38);
    for(let j=0;j<17;j++){
      const s=fxy(f,j*2.4+t*.35,f.r*(.35+.04*j)),v=cam.project(s),b=cam.project(s,22+Math.sin(j+t*10)*18);
      line(c,v.x,v.y,b.x+6,b.y,'#ff981a95',6);line(c,v.x,v.y,b.x+7,b.y,gold,1.6);
    }
  }
  if(g.skills.burn){
    const r=g.burnRadius;
    circle(c,cam,p,r,'#ffb949',2,'#ff881121');
    for(let i=0;i<27;i++){
      const s=fxy(p,t*.8+tau*i/27,r),q=cam.project(s),h=18+Math.sin(t*10+i)*9;
      path(c,[{x:q.x-9,y:q.y},{x:q.x+6,y:q.y-h},{x:q.x+3,y:q.y+3}],'',0,i%2?'#ff7216c9':'#ffde52bf');
    }
  }
  for(const v of g.portals){
    const q=cam.project(v);if(!visible(cam,q))continue;
    c.save();c.translate(q.x,q.y);c.scale(q.k,q.k*.62);ring(c,0,0,26,red,1.7,'#a531214d');ring(c,0,0,21,gold,3,'',tau*(1-v.ttl/1.1));c.restore();
  }
  for(const o of g.orbs){
    const q=cam.project(o);if(!visible(cam,q,13))continue;
    const r=o.xp>1?8:5.9;
    c.save();c.translate(q.x,q.y-(7+2*Math.sin(t*5+o.x))*q.k);c.scale(q.k,q.k);c.rotate(.785);
    c.fillStyle='#53ffee40';c.fillRect(-r,-r,r*2,r*2);c.fillStyle=o.xp>1?'#c0a5ff':'#39fcd6';
    c.fillRect(-r*.69,-r*.69,r*1.38,r*1.38);c.fillStyle='#f3ffff';c.fillRect(-r*.53,-r*.53,r*.68,r*.68);c.restore();
  }
  for(const o of g.gifts){
    const q=cam.project(o);if(!visible(cam,q))continue;
    rad(c,q.x,q.y,35,'#61ee74',.65);ring(c,q.x,q.y,13,'#9ff996',2,'#184830');
    line(c,q.x,q.y-7,q.x,q.y+7,'#fffcd4',4);line(c,q.x-7,q.y,q.x+7,q.y,'#fffcd4',4);
  }
  if(g.trail.length){
    const pts=[...g.trail,p].map(p=>cam.project(p));
    path(c,pts,'#ffc45650',5,'#ffbe2814');path(c,pts,'#ffe5a1',1.5);
    if(pts.length===3){c.setLineDash([6,7]);path(c,[pts[0],pts[2]],'#ffdb87c7',1.3);c.setLineDash([])}
    for(const a of g.trail){
      const q=cam.project(a);circle(c,cam,a,20,gold,1.5,'#ffb23b16');charm(c,q.x,q.y-12*q.k,q.k);
    }
  }
  for(const v of g.risks)groundWarning(c,cam,v,t);
}
function missile(c,cam,g){
  for(const q of g.shots){
    const s=cam.project(q,32+q.z),a=cam.project(fxy(q,q.a,-83),32+q.z);
    if(!visible(cam,s,94))continue;
    line(c,s.x,s.y,a.x,a.y,'#ffbe3559',7);line(c,s.x,s.y,a.x,a.y,'#ffda73c9',2);
    sword(c,s.x,s.y,Math.atan2(s.y-a.y,s.x-a.x),q.source==='mirror'?'#ddacff':gold);
  }
  for(const q of g.blades){
    const d=cam.project(q,33+g.p.z);light(c,d.x,d.y,28,aqua,.5);sword(c,d.x,d.y,q.a+1.57,aqua);
  }
  for(const b of g.bolts){
    const to=cam.project(b,b.z??20);if(!visible(cam,to))continue;
    const from=cam.project({x:b.x-b.dx*.19,y:b.y-b.dy*.19},b.z??20);
    const col=b.red?'#ff3217':'#d04aff',r=to.k*8;
    line(c,to.x,to.y,from.x,from.y,col+'9d',r*1.3);
    line(c,to.x,to.y,from.x,from.y,'#fff6eb',1.6);
    light(c,to.x,to.y,r*3.3,col,.9);
    ring(c,to.x,to.y,r,'#ffd7bf',1.6,col);ring(c,to.x,to.y,r*.49,'',0,'#fff7da');
  }
}
function damageText(c,cam,e,u,quiet,boxes){
  const q=cam.project(e,e.height),crit=e.crit;
  if(!visible(cam,q,145))return;
  const emph=e.source==='awaken'||e.source==='seal'||e.hot||crit;
  const bump=quiet?0:Math.max(0,1-u*4)*(crit?16:emph?7:4);
  const box=placeLabel(cam,boxes,e,q,u);if(!box)return;
  const {x,y}=box;
  if(!quiet&&u<.52)sparks(c,q,u*1.9,e.jitter*6,crit?10:4,crit?'#ff8b29':gold,crit?46:18);
  const size=Math.round((crit?34:e.n>=100?23:17)+bump);
  c.save();c.translate(x,y);c.transform(1,crit?-.08:0,-.16,1,0,0);
  c.font='900 '+size+'px Impact,"Arial Black",sans-serif';c.textAlign='center';c.lineJoin='round';
  c.lineWidth=crit?6:3.5;c.strokeStyle=crit?'#6a1306':'#120c12e5';
  c.fillStyle=crit?'#fff68d':e.hot?'#ffbb60':e.source==='awaken'?'#96fffb':e.n>=90?gold:'#fff8e9';
  const str=e.n+(crit?'!':'');
  if(crit){c.strokeText(str,0,3);c.fillStyle='#ff6017';c.fillText(str,0,3);c.fillStyle='#ffef74'}
  c.strokeText(str,0,0);c.fillText(str,0,0);
  if(crit){
    c.font='900 14px sans-serif';c.lineWidth=3;c.strokeText('暴击',0,-size*.85);c.fillStyle='#ffbe61';c.fillText('暴击',0,-size*.85);
  }
  c.restore();
}
const durations={jump:.28,doubleJump:.38,land:.255,vault:.31,fever:.62,gather:.53,greatSeal:.43,perfect:.4,swordRain:.42,quake:.64,seal:.62,hit:.54,kill:.33,bell:.54,lightning:.245,blast:.43,stamp:.35,clash:.32,hex:.36,cleave:.29,dash:.26};
export class View {
  constructor(canvas){
    this.el=canvas;this.c=canvas.getContext('2d',{alpha:false});
    this.lowMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.reset();this.resize();
  }
  resize(){
    const W=innerWidth,H=innerHeight;
    const scale=Math.max(W/1550,H/1260,Math.min(W/1080,H/715));
    const dpr=Math.min(2,devicePixelRatio,(this.economy?1050:2048)/Math.max(W,H));
    this.w=W/scale;this.h=H/scale;this.scale=scale*dpr;
    this.el.width=Math.round(W*dpr);this.el.height=Math.round(H*dpr);
    this.shades=['#010712a1','#c62408c4'].map(col=>{
      const layer=pixels(this.el.width,this.el.height),ctx=layer.getContext('2d');
      const w=layer.width,h=layer.height;
      const grad=ctx.createRadialGradient(w/2,h/2,Math.min(w,h)*.28,w/2,h/2,Math.hypot(w,h)*.55);
      grad.addColorStop(0,'#00000000');grad.addColorStop(1,col);
      ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
      return layer;
    });
  }
  reset(){this.slow=0;this.economy=false;this.fx=[];this.shake=0;this.red=0;this.kick=0;this.leadX=0;this.leadY=0;this.stop=0;this.zoom=1;this.rise=0}
  effect(e){
    if(e.type==='damage'){this.red=.39;this.shake=6}
    if(e.type==='seal'||e.type==='blast')this.shake=Math.max(1.9,this.shake);
    if(e.type==='cleave'&&e.heavy){this.shake=Math.max(4,this.shake);this.kick=.037;this.stop=.037}
    if(e.type==='hit'&&e.crit)this.kick=Math.max(this.kick,.014);
    if(e.type==='quake'||e.type==='awaken'||e.big){this.shake=7;this.kick=.08}
    if(e.type==='fever'||e.type==='greatSeal')this.shake=Math.max(3.2,this.shake);
    let len=durations[e.type];if(!len)return;
    if(e.type==='hit'){
      if(this.fx.length>(e.crit?93:46))return;
      if(e.crit)len=.67;
    }
    if(e.type==='kill'&&this.fx.length>108&&!e.big)return;
    this.fx.push({...e,t:0,len,jitter:Math.random()-.5});
    if(this.fx.length>155)this.fx.shift();
  }
  frame(g,dt){
    if(!fieldArt.length)return;
    // Lower the field resolution on sustained slow frames. DOM and simulation stay full rate.
    if(!this.economy){
      this.slow=Math.max(0,this.slow+(dt>.04?1:-1));
      if(this.slow>=12){this.economy=true;this.resize()}
    }
    const c=this.c,p=g.p,w=this.w,h=this.h,t=g.time,quiet=this.lowMotion;
    this.shake=Math.max(0,this.shake-34*dt);this.red=Math.max(0,this.red-dt);
    this.kick=Math.max(0,this.kick-.31*dt);
    const shake=()=>quiet?0:(Math.random()*2-1)*this.shake;
    const f=1-Math.exp(-dt*5),lead=quiet||!p.moving?0:36;
    this.leadX=mix(this.leadX,p.vx*lead,f);this.leadY=mix(this.leadY,p.vy*lead,f);
    this.zoom=mix(this.zoom,(g.chief?.9:1)-Math.min(.1,p.z*.00036),f);
    this.rise=mix(this.rise,Math.min(h*.23,p.z*.55),1-Math.exp(-dt*11));
    const lift=Math.min(this.rise,h*(this.zoom-.57));
    const cam=new Camera(w,h,p.x+this.leadX,p.y+this.leadY,this.zoom+(quiet?0:this.kick),shake(),shake()+lift);
    c.setTransform(this.scale,0,0,this.scale,0,0);plaza(c,cam,t,this.economy);
    paintDistrict(c,cam,p,roofTex,this.economy);ground(c,cam,g);
    const bodies=[];
    for(const e of g.enemies){
      const q=cam.project(e);
      if(visible(cam,q,bodySize[e.type]))bodies.push({q,e});
    }
    bodies.sort((a,b)=>a.e.y-b.e.y);
    for(const {e,q} of bodies){
      if(p.roof&&e.type!==1&&roofAt(e)){
        c.save();c.globalAlpha=e.chief?.8:.39;enemyBody(c,e,q,t);c.restore();
      }else enemyBody(c,e,q,t);
    }
    for(const d of g.drops){
      const q=cam.project(d);if(!visible(cam,q))continue;
      c.save();c.translate(q.x,q.y);c.scale(q.k,q.k);treasure(c,{...d,x:0,y:-12},t);c.restore();
    }
    heroBody(c,cam,g);
    missile(c,cam,g);
    this.effects(c,cam,dt);
    // Keep the player's foot point and the imminent boundary readable under large crowds.
    for(const v of g.risks){
      if(v.ttl<.55)path(c,outline(v).map(x=>cam.project(x)),'#ffc4a7df',1.65,'',true);
    }
    const feet=cam.project(p,roofAt(p,p.z)?.z||0);
    ring(c,feet.x,feet.y,3.7,'#12302d',1.2,'#bcffef');
    c.save();c.resetTransform();c.drawImage(this.shades[0],0,0);
    if(this.red>0){c.globalAlpha=this.red*2.4;c.drawImage(this.shades[1],0,0)}
    c.restore();
    if(!quiet){
      c.beginPath();
      for(let i=1;i<68;i++){
        const x=mod(i*183.75-t*80,w),y=mod(i*317.1+t*(390+i*2),h);
        c.moveTo(x,y);c.lineTo(x-2.8,y+14);
      }
      c.lineWidth=.9;c.strokeStyle='#b5d4ef36';c.stroke();
      for(let i=1;i<38;i++){
        const x=mod(i*268.3+t*28+13*Math.sin(t*1.6+i),w),y=mod(i*491.73-t*(42+i),h);
        line(c,x,y,x+1.8,y-3.5,'#ffb04d98',1+i%2);
      }
    }
    if(g.chief){
      const b=cam.project(g.chief),dx=b.x-cam.cx,dy=b.y-cam.cy;
      const k=Math.min((w/2-42)/Math.abs(dx),(dy>0?h-cam.cy-82:cam.cy-cam.edge-26)/Math.abs(dy));
      if(k<1){c.save();c.translate(cam.cx+dx*k,cam.cy+dy*k);c.rotate(Math.atan2(dy,dx));
        path(c,[{x:14,y:0},{x:-10,y:10},{x:-5,y:0},{x:-10,y:-10}],'#ffe8b5',2,red,true);c.restore()}
    }
  }
  effects(c,cam,dt){
    this.fx=this.fx.filter(e=>{e.t+=e.t?dt:Math.min(dt,.033);return e.t<e.len});
    for(const e of this.fx){
      const u=e.t/e.len;
      if(e.type==='hit')continue;
      c.save();c.globalAlpha=Math.min(1,(1-u)*1.8);
      if(['jump','doubleJump','land','vault'].includes(e.type)){
        const strong=e.type==='doubleJump'||e.type==='vault',col=strong?aqua:gold;
        const r=15+(strong?67:42)*Math.sqrt(u);
        const center=cam.project(e,e.z);
        circle(c,cam,e,r,col,3.5*(1-u),strong?'#67ffed1b':'',e.z);
        if(strong)circle(c,cam,e,r*.73,'#fffcea',1.8,'',e.z+9*u);
        if(!this.lowMotion)sparks(c,center,u,e.jitter,strong?14:7,col,r);
      }else if(e.type==='cleave')ribbon(c,cam,e,u);
      else if(e.type==='clash')ribbon(c,cam,{...e,arc:2.8,r:51},u,true);
      else if(e.type==='hex'){
        const q=cam.project(e,38);light(c,q.x,q.y,65,'#dc54ff',.72);ring(c,q.x,q.y,40*u,'#ffc6ff',2);
      }else if(e.type==='blast')blast(c,cam,e,u);
      else if(['gather','fever','greatSeal','perfect','dash'].includes(e.type)){
        const col=e.type==='fever'?'#ffd269':e.type==='perfect'?'#ace7ff':'#86ffe5';
        circle(c,cam,e,(e.type==='fever'?152:95)*(e.type==='gather'?1-u:Math.sqrt(u))+20,col,2.2,'',e.z||0);
        if(!this.lowMotion)sparks(c,cam.project(e,20),u,e.jitter,12,col,76);
      }else if(e.type==='seal'){
        const pts=e.points.map(p=>cam.project(p));
        path(c,pts,'#ffab3996',16,'#ffbf3042',true);path(c,pts,'#fff1ad',3,'#ffe86f24',true);
        for(const a of pts){c.save();c.translate(a.x,a.y);c.scale(1,.64);seal(c,28+u*26,u*2);c.restore();charm(c,a.x,a.y-36*u)}
      }else if(e.type==='swordRain'){
        for(const p of e.rain){
          const d=195*(1-Math.min(1,u*3))**2;
          const q=cam.project(p,d),x=q.x+33*d/195,y=q.y;
          line(c,x,y,x+36,y-216,'#ff9b3080',16);line(c,x,y,x+36,y-216,'#ffec9fef',4);
          light(c,x,y,43,gold,.64);sword(c,x,y,1.75,'#fff2ad');
        }
      }else if(e.type==='quake'){
        const r=e.r*Math.sqrt(u);
        circle(c,cam,e,r,'#ffba55',5,'#ff8a3435');
        for(let j=0;j<16;j++){
          const a=j*tau/16+e.jitter;
          const points=[.12,.45,.6,.87,1].map((k,i)=>cam.project(fxy(e,a+(i%2?.09:0),r*k)));
          path(c,points,'#c9432d99',7);path(c,points,'#ffcf86',1.7);
        }
      }else if(e.type==='kill'){
        const q=cam.project(e,24);
        if(visible(cam,q))sparks(c,q,u,e.jitter*6,e.big?28:7,e.big?'#ffe09b':'#ff792e',e.big?146:41);
      }else if(e.type==='bell'||e.type==='stamp'){
        circle(c,cam,e,(e.r||34)*Math.sqrt(u),e.type==='bell'?(e.color||'#e6adff'):gold,5*(1-u),'#ffffff0c');
      }else if(e.type==='lightning'){
        const pts=[cam.project(e.path[0],40)];
        for(const point of e.path.slice(1)){
          const a=pts.at(-1),b=cam.project(point,40);
          for(let j=1;j<6;j++)pts.push({x:mix(a.x,b.x,j/6)+rnd(j)*24-12,y:mix(a.y,b.y,j/6)+rnd(14+j+e.jitter)*32-16});
          pts.push(b);
        }
        path(c,pts,'#32bbff73',13);path(c,pts,'#88deff',5);path(c,pts,'#f4feff',2);
      }
      c.restore();
    }
    const boxes=[];
    const hits=this.fx.filter(e=>e.type==='hit').sort((a,b)=>Number(b.crit)-Number(a.crit)||a.t-b.t);
    for(const e of hits){
      if(boxes.length>=(cam.w<800?12:this.economy?18:30))break;
      c.save();c.globalAlpha=Math.min(1,(1-e.t/e.len)*2);
      damageText(c,cam,e,e.t/e.len,this.lowMotion,boxes);c.restore();
    }
  }
}
