// Industrial close-ups. Intersect the painter's view ray with metalwork
// and north-light roofs inside the plan's original bounding prisms. The
// original plans continue to own window state, outlets, stamps and taps.
const width = b => b.a1 - b.a0, depth = b => b.b1 - b.b0, height = b => b.c1 - b.c0;
const centerA = b => (b.a0+b.a1)/2, centerB = b => (b.b0+b.b1)/2;
const near = (a,b) => Math.abs(a-b)<.001;
const square = b => near(width(b),depth(b));
const concentric = (a,b) => near(centerA(a),centerA(b)) && near(centerB(a),centerB(b));
const mod = (n,d) => n-Math.floor(n/d)*d;
const clamp = t => Math.max(0,Math.min(1,t));
const ink = (ramp,t) => ramp[Math.round(clamp(t)*(ramp.length-1))];
const steel = "_:;/&", copper = "jkll|", cream = "%^&*", firebrick = "!@@##", brass = "{}}[]V";
const hit = (Y,c,key,face,light) => ({depth:Y+3*c, key, face, light});

// Long washes beneath individual joins, broken by little spots of oxide.
// Use surface coordinates so a patch stays put between levels of detail.
function rust(u,v) {
  return Math.sin(u*1.8+v*.43)+.58*Math.cos(v*2.1-u*.75)+.41*Math.sin(5.2*u+v*.63);
}

// At elevation c the ray is a=(Y+h+c)/2, b=(Y-h+c)/2. Substitution
// into an elliptical frustum gives one quadratic in q=c-base. A dome
// adds q²/height². The greater root faces us. Clip it to the top disk.
export function turned(b, material, start=1, finish=1, dome=false) {
  const x=centerA(b), y=centerB(b), da=1/width(b), db=1/depth(b);
  const H=height(b), slope=(finish-start)/H, curve=dome ? 1/(H*H) : 0;
  const A=da*da+db*db-slope*slope+curve;
  return (h,Y,px,py,turns=0) => {
    const u=(Y+h+b.c0-2*x)*da, v=(Y-h+b.c0-2*y)*db;
    const B=u*da+v*db-start*slope, C=u*u+v*v-start*start;
    let q=H;
    if (A*H*H+2*B*H+C>.000001) {
      const det=B*B-A*C;
      if (det<0) return null;
      q=Math.abs(A)<1e-8 ? (B>0 ? -C/(2*B) : -1) : (Math.sqrt(det)-B)/A;
      if (q<0 || q>H) return null;
    }
    const c=b.c0+q;
    const a=u+da*q, d=v+db*q, cap=!dome && q===H;
    const r=Math.hypot(a,d), radial=r/(start+q*slope);
    // Spin the rivets, pipework and stave joints with the tank. The
    // silhouette already exchanges unequal radii in the local view ray.
    const swap=(turns&1) && Math.abs(width(b)-depth(b))>1e-5;
    const u0=swap?d:a, v0=swap?a:d;
    const angle=turns===1 ? Math.atan2(-u0,v0) : turns===2 ? Math.atan2(-v0,-u0) :
      turns===3 ? Math.atan2(u0,-v0) : Math.atan2(d,a);
    const light=cap ? .82 : clamp(.46+.43*d-.5*a+(dome ? .42*q/H : 0));
    const key=material(cap,light,angle,c,H-q,radial);
    return hit(Y,c,key,cap || dome || slope<-.16 ? 1 : a<d ? 2 : 3,light);
  };
}

// Shaft, rolled iron bands and flared moulded lip. The dark well sits at
// the same centre and elevation from which the steam layer emits vapour.
function flue(b, scale, capped=false) {
  const r=width(b)/2, seam=scale>1 ? .15 : 0;
  const brick=(cap,l,theta,c,k) => {
    if (cap || k<.36) return ink(steel,l*.75);
    if (k<1 || k>2.2 && k<2.6) return ink("<LMNU",l);
    if (mod(k-2.8,5.4)<.45) return ink(steel,l*.72);
    const row=Math.floor(c/1.23), joint=mod(theta*r+(row&1),2.1);
    const mortar=mod(c,1.23)<seam || joint<seam*.68;
    const soot=clamp((8-k+1.1*Math.cos(theta*4))/7);
    return ink(firebrick,l-.35*soot+(mortar ? -.17 : (row%3===0 ? .07 : 0)));
  };
  if (capped) return turned(b,brick,1,.76);
  const z=b.c1-Math.min(1.9,height(b)*.19);
  const shaft=turned({...b,c1:z},brick,1,.72);
  const rim=turned({...b,c0:z},throat,.93,.98);
  return (h,Y,x,y,t)=>rim(h,Y,x,y,t) || shaft(h,Y,x,y,t);
}

function throat(cap,l,angle,c,k,r) {
  if (cap) return r<.62 ? "+" : r<.73 ? "<" : r<.94 ? "M" : "%";
  return ink(k<.42 ? "<_>%" : "<LMN",l*.8);
}

// Welded plate seams, bands and rivets wrap in angle, independently of
// the camera or raster resolution. A slim vertical pipe catches the sun.
function vessel(b,scale,ramp) {
  const r=(width(b)+depth(b))/4, H=height(b);
  const bay=H/Math.max(2,Math.round(H/4.6));
  const bolts=scale>1 ? .22 : 0;
  return turned(b,(cap,l,theta,c,k,radial)=>{
    if (cap) return radial>.91 ? ":" : radial<.19 ? ";" : ink(ramp,.82);
    const band=mod(k,bay), s=theta*r;
    if (k<.44 || k>H-.44 || band<.33) return ink(steel,l*.78);
    if (band<.55) return ink(cream,l*.82);
    if (band<.55+bolts && mod(s,1.34)<bolts) return "N";
    const oxidised=rust(s,k);
    if (oxidised>1.3 && band<1.6) return ink("Lr}U",l);
    const pipe=Math.abs(theta-1.25)*r;
    if (H>8 && pipe<.24) return pipe<.12 ? "U" : ":";
    const shine=Math.max(0,1-4.5*Math.abs(theta-1.49));
    return ink(ramp,l*.83+.16*shine-(mod(s,3.1)<.13 ? .11 : 0));
  });
}

function dome(b,ramp) {
  return turned(b,(cap,l,theta,c,k,r)=>{
    if (r>.97) return ":";
    if (r<.23) return ink(brass,l*.58);
    return ink(ramp,l*.65-(mod(theta*12/Math.PI,1)<.13 ? .18 : 0));
  },1,1,true);
}

// Narrow timber staves, rust below each hoop and a slightly overhanging
// cone of folded tin. All distances follow the drum around its circumference.
function barrel(b,scale) {
  const H=height(b), r=width(b)/2;
  return turned(b,(cap,l,theta,c,k)=>{
    if (cap) return "T";
    const s=theta*r, board=Math.floor(s/.54);
    const stripe=mod(k-.16,H/3);
    if (stripe<.21 || k>H-.38) return ink("<_:>",l);
    if (stripe<.34) return ink(":;M/",l);
    const join=mod(s,.54)<.1 && scale>1 ? .21 : 0;
    const grain=mod(board*3.61,1)*.21;
    const weather=clamp(.43*stripe)*.11+grain-join-(k<.6 || k>H-.9 ? .28 : .08);
    return ink("LqrMsNtu",l*.64+weather);
  },.92,.89);
}

function tin(cap,l,theta,c,k,r) {
  const seam=mod(theta*7/Math.PI,1);
  if (cap) return "M";
  const oxide=rust(theta*1.86,r*2);
  return ink(oxide>.69 ? "Lr}t" : "<LMM^",l*.65+(seam<.11 ? -.22 : .13));
}

// Retain the four feet. Run angle iron over both visible sides and the
// back, with a rivet where the two struts meet.
function bracing(out,legs,scale,top=legs[0].c1) {
  const a0=Math.min(...legs.map(centerA)), b0=Math.min(...legs.map(centerB));
  const a1=Math.max(...legs.map(centerA)), b1=Math.max(...legs.map(centerB));
  const c0=legs[0].c0, c1=top, H=c1-c0;
  const brace=(w,lit)=>(u,k)=>{
    const t=u/w, f=k/H;
    if (H>5 && (f<.06 || f>.93)) return lit ? "M" : "_";
    if (scale>1 && Math.abs(t-.5)*w<.22 && Math.abs(f-.5)*H<.36) return "U";
    const band=Math.min(Math.abs(t-f),Math.abs(1-t-f))*w;
    if (band>(scale===1 ? .26 : H>5 ? .21 : .12)) return null;
    return band<.06 && lit ? "M" : "<";
  };
  for (const leg of legs) {
    const x=centerA(leg), y=centerB(leg), half=scale===1 || H>5 ? .24 : .16;
    out[out.indexOf(leg)]={...leg,faces:{}};
    out.push({a0:x-half,a1:x+half,b0:y-half,b1:y+half,c0,c1,
      faces:{top:()=>":",side:(u,k)=>k>H-.4 ? ":" : "L",end:()=>"<"}});
  }
  for(const b of [b0,b1]) out.push({a0,a1,b0:b,b1:b,c0,c1,faces:{side:brace(a1-a0,b===b1)}});
  for(const a of [a0,a1]) out.push({a0:a,a1:a,b0,b1,c0,c1,faces:{end:brace(b1-b0,false)}});
}

function roofTank(boxes,out,i,scale) {
  const deck=boxes[i], first=boxes[i+1], eave=boxes[i+13];
  // The district plan carries this barrel as twelve adjacent thin
  // slices between a platform and four concentric roof steps.
  if (i<4 || !boxes[i+16] || !near(height(deck),.6) || !square(deck) ||
      !near(width(deck),width(first)*12) || !near(height(first),5) ||
      !near(height(eave),.55) || !concentric(deck,eave)) return false;
  if (!boxes.slice(i+13,i+17).every(r=>near(height(r),.55) && concentric(deck,r))) return false;
  const drum={...deck,c0:first.c0,c1:first.c1};
  const legs=boxes.slice(i-4,i);
  if (legs.length!==4 || !legs.every(b=>near(height(b),4))) return false;
  bracing(out,legs,scale);
  out[i]={...deck,faces:{trace:turned(deck,()=>"<")}};
  for(let j=i+1;j<=i+12;j++) out[j]={...boxes[j],faces:{}};
  out.push({...drum,faces:{trace:barrel(drum,scale)}});
  for(let j=i+13;j<=i+16;j++) {
    const b=boxes[j], ratio=j===i+16 ? .23 : width(boxes[j+1])/width(b);
    out[j]={...b,faces:{trace:turned(b,tin,1,ratio)}};
  }
  return true;
}

// A flat-deck builder can mistake the top of a silo for a roof, leaving
// four floating strips above a round lid. Preserve their raster extents.
function unrail(boxes,out,b) {
  for (let j=0;j<boxes.length;j++) {
    const p=boxes[j];
    if (near(p.c0,b.c1) && near(height(p),1.3) &&
        p.a0>=b.a0-.001 && p.b0>=b.b0-.001 && p.a1<=b.a1+.001 && p.b1<=b.b1+.001 &&
        (near(width(p),width(b)) || near(depth(p),depth(b)))) out[j]={...p,faces:{}};
  }
}

// Framed verticals in a tall open gantry. Dark flanges bound the iron
// angle, with light falling on just the riveted inner strut.
function lattice(b) {
  const side=(w,lit)=>(u,k)=>{
    const v=Math.abs(mod(k/3.7,2)-1), edge=Math.min(u,w-u);
    if (edge<.23 || k<.52 || mod(k,3.7)<.22) return lit ? "L" : "<";
    if (Math.abs(v*w-u)<.17 || Math.abs((1-v)*w-u)<.17) return lit ? "M" : "_";
    return null;
  };
  return {top:()=>":",side:side(width(b),true),end:side(depth(b),false)};
}

// The refuse works' two or three brick flues share a thirteen-piece plan.
// Link each segment to the next one's radius under a steel or stone belt.
function utilityStack(boxes,out,i,scale) {
  const base=boxes[i], lip=boxes[i+12];
  if (!near(width(base),10) || !near(height(base),16) || !lip ||
      !near(height(lip),.2) || !concentric(base,lip)) return false;
  for (let j=0;j<13;j++) {
    const b=boxes[i+j], shaft=j===0 || (j<10 && j%2===0);
    const end=shaft ? (j===8 ? .9 : width(boxes[i+j+2])/width(b)) : 1;
    const skin=(cap,l,theta,c,k)=>{
      if (j===12) return "<";
      if (!shaft) return ink(j===3 || j===5 || j===10 ? steel : "TLM^N",l);
      const row=Math.floor(c/1.12), s=theta*width(b)/2;
      const seam=scale>1 && (mod(c,1.12)<.13 || mod(s+(row&1)*1.22,2.44)<.12);
      const soot=clamp((c-lip.c1+14+Math.sin(theta*4)*3)/10);
      return ink(firebrick,l-soot*.45-(seam ? .14 : 0));
    };
    out[i+j]={...b,faces:{trace:turned(b,skin,1,end)}};
  }
  return true;
}

// Barrel vault. The ridge runs along the longer axis. A rolled seam and
// a fan of windows over each arched gable pick out the curve from afar.
export function vault(b,scale,finish=null) {
  const across=width(b)<depth(b), span=Math.min(width(b),depth(b));
  const length=Math.max(width(b),depth(b)), H=height(b);
  const A=1/(span*span)+1/(H*H);
  return (h,Y,x,y,turns=0)=>{
    const a=(Y+h+b.c0)/2-b.a0, d=(Y-h+b.c0)/2-b.b0;
    const u=across ? a : d, v=across ? d : a;
    const M=2*u/span-1, B=M/span, C=M*M-1, det=B*B-A*C;
    if (det<0) return null;
    const top=(Math.sqrt(det)-B)/A, q=Math.min(top,2*(length-v));
    const t=u+q*.5, s=v+q*.5, n=2*t/span-1;
    if (q<0 || t<0 || t>span || s<0 || n*n+q*q/(H*H)>1.0001) return null;
    if (finish) {
      const alongA = across !== !!(turns&1);
      const l=clamp(.45+.13*q/H+(alongA ? -.34 : .34)*n);
      return hit(Y,b.c0+q,finish(t,s,q,q<top,l),q<top ? (across ? 2 : 3) : 1,l);
    }
    if (q<top) {
      const edge=n*n+q*q/(H*H);
      const key=edge>.78 || q<.4 ? "_" : mod(t,2)<.18 || Math.abs(q-H*.5)<.12 ? ":" : "I";
      return hit(Y,b.c0+q,key,across ? 2 : 3,across ? .6 : .3);
    }
    const alongA = across !== !!(turns&1);
    const l=clamp(.45+.13*q/H+(alongA ? -.34 : .34)*n);
    const seam=mod(s,2.45);
    const oxide=rust(s,t);
    const key=s<.26 || s>length-.26 || seam<.14 ? ":" :
      oxide>1.27 || (seam<.55 && oxide>.5) ? ink("Lr}N",l) :
      scale>1 && seam<.28 ? ";" : ink("jkk;ll",l);
    return hit(Y,b.c0+q,key,1,l);
  };
}

// Sawtooth roofs alternate a rolled, standing-seam slope and a vertical
// light. Preserve lit windows from the underlying skin on the glass side.
function northLight(b,scale) {
  const across=width(b)<depth(b), span=Math.min(width(b),depth(b));
  const length=Math.max(width(b),depth(b)), H=height(b);
  const rise=(H-.45)/span, glass=across ? b.faces.end : b.faces.side;
  return (h,Y,x,y,turns=0)=>{
    const a=(Y+h+b.c0)/2-b.a0, d=(Y-h+b.c0)/2-b.b0;
    const u=across ? a : d, v=across ? d : a;
    // On the opposite side the sawtooth slopes down towards the eye.
    // The vertical glass remains on the tall edge of the original roof.
    const back=across ? turns>=2 : turns===1 || turns===2;
    const ramp=back ? (H-rise*u)/(1+rise*.5) : (.45+rise*u)/(1-rise*.5);
    const q=Math.min(ramp,2*(span-u),2*(length-v));
    const along=u+q*.5, t=back?span-along:along, s=v+q*.5;
    if (q<0 || along<0 || s<0) return null;
    let key, face, light;
    if (q===ramp) {
      const rib=mod(s,3.2), lip=span-t;
      const stain=rust(s+b.a0,t+b.b0);
      const towardA=across !== !!(turns&1);
      face=1; light=towardA ? (back ? .34 : .66) : .46;
      key=lip<.22 ? ";" : t<.18 ? "_" : rib<.16 ? ":" :
        stain>1.3 || (stain>.8 && rib<.55) ? ink("Mr}N",.55+stain*.12) :
        rib<.32 ? "/" : scale>1 && mod(t,.73)<.12 ? ":" : across ? ";" : "%";
    } else if (near(t,span)) {
      face=across ? 3 : 2; light=across ? .34 : .58;
      const pane=glass?.(s,H-q,x,y);
      key=q<.6 || q>H-.3 || mod(s,2.15)<.22 ? "_" :
        pane==="-" ? "-" : Math.abs(q-H*.5)<.12 ? ":" : q>H-.83 ? "k" : "H";
    } else {
      face=across ? 2 : 3; light=across ? .65 : .36;
      key=.45+rise*t-q<.45 ? ":" : mod(t,1.17)<.15 ? "k" : ink(copper,light);
    }
    return hit(Y,b.c0+q,key,face,light);
  };
}

// A glazed monitor bearing an occupied deck needs its level roof.
function deckLoaded(boxes,deck) {
  return boxes.some(b=>b.c0>=deck.c1-.01 && b.c1>deck.c1+1.35 &&
    b.a1>deck.a0 && b.a0<deck.a1 && b.b1>deck.b0 && b.b0<deck.b1);
}

// District tanks can appear on any type of roof. Limit the rest of
// the equipment to the industrial and utility plans it belongs to.
export function foundryDetail(recipe,scale=2) {
  if (!recipe.boxes) return recipe;
  const boxes=recipe.boxes.slice(), source=recipe.boxes;
  const assign=(i,trace,axial=false)=>{boxes[i]={...source[i],faces:{trace,axial}};};
  const skip=i=>{boxes[i]={...source[i],faces:{}};};
  const name=recipe.name;
  const industrial=/^I[1-3]/.test(name), dump=name.startsWith("civic-sanitation-9");
  let changed=false;
  for (let i=0;i<source.length;i++) {
    const b=source[i], w=width(b), d=depth(b), H=height(b);
    if (boxes[i]!==b) continue;
    const next=source[i+1];
    if (dump) {
      if (utilityStack(source,boxes,i,scale)) changed=true;
      if (near(H,3) && near(d,3) && w>14) {
        assign(i,northLight(b,scale),true);
        if (next && near(next.c0,b.c1) && near(height(next),.8)) skip(i+1);
        changed=true;
      }
      continue;
    }
    if (roofTank(source,boxes,i,scale)) { changed=true; continue; }
    if (!industrial) continue;
    if ((name.startsWith("I3-works-3") && near(H,19)) ||
        (name.includes("foundry") && square(b) && near(H,14))) {
      boxes[i]={...b,faces:lattice(b)};
    } else if (b.faces.glazing && near(H,3.5) && Math.min(w,d)<4.1 && Math.max(w,d)>7) {
      assign(i,northLight(b,scale),true);
    } else if (b.faces.glazing && b.c0>=10 && H>=2.3 && H<=5 && Math.min(w,d)>4 &&
               next && concentric(b,next) && near(b.c1,next.c0) && height(next)<1.6 && width(next)>w &&
               !deckLoaded(source,next)) {
      assign(i,vault(b,scale),true);
      skip(i+1);
      unrail(source,boxes,next);
    } else if (square(b) && w>1.5 && w<=4 && H>5 && b.c1>=14 &&
               !b.faces.glazing) {
      const cap=next && concentric(b,next) && near(next.c0,b.c1) && height(next)<=1.5;
      assign(i,flue(b,scale,cap));
      if (cap) assign(i+1,turned(next,throat));
    } else if (name.includes("the-dairy") && square(b) && near(w,7) && H>=22) {
      assign(i,vessel(b,scale,cream));
      unrail(source,boxes,next);
      assign(i+1,dome(next,steel));
      assign(i+2,dome(source[i+2],steel));
      assign(i+3,turned(source[i+3],throat));
    } else if (name.startsWith("I3-works-4") && near(H,25)) {
      assign(i,vessel(b,scale,steel));
      assign(i+1,dome(next,copper));
    } else if (square(b) && w>=3 && w<=8 && H>=3.4 && H<=7 && b.c0>=3 && !b.faces.glazing) {
      const legs=source.slice(i-4,i), tank=legs.length===4 && legs.every(leg=>
        square(leg) && width(leg)<=1.01 && near(leg.c1,b.c0));
      if (tank) {
        const base=b.c0-Math.max(0,height(legs[0])-4)*.4;
        bracing(boxes,legs,scale,base);
        unrail(source,boxes,b);
        const z=b.c1-Math.min(H*.28,1.15);
        const body=barrel({...b,c0:base,c1:z},scale);
        const hasCap=next && concentric(b,next) && near(next.c0,b.c1) && height(next)<=1.5;
        const top=turned({...b,c0:z},tin,1,hasCap ? width(next)/w : .1);
        boxes[i]={...b,c0:base,faces:{trace:(h,Y,x,y,t)=>top(h,Y,x,y,t) || body(h,Y,x,y,t)}};
        if (hasCap) assign(i+1,turned(next,tin,1,.12));
      } else {
        assign(i,vessel(b,scale,name.includes("honey") ? brass : copper));
        if (next && concentric(b,next) && height(next)<=1.5) assign(i+1,dome(next,steel));
      }
    }
  }
  return industrial || changed ? {...recipe,boxes} : recipe;
}
