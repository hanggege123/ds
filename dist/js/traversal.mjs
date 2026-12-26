// Each district repeats in world space. Coordinates and roof heights are shared
// by the painter, foot shadows, landing prediction and the fixed-step simulation.
const district=[
  [223,-26,218,162,78,0],[-232,-21,238,155,90,1],
  [554,-58,226,181,154,0],[-26,-342,252,146,94,1],
  [352,314,242,167,94,1],[-309,335,219,173,138,0]
];
const spanX=1160,spanY=900,gravity=1620;
export function rooftops(x,y,rx=800,ry=770){
  const out=[];
  for(const [cx,cy,w,d,z,style] of district){
    const left=Math.ceil((x-rx-w/2-cx)/spanX),right=Math.floor((x+rx+w/2-cx)/spanX);
    const top=Math.ceil((y-ry-d/2-cy)/spanY),bottom=Math.floor((y+ry+d/2-cy)/spanY);
    for(let i=left;i<=right;i++)for(let j=top;j<=bottom;j++){
      const a=cx+spanX*i-w/2,b=cy+spanY*j-d/2;
      out.push({x:a,y:b,w,d,z,style});
    }
  }
  return out.sort((a,b)=>a.y+a.d-b.y-b.d);
}
export function roofAt(p,ceiling=Infinity){
  // No allocations on ordinary street movement. A roof is a one-way floor.
  for(const [cx,cy,w,d,z,style] of district){
    if(z>ceiling)continue;
    const x=cx+Math.round((p.x-cx)/spanX)*spanX-w/2;
    if(p.x<x||p.x>x+w)continue;
    const y=cy+Math.round((p.y-cy)/spanY)*spanY-d/2;
    if(p.y>=y&&p.y<=y+d)return {x,y,w,d,z,style};
  }
  return null;
}
export function initTraversal(p){
  Object.assign(p,{z:0,vz:0,jumps:0,grounded:true,roof:null,grace:0,landing:0,stride:0,jumpQueue:0});
}
export function rise(g,pressed,dt){
  const p=g.p;
  p.landing=Math.max(0,p.landing-dt);
  p.grace=Math.max(0,p.grace-dt);
  p.jumpQueue=pressed?.105:Math.max(0,p.jumpQueue-dt);
  if(p.jumpQueue<=0||p.jumps>=2)return;
  if(!p.grounded&&p.grace<=0&&p.jumps===0)p.jumps=1;
  p.jumps++;p.grounded=false;p.roof=null;p.grace=0;p.landing=0;p.jumpQueue=0;
  p.vz=p.jumps===1?645:570;
  g.emit(p.jumps===1?'jump':'doubleJump',{x:p.x,y:p.y,z:p.z});
}
export function fall(g,dt){
  const p=g.p;
  if(p.grounded){
    if(!p.roof||roofAt(p,p.z)?.z===p.z)return;
    // A short grace period lets a jump just past the eaves still count as takeoff.
    p.grounded=false;p.roof=null;p.grace=.092;
  }
  const old=p.z;
  p.z+=p.vz*dt-gravity*dt*dt/2;p.vz-=gravity*dt;
  if(p.vz>0)return;
  const roof=roofAt(p,old),floor=roof?.z||0;
  if(p.z>floor)return;
  p.roof=roof;p.z=floor;p.vz=0;p.grounded=true;p.jumps=0;p.landing=.105;p.grace=0;
  g.emit('land',{x:p.x,y:p.y,z:p.z});
}
export function obstacleHeight(m){
  // Meteor and ghost rain fall from above. Merely jumping cannot dodge them.
  if(m.kind==='meteor'||m.kind==='rain')return Infinity;
  return ({burrow:57,stomp:30,claw:52,rush:62,glaive:64,reap:70,rift:42})[m.kind]??38;
}
export function clears(g,m){
  if(g.p.z<=obstacleHeight(m))return false;
  if(!g.p.grounded&&g.time>=(g.lastVault||0)){
    g.lastVault=g.time+.34;g.vaults=(g.vaults||0)+1;
    g.emit('vault',{x:g.p.x,y:g.p.y,z:g.p.z});
  }
  return true;
}
export function poseIndex(g){
  const p=g.p,a=g.strike;
  if(p.dash>0)return 8;
  if(a&&g.time<a.end){
    if(!a.hit)return 9;
    return g.time<a.follow?10:11;
  }
  if(!p.grounded)return p.vz>0?6:7;
  if(p.landing>0)return 8;
  return p.moving?Math.floor(p.stride)%6:-1;
}
