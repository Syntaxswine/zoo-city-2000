// node tools/check-boulevards.mjs
import assert from "node:assert/strict";
import { createWorld, ROAD, TERRAIN, ZONE } from "../js/sim/world.js";
import { createHousehold, placeHousehold } from "../js/sim/citizens.js";
import { createWalkers } from "../js/walkers.js";
import { apply, costOf, replay, undo } from "../js/sim/ops.js";
import { load, save } from "../js/sim/save.js";
import { KNOBS } from "../js/sim/rules.js";
import { boulevardMap, boulevardShape, partner, previewBoulevards, previewLayout, previewCounts,
  section, SIX, viewSide, viewAdjacent, viewTaper, taperMap, taperProgress, followKerb } from "../js/boulevards.js";
import { boulevardRim, boulevardSprite } from "../js/art/boulevard.js";
import { streetFitting } from "../js/art/streetlights.js";
import { hires } from "../js/art/hires.js";
import { viewMask } from "../js/iso/rotation.js";

function city() {
  const w=createWorld({seed:"Hudson Avenue",w:64,h:64});
  w.road.fill(0);
  w.terrain.fill(TERRAIN.GRASS);
  w.cash=50000;
  return w;
}

for (const ns of [false,true]) {
  const w=city(), at=(u,v)=>ns ? v+64*u : u+64*v;
  const road=(a,b,y)=>({kind:"road",tiles:Array.from({length:b-a+1},(_,n)=>at(a+n,y))});
  const first=ns ? 2 : 4, second=ns ? 8 : 1, axis=ns ? 5 : 10;
  const count=()=>boulevardMap(w).filter(Boolean).length;
  // Build in instalments. The final tile should widen the whole overlap,
  // charge for one tile and leave the world unchanged until release.
  assert.ok(apply(w,road(4,17,13)).ok && apply(w,road(6,7,14)).ok);
  assert.equal(count(),0);
  const before=save(w), op=road(8,8,14), plan=costOf(w,op);
  assert.equal(plan.cost,KNOBS.COST.road);
  const changes=previewBoulevards(w,plan.tiles);
  assert.equal(changes.size,6);
  assert.equal(previewBoulevards(w,plan.tiles),changes);
  assert.equal(save(w),before);
  assert.equal(count(),0);
  assert.ok(apply(w,op).ok);
  assert.deepEqual(boulevardMap(w),previewLayout(changes).wide);
  const tail=road(9,15,14);
  const preview=previewLayout(previewBoulevards(w,costOf(w,tail).tiles));
  assert.ok(preview.patches.has(at(8,13)));
  assert.ok(apply(w,tail).ok);
  assert.equal(count(),20);
  const map=boulevardMap(w);
  assert.equal(map,boulevardMap(w));
  for (let u=6;u<=15;u++) {
    const i=at(u,13), j=at(u,14);
    assert.equal(map[i],first);
    assert.equal(map[j],second);
    assert.equal(partner(w,i,first),j);
    assert.equal(partner(w,j,second),i);
    const shape=boulevardShape(w,map,i,axis|first,axis|second);
    assert.equal(shape.cross,false);
    assert.equal(shape.through,u===6 ? (ns ? 4 : 2) : u===15 ? (ns ? 1 : 8) : axis);
    // A street or delivery gate on either side opens the entire junction.
    assert.ok(boulevardShape(w,map,i,axis|first,15).cross);
    assert.ok(boulevardShape(w,map,j,15,axis|first).cross);
    for (const k of [i,j]) {
      const x=k%64,y=k>>6;
      const post=streetFitting(x,y,15,2,true,map[k]);
      assert.ok(post.lights && ((ns ? post.tx-x : post.ty-y)*(k===i ? -1 : 1))>.34);
    }
  }
  const json=save(w);
  assert.ok(!json.includes("_roadRevision") && !json.includes("boulevard"));
  assert.deepEqual(boulevardMap(load(json)),map);
  const copy=city();
  for (const entry of w.log) assert.ok(replay(copy,entry).ok);
  assert.deepEqual(boulevardMap(copy),map);
  const cut=at(8,14), x=cut%64,y=cut>>6;
  assert.ok(apply(w,{kind:"bulldoze",x0:x,x1:x,y0:y,y1:y}).ok);
  assert.equal(count(),14); // two-tile remnant returns to ordinary streets
  assert.ok(undo(w).ok);
  assert.deepEqual(boulevardMap(w),map);
  for (const block of ["bridge","rail","wall"]) {
    const town=city();
    for (const v of [13,14]) for (const i of road(5,15,v).tiles) town.road[i]=ROAD.ROAD;
    const i=at(10,13);
    if (block==="bridge") { town.road[i]=ROAD.BRIDGE; town.terrain[i]=TERRAIN.WATER; }
    else town[block][i]=1;
    assert.equal(boulevardMap(town)[i],0);
    assert.equal(boulevardMap(town)[at(10,14)],0);
    assert.equal(boulevardMap(town).filter(Boolean).length,20);
  }
  // Edge runs, three or four abreast, and no pairing across a row break.
  for (const width of [2,3,4]) {
    const town=city();
    for (let v=0;v<width;v++) for (let u=0;u<16;u++) town.road[at(u,v)]=ROAD.ROAD;
    for (let u=0;u<16;u++) town.road[at(u,63)]=ROAD.ROAD;
    const m=boulevardMap(town);
    assert.equal(m.filter(Boolean).length,16*width);
    assert.equal(m.filter(code=>code & SIX).length,width===3 ? 48 : 0);
    m.forEach((side,i)=>{if(side) assert.equal(partner(town,partner(town,i,side),m[partner(town,i,side)]),i);});
  }
}

// A third strip can be built on either kerb, in either direction.
// Only the three-way overlap widens. The two original strips continue
// into the narrower stretch without a dead end or a second charge.
for (const ns of [false,true]) for (const sign of [-1,1]) {
  const w=city(), at=(u,v)=>ns ? v+64*u : u+64*v;
  const road=(a,b,v)=>({kind:"road",tiles:Array.from({length:b-a+1},(_,k)=>at(a+k,v))});
  const edge=sign===1 ? 14 : 11, y=Math.min(12,edge);
  const pair=[ns ? 2 : 4, ns ? 8 : 1];
  const codes=[SIX|pair[0],SIX|pair[0]|pair[1],SIX|pair[1]];
  const axis=ns ? 5 : 10, inward=ns ? 1 : 8, forward=ns ? 4 : 2;
  const draw=op=>assert.ok(apply(w,op).ok);
  draw(road(3,23,12));
  draw(road(3,23,13));
  const narrow=boulevardMap(w);
  draw(road(7,8,edge));
  assert.deepEqual(boulevardMap(w),narrow);
  const cash=w.cash, op=road(9,9,edge), before=save(w);
  const p=previewBoulevards(w,costOf(w,op).tiles);
  assert.equal(p.size,9);
  assert.deepEqual(previewCounts(p),{four:0,six:3});
  assert.equal(save(w),before);
  draw(op);
  assert.equal(w.cash,cash-KNOBS.COST.road);
  assert.deepEqual(boulevardMap(w),previewLayout(p).wide);
  assert.ok(undo(w).ok);
  assert.deepEqual(boulevardMap(w),narrow);
  const rest=road(9,19,edge);
  rest.tiles.reverse();
  const changes=previewBoulevards(w,costOf(w,rest).tiles);
  assert.deepEqual(previewCounts(changes),{four:0,six:13});
  draw(rest);
  const m=boulevardMap(w);
  assert.deepEqual(previewLayout(changes).wide,m);
  for (let u=7;u<=19;u++) {
    const strips=[at(u,y),at(u,y+1),at(u,y+2)];
    for (const [k,i] of strips.entries()) {
      assert.equal(m[i],codes[k]);
      assert.equal(partner(w,i,m[i]),strips[2-k]);
      assert.deepEqual(section(w,i,m[i]),strips);
      const mask=axis|(codes[k]&15);
      const other=axis|(codes[k===2 ? 0 : 2]&15);
      const near=axis|(codes[k===1 ? 0 : k]&15);
      const shape=boulevardShape(w,m,i,mask,other,near);
      assert.equal(shape.cross,false);
      assert.ok(boulevardShape(w,m,i,mask,15,near).cross);
      const outside=k===(sign===1 ? 2 : 0);
      const drop=(u===7 || u===19) && outside;
      assert.equal(shape.through,drop ? (u===7 ? forward : inward) : axis);
      if (k===1) assert.equal(streetFitting(i%64,i>>6,15,2,true,codes[k]),null);
      if (!outside && (u===7 || u===19)) {
        const adjacent=pair[k-(sign===1 ? 0 : 1)];
        assert.equal(shape.adjacent,adjacent << (u===7 ? 0 : 5));
        for (let turns=0;turns<4;turns++) {
          const dir=viewMask(u===7 ? inward : forward,turns);
          const next=viewAdjacent(m[i],shape.adjacent,turns);
          assert.equal(next,viewMask(adjacent,turns) << (dir & 6 ? 5 : 0));
          assert.equal(viewSide(m[i],turns),SIX|viewMask(m[i]&15,turns));
        }
      }
    }
  }
  const saved=save(w), r=city();
  assert.deepEqual(boulevardMap(load(saved)),m);
  for (const entry of w.log) assert.ok(replay(r,entry).ok);
  assert.deepEqual(boulevardMap(r),m);
  const a=at(7,edge), b=at(19,edge);
  draw({kind:"bulldoze",x0:a%64,x1:b%64,y0:a>>6,y1:b>>6});
  assert.deepEqual(boulevardMap(w),narrow);
  assert.ok(undo(w).ok);
  assert.deepEqual(boulevardMap(w),m);
}

// At a 6→4 merge all three strips share a single curve. Test both
// kerbs, both ends and tight approaches beside side streets, including
// the one-tile approach before a junction. The preview and undo move
// the whole curve with the endpoint even when the width is unchanged.
for (const ns of [false,true]) for (const sign of [-1,1]) for (const length of [1,2,3]) {
  const w=city(), at=(u,v)=>ns ? v+64*u : u+64*v;
  const edge=sign===1 ? 14 : 12, mid=13;
  const drop=ns ? (sign===1 ? 2 : 8) : (sign===1 ? 4 : 1);
  const a=9,b=26;
  for (let u=3;u<=32;u++) {
    w.road[at(u,mid)]=w.road[at(u,mid-sign)]=ROAD.ROAD;
    if (u>=a && u<=b) w.road[at(u,edge)]=ROAD.ROAD;
  }
  for (const u of [a+length,b-length]) w.road[at(u,mid-2*sign)]=ROAD.ROAD;
  const m=boulevardMap(w), tapers=taperMap(w);
  assert.equal(tapers,taperMap(w));
  assert.equal(tapers.size,length*6);
  for (const d of [-1,1]) {
    const last=d===1 ? b : a, end=ns ? (d===1 ? 4 : 1) : (d===1 ? 2 : 8);
    for(let k=0;k<length;k++) {
      const u=last-d*k, i=at(u,mid), taper=tapers.get(i);
      assert.deepEqual(taper,{end,drop,index:k,length});
      for(const y of [12,13,14]) assert.equal(tapers.get(at(u,y)),taper);
      if (k===0) assert.equal(taperProgress(taper,.5),1);
      if (k===length-1) assert.equal(taperProgress(taper,-.5),0);
      else assert.equal(taperProgress(taper,-.5),taperProgress(tapers.get(at(u-d,mid)),.5));
      const p=taperProgress(taper,0);
      const move=followKerb(taper,ns ? .4*sign : 0,ns ? 0 : .4*sign);
      assert.equal(move[ns ? 0 : 1],sign*(.4-p));
      for (const offset of [-.385,.23,.385]) {
        const post=followKerb(taper,ns ? .39*sign : offset,ns ? offset : .39*sign);
        assert.equal(post[ns ? 0 : 1],sign*(.39-taperProgress(taper,d*offset)));
        assert.equal(post[ns ? 1 : 0],offset);
      }
      const narrow=at(last+d,mid);
      assert.equal(boulevardShape(w,m,narrow,15,15,15,tapers).adjacent,0);
      for (let turns=0;turns<4;turns++) {
        const t=viewTaper(taper,turns);
        assert.equal(t.end,viewMask(end,turns));
        assert.equal(t.drop,viewMask(drop,turns));
        const s=boulevardSprite(viewSide(m[i],turns),15,viewMask(ns ? 5 : 10,turns),false,false,0,0,t);
        assert.ok(s.name.includes("-fan-"));
        assert.equal(hires(s,4).w,256);
      }
    }
    assert.equal(tapers.has(at(last-d*length,mid)),false);
  }
  const op={kind:"road",tiles:[at(b+1,edge)]};
  const preview=previewLayout(previewBoulevards(w,costOf(w,op).tiles));
  assert.ok(preview.patches.has(at(b,mid)));
  assert.equal(preview.tapers.get(at(b,mid)).index,1);
  assert.ok(apply(w,op).ok);
  assert.deepEqual(taperMap(w),preview.tapers);
  assert.ok(undo(w).ok);
  assert.deepEqual(taperMap(w),tapers);
}

// A single strip can continue from either kerb, or down the middle.
// Extending a blind end changes the pavement while adding no wide tiles.
for (const ns of [false,true]) for (const width of [2,3]) for (let keep=0;keep<width;keep++) {
  const w=city(), at=(u,v)=>ns ? v+64*u : u+64*v;
  const a=12,b=27, low=10, high=low+width-1, y=low+keep;
  const drop=keep===0 ? (ns ? 2 : 4) : y===high ? (ns ? 8 : 1) : 0;
  const length=width===3 && drop ? 5 : 3;
  for(let u=a;u<=b;u++) for(let v=low;v<=high;v++) w.road[at(u,v)]=ROAD.ROAD;
  assert.equal(taperMap(w).size,0);
  for (const d of [-1,1]) {
    const last=d===1 ? b : a, end=ns ? (d===1 ? 4 : 1) : (d===1 ? 2 : 8);
    const op={kind:"road",tiles:[1,2,3,4].map(n=>at(last+d*n,y))};
    const plan=costOf(w,op), changes=previewBoulevards(w,plan.tiles);
    assert.equal(plan.cost,4*KNOBS.COST.road);
    assert.equal(changes.size,0);
    const preview=previewLayout(changes);
    assert.ok(preview.patches.has(op.tiles[0]));
    for(let k=0;k<length;k++) {
      const u=last-d*k, t=preview.tapers.get(at(u,low));
      assert.deepEqual(t,{end,drop,index:k,length,toTwo:true,from:width*2});
      for(let v=low;v<=high;v++) {
        assert.equal(preview.tapers.get(at(u,v)),t);
        assert.ok(preview.patches.has(at(u,v)));
      }
      // Both moving kerbs meet the ordinary street exactly, including
      // the outside sweep across two strips and the fixed opposite kerb.
      for (const v of [low,high]) for (const along of [-.5,.23,.5]) {
        const side=(v===low ? -.39 : .39);
        const pos=followKerb(t,ns ? side : along,ns ? along : side);
        const expected=side+(y-v)*taperProgress(t,d*along);
        assert.ok(Math.abs(pos[ns ? 0 : 1]-expected)<1e-8);
        assert.equal(pos[ns ? 1 : 0],along);
      }
      for(let turns=0;turns<4;turns++) {
        const view=viewTaper(t,turns);
        assert.equal(view.end,viewMask(end,turns));
        assert.equal(view.drop,viewMask(drop,turns));
        assert.equal(view.from,width*2);
        const side=viewSide(preview.wide[at(u,y)],turns);
        const road=boulevardSprite(side,15,viewMask(ns ? 5 : 10,turns),false,false,0,0,view);
        assert.equal(hires(road,2).w,128);
        if (width===3 && drop) {
          const four={end:view.end,drop:view.drop,index:k,length};
          assert.notEqual(road,boulevardSprite(side,15,viewMask(ns ? 5 : 10,turns),false,false,0,0,four));
        }
      }
    }
    const prior=taperMap(w);
    assert.ok(apply(w,op).ok);
    assert.deepEqual(taperMap(w),preview.tapers);
    assert.deepEqual(taperMap(load(save(w))),preview.tapers);
    assert.ok(undo(w).ok);
    assert.deepEqual(taperMap(w),prior);
    assert.ok(apply(w,op).ok);
  }
  // A side road shortens the curve without moving the join itself.
  assert.ok(apply(w,{kind:"road",tiles:[at(b-1,low-1)]}).ok);
  assert.equal(taperMap(w).get(at(b,y)).length,1);
  assert.ok(!taperMap(w).has(at(b-1,high)));
}

// A three-tile square follows the two-lane street entering it, even
// at a map edge. Each end has one tile, leaving the centre full width.
for (const ns of [false,true]) for (const low of [0,61]) for(const keep of [0,1,2]) {
  const w=city(), at=(u,v)=>ns ? v+64*u : u+64*v;
  for(let u=0;u<64;u++) w.road[at(u,low+keep)]=ROAD.ROAD;
  for(let u=3;u<=5;u++) for(let v=low;v<low+3;v++) w.road[at(u,v)]=ROAD.ROAD;
  const t=taperMap(w);
  assert.equal(t.size,6);
  assert.equal(t.get(at(3,low)).end,ns ? 1 : 8);
  assert.equal(t.get(at(5,low)).end,ns ? 4 : 2);
  assert.equal(t.get(at(5,low)).length,1);
  assert.ok(!t.has(at(4,low+1)));
}

// A single four-lane step between six and two has two different joins.
for (const sign of [-1,1]) {
  const w=city(), at=(x,y)=>x+64*y;
  for (const v of [-1,0,1]) w.road.fill(ROAD.ROAD,at(3,16+v),at(14,16+v));
  w.road[at(14,16+sign)]=ROAD.ROAD;
  w.road.fill(ROAD.ROAD,at(14,16),at(24,16));
  const t=taperMap(w);
  assert.deepEqual(t.get(at(13,16)),{end:2,drop:sign===1?1:4,index:0,length:3});
  assert.deepEqual(t.get(at(14,16)),{end:2,drop:sign===1?4:1,index:0,length:1,from:4,toTwo:true});
  assert.ok(!t.has(at(15,16)));
}

// Very short widenings must keep the tapers disjoint. A third strip
// continuing onto a bridge keeps its own open approach.
for (const length of [3,4,5,6,7]) {
  const w=city(), at=(x,y)=>x+y*w.w;
  for(let y=11;y<=12;y++) w.road.fill(ROAD.ROAD,at(3,y),at(31,y));
  w.road.fill(ROAD.ROAD,at(11,13),at(11+length,13));
  const t=taperMap(w), len=Math.min(3,Math.floor(length/2));
  assert.equal(t.size,6*len);
  assert.equal(t.get(at(11,13)).length,len);
  assert.equal(t.get(at(10+length,13)).length,len);
  assert.equal(t.get(at(11,13)).end,8);
  assert.equal(t.get(at(10+length,13)).end,2);
  w.terrain[at(11+length,13)]=TERRAIN.WATER;
  assert.ok(apply(w,{kind:"road",tiles:[at(11+length,13)]}).ok);
  assert.ok(!taperMap(w).has(at(10+length,13)));
}

// A single drag can produce both widths. A non-road tile interrupts
// the third strip without breaking the original boulevard.
{
  const w=city(), at=(x,y)=>x+64*y;
  w.road.fill(ROAD.ROAD,at(10,9),at(16,9));
  w.road.fill(ROAD.ROAD,at(10,10),at(20,10));
  const tiles=Array.from({length:10},(_,k)=>at(10+k,11));
  const p=previewBoulevards(w,costOf(w,{kind:"road",tiles}).tiles);
  assert.deepEqual(previewCounts(p),{four:4,six:6});
  for (const kind of ["rail","wall","bridge"]) {
    const u=city(), i=at(15,11);
    for (let y=9;y<=11;y++) u.road.fill(ROAD.ROAD,at(10,y),at(20,y));
    if (kind==="bridge") { u.road[i]=ROAD.BRIDGE; u.terrain[i]=TERRAIN.WATER; }
    else u[kind][i]=1;
    const m=boulevardMap(u);
    assert.equal(m[i],0);
    assert.deepEqual([m[i-128],m[i-64]],[4,1]);
    assert.ok((m[i+1]&SIX) && (m[i-1]&SIX));
  }
}

// When the cross street is three tiles wide, its centre belongs to
// the junction. It must not be mistaken for a new longitudinal strip.
for (const width of [2,3]) for (const branch of [2,3]) for (const tee of [true,false]) {
  const w=city(), at=(x,y)=>x+64*y;
  for (let y=12;y<12+width;y++) w.road.fill(ROAD.ROAD,at(2,y),at(33,y));
  for (let x=14;x<14+branch;x++) for (let y=3;y<=(tee ? 12 : 22);y++) w.road[at(x,y)]=ROAD.ROAD;
  const m=boulevardMap(w);
  for (let x=14;x<14+branch;x++) {
    const approach=m[at(x,11)];
    assert.equal(approach,branch===2 ? [2,8][x-14] : [18,26,24][x-14]);
    assert.equal(boulevardShape(w,m,at(x,11),15,15).through,5);
    for (let y=12;y<12+width;y++) {
      const i=at(x,y);
      assert.equal(m[i],width===2 ? [4,1][y-12] : [20,21,17][y-12]);
      const shape=boulevardShape(w,m,i,15,15);
      assert.equal(shape.branch,approach);
      const post=streetFitting(x,y,15,2,true,m[i],shape.branch);
      assert.equal(!!post,!(width===3 && y===13 || branch===3 && x===15));
    }
  }
}

// Six lanes share just one double gold centre line and two broken
// dividers in each direction. A junction clears all the gold paint.
for (let turn=0;turn<4;turn++) for (const code of [20,21,17]) {
  const side=viewSide(code,turn), axis=viewMask(10,turn);
  const straight=boulevardSprite(side,viewMask(10|(code&15),turn),axis);
  const junction=boulevardSprite(side,15,axis,true,false,viewSide(26,turn));
  for (const scale of [1,2,4]) {
    const close=s=>scale===1 ? s : hires(s,scale);
    const gold=s=>/[\[\]]/.test(close(s).rows.join(""));
    assert.equal(gold(straight),code===21);
    assert.ok(!gold(junction));
    assert.equal(close(straight).w,64*scale);
  }
}

// Two crossing boulevards get four exterior corners and no pinch in
// the approaches. A T has the same mouth on its connected side.
for (const tee of [false,true]) {
  const w=city(), at=(x,y)=>x+64*y;
  for (let x=2;x<=32;x++) for (let y=12;y<=13;y++) w.road[at(x,y)]=ROAD.ROAD;
  for (let x=14;x<=15;x++) for (let y=3;y<=(tee ? 12 : 20);y++) w.road[at(x,y)]=ROAD.ROAD;
  const m=boulevardMap(w);
  for (let x=14;x<=15;x++) {
    const side=x===14 ? 2 : 8;
    assert.equal(boulevardShape(w,m,at(x,11),5|side,15).through,5);
    for (let y=12;y<=13;y++) {
      const arm=tee && y===13 ? 11 : 15;
      const {branch,through,cross}=boulevardShape(w,m,at(x,y),arm,15);
      assert.ok(cross && through===10 && branch===side);
      if (arm!==15) continue;
      const lamp=streetFitting(x,y,arm,2,true,m[at(x,y)],branch);
      assert.ok(Math.abs(lamp.tx-14.5)>.8 && Math.abs(lamp.ty-12.5)>.8);
    }
  }
}

// Both directions on the continuing centre strip should stay on the
// pavement between tile centres, even on a one-section approach.
for (const ns of [true,false]) for (const length of [1,3]) {
  const w=city(), at=(u,v)=>ns ? v+64*u : u+64*v;
  const family=createHousehold(w,"rabbit",1);
  placeHousehold(w,family,at(5,13));
  const c=w.citizens[0];
  c.born=-240;
  c.job=at(26,13);
  w.zone[c.home]=ZONE.R;
  w.zone[c.job]=ZONE.C;
  w.tier[c.home]=w.tier[c.job]=1;
  c.path=Uint16Array.from({length:22},(_,i)=>at(i+5,14));
  for (const i of c.path) w.road[i]=ROAD.ROAD;
  for(let u=7;u<=16;u++) w.road[at(u,13)]=w.road[at(u,15)]=ROAD.ROAD;
  if (length===1) w.road[at(15,12)]=ROAD.ROAD;
  const t=taperMap(w).get(at(16,14));
  assert.equal(t.length,length);
  const walkers=createWalkers(w);
  walkers.attend(c.id);
  const seen=[0,0];
  for(let f=0;f<1400 && seen[1]<12;f++) {
    walkers.update(.025);
    const p=walkers.list().find(o=>o.citizen===c.id);
    if (!p || p.kind!=="commuter") continue;
    const u=(ns?p.ty:p.tx)-.5, delta=(ns?p.tx:p.ty)-14.5;
    if (u<16.5-length || u>16.5) continue;
    const curve=taperProgress(t,u-16);
    assert.ok(Math.abs(Math.abs(delta)-(1+p.lane-curve))<1e-7);
    seen[p.leg]++;
  }
  assert.ok(seen[0]>10 && seen[1]>10);
}

// No centre kerbs on either half under rotation. Every resolution comes
// from the ground recipe so the two tiles register exactly at all zooms.
for (let turn=0;turn<4;turn++) {
  const rot=n=>viewMask(n,turn);
  const road=boulevardSprite(rot(4),rot(14),rot(10));
  const junction=boulevardSprite(rot(4),rot(15),rot(10),true);
  const rim=boulevardRim(rot(1));
  for (const scale of [1,2,4]) {
    const close=s=>scale===1 ? s : hires(s,scale);
    const s=close(road);
    assert.deepEqual([s.w,s.h],[64*scale,32*scale]);
    assert.ok(/[\[\]]/.test(s.rows.join("")));
    assert.ok(!/[\[\]]/.test(close(junction).rows.join("")));
    assert.ok(close(rim).rows.some(row=>row.includes("(")));
    let seam=0;
    for (let y=0;y<s.h;y++) for(let x=0;x<s.w;x++) {
      const a=(y+.5-s.h/2+(x+.5-s.w/2)/2)/(scale*2);
      const b=(y+.5-s.h/2-(x+.5-s.w/2)/2)/(scale*2);
      if (Math.abs(a)>=8 || Math.abs(b)>=8 || [b,-a,-b,a][turn]<6) continue;
      assert.ok(!".PQRS".includes(s.rows[y][x]));
      seam++;
    }
    assert.ok(seam>0);
  }
}
console.log("Four- and six-lane boulevards passed for 6→4, 4→2 and 6→2 merges, drag pricing, edits, saves, junctions, obstructions, lighting and rotated close-ups.");
