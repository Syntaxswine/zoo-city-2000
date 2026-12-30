// Freight transshipment yard. All measurements are in the 112 × 144 lot.
// The apron and bridge crane are modelled independently of the common
// switches. Only the parked wagons sit on ballast below bridge clearance.
import { box, flatSkin } from "./solid.js";
import { turned } from "./foundry-detail.js";
import { hash } from "./terrain.js";

const steel = flatSkin("/", ";", ":"), iron = flatSkin(":", "_", "<");
const paint = flatSkin("V", "]", "["), bronze = flatSkin("]", "[", "}");
const brass = flatSkin("v", "V", "U"), stone = flatSkin("*", "&", "^");
const petrol = flatSkin("l", "k", "j"), wine = flatSkin("~", ")", ",");
const timber = flatSkin("O", "N", "M"), brick = flatSkin("$", "#", "@");
const lamp = flatSkin("v", "-", "]"), black = flatSkin(">", "<", "+");
const frac = x => x - Math.floor(x);

// Mixed consignments. Diagonal staves, recessed plank joints, binding
// straps and paper shipping labels wrap around all four crate faces.
export function crateSkin(w,d,h,style) {
  const light = style%3===0;
  const face = (a,b,top,dark) => (u,v) => {
    const x=u/a,y=v/b, seam=frac(u*.91);
    const rim=Math.min(u,a-u,v,b-v);
    if (rim<.12) return "L";
    if (rim<.38) return dark?"N":light?"V":"O";
    if (Math.min(Math.abs(x-.2),Math.abs(x-.8))*a<.16) return x<.2 || x>.8 ? "_" : ";";
    if (!top && x>.52 && x<.74 && y>.23 && y<.5) return frac(y*13)<.14 ? "T" : "v";
    if (Math.abs(x+y-1)*a<.28) return dark?"N":light?"V":"U";
    if (seam<.085) return "L";
    return top ? light?"V":"U" : dark?"M":light?"O":"N";
  };
  return {top:face(w,d,true,false),side:face(w,h,false,false),end:face(d,h,false,true)};
}

// A freestanding troughed girder with open steel webs. Copper-painted
// flanges and the paired rows of fasteners pick out its profile at dusk.
function web(span,h,count,lit) {
  return (u,v) => {
    const x=frac(u*count/span), y=v/h;
    const diag=Math.min(Math.abs(x-y),Math.abs(x+y-1));
    if (y<.1 || y>.9 || Math.min(x,1-x)<.06) {
      if (frac(u*.88)<.18 && (y<.065 || y>.94)) return "V";
      return lit?"]":"[";
    }
    if (diag<.075) return diag<.023 && lit ? ";" : "_";
    return null;
  };
}
const pans = (w,h) => (u,k) => {
  const x=frac(u/w);
  if (x<.11 || k<.38 || k>h-.4 || Math.abs(k/h-.47)<.026) return "_";
  if (x<.16 || k<.66) return "U";
  if (Math.floor(u/w)%4===1) return "-";
  return k<h*.48 ? "=" : "H";
};

// The centreline joins (0,40), (24,40), (24,104) and (0,104).
// Two 11-unit fillets ease the turns. The outside shoulder narrows
// gently from 7.5 to 6 units to clear the crane's west running gear.
function driveway(put,crate,cylinder) {
  const offset=(x,y)=>{
    const end=Math.min(y,144-y);
    if (x<=13) return 40-end;
    const reach=x-13, bend=Math.max(0,51-end);
    const r=Math.hypot(reach,bend), d=r-11;
    return d<=0 ? d : d/(1-.2*reach/r);
  };
  function arrow(u,v) {
    const y=Math.abs(v);
    if (u<0 || u>9.6) return null;
    if (u<4.7) return y<.92?"(":y<1.25?"]":null;
    const edge=(9.6-u)*.78;
    return y<edge-.42 ? "(" : y<edge ? "]" : null;
  }
  const asphalt=(x,v)=>{
    const y=v+32, d=offset(x,y), edge=Math.abs(d);
    if (edge>7.5) return null;
    const grit=hash(Math.floor(3*x),Math.floor(3*y),76);
    const end=Math.min(y,144-y);
    const marking=x<14 ? arrow(y<72?x-3.4:13-x,y<72?y-40:y-104) :
      end>50 && end<60 ? arrow(y<72?y-50:y-84,x-21.12) : null;
    if (marking) return grit<.042?"V":marking;
    if (edge>7.1) return "1";
    if (edge>6.45) return d>0?"]":"*";
    if (edge>6.23) return "1";
    // Dashed clearance box and herringbone at the transshipment point.
    if (y>61 && y<83 && x>16.1) {
      if (x>25.4 && x<27.58) return frac((x+y)/3.4)<.42?"]":"1";
      if (x<17.62 && frac(y/2.9)<.64 || (y<61.5 || y>82.5) && x>23) return "V";
    }
    const rubbed=Math.abs(Math.abs(d+2.88)-1.92);
    if (rubbed<.46 && grit>.18) return "1";
    const wash=hash(Math.floor(x/3.2),Math.floor(y/5.3),13);
    return grit<.089?"1":grit>.93 || wash>.92?"3":"2";
  };
  put(0,32,30,80,.56,.12,{top:asphalt});

  // A low island of setts. Grated gutters follow the chamfered granite
  // kerb, all below the chassis of a turning lorry.
  put(0,47.5,16.5,49,.56,.2,{top:(x,y)=>{
    if (offset(x,y+47.5)>-7.5) return null;
    if (x<4.3 || x>14.5 || y<2.6 || y>46.4) return "3";
    const row=Math.floor(y/1.12);
    if (frac(y/1.12)<.11 || frac(x/2.24+row*.5)<.09) return "2";
    return hash(Math.floor(x/2.24+row*.5),row,68)<.42 ? "Q" : "^";
  }});
  put(0,32,30.5,80,.69,.39,{top:(x,v)=>{
    const y=v+32, d=offset(x,y), rim=Math.abs(d);
    if (rim<7.15 || rim>7.91 || x>27.45 && y>51&&y<89) return null;
    if (rim<7.33) return "V";
    if (frac((x+Math.min(y,144-y))/2.76)<.075) return "2";
    return rim>7.78?"^":"*";
  }});
  for (const y of [51,64,77,89]) put(15.4,y,1.22,3.6,.76,.16,{
    top:(u,v)=>u<.14 || u>1.08 || frac(v*2)<.36 ? ":" : "<"
  });

  // Gate jambs with enamel collars and globe lamps, beyond the
  // clearance envelope of a turning truck.
  for (const y of [30.7,113.3]) {
    put(2.65,y-.95,1.9,1.9,.56,1.21,stone);
    put(2.9,y-.7,1.4,1.4,1.77,4.76,brick);
    put(2.63,y-.97,1.94,1.94,6.53,.55,brass);
    cylinder(3.6,y,7.08,.62,.82,()=> "k");
    cylinder(3.6,y,7.9,.76,1.52,(cap,l)=>cap?"v":l>.35?"-":"]");
    cylinder(3.6,y,9.42,.7,.34,()=> "j");
  }
  // The loading lip fits between the crane bogies, beside the west rail.
  put(27.5,67.78,4.4,7.81,.57,2.9,timber);
  put(27.5,67.78,.72,7.81,3.47,.32,{...iron,top:(u,v)=>frac((u+v)/1.65)<.5?"_":"]"});
  for (const y of [68.16,71.95]) {
    put(27.5,y,.34,1.08,1.24,1.46,black);
    crate(28.38,y,3.47,3.23,3.25,3.64,1);
  }
  crate(28.38,68.16,7.11,3.23,3.25,3.42,0);
}

export function freightYard(boxes) {
  const put=(x,y,w,d,z,h,skin)=>boxes.push(box(x,x+w,y,y+d,z,z+h,skin));
  const crate=(x,y,z,w,d,h,s=0)=>put(x,y,w,d,z,h,crateSkin(w,d,h,s));
  const cylinder=(x,y,z,r,h,color)=>{
    const p=box(x-r,x+r,y-r,y+r,z,z+h,{});
    p.faces.trace=turned(p,color);
    boxes.push(p);
  };
  function drum(x,y,z,oil) {
    const ink=oil?"!,)~":"LMNU";
    cylinder(x,y,z,1.56,4.45,(cap,l,a,c,k,r)=>{
      if (cap) return r>.86 || r<.19 ? ":" : oil?")":"O";
      if (k<.35 || k>4.1 || Math.abs(k-2.23)<.13) return l>.51?";":"_";
      return ink[frac(a*2.54)<.09?0:Math.min(3,1+Math.floor(3*l))];
    });
  }

  driveway(put,crate,cylinder);

  const lift=15;
  const postHeight=43.7+lift;
  const lattice=lit=>{
    const column=web(postHeight,2.56,11,lit);
    return (u,k)=>column(k,u);
  };
  // The travelling portals ride two inset rails outside the sidings.
  // Four legs support the paired longitudinal beams and cross braces.
  for (const x of [29.75,85]) {
    put(x-1.45,54,2.9,75,.56,.5,stone);
    put(x-.35,54,.7,75,1.06,.46,steel);
    for (const b of [54,126]) put(x-1.5,b,3,2,1.52,1.75,wine);
    put(x-1.45,61,2.9,21,3.38,1.58,iron);
    for (const y of [65,78]) {
      for (const v of [-2,1.1]) put(x-1.75,y+v,3.5,1.7,1.5,2.2,black);
      put(x-2.1,y-2.3,4.2,4.6,3.7,3.6,{...paint,
        side:(u,v)=>frac((u+v)*.45)<.48?"_":"]",end:(u,v)=>frac((u-v)*.43)<.48?"_":"["});
      for (const dx of [-1.35,.6]) for (const dy of [-1.35,.6])
        put(x+dx,y+dy,.75,.75,7.3,postHeight,paint);
      for (const off of [-1.23,1.06]) {
        put(x-1.28,y+off,2.56,.16,7.3,postHeight,{side:lattice(true)});
        put(x+off,y-1.28,.16,2.56,7.3,postHeight,{end:lattice(false)});
      }
      for (const z of [8.1,19,29.9,40.8,50,58,65]) put(x-1.58,y-1.58,3.16,3.16,z,.85,iron);
      put(x-2,y-1.8,4,3.6,50.85+lift,1.15,paint);
    }
    for (const off of [-1.18,1.06]) {
      put(x+off,65,.14,13,8.95,40.95+lift,{end:(u,k)=>{
        const y=frac(k/9.325), f=u/13;
        return Math.min(Math.abs(f-y),Math.abs(1-y-f))<.052 ? ":" : null;
      }});
    }
    for (const z of [19,29.9,40.8,50,58,65]) put(x-.9,65,1.8,13,z,.78,steel);
    put(x-1.22,79.38,2.44,.26,6,48+lift,{side:(u,k)=>u<.22||u>2.22||frac(k/1.48)<.16?"<":null});
  }
  const high=(x,y,w,d,z,h,skin)=>put(x,y,w,d,z+lift,h,skin);
  // A riveted double truss, a narrow protected catwalk and end lights.
  for (const y of [65,78]) {
    high(11,y-1.2,90,2.4,52,1.2,bronze);
    for (const dy of [-.89,.7]) high(11,y+dy,90,.19,53.2,8.8,{side:web(90,8.8,10,dy>0)});
    for (let j=0;j<=10;j++) {
      const x=11+j*9;
      high(x-.38,y-1.12,.76,2.24,53,9,paint);
      high(x-.49,y-1.22,.98,2.44,53,1,bronze);
      high(x-.49,y-1.22,.98,2.44,61,1,bronze);
    }
    high(10.5,y-1.31,91,2.62,62,1,paint);
    high(10.5,y-.31,91,.62,63,.53,iron);
    for (const x of [12,99]) {
      high(x-.5,y-.5,1,1,63.5,2.3,iron);
      high(x-.7,y-.7,1.4,1.4,65.8,1.3,lamp);
    }
  }
  for (const x of [11,29.75,45,67,85,100]) high(x-.48,65,.96,13,53,1.12,iron);
  high(11,79.31,90,1.78,57.05,.6,steel);
  high(11,80.93,90,.16,57.65,3.1,{side:(u,k)=>k<.32||frac(u/3.5)<.085?"_":null});
  // Suspended operator cabin and enamel cornice.
  high(26,75,11,8.5,42,1,iron);
  high(26.4,75.3,10.2,7.9,43,3.32,paint);
  high(26.4,75.3,10.2,7.9,46.32,5.58,{...iron,side:pans(2.54,5.58),end:pans(2,5.58)});
  high(25.9,75,11.2,8.45,51.9,1,petrol);
  for (const x of [26.55,36]) high(x,78,.65,5.1,52.9,4.28,bronze);
  high(27.7,83.22,7.5,.49,44,1.35,iron);
  for (const x of [27,35]) high(x,83.36,.8,.6,43.9,1.16,lamp);

  // Trolley and winding gear. Twin falls run down to the dark throat of
  // the hook. A broad webbing sling carries the load above the express.
  for (const x of [57,66]) for (const y of [65,78]) high(x,y-.9,3.8,1.8,63.53,1.6,black);
  high(56.5,63.3,14,16.4,65.13,1.25,paint);
  high(57.5,64.6,12,6.1,66.38,5.6,{...petrol,side:pans(2.35,5.6),
    end:(u,v)=>v<.6||v>5||u<.5||u>5.5?"k":frac(v*1.38)<.38?"l":"j"});
  high(56.95,64.2,13.1,6.95,71.98,.84,iron);
  for (const x of [58,63,68]) high(x,72,1.18,5.8,66.38,4,bronze);
  high(58.6,72.65,10,4.5,66.6,3.17,{...steel,top:u=>frac(u*2.35)<.35?">":";"});
  for (const x of [61.6,65.2]) for (const y of [71.8,73.2])
    put(x,y,.27,.27,39,26.13+lift,black);
  put(61.03,71.56,4.84,2.2,37.8,4.8,{...paint,side:(u,k)=>frac((u+k)*.36)<.5?"]":"<"});
  put(63.2,72,.6,1.1,35.4,2.4,iron);
  put(62.35,72,2.2,1.1,34.8,.8,iron);
  put(62.17,72,.67,1.1,35,.99,iron);
  put(63.15,68.83,.7,7.61,34.48,.73,steel);
  for (const b of [69,76]) put(58,b,11,.19,29.45,5.52,{
    side:(u,k)=>Math.abs(Math.abs(u-5.5)-k)<.36 ? "<" : null
  });
  put(57.7,69,11.6,7.2,29.18,.61,iron);
  crate(58.17,68.2,21.7,10.65,8.7,7.48,0);

  // Timber freight cars on the two sidings. The high-roof van has a
  // sliding door and a white waybill, the open wagon carries fresh cargo.
  function wagon(x,y,closed,skin) {
    for (const b of [1,4.2,14,17.2]) {
      put(x-3.51,y+b,7.02,2.15,1,2.6,black);
      put(x-3.61,y+b+.6,7.22,1.02,1.85,.96,steel);
    }
    put(x-3.5,y,7,20,3.37,1.37,iron);
    put(x-3.55,y+.13,7.1,19.74,4.74,.5,timber);
    for (const b of [-.45,19.82]) put(x-.74,y+b,1.48,.63,2.3,1.1,black);
    if (closed) {
      put(x-3.32,y+.3,6.64,19.4,5.24,7.36,{
        ...skin,side:(u,k)=>frac(u)<.11?"T":skin.side(),
        end:(u,k)=>frac(u*.9)<.11?"+":skin.end()
      });
      for (const dx of [-3.51,3.31]) {
        put(x+dx,y+6.85,.22,6.3,5.26,6.56,{end:(u,k)=>{
          if (u>4.35 && u<5.56 && k>1 && k<2.15) return "V";
          if (Math.min(u,6.3-u,k,6.56-k)<.34 || Math.abs(u-k)<.27) return "T";
          return frac(u)<.13?"L":skin.side();
        }});
        put(x+dx-.1,y+5,.42,10.6,11.9,.33,steel);
      }
      for (const b of [.37,3.62,6.55,13.2,16.36,19.18]) put(x-3.44,y+b,6.88,.32,5.2,7.48,iron);
      for (let j=-3;j<=3;j++) put(x+j-0.5,y+.08,1,19.84,12.6,1.87-j*j*.14,{
        ...steel,top:(u,v)=>frac(v*.4)<.078?"_":j>0?":":";"
      });
    } else {
      for(const dx of [-3.5,3.04]) put(x+dx,y,.46,20,5.24,2.35,skin);
      for(const b of [0,19.48]) put(x-3.5,y+b,7,.52,5.24,2.35,skin);
      for(const b of [1,6,11,16]) put(x-3.65,y+b,7.3,.42,4.6,3.6,steel);
      for(let j=0;j<3;j++) crate(x-2.73,y+.8+6.2*j,5.24,5.46,5.72,4.6+(j%2)*1.8,j);
    }
  }
  for (const x of [37,75]) {
    wagon(x,49,x===37,x===37?wine:petrol);
    wagon(x,70.8,x===75,x===75?petrol:bronze);
  }

  // Sawtooth lights. The long, weathered zinc sheet slopes up to a
  // vertical bank of factory glass. Keep the pitch in local lot space.
  function northLight(x,y,z,w,d,h) {
    const slope=(h-.35)/d;
    const pane=pans(2.6,h);
    put(x,y,w,d,z,h,{axial:true,trace(s,Y,px,py,turns=0) {
      const back=turns===1 || turns===2;
      const a=(Y+s+z)/2-x,b=(Y-s+z)/2-y;
      const plane=back?(h-slope*b)/(1+slope/2):(.35+slope*b)/(1-slope/2);
      const side=2*(w-a),front=2*(d-b),k=Math.min(plane,side,front);
      const u=a+k/2,v=b+k/2;
      if (k<0 || u<0 || v<0) return null;
      const depth=Y+3*(z+k);
      if (k===plane) {
        const seam=frac(u/2.62), edge=back?v:d-v;
        const key=edge<.38?"|":seam<.08?"_":seam<.16?"/":frac(edge/3.1)<.04?":":";";
        return {depth,key,face:1,light:(turns&1)?back?.34:.72:.52};
      }
      if (k===front && !back) return {depth,key:pane(u,h-k),face:2};
      return {depth,key:frac(v*.79)<.12?"_":":",face:3};
    }});
  }
  const shutter=(u,k)=>Math.min(u,7-u,k,8-k)<.42?"T":
    k>1.32&&k<3&&frac(u*.38)>.15?"H":frac(k*.91)<.16?"j":"k";
  function warehouse(x,y,rows) {
    const length=rows*12;
    const highGlass=pans(3.45,8.14), bay=pans(2.31,6.5);
    put(x,y,21,length,.56,20.2,{...brick,side:(u,k)=>k>1.8&&k<9.94?highGlass(u,k-1.8):"#",end:(u,k)=>{
      const p=u%12;
      if (k<1.5 || k>8 || p<1.4 || p>10.6) return "@";
      return bay(p-1.4,k-1.5);
    }});
    put(x-.2,y-.2,21.4,length+.4,.56,3.6,stone);
    put(x-.32,y-.32,21.64,length+.64,19.69,1.4,brass);
    for (let j=0;j<=rows;j++) {
      const b=y+j*12;
      for (const a of [x-.53,x+20.38]) {
        put(a,b-.6,1.15,1.2,.56,20.5,brick);
        put(a-.16,b-.74,1.47,1.48,19.8,1.63,stone);
      }
      if (j===rows) continue;
      northLight(x-.22,b,21.09,21.44,12,7.5);
      put(x-.32,b+11.6,21.64,.61,28.59,.55,iron);
      put(x+20.94,b+2.5,.48,7,4.16,8,{...iron,end:shutter});
      put(x+21.1,b+2,2.5,8,12.16,.53,petrol);
      put(x+21.44,b+5.6,.86,.8,11.3,.86,lamp);
    }
    put(x+21,y,3.7,length,.58,3.58,stone);
    for (const dx of [-.4,6.53,13.52,20.54]) put(x+dx,y+length-.35,.86,1,.56,20.5,brick);
    for (const dx of [1.08,8.04,15.02]) put(x+dx,y+length,4.9,.41,.65,8.4,timber);
    put(x-.4,y+length,21.8,2.25,9,1.1,petrol);
    put(x+1.6,y+length,17.8,.6,15.1,3.6,iron);
    // Painted freight diamond with two gilt wings on a green enamel board.
    put(x+1.66,y+length+.58,17.68,.23,15.22,3.36,{side:(u,k)=>{
      const d=Math.abs(u-8.84), v=Math.abs(k-1.68);
      if (v>1.4 || d>8.4) return "]";
      if (d+v*1.4<2.2) return d+v*1.4<1.27?"V":"]";
      return v<1.1 && d<8-v*2.5 && frac(k*1.34)<.55?"V":"k";
    }});
  }
  warehouse(6,5.5,2);
  // A banded kiln chimney and its dark flue stand out over the sheds.
  cylinder(10.4,16,22,2.24,25.5,(cap,l,a,c,k)=>{
    if (cap) return "<";
    if (k<.4 || k>1.7&&k<2.3 || k>10&&k<10.64) return "U";
    if (frac(c*.85)<.09 || frac(a+Math.floor(c)*.5)<.07) return "!";
    return l>.5?"#":"@";
  });
  cylinder(10.4,16,47.5,2.52,1.5,(cap,l,a,c,k,r)=>cap?r<.74?"<":"U":"@");

  // Canvas-backed lorries with high noses, running boards, divided windscreens,
  // paired brass headlamps and a visible load behind the cab.
  function truck(x,y,skin) {
    const tyre=(u,k)=>{
      const r=Math.hypot(u-1.1,(k-2.1)/1.9);
      return r>1.09?null:r<.38?"V":r<.57?":":"<";
    };
    put(x-2.4,y,4.8,14,2.25,1,iron);
    for (const b of [1.1,4.2,10.98]) for (const a of [-3,2.25])
      put(x+a,y+b,.75,2.2,.66,4.2,{end:tyre,side:()=>"<"});
    put(x-2.84,y,5.68,7.95,3.25,.6,timber);
    for (const a of [-2.78,2.39]) {
      put(x+a,y,.39,7.95,3.85,1.72,skin);
      put(x+a-.15,y+7.94,.7,3.5,2.3,.45,steel);
      put(x+a-.28,y+11.21,.86,2.9,4.24,.45,skin);
    }
    crate(x-2.24,y+.4,3.85,4.48,3.48,3.8,2);
    crate(x-2.19,y+4,3.85,4.38,3.49,3,3);
    put(x-2.57,y+7.95,5.14,3.4,3.25,2.44,skin);
    put(x-2.5,y+8.1,5,3.2,5.69,2.38,{...iron,side:pans(2.51,2.38),end:pans(3.2,2.38)});
    put(x-2.69,y+7.73,5.38,3.83,8.07,.65,skin);
    put(x-1.79,y+11.35,3.58,3.45,3.23,2.35,skin);
    put(x-1.33,y+14.8,2.66,.33,2.82,2.82,{...steel,side:u=>frac(u*2.78)<.52?"<":"&"});
    put(x-2.75,y+14.79,5.5,.58,2.31,.57,steel);
    for (const a of [-2.47,1.69]) put(x+a,y+14,.78,.8,4.1,.87,lamp);
  }
  // Stone loading height on one side, flush parking stalls on the other.
  for (const [x,y,d] of [[5.7,113,24],[81,91,45]]) {
    put(x,y,x<32?21:25,d,.56,.17,{...stone,top:(u,v)=>{
      const m=frac(u/5.15), n=frac(v/6.4);
      if (m<.04 || n<.039) return "3";
      return hash(Math.floor(u*2),Math.floor(v*2),6)<.15?"4":"^";
    }});
    if (x<32) continue;
    put(x,91,25,11,.73,3.04,timber);
    for (const y of [91,100.6]) put(x,y,25,.62,3.77,.34,iron);
    for (const a of [1,6,11,16,21]) {
      crate(x+a,92,3.77,4.15,4.18,4.36,a);
      crate(x+a,96.47,3.77,4.15,3.77,3.74,a+1);
      if (a%3) crate(x+a,92.1,8.13,4.05,4.05,3.9,1);
    }
  }
  for (const x of [81.6,89.3,97.1,104.9]) put(x,102.5,.35,18,.74,.08,brass);
  truck(85.52,103.1,wine);
  truck(93.1,113.3,petrol);
  truck(101,104,bronze);
  truck(22.1,116.4,steel);
  for (let i=0;i<3;i++) for(let j=0;j<3;j++) drum(8.2+3.6*i,115.34+3.63*j,.73,(i+j)%4);
  for(const x of [6.6,12.7]) for(const y of [125,130.6]) crate(x,y,.73,5.7,5.15,5.41,x%3);

  // Articulated lamps over the weighbridge and the two loading lanes.
  for (const [x,y] of [[7,135.2],[25.2,134.4],[82,101],[104,101],[86,40]]) {
    put(x-.54,y-.54,1.08,1.08,.75,4,iron);
    put(x-.24,y-.24,.48,.48,4.75,11.73,steel);
    put(x-.25,y,.5,3.23,16,.48,iron);
    put(x-.55,y+2.43,1.1,1.1,14.73,1.27,lamp);
    put(x-.87,y+2.11,1.74,1.74,15.82,.55,petrol);
  }

  // Dispatch office with a shaded veranda and wall clock opposite the shed.
  const paneA=pans(3.45,5.2),paneB=pans(3.8,5.2);
  put(84.2,11,20.7,23,.56,15.6,{...brick,
    side:(u,k)=>k>1.4&&k<6.6?paneA(u,k-1.4):"#",
    end:(u,k)=>k>1.4&&k<6.6?paneB(u,k-1.4):"@"});
  put(83.82,10.61,21.46,23.8,16.16,.9,brass);
  put(83.52,10.31,22.06,24.4,17.06,.63,iron);
  northLight(84.6,11,17.69,20,10.9,4.4);
  northLight(84.6,21.9,17.69,20,10.9,4.4);
  put(92.21,33.92,4.6,.6,.6,7.6,timber);
  put(83.72,34,21.7,4,8.21,.67,petrol);
  for(const x of [84.25,90.96,97.67,104.38]) put(x,37,.64,.64,.56,7.65,iron);
  for(const x of [84.8,98]) put(x,34,6.15,.21,2.2,4.74,{side:pans(2.05,4.74)});
  put(92.3,34.16,4.4,.65,9,7.46,{side:(u,k)=>{
    const x=u-2.2,y=(k-3.73)*.55,r=Math.hypot(x,y);
    return r>2.07?null:r>1.78?"]":r>1.63?"T":r<1.25&&Math.abs(y+Math.abs(x)*.68)<.16?"<":"v";
  }});
  for (let j=0;j<3;j++) {
    for(const x of [87,91]) drum(x,43.2+3.58*j,.56,true);
    crate(94.75,40.4+j*5.6,.56,7.32,5.31,5.85,j);
    if (j===1) crate(94.75,46,6.41,7.32,5.31,4.67,2);
  }
  for(const x of [92,97,102]) for (const b of [61,68,75,82]) crate(x,b,.56,4.67,5.82,5.43,b+x);
}
