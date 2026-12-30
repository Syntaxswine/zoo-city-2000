// Two very different callers on the same street. The coachbuilder's axes
// are +u forward, +v driver's right, z in vertical projection pixels.
import { coachwork } from "./motorcars.js";
import { blank, defineSprite, toRows } from "./format.js";

const fleet = new Map();
const signs = new Map();
const sides = [-1,1];

function fittings(mesh,scale,brass) {
  const {panel,disc,oval,shell}=mesh;
  const trim=brass ? "]" : "*", bright=brass ? "V" : "(";
  function block(u,a,v,b,z,h,top,side,end=side) {
    panel(top,[u,v,h],[a,v,h],[a,b,h],[u,b,h]);
    for (const y of [v,b]) panel(side,[u,y,z],[a,y,z],[a,y,h],[u,y,h]);
    for (const x of [u,a]) panel(end,[x,v,z],[x,b,z],[x,b,h],[x,v,h]);
  }
  function stripe(ink,v,u,a,z,h) {
    panel(ink,[u,v,z],[a,v,z],[a,v,h],[u,v,h]);
  }
  function wheel(u,sign,r,offset) {
    const z=2.4*r, out=offset*sign;
    const circle=(rad,i,delta)=>{
      const [x,y]=oval(rad,i);
      return [x+u,out+sign*delta,y+z];
    };
    for(let i=0;i<20;i++) {
      const arc=(ink,r0,d0,r1,d1)=>panel(ink,circle(r0,i,d0),circle(r1,i,d1),
        circle(r1,i+1,d1),circle(r0,i+1,d0));
      arc("<",r,-.61,r,0);
      if (i>=10 || brass) continue;
      // Swept wings arch around the whitewall. The running board meets
      // both at the lower lip of the wheel arch.
      arc(i<2 || i>=8 ? "j":"k",r+.38,-.94,r+.38,.14);
      arc("j",r+.39,.14,r+.12,.14);
      arc("(",r+.38,.145,r+.31,.145);
    }
    disc("<",u,out,z,r);
    for(const [radius,ink] of [[.78,brass?"[":"S"],[.66,brass?"M":"1"],[.39,trim],[.21,bright]])
      disc(ink,u,out,z,r*radius);
    if(brass && scale>1) {
      for(let i=0;i<16;i+=2) panel("]",circle(.3,i,.03),circle(.69,i,.03),
        circle(.69,i+.43,.03),circle(.3,i+.62,.03));
    }
    if(scale===4) disc("<",u,out,z,.094);
  }
  function lamp(x,h,flash) {
    // Faceted glass dome on a polished mounting ring. Light changes
    // inside the glass so the outline never jumps between frames.
    const ring=(r,d,k)=>[x-r,x+r,r,h+d,r*.56,k];
    const lens=flash ? (brass ? "-99":"880") : brass ? "[}]" : "~)~";
    shell(flash ? "-" : brass ? "]":"0",ring(.66,-.04),
      ring(.66,.43,brass ? "[V]" : "&(*"),ring(.57,.68,"<"),
      ring(.54,1.06,lens),ring(.54,1.98,flash ? "9-9" : brass ? "][]" : "0~0"),
      ring(.35,2.41,flash ? "99-":brass ? "V]V":"0`0"));
  }
  function screen(u,z,h,w,lean) {
    for (const sign of sides) {
      const p=(y,b)=>[u-lean*b,sign*y*w*(1-.07*b),z+(h-z)*b];
      panel("_",p(0,0),p(1,0),p(1,1),p(0,1));
      panel("=",p(.053,.09),p(.93,.09),p(.93,.89),p(.053,.89));
      panel("H",p(.053,.73),p(.93,.73),p(.93,.89),p(.053,.89));
      if(scale>1) panel("(",p(.12,.1),p(.31,.1),p(.69,.73),p(.53,.73));
    }
  }
  function radiator(x,w,z,h,flash) {
    const face=(key,r,a,b)=>panel(key,[x,-r,a],[x,r,a],[x,r,b],[x,-r,b]);
    face(trim,w,z,h);
    face("<",w-.12,z+.26,h-.26);
    const n=scale===1 ? 2 : 5;
    for (const sign of sides) {
      for (let i=1;i<n;i++) {
        const y=sign*w*i/n;
        panel(brass ? "[" : "&",[x,y,z+.27],[x,y+.084,z+.27],[x,y+.084,h-.27],[x,y,h-.27]);
      }
      const y=sign*(w+.48), mid=h-.97;
      block(x-.73,x-.12,y-.22,y+.22,mid-.65,mid+.23,trim,"1");
      disc("<",x-.09,y,mid,.52,true);
      disc(bright,x-.06,y,mid,.44,true);
      disc("v",x-.05,y,mid,.31,true);
      disc(flash ? "9":"-",x-.04,y,mid,.23,true);
    }
    face(bright,.07,z,h);
    block(x-.19,x+.075,-.068,.068,h-.15,h+.53,bright,trim);
    block(x-.34,x+.21,-w-.86,w+.86,z-.74,z-.16,bright,"&",trim);
    block(x+.13,x+.25,-.45,.45,z-.96,z-.21,"1","1");
  }
  return {...mesh,block,stripe,wheel,lamp,screen,radiator};
}

// Enamel first-aid crosses, one on the horizontal roof and two on
// the curved side panels. Each is built on its own model-space plane.
function cross(panel,point) {
  for(const [a,b] of [[1,.34],[.34,1]]) {
    panel("k",point(-a,-b),point(a,-b),point(a,b),point(-a,b));
  }
}

function ambulance(body,scale,flash,loaded) {
  const {panel,disc,shell,stripe,block,wheel,lamp,screen,radiator}=body;
  // A low straight-eight chassis beneath the taller, round-backed saloon.
  shell("1",[-4.79,4.63,1.56,1.58,.31],[-4.81,4.58,1.73,3.51,.35,"<"]);
  shell("Z",[-4.74,1.95,1.74,2.34,.35],[-4.93,2,1.88,6.4,.35,"SVv"],
    [-4.8,1.53,1.82,9.9,.4,"SvZ"],[-4.52,1.26,1.69,10.85,.41,"S(v"],
    [-4.09,.94,1.42,11.43,.53,"(Z("]);
  shell("v",[1.62,4.68,1.16,2.8,.14],[1.79,4.64,1.31,5.67,.27,"SVv"],
    [1.58,4.42,1.14,6.52,.31,"Vv("],[1.51,4.09,.87,6.95,.35,"vZ("]);
  block(1.78,4.53,-.07,.07,6.71,7.01,"(","*");
  // The main roundel is foreshortened behind the beacon head-on. Repeat
  // the insignia in the polished bonnet plate facing approaching traffic.
  cross(panel,(x,y)=>[3.14+.71*x,.72*y,7.04]);
  screen(2.06,6.69,10.05,1.47,.51);
  cross(panel,(x,y)=>[-2.26+1.28*x,1.26*y,11.46]);
  lamp(.23,11.45,flash);
  for(const sign of sides) {
    const v=sign*1.91;
    // Nickel roof rails and the small dispatch lamps. A closed frosted
    // curtain and an amber top lamp identify a returning ambulance.
    block(-4.03,.59,1.34*sign-.045,1.34*sign+.045,11.06,11.59,"(","&");
    block(-4.08,-3.63,.75*sign-.32,.75*sign+.32,11.4,11.68,loaded?"-":"*","&");
    panel("H",[-.39,v,6.46],[1.66,v,6.46],[1.29,v,9.88],[-.39,v,9.88]);
    panel("=",[-.27,v,6.72],[1.49,v,6.72],[1.17,v,9.38],[-.27,v,9.38]);
    panel("/",[-.17,v,6.75],[.06,v,6.75],[.59,v,9.33],[.36,v,9.33]);
    stripe("H",v,-4.37,-.57,6.51,9.84);
    stripe(loaded ? "V":"=",v,-4.23,-.69,6.74,9.48);
    for (let i=0;i<7;i++) {
      const x=-4.12+.5*i;
      if (loaded) stripe(i%2 ? "u":"v",v,x,x+.12,6.81,9.43);
    }
    // The roundel overlaps the glass, framed by the bright ruby swage.
    stripe("~",v,-4.47,1.74,5.31,6.24);
    stripe("(",v,-4.49,1.76,6.24,6.41);
    stripe("v",v,-4.42,1.73,3.03,5.29);
    disc("~",-2.67,v,7.52,1.06);
    disc("v",-2.67,v,7.52,.96);
    cross(panel,(a,b)=>[-2.67+.83*a,v,7.52+1.97*b]);
    stripe("Q",v,-.51,-.45,2.81,9.85);
    stripe("1",v,-.32,.16,4.79,5.1);
    stripe("(",v,-.32,.16,5.04,5.22);
    block(-2.28,2.22,v-.18,v+.18,1.63,2.31,">","&");
    if (scale>1) {
      block(1.02,1.2,sign*2.06-.32,sign*2.06+.32,7.32,7.54,"*","1");
      disc("*",1.13,sign*2.34,7.94,.34,true);
      for(let i=0;i<6;i++) stripe("Q",1.32*sign,2.23+i*.21,2.31+i*.21,4.59,5.67);
      // Louvred oxygen locker and the little winged insignia on the door.
      stripe("S",v,-1.89,-.76,3.2,4.94);
      for (let i=0;i<3;i++) stripe("Q",v,-1.76,-.89,3.43+i*.45,3.62+i*.45);
      for(const d of sides) for(let i=0;i<2;i++) {
        const z=4.42-.43*i;
        panel("k",[.51,v,z-.24],[.51+d*(.74-i*.17),v,z+.07],
          [.51+d*(.74-i*.17),v,z+.38],[.51,v,z+.09]);
      }
      disc("j",.51,v,4.19,.28);
      disc("]",.51,v,4.19,.18);
      // Paired sirens bracket the central roof lamp. Short trumpet barrels
      // end in a flared nickel mouth.
      const y=.86*sign;
      block(-.55,.65,y-.15,y+.15,11.41,11.93,"*","&");
      disc("(",.67,y,11.78,.27,true);
      disc("1",.69,y,11.78,.19,true);
    }
    // Hinged rear doors with frosted windows and tail lamps.
    const gate=(ink,a,b,z,h)=>panel(ink,[-4.95,sign*a,z],[-4.95,sign*b,z],
      [-4.95,sign*b,h],[-4.95,sign*a,h]);
    gate("Q",.02,1.44,2.82,9.91);
    gate("S",.08,1.39,3.04,9.75);
    gate("~",.08,1.39,5.31,6.25);
    gate("H",.19,1.28,6.68,9.33);
    gate(loaded ? "V":"=",.27,1.2,6.79,8.92);
    gate("1",.19,.54,4.67,5.01);
    gate("*",1.27,1.55,3.52,3.96);
    gate("*",1.27,1.55,8.06,8.5);
    disc("0",-4.97,sign*1.47,3.73,.21,true);
    for(const x of [-3.28,3.14]) wheel(x,sign,.94,2.02);
  }
  block(-5.12,-4.56,-1.97,1.97,1.71,2.4,"(","&","*");
  radiator(4.74,.99,2.57,6.53,flash);
}

// The hanging balances on the meat market's gate, reduced to a gilded
// monogram for the two wooden boards. Even the pans are visible at 4x.
function guild({panel,stripe},v) {
  const u=-1.57;
  stripe("]",v,u-.09,u+.09,4.03,6.83);
  stripe("]",v,u-1.08,u+1.08,6.21,6.54);
  stripe("V",v,u-.39,u+.39,3.88,4.17);
  for (const sign of sides) {
    const x=u+.74*sign;
    for (const d of sides) panel("V",[x,v,6.26],[x+.08,v,6.26],
      [x+.39*d+.07,v,4.84],[x+.39*d-.04,v,4.84]);
    panel("]",[x-.45,v,4.94],[x+.45,v,4.94],[x+.22,v,4.48],[x-.22,v,4.48]);
  }
}

function cart(body,scale,flash,loaded) {
  const {panel,block,disc,stripe,shell,screen,wheel,lamp,radiator}=body;
  // A narrow electric market dray. Brass-hooped wheels, a short nose,
  // open oak bed and oxblood canopy provide a different outline at speed.
  shell("1",[-3.44,3.2,1.31,1.36,.17],[-3.44,3.26,1.33,3.4,.24,"<"]);
  shell("~",[.08,3.34,1.42,2.08,.25],[.1,3.28,1.48,4.37,.23,",))"],
    [.15,3.11,1.37,5.19,.23,")~~"]);
  shell(")",[.09,2.39,1.53,4.6,.13],[.08,2.11,1.49,8.88,.2,",))"]);
  screen(2.43,5.26,8.9,1.28,.28);
  shell("~",[-.18,2.39,1.66,8.8,.12],[-.16,2.39,1.69,9.22,.14,"[]V"],
    [.01,2.14,1.45,9.76,.29,")~~"]);
  lamp(1.12,9.77,flash);
  // The empty bed has planking and a folded cloth. On collection the
  // awning comes down, strapped over the full bed with two leather bands.
  block(-3.42,.19,-1.57,1.57,2.42,3.3,"t","s","M");
  for(let j=-2;j<=2;j++) block(-3.23,.09,.48*j-.02,.48*j+.03,3.27,3.34,"M","M");
  // Sliding window in the cab back, visible from inside the cargo bed.
  block(.04,.08,-1.05,1.05,6.64,8.56,"[","[","<");
  block(.02,.06,-.96,.96,6.78,8.32,"H","H","H");
  block(0,.05,-.05,.05,6.68,8.52,"]","[","[");
  if (loaded) {
    shell(";",[-3.38,.16,1.5,6.56,.12],[-3.27,.1,1.38,7.51,.22,":;;"],
      [-3.07,.01,1.13,7.85,.23,";/;"]);
    for(const x of [-2.61,-.49])
      block(x,x+.14,-1.52,1.52,6.09,7.9,"t","M");
  } else {
    for (const z of [4,4.65,5.3])block(-.83,.12,-1.21,1.21,z-.69,z,"R","Q");
    block(-1.34,-.72,-1.27,1.27,4.11,5.61,"~",")");
    for (const v of [-.72,.72])block(-1.36,-.74,v-.07,v+.07,4.09,5.65,"V","L");
  }
  for (const side of sides) {
    const v=side*1.58;
    block(-3.48,.14,v-.09,v+.09,2.91,6.87,"u","s","r");
    for(let i=0;i<3;i++) {
      const a=3.01+1.18*i;
      stripe("M",v+side*.1,-3.41,.08,a,a+.21);
      stripe("r",v-side*.1,-3.41,.08,a,a+.18);
    }
    for(const x of [-3.48,-.07]) block(x,x+.23,v-.13,v+.13,2.93,7.09,"]","L","[");
    block(-3.46,.08,v-.13,v+.13,6.87,7.21,"V","[");
    const y=side*1.72;
    for(const x of [-3.28,-1.59,-.07])stripe("M",v-side*.11,x-.09,x+.09,3.22,6.74);
    stripe("]",y,-2.94,-.25,3.45,6.88);
    stripe(",",y,-2.86,-.33,3.56,6.72);
    guild(body,y);
    // Beaded coach windows, a brass handle and scalloped valance.
    const d=side*1.55;
    panel("<",[.36,d,5.34],[2.09,d,5.34],[1.93,d,8.57],[.36,d,8.57]);
    panel("H",[.48,d,5.46],[1.98,d,5.46],[1.81,d,8.32],[.48,d,8.32]);
    stripe("=",d,.61,1.72,5.47,7.89);
    stripe("Z",d,.41,.87,4.82,5.07);
    stripe("]",d,.18,2.21,4.3,4.61);
    for(let i=0;i<5;i++) {
      const a=-.12+i*.47;
      panel(i%2 ? "V": "~",[a,y,9.07],[a+.47,y,9.07],[a+.47,y,8.55],
        [a+.235,y,8.29],[a,y,8.55]);
    }
    for (const x of [-2.58,2.29]) wheel(x,side,.81,1.86);
    disc("0",-3.59,side*1.31,3.74,.17,true);
  }
  block(-3.57,-3.19,-1.5,1.5,2.87,6.83,"]","s",")");
  for(const z of [3.1,4.42,5.63,6.74])block(-3.63,-3.55,-1.45,1.45,z,z+.21,"t","M","[");
  for(const v of [-.87,.87]) block(-3.7,-3.53,v-.11,v+.11,3,6.92,"V","[","L");
  radiator(3.42,.81,2.13,5.16,flash);
}

/** Same canvas, vehicle heading and centre of rotation as motorcar("saloon"). */
export function aidVehicle(kind,heading,scale=1,flash=false,loaded=false) {
  if (kind!=="ambulance" && kind!=="cart") throw new RangeError("Unknown aid vehicle");
  const id=kind+"-"+Number(!!flash)+"-"+Number(!!loaded);
  const key=id+"-"+heading+"-"+scale;
  if (!fleet.has(key)) {
    const mesh=coachwork(heading,scale,17,20,10);
    const body=fittings(mesh,scale,kind==="cart");
    (kind==="cart" ? cart : ambulance)(body,scale,flash,loaded);
    fleet.set(key,mesh.finish(id));
  }
  return fleet.get(key);
}

const {abs,hypot,min,max}=Math;

// A first-aid dressing wraps around the head, with the blanket pulled
// up under the eyes. No fur colour, ears or muzzle to change the species.
function resident(x,y,s) {
  let k=".";
  // A weight-bearing shadow and the two upturned boots.
  if (hypot((x-.2)/8.34,(y-.03)/1.32)<1) k="<";
  for (const i of [0,1]) {
    const dx=x-6.32+.97*i,dy=y-2.38+1.46*i;
    const d=hypot((dx-.28*dy)/1.48,dy/1.89);
    if (d<1) k=d>.76 || dy<-.44 ? "+" : dx<-.1 && dy>.37 ? "R":"P";
  }
  // The seated figure leans against the fold at the back. The lap and
  // the shoulders are one wrap of striped wool, with a thick turned hem.
  const waist=hypot((x+1.29-.15*(y-5))/4.94,(y-4.88)/4.53);
  const knees=hypot((x-1.48)/4.09,(y-3.21-.22*x)/2.67);
  const lap=hypot((x-.03)/5.07,(y-2.12)/2.59);
  const d=min(waist,knees,lap);
  if (d<=1) {
    const fold=y-.43*x-1.76*Math.sin(.43*x);
    k=d>.91 ? "_" : fold<.7 ? "j": x<-4 || fold>6 ? "k":"l";
    if (d<.84 && abs(fold-2.42)<.41) k="|";
    if (d<.86 && abs(fold-1.36)<.32) k="V";
    if (d<.78 && abs(fold-4.24)<.34) k="j";
    if (s>1 && d<.74 && abs(fold-1.94)<.12) k="j";
  }
  // Layered lengths of white gauze and a slim gap for the closed eyes.
  const u=x+1.91+.11*(y-10.71), v=y-10.79;
  const head=hypot(u/4.36,v/4.03);
  if (head<1) {
    const band=v+.29*u;
    k=head>.895 ? "_" : head>.773 && u>.23 ? "R" : v>1.74 ? "Z":"S";
    if (head<.9) {
      if (band>1.18 && band<1.61) k="*";
      if (band>1.61 && band<2.39) k="Z";
      if (abs(v+.56-.21*u)<1.09 && u>-2.17 && u<3.48) {
        k="u";
        const lids=abs(abs(u-.58)-1.38);
        if (lids<.91 && abs(v+.61-.21*u-.46*lids*lids)<.24+.28/s) k="<";
      }
      if (v<-.99+.17*u) k=v< -2.95 ? "R" : "Z";
      if (u<-2.27 && abs(v)<1.18) k="Z";
    }
  }
  return k;
}

/** Ground-centred call marker. The steadily illuminated enamel badge
 * has a flashing rim so it remains legible between pulses at night. */
export function aidMarker(scale=1,flash=false) {
  const id=scale+"-"+Number(!!flash);
  if (!signs.has(id)) {
    const ox=11*scale,oy=27*scale,grid=blank(2*ox+1,30*scale+1);
    for(let i=0;i<grid.length;i++) for(let j=0;j<=2*ox;j++) {
      const x=(j-ox)/scale, y=(oy-i)/scale;
      let k=resident(x,y,scale);
      const u=abs(x),v=abs(y-21),d=max(u,v,(u+v)*.728);
      if (y>15.02 && y<18.01 && u<y-14.94) k="_";
      if (d<=4.63) {
        k=d>4.14 ? "_" : d>3.41 ? (flash?"9":"V") : "j";
        if (min(u,v)<.92 && max(u,v)<2.83) k=flash?"-":"5";
      }
      if (flash && u>=6 && u<8.69 && abs(y-21)<.39+.18/scale) k="-";
      if (flash && u>=5 && u<7 && abs(v-.62*u)<.39+.18/scale) k="9";
      grid[i][j]=k;
    }
    signs.set(id,defineSprite({name:"aid-marker-"+id,rows:toRows(grid),
      anchor:[ox,oy],tags:["effect"]}));
  }
  return signs.get(id);
}
