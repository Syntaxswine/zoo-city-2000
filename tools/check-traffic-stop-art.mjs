// node tools/check-traffic-stop-art.mjs
import assert from "node:assert/strict";
import { appendStopArt } from "../js/art/traffic-stop.js";
import { motorcar, HEADINGS, carPaint } from "../js/art/motorcars.js";
import { emergencyVehicle } from "../js/art/emergency.js";
import { duskTable } from "../js/art/dusk.js";
import { ink, rasterize } from "../js/art/format.js";
import { keyOf } from "../js/iso/painter.js";

const seen=new Set(),dusk=duskTable(1);
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+" differs from "+b);
const has=(p,tag)=>p.sprite.tags.includes(tag);
for (const scale of [1,2,4]) for (let heading=0;heading<HEADINGS;heading++) {
  const angle=heading*Math.PI*2/HEADINGS,c=Math.cos(angle),s=Math.sin(angle);
  const base={tx:14.57,ty:17.32,kind:"walker",ambientScale:scale,liftY:6.5};
  const driver=Object.freeze({...base,sprite:motorcar(heading%2?"lorry":"saloon",heading,scale),tint:carPaint(3,false)});
  const squad=Object.freeze({...base,sprite:emergencyVehicle("police",heading,scale,true)});
  const local=it=>{
    const a=(it.tx-base.tx)*16,b=(it.ty-base.ty)*16;
    return [a*c+b*s,b*c-a*s];
  };
  function scene(car,phase,t,night=false,still=false) {
    const list=[];
    appendStopArt(list,car,heading,car===squad?"police":"driver",phase,t,night,still);
    for(const it of list){
      assert.equal(it.ambientScale,scale);
      assert.ok(it.liftY>=car.liftY);
      assert.ok(it.alpha>0 && it.alpha<=1);
      assert.ok(!it.tint);
      if(!seen.has(it.sprite)){
        seen.add(it.sprite);
        assert.ok(ink(it.sprite.rows)>0);
        assert.ok(rasterize(it.sprite.rows,dusk).data.some((v,i)=>i%4===3&&v>0));
      }
    }
    return list;
  }
  for(const phase of ["pulling","chase","ticket","escape"]){
    const lamps=scene(squad,phase,.125);
    assert.equal(lamps.filter(it=>has(it,"beacon")).length,1);
    const [u,v]=local(lamps[0]);
    close(u,-1.08); close(v,0);
    for(const lamp of lamps) {
      close(lamp.liftY-base.liftY,12.26);
      assert.ok(keyOf(lamp)>keyOf(squad),"roof lamp under car");
      assert.ok(lamp.sprite.rows.join("").includes("0"),"not red");
    }
    assert.ok(lamps.at(-1).alpha>scene(squad,phase,.375).at(-1).alpha);
    assert.deepEqual(scene(squad,phase,.11,true,true),scene(squad,phase,.38,true,true));
  }
  for(const phase of ["chase","escape"]){
    const dust=scene(driver,phase,.28);
    assert.ok(dust.length===1 && has(dust[0],"risk-wake"));
    assert.ok(keyOf(dust[0])<keyOf(driver));
    assert.equal(scene(driver,phase,.71).length,0);
    assert.equal(scene(driver,phase,.28,false,true).length,0);
  }
  const brakes=scene(driver,"pulling",.29).filter(it=>has(it,"brake"));
  assert.equal(brakes.length,c+s>=.09 ? 0 : c+s>-.32 ? 1 : 2);
  for(const light of brakes){
    const [u,v]=local(light);
    close(u,heading%2?-4.9:-4.72); close(Math.abs(v),1.46);
    if(brakes.length===1)assert.ok(v*(c-s)>0,"far brake lamp visible through body");
    assert.ok(keyOf(light)>keyOf(driver));
  }
  const actor=t=>scene(driver,"ticket",t).find(it=>has(it,"officer"));
  const pad=actor(1.14),[u,v]=local(pad);
  assert.ok(Math.abs(u)<.6 && v<-3.4 && v>-4.5);
  assert.equal(keyOf(pad)>keyOf(driver),pad.tx+pad.ty>driver.tx+driver.ty);
  assert.equal(pad.liftY,base.liftY);
  assert.ok(local(actor(.16))[0]<-6);
  assert.ok(actor(.02).alpha<pad.alpha && actor(2.97).alpha<pad.alpha);
  assert.equal(actor(3),undefined);
  assert.notDeepEqual(pad.sprite.rows,actor(1.43).sprite.rows,"fixed pencil");
  assert.notDeepEqual(pad.sprite.rows,actor(2.9).sprite.rows,"missing handover");
  assert.equal(actor(1.14).sprite,pad.sprite);
  assert.deepEqual(scene(driver,"ticket",.04,false,true),scene(driver,"ticket",2.98,false,true));
}
assert.ok(seen.size<=3*(4*13+6+HEADINGS),"unexpected number of cached drawings");
console.log("Traffic stop art passed. All headings, scales, brake lights, pulsing beacon, walk-up, writing, handover, depth and reduced motion.");
