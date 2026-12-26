import {items,arsenal,gradeColors} from './progress.mjs';
import {STAMP} from './catalog.mjs';
const tau=Math.PI*2, gold='#ffdb87',aqua='#80ffeb',red='#fd6245';
const getImage=path=>{const img=new Image();img.src='art/'+path+'.png';return img};
const atlas=getImage('cast'),floor=getImage('rain'),duo=getImage('duo'),gear=getImage('gear'),arms=getImage('arms');
const pixels=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
const spriteBank=[];
export const ready=Promise.all([atlas.decode(),floor.decode(),duo.decode(),gear.decode(),arms.decode()]).then(()=>{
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
function sprite(c,n,x,y,w,facing,flash=0,bob=0,tilt=0){
  c.save();c.translate(x,y);
  c.fillStyle='#03070b85';c.beginPath();c.ellipse(0,w*.28,w*.33,w*.1,0,0,tau);c.fill();
  c.translate(0,-w*.16+bob);c.scale(facing,1);c.rotate(tilt);
  c.drawImage(spriteBank[n][0],-w/2,-w/2,w,w);
  if(flash>0){c.globalAlpha*=Math.min(1,flash*10);c.drawImage(spriteBank[n][1],-w/2,-w/2,w,w)}
  c.restore();
}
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
export class View {
  constructor(canvas){
    this.el=canvas;this.c=canvas.getContext('2d',{alpha:false});
    this.lowMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.reset();this.resize();
  }
  resize(){
    const W=innerWidth,H=innerHeight;
    const scale=Math.max(W/1440,H/1130,Math.min(W/1160,H/715));
    const dpr=Math.min(2,devicePixelRatio,2100/Math.max(W,H));
    this.w=W/scale;this.h=H/scale;this.scale=scale*dpr;
    this.el.width=Math.round(W*dpr);this.el.height=Math.round(H*dpr);
    this.shades=['#000814ab','#aa1904c4'].map(col=>{
      const layer=pixels(this.el.width,this.el.height),ctx=layer.getContext('2d');
      const w=layer.width,h=layer.height;
      const grad=ctx.createRadialGradient(w/2,h/2,Math.min(w,h)*.27,w/2,h/2,Math.hypot(w,h)*.52);
      grad.addColorStop(0,'#00000000');grad.addColorStop(1,col);
      ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
      return layer;
    });
  }
  reset(){this.fx=[];this.shake=0;this.red=0}
  effect(e){
    if(e.type==='damage'){this.red=.4;this.shake=6}
    if(e.type==='seal')this.shake=Math.max(1.6,this.shake);
    if(e.type==='quake'||e.type==='awaken')this.shake=7;
    if(e.type==='fever'||e.type==='greatSeal')this.shake=Math.max(3.2,this.shake);
    const len={fever:.6,gather:.57,greatSeal:.46,perfect:.4,swordRain:.43,quake:.64,seal:.62,hit:.46,kill:.33,bell:.5,lightning:.25,blast:.4,stamp:.35}[e.type];
    if(!len)return;
    if(e.type==='hit'&&this.fx.length>65)return;
    if(e.type==='lightning'){
      const pts=[e.path[0]];
      for(const b of e.path.slice(1)){
        const a=pts.at(-1);
        for(let i=1;i<6;i++)pts.push({x:a.x+(b.x-a.x)*i/6+Math.random()*26-13,y:a.y+(b.y-a.y)*i/6+Math.random()*26-13});
        pts.push(b);
      }
      e.path=pts;
    }
    this.fx.push({...e,t:0,len,jitter:Math.random()-.5});
    if(this.fx.length>150)this.fx.shift();
  }
  frame(g,dt){
    const c=this.c,p=g.p,w=this.w,h=this.h,t=g.time;
    this.shake=Math.max(0,this.shake-27*dt);this.red=Math.max(0,this.red-dt);
    const shake=()=>this.lowMotion?0:(Math.random()*2-1)*this.shake;
    const x=p.x-w/2+shake(),y=p.y-h/2+shake();
    const visible=e=>e.x>=x-120&&e.y>=y-120&&e.x<=x+w+120&&e.y<=y+h+120;
    c.setTransform(this.scale,0,0,this.scale,0,0);
    c.save();c.translate(-x,-y);
    const tile=1024;
    for(let i=Math.floor((x+512)/tile)*tile-512;i<x+w;i+=tile)
      for(let j=Math.floor((y+512)/tile)*tile-512;j<y+h;j+=tile)c.drawImage(floor,i,j,tile+.65,tile+.65);
    c.fillStyle='#03101c35';c.fillRect(x-10,y-10,w+20,h+20);
    if(Math.abs(p.x)<w/2+245&&Math.abs(p.y)<h/2+245){
      c.save();c.globalAlpha=.23;seal(c,210,t*.037);c.restore();
    }
    for(const f of g.pools){
      rad(c,f.x,f.y,f.r,'#ff5500',.45);
      ring(c,f.x,f.y,f.r,'#ff953fcf',1.5,'#ff5b1826');
      for(let j=0;j<15;j++){
        const a=j*2.4+t*.3,d=f.r*(.45+.04*j);
        line(c,f.x+Math.cos(a)*d,f.y+Math.sin(a)*d,f.x+Math.cos(a)*d+4,f.y+Math.sin(a)*d-10-8*Math.sin(t*7+j),gold,1.4);
      }
    }
    if(g.skills.burn){
      const r=g.burnRadius;
      ring(c,p.x,p.y,r,'#ffb332aa',1.8,'#ff88111a');
      c.save();c.translate(p.x,p.y);c.rotate(t*.55);
      const glow=c.createRadialGradient(0,0,r*.72,0,0,r+6);
      glow.addColorStop(0,'#ff702000');glow.addColorStop(.74,'#ff651c55');glow.addColorStop(1,'#ffae2100');
      c.fillStyle=glow;c.fillRect(-r-6,-r-6,r*2+12,r*2+12);
      for(let i=0;i<21;i++){
        c.rotate(tau/21);
        const l=13+6*Math.sin(t*8+i*7),h=8+5*Math.cos(t*5+i*19);
        c.beginPath();c.moveTo(r+2,-4);
        c.quadraticCurveTo(r-h,-l,r+1,-l-7);
        c.quadraticCurveTo(r-4,-l+7,r+5,3);
        c.quadraticCurveTo(r-4,1,r-5,9);
        c.quadraticCurveTo(r-h-4,-4,r-5,-9);
        c.closePath();c.fillStyle=i%2?'#ff853bd8':'#ffc357e3';c.fill();
        line(c,r-2,-8,r-3,0,'#fff4afd9',1.8);
        if(i%3===0)ring(c,r+h+4,-l,1.6,'',0,gold);
      }
      c.restore();
    }
    for(const v of g.portals){
      const r=26*(1.2-v.ttl*.45);ring(c,v.x,v.y,r,red,1.5,'#9e261641');
      ring(c,v.x,v.y,r-4,'#ffb665',2,'',tau*(1-v.ttl/1.1));
    }
    for(const v of g.risks){
      ring(c,v.x,v.y,v.r,'#ff543d',2.5,'#ff372c36');
      ring(c,v.x,v.y,Math.min(v.r,v.r*(1-v.ttl/(v.total||1.22))),'#ff7951',3,'#ec272b52');
    }
    for(const o of g.orbs){
      if(!visible(o))continue;
      const r=o.xp>1?7.4:5.2;
      c.save();c.translate(o.x,o.y+Math.sin(t*4+o.x)*1.6);
      c.rotate(.785);c.fillStyle='#45ead126';c.fillRect(-r,-r,r*2,r*2);
      c.fillStyle=o.xp>1?'#a7aeff':'#4ee5cb';c.fillRect(-r*.68,-r*.68,r*1.36,r*1.36);
      c.fillStyle='#edfffc';c.fillRect(-r*.52,-r*.52,r*.65,r*.65);c.restore();
    }
    for(const o of g.gifts){
      rad(c,o.x,o.y,35,'#61ee74',.65);ring(c,o.x,o.y,13,'#9ff996',2,'#184830');
      line(c,o.x,o.y-7,o.x,o.y+7,'#fffcd4',4);line(c,o.x-7,o.y,o.x+7,o.y,'#fffcd4',4);
    }
    if(g.trail.length){
      const points=[...g.trail,p];
      path(c,points,'#ffc45647',5,'#ffbe280d');
      path(c,points,'#ffe5a1',1.4);
      if(points.length===3){c.setLineDash([6,7]);path(c,[points[0],p],'#ffdb87c7',1.3);c.setLineDash([])}
      for(const a of g.trail){
        ring(c,a.x,a.y,19+Math.sin(4*t)*1.4,gold,1.3,'#ffb23b13');
        charm(c,a.x,a.y);
      }
    }
    for(const e of g.enemies.filter(visible).sort((a,b)=>a.y-b.y)){
      const w=[53,51,76,63,142][e.type];
      if(e.ward){ring(c,e.x,e.y,e.r+10,'#ffb14d',1.5,'#eb842222')}
      if(e.type===4)rad(c,e.x,e.y,116,'#ff3825',.61);
      sprite(c,e.type+1,e.x,e.y,w,e.dir,e.flash,Math.sin(t*(e.type===1?12:5)+e.id)*3);
      if(e.type!==4&&e.hp<e.max){
        const top=e.y-w*.73;c.fillStyle='#190f0d';c.fillRect(e.x-15,top,30,3);
        c.fillStyle=e.ward?'#ffc16b':'#ed6d59';c.fillRect(e.x-15,top,30*e.hp/e.max,3);
      }
    }
    for(const q of g.shots){
      line(c,q.x,q.y,q.x-55*Math.cos(q.a),q.y-55*Math.sin(q.a),'#ffca5f64',3);
      sword(c,q.x,q.y,q.a,q.source==='mirror'?'#dfafff':gold);
    }
    for(const q of g.blades){rad(c,q.x,q.y,23,aqua,.37);sword(c,q.x,q.y,q.a+1.57,aqua)}
    for(const d of g.drops)if(visible(d))treasure(c,d,t);
    this.effects(c,dt);
    rad(c,p.x,p.y,63,g.hero.hue,.32);
    if(g.active('fever')){
      rad(c,p.x,p.y,73,'#ff8516',.42);
      c.save();c.translate(p.x,p.y);c.rotate(this.lowMotion?0:t*2.8);
      for(let j=0;j<5;j++){
        c.rotate(tau/5);c.beginPath();c.arc(0,0,39,.13,1.09);
        c.lineWidth=2.5;c.strokeStyle='#ffca62';c.stroke();
        path(c,[{x:35,y:6},{x:44,y:4},{x:37,y:17}],gold,0,'#ffecab');
      }
      c.restore();
    }
    if(g.active('ward'))ring(c,p.x,p.y-6,48,'#a7ffb5',2,'#a7ffb524');
    if(g.barrier>0){
      ring(c,p.x,p.y-6,46,'#a2daff55',1.5,'#82cfff20');
      ring(c,p.x,p.y-6,46,'#8adbff',3,'',tau*g.barrier/g.barrierMax);
    }
    if(g.charge>0){
      ring(c,p.x,p.y-6,52,'#de9fff77',1.3);
      ring(c,p.x,p.y-6,52,'#eabbff',3,'',tau*g.charge/18);
    }
    const body=g.hero.art===7?92:78;
    ring(c,p.x,p.y+14,25,'#132a2b',4);ring(c,p.x,p.y+14,25,aqua,2.2,'#66ffe921',g.walk/STAMP*tau);
    if(p.dash>0){
      c.save();c.globalAlpha=.36;
      for(let i=1;i<=3;i++)sprite(c,g.hero.art,p.x-22*i*p.vx,p.y-22*i*p.vy,body,p.dir);
      c.restore();
    }
    if(p.shield>0)ring(c,p.x,p.y-6,42,p.dash>0?aqua:'#ffbeae',2,'#ffd6ac21');
    sprite(c,g.hero.art,p.x,p.y,body,p.dir,p.shield>0&&Math.sin(t*34)>0?.05:0,p.moving?Math.sin(t*19)*3.2:Math.sin(t*3)*1.5,p.moving?.07:0);
    for(const b of g.bolts){
      const col=b.red?'#ff482d':'#d877ff';
      rad(c,b.x,b.y,21,col,.88);ring(c,b.x,b.y,7,'#ffd7bf',1.5,col);
      ring(c,b.x,b.y,3,'',0,'#fff3d4');
    }
    c.restore();
    c.save();c.resetTransform();c.drawImage(this.shades[0],0,0);
    if(this.red>0){c.globalAlpha=this.red*2.4;c.drawImage(this.shades[1],0,0)}
    c.restore();
    if(!this.lowMotion){
      c.beginPath();
      for(let i=1;i<78;i++){
        const u=((i*183.75-t*80)%w+w)%w,v=(i*317.1+t*(390+i*2))%h;
        c.moveTo(u,v);c.lineTo(u-2.8,v+14);
      }
      c.lineWidth=1;c.strokeStyle='#b5d4ef35';c.stroke();
    }
    if(g.boss&&g.boss.hp>0){
      const a=g.boss.x-p.x,b=g.boss.y-p.y;
      const k=Math.min((w/2-38)/Math.abs(a),(h/2-85)/Math.abs(b));
      if(k<1){
        c.save();c.translate(w/2+a*k,h/2+b*k);c.rotate(Math.atan2(b,a));
        path(c,[{x:14,y:0},{x:-10,y:10},{x:-5,y:0},{x:-10,y:-10}],'#ffe8b5',2,red,true);c.restore();
      }
    }
  }
  effects(c,dt){
    this.fx=this.fx.filter(e=>{
      e.t+=dt;const u=e.t/e.len;if(u>=1)return false;
      c.save();c.globalAlpha=Math.min(1,(1-u)*1.6);
      if(['gather','fever','greatSeal','perfect'].includes(e.type)){
        const col=e.type==='fever'?'#ffd269':e.type==='perfect'?'#ace7ff':'#86ffe5';
        const phase=e.type==='gather'?1-u:Math.sqrt(u);
        const size=(e.type==='fever'?152:95)*phase+22;
        ring(c,e.x,e.y,size,col,2*(1-u));
        if(!this.lowMotion)for(let j=0;j<14;j++){
          const a=j*tau/14+e.jitter,k=size*(.72+.12*(j%4));
          line(c,e.x+Math.cos(a)*k,e.y+Math.sin(a)*k,e.x+Math.cos(a)*(k+14),e.y+Math.sin(a)*(k+14),col,1.9);
        }
      }else if(e.type==='seal'){
        path(c,e.points,'#ffab39a8',16,'#ffbf3042',true);
        path(c,e.points,'#fff1ad',3,'#ffe86f24',true);
        for(const a of e.points){c.save();c.translate(a.x,a.y);seal(c,28+u*26,u*2);c.restore();charm(c,a.x,a.y-25*u)}
      }else if(e.type==='swordRain'){
        for(const point of e.rain){
          const d=185*(1-Math.min(1,u*3))**2;
          const x=point.x+33*d/185,y=point.y-d;
          line(c,x,y,x+30,y-168,'#ef9b3066',12);
          line(c,x,y,x+30,y-168,'#ffec9fdd',3.4);
          rad(c,x,y,37,gold,.64);
          c.save();c.translate(x,y);c.scale(1.65,1.65);
          sword(c,0,0,1.75,'#fff2ad');c.restore();
        }
      }else if(e.type==='quake'){
        const r=e.r*Math.sqrt(u);
        rad(c,e.x,e.y,r+1,'#ff8a34',.4);
        for(let j=0;j<18;j++){
          const a=j*tau/18+e.jitter;
          const points=[.12,.45,.6,.87,1].map((k,i)=>({
            x:e.x+Math.cos(a+(i%2?.09:0))*r*k,y:e.y+Math.sin(a+(i%2?.09:0))*r*k
          }));
          path(c,points,'#c9432d99',7);path(c,points,'#ffcf86',1.7);
        }
      }else if(e.type==='hit'){
        const emph=e.source==='awaken'||e.source==='seal'||e.hot;
        const bump=this.lowMotion?0:Math.max(0,1-u*4)*(emph?7:3);
        c.font='bold '+Math.round((e.n>=90?22:16)+bump)+'px Georgia';c.textAlign='center';
        c.lineWidth=3;c.strokeStyle='#201710c9';c.fillStyle=e.hot?'#ffbb60':e.source==='awaken'?'#affff7':e.n>=90?gold:'#fff8e9';
        const x=e.x+e.jitter*36,y=e.y-12-u*39;
        c.strokeText(e.n,x,y);c.fillText(e.n,x,y);
      }else if(e.type==='kill'){
        for(let j=0;j<7;j++){
          const a=j*.898+e.jitter,d=8+u*(19+j*3),x=e.x+Math.cos(a)*d,y=e.y+Math.sin(a)*d;
          line(c,x,y,x+Math.cos(a)*9,y+Math.sin(a)*9,j%2?gold:'#f87044',2);
        }
      }else if(e.type==='bell'||e.type==='blast'||e.type==='stamp'){
        const r=(e.r||34)*Math.sqrt(u);
        ring(c,e.x,e.y,r,e.type==='blast'?red:e.type==='bell'?(e.color||'#ecbbff'):gold,5*(1-u),e.type==='blast'?'#fc36104a':'#ffffff0c');
      }else if(e.type==='lightning'){
        path(c,e.path,'#7ae3ff68',11);path(c,e.path,'#b4ecff',3.8);path(c,e.path,'#f4feff',1.4);
      }
      c.restore();return true;
    });
  }
}
