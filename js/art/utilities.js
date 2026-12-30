// Utility plans are shared across sites, and only baked on first request.
import { box,render,RECIPES } from "./solid.js";
import { defineSprite } from "./format.js";
import { PLANS } from "./buildings.js";
import { buildingView } from "./building-view.js";
import { yard } from "./utility-detail.js";
import { well,pump,wind,rotor } from "./utility-water.js";
import { coal,oil,nuclear,solar,outlets } from "./utility-power.js";

const plans=new Map(Object.entries({
  well:[1,well,true], pump:[3,pump], wind:[2,wind,true],
  coal:[5,coal], oil:[4,oil], nuclear:[7,nuclear], solar:[4,solar,true]
}));
const sites=new Map(),fans=[];
let tower;

function bake(name,kind,boxes,side){
  const hub=side*8,footprint=[side,side];
  // The rotor alone still anchors to the same point on the ground.
  const extent=[box(hub,hub,hub,hub,0,0,{})];
  const {rows,anchor}=render([...boxes,...extent],{hub});
  const sprite=defineSprite({name,rows,anchor,footprint,tags:["civic","utility",kind]});
  RECIPES.set(sprite,{name,boxes,hub,footprint,extent,stamps:[]});
  return sprite;
}

export function utilitySprite(kind){
  if(!plans.has(kind))return null;
  if(!sites.has(kind)){
    const [side,draw,garden]=plans.get(kind),name=`civic-${kind}-${side}x${side}`;
    const ctx=yard(side*16,garden);
    draw(ctx);
    const sprite=bake(name,kind,ctx.boxes,side);
    PLANS.push({name,footprint:sprite.footprint,boxes:ctx.boxes});
    sites.set(kind,sprite);
  }
  return sites.get(kind);
}

export function utilityFlues(kind){
  return Object.hasOwn(outlets,kind)?outlets[kind]:[];
}

// Three identical blades repeat after a third of a revolution. Rotate
// the fixed and moving solids in exactly the same way as other buildings.
export function windGenerator(standing,seconds,turns=0){
  if(!tower){
    const parts=RECIPES.get(standing).boxes.filter(b=>!b.faces.rotor);
    tower=bake("utility-wind-mast","wind",parts,2);
  }
  const frame=((Math.floor(seconds*16)%24)+24)%24;
  const blades=fans[frame] ||= bake("utility-wind-rotor-"+frame,"wind",[rotor(frame)],2);
  return {tower:buildingView(tower,turns),rotor:buildingView(blades,turns),
    behind:(turns&3)===1 || (turns&3)===2};
}
