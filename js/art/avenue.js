// Street elevations in 16-unit lots. Recessed sash windows, stone arches,
// ironwork and setback towers share a common floor and bay calculation.
import { box, flatSkin } from "./solid.js";

const iron = flatSkin(">", "<", "+"), brass = flatSkin("V", "]", "}");
const marble = flatSkin("v", "*", "&"), cornice = flatSkin("(", "*", "^");
const zinc = flatSkin("/", ";", ":"), bronze = flatSkin("|", "k", "j");
const coping = flatSkin("R", "Q", "P");
const mod = (x,p) => x-Math.floor(x/p)*p;
const width = b => b.a1-b.a0, length = b => b.b1-b.b0, height = b => b.c1-b.c0;
function seedOf(name) {
  // Include the frontage, but leave out occupancy, wear and species: an
  // empty office and its next tenant should keep exactly the same roof.
  let h=13;
  for(const k of name.split("-people-")[0]) h=Math.imul(h^k.charCodeAt(0),16777619);
  h=Math.imul(h^(h>>>16),0x45d9f3b);
  return (h^(h>>>16))>>>0;
}
const walls = ["!@#$","TUVv","!@#$","%^&*","<:;/","TUVv","!@#$","qrst"];
const bayCount = (span, deco) => Math.max(1, Math.round((span-1)/(deco?2.2:3.35)));
const floorCount = (h, deco) => Math.max(1, Math.round(h/(deco?5.7:7.8)));

function fenestration(span, h, front, spec) {
  const { seed, lit, deco, skin, shop, ground, phase } = spec;
  const wall = skin[front?2:1], mid = skin[front?1:0], pale = skin[front?3:2];
  const ribs = bayCount(span,deco), period = (span-1)/ribs, storeys = floorCount(h,deco);
  const pitch = h/storeys, frame = front ? "U":"T";
  const arch = !deco && (seed%4!==1 || shop);
  const shutter = !shop && !deco && seed%5===1 && period>2.9;
  const cap = front ? "*" : "&";
  return (u,k) => {
    const z = h-k, distance = Math.min(u,span-u);
    const floor = Math.min(storeys-1,Math.floor(z/pitch));
    const lobby = shop && ground && floor===0;
    const col = Math.floor((u-.5)/period), center = u-.5-(col+.5)*period;
    const du = Math.abs(center), v = z/pitch-floor;
    const bottom = lobby?.12:deco?.2:.23;
    const half = period*(lobby?.404:deco?.286:.257);
    const archway = arch && (floor===storeys-1 || lobby || seed%4===2);
    const archTop = (lobby?.88:.82)-(archway?.13*(1-Math.sqrt(Math.max(0,1-(du/half)**2))):0);
    const recess = du<half && v>=bottom && v<=archTop;
    const door = ground && !floor && front && col===Math.floor(ribs*.5);
    const bevel = distance < .54;
    if (z<.7 && !door && ground) return front?"^":"%";
    if (k<.35) return mid;
    if (!deco && k<.77) return mod(u,.58)<.32 ? cap:frame;
    if (bevel) {
      if (deco) return distance<.22?cap:wall;
      return mod(z,1.52)<.14?mid:distance<.21?pale:wall;
    }
    if (door && du<Math.min(period*.4,1.36) && v<.79) {
      if (v<.065) return "&";
      if (du<.08 || du>period*.35 || v>.73) return "P";
      if (v>.56) return lit?"-":"H";
      if (du<.29 && Math.abs(v-.32)<.04) return "]";
      return du<.23||v<.15?"<":"+";
    }
    if (recess) {
      const pane=Math.imul(col+phase*19+seed+(front?0:37),0x27d4eb2d)^Math.imul(floor+3,0x45d9f3b);
      const lamp = (pane^(pane>>>10))&3;
      const shade = ((col+2*floor+seed)%6)*.039;
      const edge = half-du;
      if (v>archTop-.065 || edge<.085) return "+";
      if (edge<.16 && !deco) return center<0?"P":"Q";
      if (v-bottom<.043 || Math.abs(v-(lobby?.62:.535))<.024) return deco?"_":frame;
      if (du<.068 && (period>2.55 || lobby)) return "<";
      if (spec.wear && ((pane>>>8)&31)<(spec.wear===1?2:5))
        return Math.abs(v-.47-center*.19)<.082 ? "M":"<";
      if (v>archTop-.065-shade && (seed+floor+col)%3===1) return front?"R":"Q";
      if (lamp<lit && !(deco && (col+floor)%3===0)) return "-";
      if (v<.37 && du>half*.6 && !deco) return ">";
      return ((v+center*.14)>.62 && (col+floor)%3===2) ? "=":"H";
    }
    if (du<half+.22 && v>bottom-.084 && v<bottom) return v<bottom-.049?mid:cap;
    if (archway && Math.abs(v-archTop-.038)<.06 && du<half+.21) {
      if (du<.12) return "v";
      return mod(center+.04,.42)<.06?frame:cap;
    }
    if (shutter && v>.23 && v<.79 && du<half+.47) return mod(z,.48)<.14?"j":"k";
    if (deco) {
      if (du<half+.075) return v<.14 || v>.9 ? mid : "<";
      if (du<half+.2) return center>0?mid:pale;
      if (k<2 && du>half+.2) return mod(u*2.2,1)<.32?frame:wall;
    } else {
      if (v<.062 && floor && (shop||seed%3!==0)) return cap;
      if (v>.959 && floor<storeys-1 && (shop||seed%3!==0)) return mid;
      if (du<half+.14 && v>.22 && v<.84) return center<0?mid:pale;
      if (du<half+.26 && v>.816 && v<.887 && !archway) return cap;
    }
    if (spec.wear && !deco && k<Math.min(12,h-1) && mod(u+phase,13)<1.5+Math.sin(k*3)*.5)
      return mod(k*2-u,2.7)<1?"c":"e";
    return wall;
  };
}

function elevation(b,spec) {
  const f = {...spec, ground:b.c0<1.1};
  return { ...b, faces:{ ...b.faces, glazing:true, uplit:spec.deco, facingStone:spec.skin,
    side:fenestration(width(b),height(b),true,f),
    end:fenestration(length(b),height(b),false,f) } };
}

// Perforated landings and diagonal stairs, with a handrail returning over
// the next flight. The holes are empty rays through to the wall behind.
function escape(out,b,n) {
  const h=height(b), floors=floorCount(h,false), pitch=h/floors;
  const y=b.b1, reach=Math.min(1.32,n-y-.1);
  const span=Math.min(5.7,width(b)-1), x=b.a0+.55;
  if(floors<2 || reach<.62 || span<3.6)return;
  const front=y+reach;
  for(let i=1;i<floors;i++){
    const base=b.c0+pitch*i+.65;
    const pickets=(u,k)=>k<.22||k>1.74||mod(u,.71)<.148?"<":null;
    out.push(box(x,x+span,y,front,base-.46,base,iron),
      box(x,x+span,front-.12,front,base,base+2,{side:pickets,top:()=>">"}),
      box(x+span-.12,x+span,y,front,base,base+2,{end:pickets,top:()=>">"}));
    const rail=(u,k)=>{
      const t=(i&1?span-u:u)/span, d=k-pitch*t;
      if(Math.abs(d)<.26 || Math.abs(d+1.64)<.17) return "<";
      if(d<0 && d>-1.64 && mod(u,.82)<.155) return ">";
      if(d>0 && d<.75 && mod(k,.86)<.21) return "<";
      return null;
    };
    out.push(box(x,x+span,y+.18,front-.27,base-pitch,base,{side:rail}));
    for (const pos of [x,x+span-.18])out.push(box(pos,pos+.17,y+.05,front,base-1.25,base-.43,
      {end:(u,k)=>Math.abs(u-reach*(1-k/.85))<.19?"+":null, side:()=>"<"}));
  }
}

// Block capitals on vitreous enamel, designed for the receding façade.
const alphabet = {
  A:[14,17,17,31,17,17,17], B:[30,17,17,30,17,17,30], C:[15,16,16,16,16,16,15],
  E:[31,16,16,30,16,16,31], F:[31,16,16,30,16,16,16], H:[17,17,17,31,17,17,17],
  I:[31,4,4,4,4,4,31], J:[7,2,2,2,2,18,12], L:[16,16,16,16,16,16,31],
  M:[17,27,21,21,17,17,17], N:[17,25,25,21,19,19,17], O:[14,17,17,17,17,17,14],
  P:[30,17,17,30,16,16,16], R:[30,17,17,30,20,18,17], S:[15,16,16,14,1,1,30],
  T:[31,4,4,4,4,4,4], U:[17,17,17,17,17,17,14], X:[17,17,10,4,10,17,17],
  Z:[31,1,2,4,8,16,31]
};
function lettering(word,u,k) {
  const pos=Math.floor(u*(word.length*6-1));
  return u>=0 && u<1 && k>=0 && k<1 && alphabet[word[Math.floor(pos/6)]][Math.floor(k*7)] & (16>>(pos%6));
}
function blade(out,b,n,spec) {
  const word=["RITZ","BIJOU","PALACE","HOTEL"][spec.seed%4], h=word.length*3.22+2;
  const x=b.a0+.75,y=b.b1,z=b.c0+5.2;
  if(n-y<.93 || height(b)<h+4)return;
  const enamel=spec.seed%2?",":"_";
  const face=(u,k)=>{
    const j=Math.floor((k-1)/3.22);
    if(u<.13||u>1.92||k<.3||k>h-.3)return "]";
    if(j>=0&&j<word.length&&lettering(word[j],(u-.38)/1.3,((k-1)%3.22)/2.64))return "-";
    return enamel;
  };
  for (const level of [z+.45,z+h-1.3])
    out.push(box(x+.24,x+1.83,y-1.4,y+.08,level,level+.3,iron));
  out.push(box(x,x+2.05,y+.03,Math.min(y+1.12,n-.04),z,z+h,{top:()=>"R",side:face,
    end:(u,k)=>mod(k,.92)<.25?"V":enamel}));
}

function hoarding(out,b,word,seed) {
  const w=Math.min(width(b)-1.1,13), x=b.a0+(width(b)-w)/2, y=b.b1-.68, z=b.c1+.25, h=6.2;
  if(w<8.2 || length(b)<5)return;
  if(out.some(p=>p.c1>z+1.45 && p.a0<x+w && p.a1>x && p.b1>y-1.3))return;
  for(const a of [x+.4,x+w-.62]){
    out.push(box(a,a+.22,y-.14,y+.08,z-.3,z+3,iron));
    out.push(box(a,a+.15,y-3.9,y,z-.3,z+7,
      {end:(u,k)=>Math.abs(u+k*.54-3.78)<.18?"+":null}));
  }
  const sign=(u,k)=>{
    const border=Math.min(u,w-u,k,h-k);
    if(border<.24)return "<";
    if(border<.48)return "V";
    if(lettering(word,(u-.83)/(w-1.66),(k-1.44)/3.32))return "v";
    if(k>5.14&&k<5.46&&u>w*.21&&u<w*.79)return "]";
    if(k>.72&&k<1 && u>w*.3&&u<w*.7)return "U";
    return seed%2?")":"j";
  };
  out.push(box(x,x+w,y-.28,y+.1,z+1.75,z+1.75+h,{top:()=>">",side:sign,end:()=>"<"}));
}
// Thin vertical fins wrap the corners in reflected light. The central
// group carries on past the cornice to make a serrated crown.
function fins(out,b,stone,h) {
  const litTrim={...stone,uplit:true};
  for(const front of [true,false]){
    const span=front?width(b):length(b), cols=bayCount(span,true), bay=(span-1)/cols;
    for(let i=0;i<=cols;i++){
      const pos=.5+i*bay, edge=Math.min(i,cols-i);
      const x=(front?b.a0:b.b0)+pos, y=front?b.b1:b.a1;
      const end=b.c1+h*(.47+.53*Math.min(1,edge/2));
      const r=edge?.18:.32;
      const pillar=(w,d,z1,z2,skin)=>out.push(front ? box(x-w,x+w,y-.12,y+d,z1,z2,skin)
        : box(y-.12,y+d,x-w,x+w,z1,z2,skin));
      pillar(r,.3,b.c0+.3,end,litTrim);
      pillar(r*.5,.44,b.c0+.6,end-.46,litTrim);
      pillar(r+.03,.34,end-.78,end-.38,brass);
    }
  }
}

// The theatre canopy projects over the pavement. The sheet of striped
// canvas is drawn as a single pitched surface with a scalloped valance.
function canopy(out,b,n,seed) {
  const y=b.b1, depth=Math.min(2.45,n-y-.08);
  if(depth<.56 || width(b)<6)return;
  const x=b.a0+.5, w=width(b)-1, z=Math.min(6.9,height(b)-.35);
  const stripes=Math.ceil(w/2.1)*2+1;
  const color=["~","k","[","_"][seed%4];
  const stripe=u=>(Math.floor(u*stripes/w)&1)?"v":color;
  const fall=1.5/depth;
  const trace=(h,Y,px,py,turns=0)=>{
    const back=turns===1 || turns===2;
    const t=back ? (Y+z-1.5-h-2*y)/(2-fall) : (Y+z-h-2*y)/(2+fall), u=h+y+t-x;
    if(t>=0&&t<=depth&&u>=0&&u<=w){
      const c=z-fall*(back ? depth-t : t);
      return {depth:Y+3*c,key:stripe(turns>=2 ? w-u : u),face:1};
    }
    if(back)return;
    const a=h+y+depth, dx=a-x, c=a+y+depth-Y;
    if(dx<0||dx>w||c>z-1.5||c<z-2.1-.49*Math.sin(Math.PI*mod(dx*stripes/w,1)))return;
    return {depth:Y+3*c,key:stripe(dx)==="v"?"V":color,face:2};
  };
  out.push(box(x,x+w,y,y+depth,z-2.7,z,{trace,axial:true}));
}

// A cylindrical copper lantern or an eight-sided spire on the lift motor
// room. A view ray has a=b+h, c=2b+h-Y. Solve the cone in that parameter.
function lantern(out,x,y,z,r,h,stone) {
  const trace=(s,Y)=>{
    const slope=r/h, q=r-slope*(s-Y-z), inv=2-4*slope*slope;
    const p=s-x-y+2*slope*q, delta=p*p-inv*((s-x)**2+y*y-q*q);
    if(delta<0)return;
    const b=(Math.sqrt(delta)-p)/inv, a=b+s, c=a+b-Y;
    if(c<z || c>z+h) return;
    const dx=a-x,dy=b-y,angle=Math.atan2(dy,dx),rib=mod(angle*8/Math.PI,1);
    const light=.5+.44*Math.sin(angle-.6);
    const key=rib<.08?"U":rib<.16?"j":light>.46?"l":"k";
    return {face:1,key,light,depth:Y+3*c};
  };
  out.push(box(x-r,x+r,y-r,y+r,z,z+h,{trace}),
    box(x-.19,x+.19,y-.19,y+.19,z+h-.54,z+h+2.25,stone),
    box(x-.09,x+.09,y-.09,y+.09,z+h+2.25,z+h+6.3,brass));
}

function skyscraper(recipe,spec,variant) {
  const out=recipe.boxes.filter(b=>b.c1<1.15);
  const design=(variant+(spec.seed>>>3))%6;
  const stone=[marble,cornice,marble,coping,zinc,marble][design];
  const trim=design===4?brass:stone;
  const skin=["%^&*","!@#$","TUVv","qrst","<:;/","%^&*"][design];
  const shaftSpec={...spec,skin,deco:true};
  function tier(x,y,r,base,h,finsHeight,dark=false){
    const wall=box(x-r,x+r,y-r,y+r,base,base+h,stone);
    out.push(elevation(wall,{...shaftSpec,skin:dark?"<:;/":skin}));
    if(finsHeight)fins(out,wall,trim,finsHeight);
    out.push(box(x-r-.26,x+r+.26,y-r-.26,y+r+.26,base+h,base+h+.65,trim),
      box(x-r+.12,x+r-.12,y-r+.12,y+r-.12,base+h+.65,base+h+.94,iron));
    return base+h+.9;
  }
  const lobby=box(1,14.2,1,14,0,13.5,stone);
  out.push(elevation(lobby,{...shaftSpec,deco:false}));
  const shoulder=[16.3,11,16.3,22,11,11][design];
  out.push(box(.78,14.45,.78,14.3,13.4,14.2,trim));
  const x=[7.1,7.7,7.2,7.3,7.4,7.6][design], y=7.2;
  let z=tier(x,y,5.94,14.2,shoulder,2.2);
  z=tier(x,y,[4.58,5.26,4.16,4.45,5.1,4.5][design],z,[37,24,43,22,31,32][design],3.35);
  if(design===0 || design===3){
    z=tier(x,y,3.19,z,8.3,2);
    z=tier(x,y,2.05,z,5.8,1.9,true);
    out.push(box(x-.55,x+.55,y-.55,y+.55,z,z+4,stone),
      box(x-.19,x+.19,y-.19,y+.19,z+4,z+14,brass));
  } else if(design===2 || design===5){
    z=tier(x,y,2.95,z,7.6,2,true);
    lantern(out,x,y,z,2.9,10,brass);
  } else {
    z=tier(x,y,3.5,z,6.2,3.15,true);
    for(const dx of [-2,2])out.push(box(x+dx-.42,x+dx+.42,y-1,y+.6,z,z+3.8,trim));
  }
  const front=box(4.4,10.4,14,15.74,5,5.84,iron);
  out.push(front,box(4.24,10.56,14,15.85,5.82,6.24,brass));
  for(let i=0;i<8;i++){
    const u=4.68+.77*i;
    out.push(box(u,u+.23,15.68,15.86,5.25,5.53,flatSkin("-","-","9")));
  }
  // A lettered blade alongside the deep-set lobby.
  if(design%2===0)blade(out,{...lobby,c1:28},16,spec);
  return {...recipe,boxes:out};
}

export function avenue(recipe, scale) {
  const {name}=recipe;
  const zoned=/^([RCI])(\d)(x\d)?-/.exec(name);
  const civic=/^(civic-(?:library|university|hospital|fire|police|gallery)|governor)/.test(name);
  if(!zoned&&!civic)return recipe;
  const shop=zoned?.[1]==="C", home=zoned?.[1]==="R", mill=zoned?.[1]==="I";
  const tier=Number(zoned?.[2]||0), block=!!zoned?.[3];
  const seed=seedOf(name), keys=name.split("-people-")[1]?.split(":");
  const style={seed,shop,deco:false,skin:civic?"%^&*":walls[seed%walls.length],
    lit:keys?+keys[0]:civic?1:0, phase:keys?+keys[2]:0, wear:keys?+keys[3]:0};
  if(/^C3-tower-/.test(name))return skyscraper(recipe,style,Number(name[9]));
  // Preserve the hand-lettered shops and the work-specific foundry windows.
  if((shop&&tier===1&&!block)||mill)return recipe;
  const n=recipe.footprint[0]*16;
  const out=[], wallsHere=[];
  const high=(home && name.startsWith("R3-apartment-2")) || (shop && name.startsWith("C2-store-4"));
  const rise=high ? [8,16,24][seed%3]:0;
  const floor=shop?16:32;
  for(const original of recipe.boxes){
    if(shop && !block && (original.marquee || original.blade ||
      (original.faces.awning && original.b1===16 && width(original)>length(original))))continue;
    let b=original;
    if (rise && original.c1>=floor) {
      b={...b,c0:b.c0>=floor?b.c0+rise:b.c0,c1:b.c1+rise};
    }
    // The old palette sprite uses stepped sections. Give the same socket
    // either a fluted finial, a riveted elevator house or a ventilator.
    if(shop && b.beacon){
      const type=(seed>>>5)%3;
      if (type===0 && b.beacon<=3)out.push(b);
      const x=(b.a0+b.a1)/2, y=(b.b0+b.b1)/2, z=b.c0;
      if (type===0 && b.beacon===4)lantern(out,x,y,z,2.15,4.85,brass);
      if (type!==0 && b.beacon===1) {
        const h=type===1?3.2:1.5;
        const ribs=(u,k)=>k<.37 || k>h-.37 || mod(u,.65)<.1 ? "^" : mod(k,.49)<.21 ? "_":"<";
        out.push(b,box(x-2.23,x+2.23,y-2,y+2,z+1,z+1+h,{top:()=>">",side:ribs,end:ribs}),
          box(x-2.4,x+2.4,y-2.15,y+2.15,z+1+h,z+1.21+h,type===1?bronze:iron));
        if(type===1)out.push(box(x+.55,x+.78,y-.3,y-.1,z+1.21+h,z+7.5,iron));
      }
      continue;
    }
    if(!b.faces.trace && b.faces.glazing && width(b)>=4.25 && length(b)>=4.25 && height(b)>=7.5){
      const deco=shop&&height(b)>22;
      out.push(elevation(b,{...style,deco}));
      wallsHere.push(b);
      if(deco) fins(out,b,marble,2.6);
      else if(height(b)>12) {
        // A projecting lip of cut stone above a deep band of shade.
        const lip=Math.min(.31,b.a0,b.b0,n-b.a1,n-b.b1);
        if(lip>.07)out.push(box(b.a0-lip,b.a1+lip,b.b0-lip,b.b1+lip,b.c1-.65,b.c1-.28,seed%3?cornice:coping));
      }
    }else out.push(b);
  }
  const main=wallsHere.filter(b=>b.c0<1.1).sort((a,b)=>b.b1-a.b1 || width(b)-width(a))[0];
  if(main && !civic){
    if((home||seed%4===0)&&height(main)>=14 && width(main)>6.5)escape(out,main,n);
    if(shop&&!block){
      const signWall=wallsHere.filter(b=>height(b)>18 && width(b)>6).sort((a,b)=>b.b1-a.b1)[0];
      if(signWall&&seed%3!==2)blade(out,signWall,n,style);
      if(!signWall||seed%3!==0)canopy(out,main,n,seed);
    }
  }
  if((shop || (home&&tier===3)) && seed%3===1 && !block){
    const deck=wallsHere.filter(b=>width(b)>8 && length(b)>5).sort((a,b)=>b.c1-a.c1)[0];
    if(deck)hoarding(out,deck,["JAZZ","PIER","FURS","TEA","PORT"][seed%5],seed);
  }
  return {...recipe,boxes:out};
}
