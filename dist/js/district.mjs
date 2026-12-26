import {rooftops} from './traversal.mjs';

// A projected mesh with four texture regions: tiles, wood deck, doorway and windows.
function line(c,a,b,color,w){
  c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.strokeStyle=color;c.lineWidth=w;c.stroke();
}
function face(c,pts,fill){
  c.beginPath();c.moveTo(pts[0].x,pts[0].y);
  for(const p of pts.slice(1))c.lineTo(p.x,p.y);
  c.closePath();c.fillStyle=fill;c.fill();
}
function eave(c,a,b,hot,k){
  const drop=k*13;
  line(c,a,b,'#080f15',8*k);line(c,a,b,'#6f614a',4*k);
  line(c,a,b,hot?'#a5fff2':'#edb65f',1.35*k);
  for(const [q,sign] of [[a,-1],[b,1]]){
    const edge={x:q.x+sign*drop,y:q.y-drop};
    c.beginPath();c.moveTo(q.x-sign*drop*2,q.y);c.quadraticCurveTo(edge.x,q.y+2*k,edge.x,edge.y);
    c.strokeStyle='#10181f';c.lineWidth=k*6;c.stroke();c.strokeStyle='#eabd67';c.lineWidth=k*1.6;c.stroke();
    c.fillStyle=hot?'#a5fff2':'#fac578';c.fillRect(edge.x-2*k,edge.y-2*k,4*k,4*k);
  }
}
function building(c,cam,b,tex,p,economy){
  const {x,y,w,d,z,style}=b;
  const at=(s,t,h=0)=>cam.project({x:x+w*s,y:y+d*t},h);
  const a=at(0,0,z),r=at(1,0,z),l=at(0,1,z),f=at(1,1,z);
  const left=at(.04,.94),right=at(.96,.94),k=left.k;
  if(left.y<cam.edge+24||a.y>cam.h+35||Math.max(r.x,f.x)<-25||Math.min(a.x,l.x)>cam.w+25)return;
  const over=p.x>=x&&p.x<=x+w&&p.y>=y&&p.y<=y+d;
  const hot=over&&p.z>=z;
  const hidden=p.z<z&&p.x>=x-42&&p.x<=x+w+42&&p.y>=y-132&&p.y<=y+d+5;
  const size=tex.width/2;
  c.save();
  const distance=Math.hypot(p.x-x-w*.5,p.y-y-d*.5);
  const haze=Math.min(1,(left.y-cam.edge-24)/170,Math.max(.05,1.7-distance/430));
  c.globalAlpha*=haze*(hot?1:hidden?.17:l.y>cam.h*.8?.32:.90);
  face(c,[at(.02,0),at(1,0),at(1.07,1.12),at(-.05,1.12)],'#020a12a6');
  for(const side of [.04,.96]){
    const back=at(side,.06);
    face(c,[back,at(side,.06,z),at(side,.94,z),at(side,.94)],'#231d22');
    for(let i=1;i<8;i++)line(c,at(side,.115*i),at(side,.115*i,z),'#57352d',1.8*k);
  }
  const door=at(.04,.94,z);
  c.drawImage(tex,style*size+3,size+3,size-6,size-6,door.x,door.y,right.x-left.x,left.y-door.y);
  c.fillStyle=hot?'#1020351a':'#071c2f4d';c.fillRect(door.x,door.y,right.x-left.x,left.y-door.y);
  line(c,left,right,'#090f19',6*k);line(c,left,right,'#835e48',1.7*k);
  face(c,[l,f,{x:f.x,y:f.y+8*k},{x:l.x,y:l.y+8*k}],'#16191e');
  // Project texture rows from the same horizontal plane used for collision.
  const bands=economy?9:18;
  for(let i=0;i<bands;i++){
    const row=i/bands,v=at(0,row,z),end=at(1,row,z),next=at(0,(i+1)/bands,z);
    c.drawImage(tex,style*size+2,2+row*(size-4),size-4,(size-4)/bands,
      v.x,v.y,end.x-v.x,next.y-v.y+.85);
  }
  face(c,[a,r,f,l],hot?'#05676c23':'#00172738');
  for(const [start,end] of [[a,l],[r,f]]){
    line(c,start,end,'#071923',6*k);line(c,start,end,hot?'#8bffeb':'#778c8b',2*k);
  }
  if(!style){
    const m=at(0,.48,z+3),n=at(1,.48,z+3);
    line(c,m,n,'#061c26',7*k);line(c,m,n,'#55828d',3*k);
  }
  eave(c,a,r,hot,a.k);eave(c,l,f,hot,f.k);
  if(hot||p.grounded&&p.z===0&&!hidden&&Math.hypot(p.x-x-w*.5,p.y-y-d*.5)<310){
    const mark=at(.5,.52,z);
    c.save();c.translate(mark.x,mark.y);c.scale(mark.k,mark.k*.78);
    c.strokeStyle=hot?'#a5ffed':'#ffdfa1';c.lineWidth=2.3;
    c.beginPath();c.moveTo(-15,1);c.lineTo(0,-9);c.lineTo(15,1);
    c.moveTo(-10,9);c.lineTo(0,2);c.lineTo(10,9);c.stroke();c.restore();
  }
  c.restore();
}
export function paintDistrict(c,cam,p,tex,economy){
  const blocks=rooftops(cam.x,cam.y,cam.w,cam.h*1.32);
  for(const b of blocks)building(c,cam,b,tex,p,economy);
}
