// Park benches, a quiet rest and the illustrated evening edition. The projection works
// in plan units along the sitter's gaze (f), across the seat (v) and
// vertical screen pixels (z), as in the coachwork painter.
import { coachwork } from "./motorcars.js";
import { BUILDS } from "./citizens.js";
import { defineSprite, T, toRows } from "./format.js";
import { shift } from "./palette.js";

const {abs,ceil,cos,floor,hypot,max,min,PI,sin}=Math;
const headings={se:0,sw:8,nw:16,ne:24};
const frames=new Map(),readers=new Map();
const mix=(a,b,t)=>a+(b-a)*t;
const clamp=u=>max(0,min(1,u));

function bench(facing,s){
  const name="bench-"+facing+"-"+s;
  if(frames.has(name))return frames.get(name);
  const {panel,shell,disc,depth,finish}=coachwork(headings[facing],s,15,19,8);
  const east=facing[1]==="e",front=facing[0]==="s";
  function block(f0,f1,w,z,h,ink,top){
    shell(top,[f0,f1,w,z,.06],[f0,f1,w,z+h,.06,ink]);
  }
  // Four individually rounded varnished seat boards.
  for(let i=0;i<4;i++){
    const f=-1.31+i*.75,g=f+.673;
    block(f,g,4.55,3.05,.46,"rLq",i&1?"t":"s");
    block(f+.04,f+.17,4.52,3.5,.08,"trr","u");
    if(s>1)block(f+.4,f+.47,4.51,3.51,.026,"sss","s");
  }
  // Three slats incline towards the rear between cast stanchions. A
  // thin polished edge and inset brass bolt heads break up the wood.
  for(let i=0;i<3;i++){
    const f=-1.54-i*.168,z=3.77+1.39*i;
    const wide=i===2?1.27:1.12;
    shell("u",[f-.13,f+.19,4.47,z,.047],
      [f-.16,f+.19,4.47,z+.23,.047,"rLq"],
      [f-.29,f+.07,4.47,z+wide-.15,.047,east?"Crs":"srt"],
      [f-.29,f+.03,4.47,z+wide,.062,"tOu"]);
    if(s>1){
      const a=f+(front ? .14:-.24);
      panel(i===1?"r":"U",[a,-4.43,z+.39],[a,4.43,z+.37],
        [a-.023,4.43,z+.48],[a-.024,-4.43,z+.51]);
    }
    for(const r of [-1,1]){
      const b=f+(front ? .156:-.257);
      disc("}",b,r*3.73,z+.64,.168,true);
      disc("]",b,r*3.73,z+.69,.098,true);
    }
  }
  // Extruded iron ribs with lighter front arrises and scrollwork in
  // the arm supports. Drawing both ends into one depth buffer keeps
  // every overlap correct, including the spaces between the slats.
  function casting(v,points,r,light=";"){
    r=max(r,.32/s);
    for(let i=1;i<points.length;i++){
      const [x,z]=points[i-1],[y,w]=points[i];
      const n=hypot((w-z)*.5,y-x),a=r*(w-z)*.5/n,b=2*r*(x-y)/n;
      const p=[x+a,v,z+b],q=[y+a,v,w+b],u=[x-a,v,z-b],t=[y-a,v,w-b];
      panel("_",p,q,t,u);
      const move=([f,v,h])=>[f,v+(east ? .071:-.071),h+.095];
      panel(light,move(p),move(q),move([y,v,w]),move([x,v,z]));
    }
  }
  for(const sign of [-1,1]){
    const v=sign*4.07;
    for(const side of [-1,1]){
      const x=side*1.42;
      casting(v,[[x,.1],[x*.82,1.03],[x*.69,2.47],[x*.95,3.38]],.202);
      panel(":",[x-.32,v-.26,.03],[x+.32,v-.26,.03],
        [x+.32,v+.26,.03],[x-.32,v+.26,.03]);
    }
    casting(v,[[-1.43,3.12],[1.57,3.12]],.196);
    casting(v,[[-1.2,2.69],[-2.01,7.8]],.16,"k");
    casting(v,[[-1.67,5.76],[.93,5.76],[1.4,5.48],[1.52,4.86],[1.36,4.47],[1.17,3.25]],.167,"l");
    casting(v,[[-1.19,1.31],[-.49,2.34],[.48,2.34],[1.13,1.29]],.114);
    if(s===1)continue;
    const curl=[];
    for(let i=0;i<17;i++){
      const a=PI*(i/10-.23),r=.71-i*.031;
      curl.push([.46-r*cos(a),4.42-r*1.33*sin(a)]);
    }
    casting(v,curl,.09,"k");
    for(const p of [[1.33,4.78],[-1.55,5.66],[1.08,3.09]])disc("]",p[0],v,p[1],.142);
  }
  const raw=finish("park");
  const sprite=defineSprite({name,rows:raw.rows,anchor:raw.anchor,tags:["street","bench"]});
  const result={sprite,depth};
  frames.set(name,result);
  return result;
}

// Readable at a glance: the masthead, two columns, a small halftone
// picture of the skyline and the rules between articles. No typeface
// raster or words are needed at this size.
function print(u,v,page,s,turning){
  if(u<.034 || u>.97 || v>.965)return "N";
  if(v<.042)return "Z";
  const white=turning||s===1?"Z":page?"(":"S";
  if(v<.102 || v>.914)return white;
  if(u<.1 || u>.921)return white;
  if(v<.223){
    if(s>1&&abs(u-.5)<.08)return white;
    return v>.194?"Q":"1";
  }
  if(v<.29)return v>.252?"Q":white;
  if(page && v<.633 && u<.66){
    if(v>.599)return "2";
    const h=u<.236 ? .43:u<.343 ? .49:u<.487 ? .328:.453;
    if(v>h)return s===4&&u>.42&&v<.5?"Q":"2";
    return "&";
  }
  const col=(u-.092)*2.41;
  if(col%1>.86)return white;
  const row=(v-.293)*(s===1?4:7.83);
  if(row%1<.397 && col%1<(floor(row)%3===2 ? .56:.86))return s===1?"Q":"%";
  return white;
}

// A projected leaf consists of two independently textured triangles.
function leaf(project,write,s,a,b,c,d,side,turning){
  function triangle(p,q,r){
    const [x,y]=p,[u,v]=q,[h,k]=r;
    const det=(u-x)*(k-y)-(h-x)*(v-y);
    if(abs(det)<1e-6)return;
    for(let j=ceil(min(y,v,k)*s);j<=max(y,v,k)*s;j++)
      for(let i=ceil(min(x,u,h)*s);i<=max(x,u,h)*s;i++){
        const dx=i/s-x,dy=j/s-y;
        const l=((k-y)*dx-(h-x)*dy)/det,m=((u-x)*dy-(v-y)*dx)/det;
        if(l<-.00001||m<-.00001||l+m>1.00001)continue;
        const value=idx=>p[idx]*(1-l-m)+q[idx]*l+r[idx]*m;
        write(i,j,value(2),print(value(3),value(4),side,s,turning));
      }
  }
  const p=[...project(a),0,0],q=[...project(b),1,0],r=[...project(c),1,1],t=[...project(d),0,1];
  triangle(p,q,r);
  triangle(p,r,t);
}

function seated(frame,facing,s,resident,phase,name){
  const {sprite,depth}=frame;
  const grid=sprite.rows.map(row=>row.split(""));
  const [ox,oy]=sprite.anchor;
  const sx=facing[1]==="e"?1:-1,sy=facing[0]==="s"?1:-1;
  const cub=resident.tags.includes("cub"),build=BUILDS[resident.tags[1]];
  const wide=!cub&&build!=="small",size=cub ? .69:1;
  const resting=phase>=5,inhale=phase===6,stretch=phase===7;
  const hip=cub?10:14,ratio=(s===1 ? .73:.65)*(cub?1.07:1);
  const top=resident.anchor[1]-(cub?11:19)*s;
  const sample=(x,y)=>{
    const key=resident.rows[top+floor(s*y)]?.[resident.anchor[0]+floor(s*x)];
    return key===T?null:key;
  };
  const project=([f,v,z])=>[2*(sx*f-sy*v),sy*f+sx*v-z,z];
  // The static bench retains per-pixel depth. Its near arm and high
  // back cross the reader naturally; an empty slat gap stays open.
  function write(i,j,z,key){
    i+=ox;j+=oy;
    if(!key||key===T||i<0||i>=sprite.w||j<0||j>=sprite.h)return;
    if(z+.05>=depth[i+j*sprite.w])grid[j][i]=key;
  }
  function line(p,q,r,key){
    const [a,b,c]=project(p),[u,v,w]=project(q);
    const n=max(1,ceil(hypot(u-a,v-b)*s*1.7)),R=max(.71,r*s);
    for(let k=0;k<=n;k++){
      const x=mix(a,u,k/n)*s,y=mix(b,v,k/n)*s,z=mix(c,w,k/n);
      for(let j=ceil(y-R);j<=y+R;j++)for(let i=ceil(x-R);i<=x+R;i++)
        if((x-i)**2+(y-j)**2<=R*R)write(i,j,z+(y-j)/s,key);
    }
  }
  function seam(p,q,r,key){
    line(p,q,r,shift(key,-1));
    line(p,q,r*.73,key);
    if(s>1){
      const high=([f,v,z])=>[f,v,z+.45*r];
      line(high(p),high(q),r*.21,shift(key,1));
    }
  }
  // Pivot at the hips. The knees project over the seat edge and the
  // shoes reach the paving; a child's shorter legs hang over the board.
  const near=sx;
  for(const side of [-near,near]){
    const v=side*(cub ? .42:wide ? .74:.59);
    const leg=-sy*side;
    let cloth=sample(leg*1.54,cub?10.45:16.7);
    // On a rear elevation a tail can cover a trouser leg. Where the
    // knees are exposed, borrow the hem or the opposite leg's cloth.
    if(resting&&!cub){
      cloth=[cloth,sample(leg*2.42,17.42),sample(-leg*1.54,16.7),sample(-leg*2.42,17.42)]
        .find(key=>"_:;/jkl|<>?&LMNO".includes(key));
    }
    cloth||=":";
    // A planted heel slides along the paving as the leg straightens.
    // A cub swings the foot instead, leaving both shoes clear of grade.
    const slide=stretch&&side===near ? (cub ? .69:.54):0;
    const ankle=cub ? 1.89+slide*.64:.72;
    const p=[-.24,v,3.98],k=[1.75,v*1.11,3.86],a=[1.99+slide,v*1.14,ankle];
    const shorts=resting&&cub&&sample(leg*1.31,9.46);
    seam(p,k,(wide ? 1:.89)*size,shorts||cloth);
    seam(k,a,.77*size,cloth);
    const shoe=sample(-sy*side*1.64,cub?11.52:19.24)||"q";
    const toe=[2.67+slide,v*1.21,ankle-.22];
    line(a,toe,.73*size,"<");
    line(a,[toe[0],toe[1],ankle],.59*size,shoe);
    if(s>1)line([2.42+slide,v,ankle+.39],[2.59+slide,v,ankle+.29],.14,shift(shoe,1));
  }
  // Keep the face, ears, hat and fitted upper coat at street scale.
  // Replace just the hanging forearms, using their original fur below.
  const home=-.27,hipY=sy*home-3.81;
  const lean=[.16,.19,.28,.24,-.02,.08,-.17,-.86][phase];
  const dip=[.36,.2,.24,.13,-.24,.08,-.45,-.19][phase]*size;
  function portrait(){
    for(let j=-oy;j<=ceil(hipY*s);j++){
      const y=hip+(j/s-hipY-dip*clamp((hipY-j/s)/4))/ratio;
      const shiftX=home*2+lean*clamp((hip-y)/6);
      for(let i=-7*s;i<=7*s;i++){
        const x=(i/s-shiftX*sx)/ratio;
        if(y>=hip)continue;
        const outer=abs(x);
        if(y>=(cub?8:10.87)&&outer>(cub?1.96:wide?3.5:2.36)&&resident.tags[1]!=="skunk")continue;
        write(i,j,sy*home-j/s,sample(x,y));
      }
    }
    // A one-pixel pupil can disappear between nearest-neighbour samples.
    // Reproject the ink of the existing eyes when drawing the overview.
    if(s===1&&sy>0)for(let y=4;y<=6;y++)for(let x=-4;x<4;x++){
      if(sample(x,y)!=="+")continue;
      const i=Math.round((x+.5)*ratio+(2*home+lean)*sx);
      const j=Math.round(hipY+(y+.5-hip)*ratio+dip);
      write(i,j,sy*home-j,"+");
    }
  }

  function sleeve(side){
    const screen=-sy*side;
    const edge=screen*(cub?2.41:wide?5.42:3.44);
    const coat=sample(edge,cub?7.5:10.5)||sample(screen*1.6,cub?8.26:10.02)||":";
    const fur=sample(edge,cub?8.49:12.43)||sample(edge,cub?8.43:11.39)||sample(1.44,6.18)||"t";
    const shoulder=[home,side*(wide?1.32:1.05)*size,cub?5.41:6.53];
    const elbow=[.47,side*1.44*size,cub?4.56:5.02];
    return {coat,fur,shoulder,elbow,side};
  }
  function arm({shoulder,elbow,hand,coat}){
    seam(shoulder,elbow,.69*size,coat);
    seam(elbow,hand,.58*size,coat);
  }
  function paw({hand,fur,side}){
    const [f,v,z]=hand;
    line([f,v,z-.21],hand,.63*size,shift(fur,-1));
    line(hand,[f+.13,v,z+.22],.49*size,fur);
    if(s>1)line([f+.12,v,z+.31],[f+.12,v-.27*side,z+.22],.17,shift(fur,1));
  }
  if(resting){
    // Lay both palms along the thighs. On a stretch one hand takes the
    // sitter's weight on a slat while their other hand stays on the knee.
    const sleeves=[sleeve(-near),sleeve(near)];
    for(const limb of sleeves){
      const {side,shoulder}=limb;
      const planted=stretch&&side===near;
      const breadth=wide ? 1.53:1.22;
      shoulder[0]+=lean*.25;
      if(inhale)shoulder[2]+=.23*size;
      limb.elbow=planted
        ? [-.52,side*(breadth+.43)*size,3.96+1.13*size]
        : [.04,side*breadth*size,3.96+(inhale?1.14:1.02)*size];
      limb.hand=planted
        ? [-.21,side*(breadth+.82)*size,3.91]
        : [1.14*size,side*(wide ? .73:.56)*size,3.93+.96*size];
    }
    function palm({hand,side,fur}){
      const [f,v,z]=hand,tip=[f+.32*size,v-side*.06,z-.06];
      line(hand,tip,.54*size,shift(fur,-1));
      line([f,v,z+.12],tip,.43*size,fur);
      if(s>1)line([f+.08,v,z+.29],[f+.23,v-side*.14,z+.23],.14,shift(fur,1));
    }
    const [far,close]=sleeves;
    arm(far);
    palm(far);
    portrait();
    arm(close);
    palm(close);
    return defineSprite({name,rows:toRows(grid),anchor:sprite.anchor,tags:["street","bench","resting"]});
  }

  // The centre fold swings out first. The two leaves hinge around it,
  // a third triangular curl catches the light on a page turn.
  const spread=[.59,.79,1,.96,.88][phase];
  const half=1.83*spread*size;
  const bottom=3.79+[.05,.46,1.02,1.04,.18][phase]*size;
  const height=[3.08,4.28,5.21,5.24,3.36][phase]*size;
  const reach=cub?1.54:2.24;
  const low=[reach,0,bottom],high=[reach+.51,0,bottom+height];
  const sleeves=[];
  for(const side of [-near,near]){
    const r=side*half,outer=phase===0 ? .16:.58;
    const b=[reach-outer,r,bottom+.22],a=[reach-outer+.47,r,bottom+height+.18];
    const hand=b.map((x,i)=>mix(x,a[i],.39));
    sleeves.push({a,b,hand,...sleeve(side)});
  }
  if(sy>0)portrait();
  for(const sleeve of sleeves)arm(sleeve);
  for(const {a,b,side} of sleeves)leaf(project,write,s,high,a,b,low,side===near,false);
  if(phase===3){
    const turn=-sy*near*half;
    leaf(project,write,s,high,[reach+1.26,turn*.61,bottom+height+1.98],
      [reach+.43,turn*.15,bottom+.37],low,false,true);
  }
  for(const sleeve of sleeves)paw(sleeve);
  if(sy<0){
    portrait();
    arm(sleeves[1]);
    paw(sleeves[1]);
  }
  return defineSprite({name,rows:toRows(grid),anchor:sprite.anchor,tags:["street","bench","reader"]});
}

// 0–4 folded, opening, reading, turning, lowered. 5–7 resting, taking
// a breath and stretching. All phases share one seat and ground anchor.
export function benchSprite(facing,scale,resident=null,phase=0){
  const frame=bench(facing,scale);
  if(!resident)return frame.sprite;
  const name=frame.sprite.name+"-"+resident.name+"-"+phase;
  if(!readers.has(name)){
    readers.set(name,seated(frame,facing,scale,resident,phase,name));
    if(readers.size>256)readers.delete(readers.keys().next().value);
  }
  return readers.get(name);
}
