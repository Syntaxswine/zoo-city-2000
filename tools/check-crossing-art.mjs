// node tools/check-crossing-art.mjs
import assert from "node:assert/strict";
import { art } from "../js/art/index.js";
import { crossingImpact, pedestrianPath, walkSignal } from "../js/art/crossings.js";
import { ink, rasterize } from "../js/art/format.js";
import { duskTable } from "../js/art/dusk.js";

const scales = [1,2,4];
const directions = [[0,-1],[1,0],[0,1],[-1,0]];
for (let mask=0; mask<16; mask++) {
  const styles=new Set();
  for(let v=0;v<4;v++) {
    const path=art.pedestrianPath(mask,v);
    assert.equal(path,pedestrianPath(mask,v+4));
    styles.add(path.rows.join(""));
    const size=ink(path.rows);
    // The meadow should still show through most of even the busiest tile.
    assert.ok(size>60 && size<640,path.name);
    for (const s of scales) {
      const p=s===1 ? path:art.hires(path,s);
      assert.deepEqual([p.w,p.h,...p.anchor],[64*s,32*s,32*s,16*s]);
      assert.ok(Math.abs(ink(p.rows)/(size*s*s)-1)<.12,p.name);
      const sample=(a,b)=>p.rows[Math.floor(s*(16+a+b))][Math.floor(s*(32+2*(a-b)))];
      assert.notEqual(sample(0,0),".",p.name);
      // All four viewer rotations occur among the masks. Follow every
      // connected radius and check that no unconnected edge gets a stub.
      for (let i=0;i<4;i++) {
        const [x,y]=directions[i];
        if(mask & (1<<i)) {
          for (let j=.5;j<8;j++) assert.match(sample(j*x,j*y),/[rstuzVNS]/,p.name);
        } else {
          assert.equal(sample(7.5*x,7.5*y),".",p.name);
        }
      }
      const dusk=rasterize(p.rows,duskTable(1,true));
      assert.equal(dusk.data[4*((16*s)*p.w+32*s)+3],255);
    }
  }
  assert.equal(styles.size,4);
}

function margins(sprite) {
  const {rows,name}=sprite;
  assert.ok(!/[^.]/.test(rows[0]+rows.at(-1)),name+" clipped vertically");
  assert.ok(rows.every(r=>r[0]==="." && r.at(-1)==="."),name+" clipped horizontally");
}
for (const s of scales) {
  const night=duskTable(1);
  const lamps=[];
  for (const walk of [true,false]) {
    const post=walkSignal(walk,s);
    assert.equal(walkSignal(+walk,s),post);
    margins(post);
    const [x,y]=post.anchor;
    assert.ok(post.w<=8*s+1 && post.h<=20*s+1, "a single lamp on a narrow post");
    assert.equal(post.rows[y-14*s][x],walk ? "5":"<");
    assert.equal(post.rows.some(row=>row.includes("5")),walk);
    lamps.push(post);
  }
  // Only the lens switches. It remains readable in monochrome at night.
  const [on,off]=lamps;
  for (let j=0;j<on.h;j++) for (let i=0;i<on.w;i++) {
    if (on.rows[j][i]!==off.rows[j][i])
      assert.ok(Math.hypot(i-on.anchor[0],j-on.anchor[1]+14*s)<1.7*s);
  }
  for (const tint of [null,night]) {
    const brightness=lamp=>{
      const {data,w}=rasterize(lamp.rows,tint);
      const i=((lamp.anchor[1]-14*s)*w+lamp.anchor[0])*4;
      return (data[i]+2*data[i+1]+data[i+2])/4;
    };
    assert.ok(brightness(on)>brightness(off)+100);
  }

  const frames=new Set();
  for (const rail of [true,false]) {
    const area=[];
    for(let f=0;f<12;f++) {
      const hit=crossingImpact(f,s,rail);
      assert.equal(crossingImpact(f,s,rail),hit);
      assert.deepEqual(hit.anchor,crossingImpact(0,s,false).anchor);
      margins(hit);
      const pixels=hit.rows.join("");
      assert.doesNotMatch(pixels,/[~08]/);
      frames.add(pixels);
      area.push(ink(hit.rows));
      assert.ok(rasterize(hit.rows,night).data.some((v,i)=>i%4===3 && v===255));
    }
    assert.ok(area[2]>area[0] && area[11]<area[2]/4);
  }
  assert.equal(frames.size,24);
}
console.log("Crossing art passed. 16 path masks, four variants, green and dark crossing lamps, 24 road and rail frames at three scales.");
