// Draw in quarter units of the 12-column adult head. These are shared
// landmarks for the inspector, walking frames and smaller children's faces.
// The coat still comes from the animal's own age and markings.
import { coatMap } from "./citizens.js";
import { shift } from "./palette.js";

export function portraitDetail(grid, info, s, pose) {
  const { species:sp, age, lift, ox, facing, sprite, look, glasses } = info;
  const west = facing === "sw" || facing === "nw";
  const front = facing === "se" || facing === "sw";
  const cub = age === "cub", elder = age === "elder", mark = look?.mark;
  const fur = coatMap(sp,elder,look?.shade);
  const shade=fur.x, mid=fur.y, high=fur.z, deep=shift(shade,-1);
  const dark="+", cream="v", white="Z";
  const ox0=(2+ox)*s, oy0=(4+lift)*s;
  const width=(sprite.w-2*ox)*s, total=grid[0].length;
  const xm=(cub?2/3:1)*s/4, ym=(cub ? .76 : 1)*s/4;
  const X=x=>Math.round(x*xm), Y=y=>Math.round(y*ym);
  function span(x0,x1,y,k) {
    const row=grid[oy0+y];
    if (!row) return;
    const a=west?total-ox0-x1:ox0+x0;
    const b=west?total-ox0-x0:ox0+x1;
    row.fill(k,Math.max(0,a),Math.min(total,b));
  }
  function rect(x,y,w,h,k) {
    const l=X(x), r=Math.max(l+1,X(x+w)), top=Y(y), bottom=Math.max(top+1,Y(y+h));
    for(let i=top;i<bottom;i++)span(l,r,i,k);
  }
  function oval(x,y,w,h,k) {
    const top=Y(y-h), bottom=Y(y+h);
    for(let j=top;j<bottom;j++){
      const dy=((j+.5)/ym-y)/h;
      const dx=w*Math.sqrt(Math.max(0,1-dy*dy));
      span(X(x-dx),X(x+dx),j,k);
    }
  }
  // Filled scanlines keep ear tips, bills, pattern edges and tufts pixel sharp.
  function shape(k,...p) {
    let top=100,bottom=-100;
    for(let i=1;i<p.length;i+=2){top=Math.min(top,p[i]);bottom=Math.max(bottom,p[i]);}
    const crossings=[];
    for(let j=Y(top);j<Y(bottom);j++){
      crossings.length=0;
      const y=(j+.5)/ym;
      for(let i=0,b=p.length-2;i<p.length;b=i,i+=2){
        const aY=p[i+1],bY=p[b+1];
        if((aY<=y)!==(bY<=y))crossings.push(X(p[i]+(y-aY)*(p[b]-p[i])/(bY-aY)));
      }
      crossings.sort((a,b)=>a-b);
      for(let i=0;i+1<crossings.length;i+=2)span(crossings[i],crossings[i+1],j,k);
    }
  }
  if(s===1) {
    if(front&&pose==="blink"){
      const [a,b,row]=cub?[3,5,4]:info.eyes;
      for(const i of [a,b])span(i,i+1,row,shade);
    }
    return;
  }
  // Replace the little flat head. The shell, high tail, special birthday
  // hat and the sack strapped across the back are separate objects.
  const turtle=sp==="tortoise", skunk=sp==="skunk", owl=sp==="owl", hawk=sp==="hawk";
  const bird=owl||hawk;
  const rabbit=sp==="rabbit", pig=sp==="pig", cow=sp==="cow";
  const fox=sp==="fox", wolf=sp==="wolf", cat=sp==="cat";
  const mouse=sp==="mouse", bear=sp==="bear", raccoon=sp==="raccoon", beaver=sp==="beaver";
  const save=[];
  for(let j=0;j<(cub?7:8)*s;j++){
    const row=grid[oy0+j];
    for(let i=0;i<width;i++){
      const x=ox0+i, k=row[x];
      if(k===".")continue;
      const u=(west?width-1-i:i)/xm;
      if(info.hat && "<>-".includes(k) && j<5*s || !front && info.carry==="sack" && u<12)save.push([x,oy0+j,k]);
      if(skunk && (front ? u<12 : u>=12 && u<34) || turtle && (u<14||u>34) || info.carry==="sack" && u<9) continue;
      row[x]=".";
    }
  }
  // Keep jaw and shoulders joined, including when a cub turns away.
  rect(17,27,14,cub?11:7,deep);
  rect(18,28,7,cub?10:6,shade);

  // Ear shapes stay distinctive at street scale. The lop and the mouse's
  // notched ear change the silhouette, including in the reverse view.
  const lining = front ? (look?.shade?"~":"`") : shade;
  if(rabbit){
    for(const x of [15,28]) {
      if(x===28&&mark){
        shape(deep,23,19,25,5,31,3,39,10,40,21,37,23,29,16);
        shape(mid,24,18,26,6,30,5,37,11,38,20,35,19);
        shape(lining,28,7,32,9,36,17,31,13);
      }else{
        oval(x,11,5,11,dark);
        oval(x,11,4,10,mid);
        oval(x+1,11,2,8,lining);
        rect(x-3,5,1,8,high);
      }
    }
  }else if(mouse||bear||beaver||raccoon){
    const r=mouse?9:bear?6:5, ey=mouse?11:bear?13:12;
    for(const x of [mouse?10:13,mouse?36:34]){
      oval(x,ey,r+1,r+1,dark); oval(x,ey,r,r,mid);
      oval(x,ey+1,r-2,r-2,deep);oval(x,ey+1,r-3,r-3,mouse?lining:shade);
    }
    if(mouse&&mark)shape(".",39,3,48,3,48,14,38,10,43,9);
  }else if(fox||wolf||cat||skunk||pig){
    const top=cat?5:skunk?7:1, outward=wolf?2:0;
    for(const left of [true,false]){
      const x=left?6-outward:40+outward, dir=left?1:-1;
      if(pig){
        shape(deep,x-3*dir,14,x+3*dir,4,x+11*dir,12,x+3*dir,21);
        shape(lining,x-1*dir,14,x+3*dir,6,x+8*dir,13,x+3*dir,17);
      }else{
        shape(dark,x,top,x+4*dir,top+1,x+16*dir,15,x+dir,21);
        shape(mid,x+2*dir,top+2,x+14*dir,16,x+3*dir,19);
        shape(skunk?shade:lining,x+4*dir,top+6,x+10*dir,15,x+4*dir,17);
        if(fox)shape(dark,x,top,x+3*dir,top+1,x+5*dir,top+4,x+dir,top+6);
      }
    }
  }else if(cow){
    for(const x of [12,36]) {
      const d=x<20?-1:1;
      shape(deep,x-4*d,14,x+3*d,1,x+5*d,10,x+4*d,15);
      shape(cream,x-2*d,13,x+3*d,3,x+3*d,11);
      oval(x+5*d,19,7,4,dark);oval(x+5*d,18,6,3,mid);oval(x+6*d,19,4,1,lining);
    }
  }else if(owl) {
    for(const x of [6,41]){
      const d=x<20?1:-1;
      shape(deep,x,mark?0:3,x+14*d,10,x+7*d,15);
      shape(mid,x+3*d,5,x+12*d,10,x+7*d,14);
    }
  }
  // Rolled shadow at the jaw, an upper-left light, and small cheek locks.
  const cx=turtle?25:24,cy=rabbit?25:owl?20:hawk?23:22;
  const rh=turtle?10:rabbit?11:bird?13:12.5;
  const rw=turtle?11:bear||pig?19:mouse||rabbit?15:bird?17:18;
  oval(cx,cy,rw+1,rh+1,dark);
  oval(cx,cy,rw,rh,shade);
  oval(cx+(west?1:-1),cy-1,rw-1,rh-1,mid);
  const glint=west?cx+rw*.46:cx-rw*.46;
  oval(glint,cy-rh*.51,4,2,high);
  if(!turtle&&!pig&&!mouse&&!cow)for(const d of [-1,1]){
    const x=cx+rw*d;
    shape(deep,x-d*4,cy-4,x+d*2,cy+4,x,cy+4,x+d,cy+8,x-d*9,cy+11);
    shape(d===1?shade:mid,x-d*6,cy-6,x+d,cy+3,x-d*3,cy+3,x,cy+7,x-d*9,cy+9);
  }
  if(skunk){
    for(const x of mark?[21,28]:[24])shape(white,x-3,10,x+3,10,x+4,front?22:32,x-1,front?18:29);
  }
  if(cat&&mark)for(const x of [17,24,31])shape(deep,x-2,12,x+2,12,x+1,19);
  if(cow){
    oval(mark?24:15,16,mark?7:5,5,"<");oval(mark?19:12,20,4,5,"<");
    if(!front)oval(31,24,6,5,dark);
  }
  if(pig&&mark)oval(11,20,3,3,deep);
  if(fox||wolf||raccoon||hawk) for(const x of [16,22,28])shape(shade,x,12,x+2,13,x+1,16);
  if(!front){
    // The back of the head is visible for half of all street journeys.
    // Locks change direction around the crown and shade at the nape.
    if(bear&&mark)oval(24,26,4,5,"Y");
    if(!turtle&&!cow&&!skunk) {
      const p = west ? 32 : 15;
      for(const [x,y] of [[p,19],[p+3,18],[p+5,20],[p+1,22]])
        shape(high,x,y,x+2,y-2,x+2,y,x,y+2);
      for(const x of [18,23,29])shape(shade,x-2,cy+6,x+2,cy+10,x-2,cy+11);
      if(fox||wolf)shape(wolf?"Y":"V",cx-5,cy+11,cx-1,cy+8,cx+7,cy+12,cx+2,cy+13);
    }
    if(elder)for(const x of [cx-rw+3,cx+rw-3])rect(x,21,2,5,"Y");
    if(glasses)rect(cx+rw-5,21,6,2,"U");
    for(const [x,y,k] of save)grid[y][x]=k;
    return;
  }
  const eyeY=cy-(rabbit?1:owl?2:0);
  const a=turtle?21:raccoon||skunk?23:20, b=turtle?30:34;
  const bib=bear&&mark?"Y":wolf?"Z":fox||rabbit?cream:mouse||skunk?"S":high;
  if(raccoon){
    shape(mark?"X":"<",8,18,22,19,26,22,33,18,42,19,41,25,35,28,27,25,19,29,11,24);
    rect(26,18,3,6,"Z");
  }
  if(fox||wolf||cat||skunk){
    shape(bib,6,23,18,26,27,25,38,24,43,26,39,28,40,30,30,34,20,33,10,29,13,28);
    if(wolf||fox)shape(mid,21,22,28,20,34,23,32,28,29,29);
  }
  if(bird||raccoon){
    for(const x of [a,b])oval(x,eyeY,owl?7.8:4.6,owl?8:4.7,owl?cream:raccoon?"Y":high);
  }
  if(!bird&&!turtle&&!pig&&!cow){
    oval(28,cy+7,beaver?10:8.5,rabbit?4:5,bib);
    if(fox||wolf||mouse)oval(35,cy+6,7,3.7,bib);
  }
  // The brows and eye shapes range from soft button eyes to a hawk's
  // wedge, an owl's gold irises and the cat's narrow green pupils.
  for(const x of [a,b]) {
    const left=x===a, rx=owl?5.7:cub?3.1:turtle?2.3:2.7;
    const y=eyeY;
    const eyebrow=elder?white:hawk||owl||wolf?deep:shade;
    if(bird)shape(eyebrow,x-6,y-(left?9:4),x+6,y-(left?4:9),x+6,y-(left?2:6),x-6,y-(left?6:2));
    else if(!glasses)rect(x-2,y-5,5,elder?2:1,eyebrow);
    if(pose==="blink"){
      rect(x-rx,y,2*rx,2,dark);
    }else{
      const gaze=pose==="look"?-1:1;
      oval(x,y,rx+.65,rx+1.2,dark);
      oval(x,y,rx,rx+.55,owl?"-":cat?"e":white);
      oval(x+gaze*.7,y+.35,owl?3.6:cat?1.25:rx-.55,rx-.1,"+");
      rect(x+(west ? .2 : -1.3),y-(owl?3:2),owl?2:1.55,1.55,"(");
    }
    if(glasses){
      const r=owl?6:5;
      rect(x-r,y-r+1,r*2,1,"T");rect(x-r,y+r-1,r*2,1,"U");
      rect(x-r,y-r+2,1,2*r-3,"U");rect(x+r-1,y-r+2,1,2*r-3,"T");
      rect(x-r+1,y-r+2,2,1,"(");
    }
  }
  if(glasses)rect(a+5,eyeY-1,b-a-9,1,"T");
  const nose=fox||wolf?36:mouse?34:raccoon?30:29;
  const my=cy+(rabbit?3.9:6);
  if(bird){
    shape("}",22,24,28,22,hawk?41:33,26,hawk?36:28,33,27,31);
    shape("-",23,24,28,23,hawk?40:32,26,29,29);
    rect(27,24,3,1,cream);
    if(hawk)rect(33,26,3,1,"}");
  }else if(cow||pig){
    oval(29,29,cow?11:9,5.5,dark);
    oval(29,28.5,cow?10:8.5,4.8,pig?"`":"U");
    rect(23,25,7,1,cream);
    for(const x of [25,33])oval(x,29,1.45,2,pig?",":"+");
  }else if(turtle){
    rect(25,27,8,1.5,dark); rect(24,26,2,1,dark);rect(28,25,2,1,deep);
    rect(16,25,2,1,"[");
  }else{
    const pink=rabbit||cat||mouse;
    if(beaver||rabbit){
      rect(nose-3,my+1,6,beaver?5:3,dark);
      rect(nose-3,my+2,3,beaver?4:3,white);
      rect(nose+1,my+2,2,beaver?4:3,white);
    }else{
      rect(nose-4,my+2,4,1,dark);rect(nose-5,my+1,1,1,dark);
    }
    rect(nose-1,my,1.5,3,dark);
    oval(nose,my-.8,bear?4.2:3,2.4,pink?"A":dark);
    rect(nose-1.5,my-2,2,1,pink?"`":"X");
    if(cat||mouse||rabbit){
      rect(6,my,10,1,deep);rect(9,my+2,6,1,deep);rect(38,my,7,1,deep);
      if(cat){rect(4,my+3,6,1,cream);rect(38,my+2,5,1,cream);}
    }
  }
  if(elder)for(const x of [a-2,b-2])rect(x,eyeY-(owl?6:5),4,2,white);
  for(const [x,y,k] of save)grid[y][x]=k;
}
