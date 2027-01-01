// Two uninterrupted rows, with a private driving lane along each edge.
// Cars circulate clockwise around the bays. Adjoining courts therefore
// contribute opposite directions of travel on either side of the line.
import { viewVector } from "./iso/rotation.js";

export const courtRows=[.67,1.085,1.50,1.915,2.33];
export const courtInset=.88;
const edge=1.22;
const rim=[[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1],[1,0],[1,1]];

// Position around the rim, starting at the street end of the centre aisle.
// Cross at the midpoint of the shared edge, including a one-tile overlap.
function junction(p,next,w) {
  if (!next) return 0;
  const [x,y]=viewVector(next.anchor%w-p.anchor%w,
    Math.floor(next.anchor/w)-Math.floor(p.anchor/w),-p.facing);
  if (Math.abs(x)===3) return x<0 ? 2-y/(2*edge) : 6+y/(2*edge);
  if (y<0) return 4+x/(2*edge);
  return (x>0 ? 8 : 0)-x/(2*edge);
}

// Build both paths from the street end. Reverse the second one when
// leaving the bay, so a return journey uses the opposite lane.
export function courtDrive(court,w,returning=false) {
  const chain=[], path=[];
  for (let p=court;p;p=p.parent) chain.push(p);
  function point(p,x,y) {
    const [dx,dy]=viewVector(x,y,p.facing);
    const tx=p.anchor%w+1+dx,ty=Math.floor(p.anchor/w)+1+dy;
    const a=path.at(-1), b=path.at(-2);
    if (a && a.tx===tx && a.ty===ty) return;
    if (b && (tx===a.tx && tx===b.tx || ty===a.ty && ty===b.ty)) path.pop();
    path.push({tx,ty});
  }
  point(chain.at(-1),0,1.6);
  for (let i=chain.length-1;i>=0;i--) {
    const p=chain[i];
    const turn=q=>returning ? 8-q : q;
    const start=turn(junction(p,chain[i+1],w));
    let end=turn(junction(p,chain[i-1],w));
    if (end<start) end+=8;
    function visit(t) {
      const k=Math.floor(t), f=t-k, a=rim[k&7], b=rim[(k+1)&7];
      const x=a[0]+(b[0]-a[0])*f, y=a[1]+(b[1]-a[1])*f;
      point(p,(returning ? -x : x)*edge,y*edge);
    }
    visit(start);
    // Use the centre aisle for through trips. In the destination lot
    // enter it from the front so the car can nose into its own bay.
    const mid=Math.ceil(start/4)*4;
    for (let k=Math.floor(start)+1;k<end;k++) {
      if (i && mid+4<=end && k>mid && k<mid+4) continue;
      visit(k);
    }
    visit(end);
  }
  point(court,0,1);
  // Trim each corner for a pair of tangent points on the car's turn.
  const drive=[];
  for (let k=0;k<path.length;k++) {
    const p=path[k];
    for (const dir of [-1,1]) {
      const next=path[k+dir];
      if (!next) continue;
      const dx=next.tx-p.tx,dy=next.ty-p.ty,len=Math.hypot(dx,dy);
      const endpoint=k+dir===0 || k+dir===path.length-1;
      const trim=!k || k===path.length-1 ? 0 : Math.min(.26,len*(endpoint ? .99 : .47));
      drive.push({tx:p.tx+trim*dx/len,ty:p.ty+trim*dy/len,angle:Math.atan2(dir*dy,dir*dx)});
    }
  }
  return drive;
}
