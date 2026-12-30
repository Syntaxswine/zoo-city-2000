// Locations correspond to the centres of the open stacks, before rotation.
export const outlets={
  coal:[[12,16,91],[26,16,91],[40,16,91]],
  oil:[[14,13,72]],
  nuclear:[[24,24,75],[72,24,75]],
};

import { hash } from "./terrain.js";
import { brass,brick,copper,dark,frac,gold,hall,insignia,iron,lamp,lattice,
  nickel,patina,pewter,preserve,red,steel,stone,substation,tone } from "./utility-detail.js";
const {abs,atan2,cos,floor,hypot,max,min,PI,sin,sqrt}=Math;

// Fired brick under iron collars, paling near the warning bands. Each
// chimney mouth is recessed in the same place the renderer emits smoke.
function stack({drum},[x,y,height],brickwork){
  drum(x,y,5.44,.51,9.49,nickel);
  drum(x,y,4.96,10,height-12,(cap,l,t,c,k)=>{
    const age=sin(t*19)*.05+sin(t*37+cos(c*.47))*.026;
    if(k<2.1 || k%14<.59)return tone(dark,l);
    if(k%14<.86)return "*";
    const band=k>5.27&&k<9.48 || k>14&&k<18.06;
    if(band)return tone("U&*(v",l);
    const joint=c%1.28<.1 || frac(t*2.21+(floor(c/1.28)&1)*.5)<.052;
    const soot=max(0,1-k/7)*.36;
    return tone(brickwork?red:k<22?"!)~$":nickel,l+age-soot-(joint ? .12:0));
  },1,.669);
  drum(x,y,3.75,height-2,2,(cap,l,t,c,k,r)=>
    cap?(r<.7?"<":r<.78?"%":"*"):tone(dark,l));
  drum(x-2.18,y-2.98,.48,height,1.21,"~-");
}

function coalBin({put,drum},x,y,r,h){
  put(x-r-.54,y-r-.54,r*2+1.08,r*2+1.08,.54,3.12,pewter);
  put(x-r,y-r,2*r,2*r,3.66,.14,iron);
  const seam=(cap,l,t,z,k)=>{
    const rock=hash(floor(t*r*.93),floor(z*1.32),29);
    if(k<.57 && rock<.19)return null;
    if(rock>.95 && l>.56)return ";";
    return tone("1<1>%^",rock*.52+l*.47-.16);
  };
  drum(x,y,r,3.8,h,seam,1,1,true);
  drum(x+r*.39,y-r*.29,r*.54,3.8,h*.92,seam,1,1,true);
  for(let i=-1;i<=1;i++){
    put(x+r*i-.44,y+r,.5,1.21,.54,4.07,steel);
    put(x+r,y+r*i-.44,1.21,.5,.54,4.07,steel);
  }
}

export function coal(ctx){
  const {put,arch,pipe,fence,lantern}=ctx;
  for(const flue of outlets.coal)stack(ctx,flue,true);
  for(const x of [12,26,40]){
    pipe(x,18,10.9,18.33,true,1.47,dark);
    pipe(x,18,10.9,23.64,true,1.24,gold);
  }
  hall(ctx,6.56,23.71,45.18,29.77,32.6,"power");
  // Twin clerestories and an iron-railed walk between the two roofs.
  for(const x of [7.58,29.97]){
    arch(x,24.66,20.63,27.88,35.39,8.44,dark);
    for(const y of [26.39,48.24])put(x+9.44,y,1.75,2.38,42.6,2.17,copper);
  }
  fence(29.16,26.21,24.11,true,35.39);
  substation(ctx,62.6,21,4);
  for(const y of [9.1,13.3,17.5]){
    put(49.31,y,21.7,1.16,1.93,7.16,iron);
    pipe(48.76,y+.69,23.96,9.71,false,1.22,patina);
  }
  put(48,7.91,25.64,12.24,.5,1.44,pewter);
  for (const y of [28,37,46])pipe(50.67,y,12.58,5.94,false,.88);
  for(let i=0;i<3;i++)coalBin(ctx,12.63+i*15.46,65.61,6.84,[7.14,9.03,6.23][i]);
  // Iron head frame and bucket hoist at the coal receiving end.
  const f=(u,k)=>lattice(u,k,9,7);
  for(const x of [52,61]){
    for(const y of [58,67])put(x,y,.91,.91,.51,21,iron);
    put(x,58,.67,9.84,.51,21,{end:f,detail:preserve});
    put(52,x+6,9.84,.67,.51,21,{side:f,detail:preserve});
  }
  put(51.41,57.42,11.23,11.21,21.51,1.61,brass);
  put(52.21,58.31,9.64,9.71,23.12,4.11,brick);
  put(51.84,57.92,10.45,10.53,27.23,.85,steel);
  put(40.14,61.92,16.6,1.06,19.93,1.37,brass);
  for(const x of [40.72,41.89])put(x,62.31,.22,.24,12.2,7.79,iron);
  put(39.37,60.44,4.03,4.03,10.76,2.64,steel);
  fence(4.49,75.5,59.18);
  fence(75.19,5.24,48.96,true);
  fence(4.49,4.57,66.47);
  for (const [x,y] of [[5.43,56.2],[49.14,55.64],[65.51,75.5],[75.19,56.41]])lantern(x,y);
}

function reservoir(ctx,x,y,r){
  const {drum,put}=ctx;
  drum(x,y,r+1.06,.51,1.72,nickel);
  drum(x,y,r,2.23,19.41,(cap,l,t,c,k)=>{
    const drop=insignia((frac(t*2/PI)-.5)*4.83,(10.89-k)/5.61,"oil");
    if(drop)return drop;
    if(k<.71 || k>18.83)return tone(dark,l);
    const seam=frac(t*4.3);
    if(seam<.032 || k%4.86<.13)return "^";
    if(seam<.107 && k%1.46<.31)return "U";
    if(k>1.26 && k<4.15 || k>16.23 && k<16.99)return tone("!)~$",l);
    return tone("U&*(v",l-.041*sin(t*48));
  });
  drum(x,y,r+.34,21.64,.64,dark);
  drum(x,y,r,22.28,2.12,(cap,l,t,c,k)=>frac(t*3.82)<.045?"&":tone(nickel,l),1,.23);
  drum(x,y,r*.23,24.4,.58,red);
  drum(x,y,.78,24.98,1.59,dark);
  const rail=(u,k)=>u<.36 || u>2.41?"_":k%1.32<.17?";":null;
  put(x-1.39,y+r,2.77,.31,2.13,22.83,{side:rail});
}

// Sectioned fractionating column with exposed ladder and circular landings.
function still({put,drum},x,y,r,h){
  drum(x,y,r,.5,h,(cap,l,t,c,k)=>{
    if(k%9.3<.55)return tone(dark,l);
    if(k%9.3<1.05)return tone(gold,l);
    return tone("}[]V*",l+.09*sin(t*12.73));
  });
  drum(x,y,r,h+.5,r*1.21,nickel,1,1,true);
  for(let z=9.23;z<h;z+=13.26){
    drum(x,y,r+1.42,z,.81,dark);
    for(let i=0;i<8;i++){
      const a=PI*i/4;
      put(x+(r+1.19)*cos(a)-.14,y+(r+1.19)*sin(a)-.14,.28,.28,z+.81,2.53,steel);
    }
    drum(x,y,r+1.36,z+3.34,.34,(cap,l,t,c,k,q)=>q>.933?"[":null);
  }
  const steps=(u,k)=>u<.36 || u>2.03?"_":k%1.56<.23?"(":null;
  put(x+r+1.49,y-1.2,.21,2.39,.5,h,{end:steps});
  put(x-.44,y-.44,.88,.88,h+r*1.21+.5,1.55,lamp);
}

export function oil(ctx){
  const {pipe,arch,drum,fence,lantern}=ctx;
  stack(ctx,outlets.oil[0],false);
  reservoir(ctx,44.62,17.1,11.79);
  reservoir(ctx,16.61,44.79,11.25);
  still(ctx,24.84,21.49,3.96,46.1);
  still(ctx,13.59,26.53,2.98,29.2);
  hall(ctx,32.13,33.11,24.76,19.24,19.1,"oil");
  arch(33.01,33.88,23.06,17.71,21.89,5.84,patina);
  for (let i=0;i<3;i++){
    const x=17.47+i*3.04,z=9.41+i*1.88;
    pipe(x,27.11,14.68,z,true,.71,patina);
    pipe(27.16,36.83+i*3.11,7.4,z,false,.73,gold);
    pipe(39.1+i*3.18,28.09,8.53,z,true,.76,gold);
    pipe(25.04,14.1+i*2.1,11.34,z,false,.65,patina);
    drum(x,27.11,.74,.54,z+.36,gold);
  }
  for(const a of [7.35,27.11,51.08])lantern(a,59.11);
  fence(4.63,59.01,21.57);
  fence(49.01,59.01,10.7);
  fence(59.61,4.51,53.81,true);
  fence(4.43,4.51,50.03);
}
// The concrete shell is a hyperboloid. Along each view ray, a and b
// increase by half the height, so the nearer wall comes from the larger
// root of a quadratic. Cap the rim while retaining a dark, recessed throat.
function coolingTower({put,drum},[x,y,height]){
  const R=19.61,z=7.56,H=height-z,waist=H*.662,neck=R*.581;
  const p=(R*R-neck*neck)/(waist*waist),A=.5-p;
  const radius=q=>sqrt(neck*neck+p*(q-waist)**2);
  const lip=radius(H);
  const trace=(h,Y,i,j,t=0)=>{
    const a=(Y+h+z)*.5-x,b=(Y-h+z)*.5-y;
    const B=a+b+2*p*waist,C=a*a+b*b-neck*neck-p*waist*waist,D=B*B-4*A*C;
    if(D<0)return;
    const q=min(H,(sqrt(D)-B)/(2*A));
    if(q<0)return;
    const u=a+q*.5,v=b+q*.5,r=hypot(u,v),c=z+q;
    if(q===H){
      if(r>lip+.0001)return;
      const rim=lip-r,wall=hypot(u-3.74,v-3.74)-(lip-1.16);
      if(rim<1.16)return {key:"(",depth:Y+3*c,face:1,light:.82};
      const joint=frac((atan2(v,u)-t*PI*.5)*9.55)<.064;
      // The lower edge of the inner wall projects forward, showing an
      // arc on the far side and deep shade directly below the near lip.
      const light=wall<0 ? .18 : max(.22,.68-rim*.102-u*.013);
      const key=wall<0?"<":joint?"_":tone("<1%:;^",light);
      return {key,depth:Y+3*c,face:1,light};
    }
    const angle=atan2(v,u)-t*PI*.5;
    const l=max(0,min(1,.51+.46*v/r-.48*u/r-.39*p*(q-waist)/r));
    const seam=frac(angle*9.55),joint=frac(q/3.63);
    // Mineral streaks run vertically down the concrete pours.
    const stain=sin(angle*79+sin(q*.074))*.038+sin(angle*23)*.04;
    const weather=seam<.056 || joint<.044 ? -.135 : seam<.18 ? .06:0;
    const band=H-q<1.49 || q<1.06;
    const stripe=q<4.74 || H-q>3.34 && H-q<5.11;
    const key=band?tone(dark,l):stripe?tone(patina,l):
      tone("T%&*V(v",l*.74+.11+stain+weather);
    return {key,depth:Y+3*c,face:u>v?3:2,light:l};
  };
  put(x-R,y-R,R*2,R*2,z,H,{trace});
  drum(x,y,R+.55,.51,1.51,nickel);
  drum(x,y,R-.2,2.02,5.54,(cap,l,t,c,k)=>{
    const pair=frac(t*4.13),v=k/5.54;
    if(abs(pair-v)<.079 || abs(pair+v-1)<.079)return tone(nickel,l);
    return pair<.14?"_":"<";
  });
  for(let i=0;i<4;i++){
    const angle=PI*.5*i;
    drum(x+cos(angle)*(lip-.45),y+sin(angle)*(lip-.45),.62,height,1.07,"~-");
  }
}

function reactor({drum},x,y,r){
  drum(x,y,r+1.34,.5,3.69,nickel);
  drum(x,y,r,4.19,23.94,(cap,l,t,c,k)=>{
    const atom=insignia((frac(t*2/PI)-.5)*3.26,(11.97-k)/10.77,"atom");
    if(atom)return atom;
    const seam=frac(t*4.93);
    if(seam<.07 || k%5.21<.19)return tone(nickel,l-.16);
    if(k<2.56 || k>21)return tone(patina,l);
    return tone("U&*(v",l);
  });
  drum(x,y,r+.63,28.13,1.42,gold);
  drum(x,y,r,29.55,19.94,(cap,l,t,c,k)=>{
    const seam=frac(t*3.82);
    if(seam<.068)return tone(patina,l);
    if(seam<.14 || k%4.11<.21)return tone(nickel,l-.17);
    return tone("T&*(v",l);
  },1,1,true);
  drum(x,y,3.21,48.84,1.68,patina);
  drum(x,y,1.46,50.52,1.48,gold);
  drum(x,y,.69,52,1.66,"~-");
}

export function nuclear(ctx){
  const {put,arch,pipe,lantern,fence,shrub}=ctx;
  for(const flue of outlets.nuclear)coolingTower(ctx,flue);
  reactor(ctx,74.78,74.31,17.28);
  hall(ctx,10.39,50.26,40.21,30.4,29.32,"atom",stone);
  for (let i=0;i<3;i++)arch(11.26+i*13.15,51.1,12.08,28.61,32.11,5.74);
  // Turbine services enter the reactor and the two cooling stacks.
  for(const z of [7.42,12.41,17.36])pipe(49.91,67.81,12.15,z,false,1.09,gold);
  for(const x of [20.52,25.38,69.58,74.42])pipe(x,40.84,18.51,4.72,true,1.17,patina);
  for(const y of [64.17,73.51,82.61])pipe(88.43,y,11.06,4.61,false,.84,gold);
  for(const z of [4.47,9.36])pipe(37.63,26.21,21.74,z,false,1.13,gold);
  substation(ctx,96.28,23.42,8);
  // A pair of open settling ponds with circulating intake jets.
  for(const x of [11.21,32.28]){
    put(x,87.53,18.98,14.04,.5,2.36,pewter);
    put(x+.74,88.27,17.5,12.56,2.86,.14,{top:(u,v)=>{
      const d=hypot(u-8.7,v-6);
      return sin(d*3.47+sin(u*1.61)*.35)>.82?"|":v<2.12?"H":"J";
    }});
    pipe(x+5.19,79.41,12.21,4.62,true,.75);
  }
  hall(ctx,65.89,95.1,24.28,8.96,10.82,"power");
  for(const [x,y] of [[5,45],[55,92],[57,50],[105,92],[65,106],[93,106],[95,13]])lantern(x,y);
  fence(4.06,106.07,50.19);
  fence(93.61,106.07,14.34);
  fence(107.93,4.09,101.94,true);
  fence(4.06,4.09,100.83);
  fence(4.06,4.09,100.83,true);
  for (let i=0;i<7;i++)shrub(99.91+i%2*3.27,5.92+i*2.28,2.18);
}

// A rigid inclined collector, including the aluminium rim, cell dividers,
// fine bus bars and specular streaks. The slope reverses on rear views.
function collector({put},x,y,w,d,seed){
  const low=3.18,high=9.31;
  const trace=(h,Y,i,j,t=0)=>{
    const back=t===1||t===2,base=back?low:high;
    const m=(back?1:-1)*(high-low)/d;
    const b=(Y-h+base-2*y)/(2-m),a=h+b+y-x;
    if(a<0||a>w||b<0||b>d)return;
    const c=base+b*m,u=t>1?w-a:a,v=back?d-b:b,edge=min(a,b,w-a,d-b);
    const cell=frac(u/w*5),row=frac(v/d*4),bar=frac(cell*3);
    const glint=frac((u-v*.41+seed)*.066);
    const light=.54+.16*sin(u*.18+v*.09+seed);
    let key;
    if(edge<.42)key=edge<.12?"_":v<d-.42?"*":"&";
    else if(cell<.056 || row<.051)key=cell<.018 || row<.017?"_":"/";
    else if(bar<.072)key=";";
    else if(glint<.034)key="=";
    else if(glint<.17 || glint>.945)key=glint>.977?"/":";";
    else key=light>.65?"H":light>.49?"G":"F";
    return {key,depth:Y+3*c,face:1,light};
  };
  for(const a of [x+2.32,x+w-2.32]){
    put(a-.72,y+1.37,1.44,d-2.74,.5,.72,pewter);
    put(a-.43,y+1.48,.86,.75,1.22,high-2.61,steel);
    put(a-.43,y+d-2.21,.86,.75,1.22,low-.84,steel);
  }
  put(x+.53,y+.62,w-1.06,.41,high-1.47,1.07,iron);
  put(x,y+d-.32,w,.32,low-.68,.68,iron);
  put(x,y,w,d,low,high-low,{trace,axial:true});
}

export function solar(ctx){
  const {put,arch,lantern,fence,shrub}=ctx;
  put(34.04,3.42,26.16,18.57,.5,.63,pewter);
  hall(ctx,38.17,5.14,19.37,12.17,13.81,"sun",stone,1.13);
  arch(38.89,5.85,17.94,10.76,17.23,4.17);
  for(let row=0;row<4;row++)for(let col=0;col<4;col++){
    if(row===0 && col>1)continue;
    collector(ctx,4.23+col*14.33,8.24+row*13.31,12.73,10.25,col*.97+row*.51);
  }
  for(let i=0;i<6;i++)shrub(7.36+i*4.52,4.49,1.74);
  lantern(35.71,18.93);
  lantern(60.41,18.93);
  fence(3.32,61.15,57.13);
  fence(3.32,6.36,53.1,true);
  fence(60.67,21.19,38.74,true);
}
