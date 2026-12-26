// Fixed pitch perspective. Ground is y-forward, z measures particle height.
// The inverse is used by every scanline of the plaza texture.
export class Camera{
  constructor(w,h,x,y,zoom=1,sx=0,sy=0){
    this.w=w;this.h=h;this.x=x;this.y=y;
    this.cx=w*.5+sx;this.cy=h*.585+sy;
    this.depth=h*1.49;this.slope=.675;
    this.zoom=zoom;this.edge=h*.198;
  }
  project(p,z=0){
    const dy=p.y-this.y,k=this.zoom/Math.max(.24,1-dy/this.depth);
    return {x:this.cx+(p.x-this.x)*k,y:this.cy+(dy*this.slope-z)*k,k};
  }
  inverse(row){
    const k=this.zoom+(row-this.cy)/(this.depth*this.slope);
    return {world:this.y+(row-this.cy)/(k*this.slope),k};
  }
}

// Reserve a short-lived label's screen space once. Keep the original offset
// as the camera follows the hero, so numbers don't jump between lanes.
export function placeLabel(cam,boxes,event,q,u){
  const crit=event.crit,wide=cam.w>=800;
  const w=(String(event.n).length+(crit?1:0))*(crit?21:14)+12,h=crit?60:32;
  const baseX=q.x+event.jitter*(crit?72:48),baseY=q.y-15-u*(crit?89:56);
  const top=cam.edge+10;
  const offsets=event.lane?[event.lane]:[[0,0],[0,-1],[-1,0],[1,0],[0,-2],[-1,-1],[1,-1],[0,-3]];
  for(const [dx,dy] of offsets){
    const x=baseX+dx*w,y=baseY+dy*h;
    if(!event.lane&&(x<w/2||x>cam.w-w/2||y<top||y>cam.h-12))continue;
    if(boxes.some(b=>Math.abs(b.x-x)<(b.w+w)/2&&y>b.y-b.h&&b.y>y-h))continue;
    if(!wide&&Math.abs(cam.cx-x)<w/2+22&&y>cam.cy-74&&y<cam.cy+20+h)continue;
    if(!event.lane)event.lane=[dx,dy];
    const box={x,y,w,h};boxes.push(box);return box;
  }
  return null;
}
