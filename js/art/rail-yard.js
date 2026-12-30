// Municipal locomotive works. A 7×9 yard with a through track,
// clerestory lights, coal bins, a water tank and the signalman's cabin.
// The same solids supply the plan, four elevations and night shadows.
import { box, flatSkin, litSkin, RECIPES } from "./solid.js";
import { KIT, renderRecipe } from "./buildings.js";
import { defineSprite } from "./format.js";
import { buildingView } from "./building-view.js";
import { freightYard } from "./freight-yard.js";
import { passengerStation } from "./passenger-station.js";
import { yardBed } from "./track-bed.js";
import { hash } from "./terrain.js";

const { BRICK, brickGrain, walled } = KIT;
const iron=flatSkin(";",":","_"), dark=flatSkin(">","<","+");
const brass=flatSkin("]","[","}"), cream=flatSkin("v","V","U");
const red=flatSkin("~",")",","), beam=flatSkin("O","N","L");
const copper=flatSkin("l","k","j"), glass={...flatSkin("/","=","H"),glazing:true};
const stone=flatSkin("*","&","^"), light=flatSkin("v","-","]");
const brick=litSkin(BRICK,{grain:brickGrain,height:20});
const gravel={...dark,top:(x,y,px,py)=> {
  const tracks=yardBed(x,y,px,py);
  if (tracks) return tracks;
  const grain=hash(Math.floor(x*2),Math.floor(y*2),72);
  const dusty=hash(Math.floor(x/3),Math.floor(y/3),39);
  const edge=Math.min(x,y,112-x,144-y);
  if (edge<3.5 && Math.abs(x-56)>7) return grain>.9 ? "h" : grain>.52 ? "g" : "f";
  // Cinders on the apron, concrete panels outside the machine shops.
  if (x<24 || x>88) return x%7<.24 || y%10<.23 ? "P" : grain<.1 ? "M" : dusty>.4 ? "Q" : "N";
  if ((y>34 && y<68) || (y>34 && y<108 && Math.abs(x-56)>26)) return grain>.88 ? "2" : "1";
  return grain<.07 ? "M" : grain>.89 ? "?" : dusty>.7 ? "2" : ">";
}};

export function railYardBoxes(kind="railYard") {
  // Use the middle five tiles as the workshop's local coordinate frame.
  // An extra tile on each side holds the supply buildings and stores.
  const boxes=[box(0,112,0,144,0,.55,gravel)];
  const put=(x,y,w,d,z,h,material)=>boxes.push(box(16+x,16+x+w,32+y,32+y+d,z,z+h,material));
  const slab=(x,y,w,d,z,skin)=>put(x,y,w,d,z,.4,skin);
  function hoop(x,y,r,z,h,skin) {
    // Chords of a cylinder. One continuous course for every iron hoop.
    for(let j=-4;j<=4;j++) {
      const half=Math.sqrt(1-(j/4.6)**2)*r;
      put(x-half,y+(j-.5)*r/4.5,half*2,2*r/9,z,h,skin);
    }
  }
  function vault(x,y,r,d,z,h,skin) {
    for(let i=-6;i<=6;i++) {
      const width=2*r/13;
      put(x+(i-.5)*width,y,width,d,z,1+h*Math.sqrt(1-(i/6.5)**2),skin);
    }
  }
  // Matching gates and switch lamps at the ends of the through track.
  for (const offset of [-137,0]) {
    for (const x of [-13,49]) {
      put(x,108+offset,44,1.1,.55,1.8,brick);
      slab(x,107.8+offset,44,1.5,2.35,stone);
      put(x,108.2+offset,44,.35,4.8,.5,iron);
      for(let i=0;i<44;i+=3) put(x+i,108.2+offset,.35,.4,2.75,2.1,dark);
    }
    for (const x of [30,48]) {
      put(x,107+offset,2,3,.55,6.25,brick);
      slab(x-.3,106.7+offset,2.6,3.6,6.8,cream);
      put(x+.4,108+offset,1.25,1.25,7.2,2,light);
      slab(x+.2,107.8+offset,1.65,1.65,9.2,iron);
    }
  }
  if (kind === "passengerStation" || kind === "freightYard") {
    // A street entrance on each long elevation, clear of the switches.
    for (const x of [-13,92]) for (const y of [-29,87]) {
      put(x,y,1,21,.55,2.4,brick);
      slab(x-.2,y,1.4,21,2.95,stone);
      for (const d of [0,10,20]) put(x-.45,y+d,1.9,1.9,.55,4,stone);
    }
    if (kind === "passengerStation") passengerStation(boxes);
    else freightYard(boxes);
    return boxes;
  }
  for (const x of [-13,92]) {
    put(x,-29,1,137,.55,2.4,brick);
    slab(x-.2,-29,1.4,137,2.95,stone);
    for(let b=-28;b<=106;b+=10) put(x-.45,b,1.9,1.9,.55,4,stone);
  }
  // Rear service court with stacks of ties, an oil tank and coal staithes.
  for(const x of [-6,7,68,81]) {
    put(x,-24,9,21,.6,3.6,beam);
    for(let j=0;j<5;j++) put(x+.6,-23.5+j*4.1,7.8,3.8,4.2,1+(j%3),j%2?dark:iron);
  }
  for(const x of [20,60]) {
    hoop(x,-17,5,.55,8,iron);
    hoop(x,-17,5.2,8.5,.55,brass);
    hoop(x,-17,4.5,9,1,stone);
    hoop(x,-17,1.2,10,1,iron);
  }
  // Low workshops, clerestory windows and vented boiler stack.
  for(const x of [-9,72]) {
    put(x,5,17,24,.6,11,walled(brick,11,{storey:11,period:5,winW:3,sill:3,winH:5}));
    put(x-.45,4.55,17.9,24.9,11.6,1.3,cream);
    slab(x,5,17,24,12.9,dark);
    vault(x+8.5,7,6,19,13.3,2.2,iron);
    for(const b of [10,16,22]) slab(x+5,b,7,2,16.25,glass);
    put(x+4,29,9,.6,.6,7,beam);
    put(x+3,29,11,2.6,7.6,.7,copper);
  }
  hoop(-5,10,2.2,14,21,brick);
  for(const z of [21,29,35]) hoop(-5,10,2.5,z,1.1,stone);
  hoop(-5,10,1.9,36.1,.45,dark);
  // Racks of spare ties, iron rails and drums along the service walk.
  for(const y of [37,56,75]) {
    put(-9,y,8,15,.55,1,beam);
    for(let k=0;k<7;k++) put(-9,y+k*2,8,1.8,1.55,2+((y+k)%3),k%2?beam:brick);
    for(const x of [-8,-3]) put(x,y,.4,15,5.55,.35,dark);
  }
  for (const x of [77,82,87]) for(const y of [59,65]) {
    hoop(x,y,2,.55,4.2,red);
    for(const z of [1.4,3.8,4.75]) hoop(x,y,2.12,z,.32,iron);
  }
  for(const y of [87,97]) {
    for(const x of [1,17]) put(x,y,1.5,6,.55,1.1,beam);
    for(let j=0;j<4;j++) put(-3,y+j*1.5,26,.7,1.65,.8,iron);
  }
  // Yellow safety lines flank the inspection pit.
  for(const x of [21,40,59]) for(const a of [-4.45,4.1]) slab(x+a,34,.35,29,.56,brass);

  // Tall brick shed, limestone pier caps and glazed arched train doors.
  for (const x of [11,49.5]) {
    put(x,3,19.5,29,1,18,walled(brick,18,{storey:18,period:7,winW:4,sill:6,winH:8}));
    put(x-.3,2.7,20.1,29.6,.6,2,stone);
    put(x-.4,2.6,20.3,29.8,17.1,1.8,cream);
    // Far doors open onto the second set of points.
    put(x+3,2.35,13.5,.65,1,10.8,{...copper,side:(u,v)=>u%6.7<.45?"j":v%2<.3?"l":"k"});
    vault(x+9.75,2,7,.4,11.5,4.6,glass);
  }
  // An enclosed footbridge high enough to pass a smoking locomotive.
  put(29,14,22,5.4,19.8,1,iron);
  put(29,14.3,22,4.8,20.8,4.4,glass);
  for(let j=0;j<11;j++) put(29+j*2,14,.34,5.4,20.8,4.4,cream);
  put(29,13.6,22,6.2,25.2,.85,copper);
  for(const x of [11,30.5,49.5,69]) {
    put(x-1,2.5,2,30.5,1,18.5,brick);
    put(x-1.3,2.25,2.6,31,17.7,1.7,cream);
    put(x-.46,33,.92,.45,11,2.3,light);
  }
  for(const x of [21,59]) {
    vault(x,31.8,8,1.2,11.5,5.6,cream);
    vault(x,32.9,7,.4,11.5,4.6,glass);
    for(let j=-2;j<=2;j++) put(x+j*2.5-.18,33.3,.36,.26,11.7,5-.5*j*j,iron);
    put(x-7,32,14,1.4,.9,11.25,dark);
    put(x-7.5,33,15,.7,11.8,.6,iron);
    for(const a of [-7.8,6.7]) put(x+a,32.4,1.1,1.1,1,11,cream);
    // Curving tin roof, narrow ridge lantern and capped smoke jacks.
    vault(x,2,9.45,30.8,18.9,4.7,iron);
    put(x-2.5,4,5,26,24,2.25,glass);
    put(x-2.9,3.6,5.8,26.8,26.25,.75,copper);
    for(const b of [5,10,15,20,25,29]) put(x-2.7,b,5.4,.44,24,2.4,iron);
    for(const b of [9,23]){
      put(x-1.25,b-1.25,2.5,2.5,27,3.6,dark);
      put(x-1.6,b-1.6,3.2,3.2,30.5,.65,stone);
    }
  }

  // Coal bunkers, a handful of stacked sleepers and an inspection pit.
  for(const b of [39,50,61]) {
    put(2,b,10,9,.7,3,beam);
    put(2.8,b+.7,8.4,7.6,3.65,1.2,{...dark,top:(u,v)=>Math.sin(5*u+3*v)>0?"<":"1"});
    for (const a of [2,6.5,11]) put(a,b-.3,.8,9.6,.6,4.5,iron);
  }
  for(let j=0;j<4;j++) put(26.5,56+j*1.3,6.8,1,.6,3,beam);
  slab(38.75,42,2.5,21,.56,dark);
  for(const x of [38.55,41.1]) slab(x,42,.35,21,1,iron);
  for(let y=43;y<63;y+=4) slab(38.9,y,2.2,.55,1,beam);

  // Waiting rolling stock, modelled in the same scale as the line.
  function chassis(x,y,body) {
    put(x-3.2,y,6.4,13,3.3,1.3,body);
    for(const j of [1,4.5,9.3]) put(x-3.4,y+j,6.8,2.4,1.1,2.7,dark);
    put(x-3.3,y+12.8,6.6,.55,2.5,1.4,red);
  }
  chassis(21,39,dark);
  vault(21,43,2.8,9,4.4,4.4,dark);
  for(const y of [44,49]) vault(21,y,2.95,.55,4.4,4.6,brass);
  put(17.85,39,6.3,5,4.5,6.6,copper);
  put(17.7,40,6.6,2.9,7.25,2.8,glass);
  vault(21,38.5,3.6,6,11,1,iron);
  put(20,49.5,2,2,9,5,dark);
  put(19.65,49.2,2.7,2.6,13.7,1,brass);
  put(20.3,52,1.4,.45,7,1.6,light);
  for(const y of [37,51]) {
    chassis(59,y,red);
    put(56,y+.3,6,12.4,4.3,6,red);
    put(55.92,y+.28,6.16,12.5,7,3,{...glass,end:(u,v)=>u%2<.36?"U":"H"});
    put(55.85,y+.2,6.3,12.6,6.35,.6,cream);
    vault(59,y,3.35,13,10.2,1.6,iron);
  }

  // Hooped cedar tank on a four-post trestle and the swinging water arm.
  for(const x of [68,76]) for(const y of [37,45]) put(x-.6,y-.6,1.2,1.2,.6,17,beam);
  for(const z of [4,11,17]) put(67,36,10,10,z,1,iron);
  hoop(72,41,6,18,12,{...beam,side:u=>u%1.5<.25?"M":"N"});
  for(const z of [19,23,28]) hoop(72,41,6.2,z,.65,dark);
  for(let k=0;k<4;k++) hoop(72,41,6.6-1.5*k,30+k,1,copper);
  put(69.3,46,1,1,1,15,iron);
  put(62,46,8.4,.9,15,1.2,iron);
  put(62,46,1,1,12.9,2.4,brass);

  // A glazed signal cabin overlooks the points, with enamel trim,
  // semaphore, brass finial and a wraparound gallery.
  put(65,80,11,12,.6,10,brick);
  put(63.5,79,14,14,10.6,1,cream);
  put(65,80,11,12,11.6,7,glass);
  for(const x of [65,68.5,72,75.5]) put(x,79.7,.5,12.6,11.6,7,beam);
  for(const y of [80,83,86,89,91.5]) put(64.7,y,11.6,.5,11.6,7,beam);
  for(let j=0;j<4;j++) put(63+j,78.5+j,15-2*j,15-2*j,18.6+j,1,copper);
  put(70,85,1,1,22.6,3,brass);
  for(let j=0;j<10;j++) put(77.7,80+j*1.35,3,1.4,.55,11-j,beam);
  // Switch stands at the two throats.
  for (const [x,y] of [[29,86],[49,98],[29,-6],[49,-18]]) {
    put(x,y,3,3,.55,1,iron);
    put(x+1.25,y+1.25,.55,.55,1.55,3,dark);
    put(x+.5,y+1,2,.8,4.55,1.45,red);
    put(x+1,y+1.8,1,.4,4.75,1,light);
  }
  for (const x of [15,65]) {
    put(x,71,.8,.8,.6,15,cream);
    put(x-.5,70.7,1.8,1.4,10.8,5.8,iron);
    put(x+.8,71,4,.55,13,1,red);
    put(x+4,71,.5,.6,13,1,cream);
    put(x,72.1,.8,.35,14,1,light);
  }
  return boxes;
}

// The centre track cuts the site in two. For a passing train draw the
// nearer wing and the bridge, vault or gantry above the carriages.
// These are the original solids with their own depth buffer and lighting.
const fronts=new WeakMap();
export function yardFront(sprite,turns,drive=false) {
  const right=(turns&3)<2;
  let views=fronts.get(sprite);
  if (!views) fronts.set(sprite,views=[]);
  const side=(right ? 1 : 0)+(drive ? 2 : 0);
  if (!views[side]) {
    const plan=RECIPES.get(sprite);
    if (!plan?.boxes) return null;
    // Retain the source material seed so the light and grain stay still
    // as the first car enters and the last car leaves.
    const original=sprite.tags.includes("railYard");
    const boxes=plan.boxes.filter(p=>{
      if (drive) {
        // The truck sits between the kerb and the west gantry. Only
        // redraw the structures ahead of it, never the drive surface.
        if (p.c0>=16) return true;
        if (right) return p.a0>=27.5 && p.a1<=52 && p.c0>1;
        return p.a1<6 && p.c1>1 && (p.b1<=32 || p.b0>=112);
      }
      const overhead=original ? p.c0>=19.8 && p.b0>=45 && p.b1<=53 : p.c0>=18;
      return overhead || (right ? p.a0>56 : p.a1<56);
    });
    const name=sprite.name+"-wing-"+side, recipe={...plan,boxes};
    const {rows,anchor}=renderRecipe(recipe);
    const wing=defineSprite({name,rows,anchor,footprint:sprite.footprint,tags:sprite.tags});
    RECIPES.set(wing,recipe);
    views[side]=wing;
  }
  return buildingView(views[side],turns);
}
