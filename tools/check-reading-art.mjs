// node tools/check-reading-art.mjs
import assert from "node:assert/strict";
import { benchSprite } from "../js/art/reading.js";
import { citizenSprite,SPECIES_IDS } from "../js/art/citizens.js";
import { residentSprite } from "../js/art/residents.js";
import { T,ink } from "../js/art/format.js";
import { duskTable } from "../js/art/dusk.js";
import { hasKey } from "../js/art/palette.js";

const dusk=duskTable(1,true);
const evening=row=>Array.from(row,key=>dusk[key]??key).join("");
let count=0;
for(const scale of [1,2,4]){
  const area=scale*scale;
  const views=new Set();
  for(const facing of ["se","sw","ne","nw"]){
    const bare=benchSprite(facing,scale);
    const empty=bare.rows.join("");
    views.add(empty);
    assert.equal(benchSprite(facing,scale,null,4),bare);
    assert.deepEqual(bare.anchor,[15*scale,19*scale]);
    assert.ok(ink(bare.rows)>135*area);
    assert.ok(/[srt]/.test(empty)&&/[_jk]/.test(empty),"wood and iron");
    assert.notEqual(evening(empty),empty);
    assert.ok(bare.rows.some((row,j)=>j>bare.anchor[1]+3*scale&&row.trim().split("").some(k=>k!==T)),"feet at grade");
    for(const age of ["adult","cub","elder"])for(const [index,species] of SPECIES_IDS.entries()){
      const p={id:index+1,species,facing,age,suit:age==="elder"&&index%2===0,look:{shade:0}};
      const source=citizenSprite(species,facing,0,age,p);
      const standing=residentSprite(null,p,scale,"still",source);
      const before=standing.rows.join("");
      const poses=new Set();
      for(let phase=0;phase<8;phase++){
        const sprite=benchSprite(facing,scale,standing,phase);
        const resting=phase>=5;
        assert.equal(sprite.tags.includes("resting"),resting);
        assert.equal(sprite.tags.includes("reader"),!resting);
        assert.equal(sprite,benchSprite(facing,scale,standing,phase));
        assert.equal(sprite.w,bare.w);
        assert.equal(sprite.h,bare.h);
        assert.deepEqual(sprite.anchor,bare.anchor);
        const pixels=sprite.rows.join("");
        poses.add(pixels);
        // The frame must retain margins for raised ears and hat brims,
        // even on a page turn. The static board ends stay put.
        for(const row of sprite.rows){
          assert.equal(row[0],T);
          assert.equal(row.at(-1),T);
        }
        assert.equal(ink([sprite.rows[0],sprite.rows.at(-1)]),0);
        let changed=0,paper=0,last=-1;
        for(let i=0;i<pixels.length;i++)if(pixels[i]!==empty[i]){
          changed++;
          last=i;
          if("Z1%(&2".includes(pixels[i]))paper++;
        }
        assert.ok(changed>(resting?20:25)*area,"missing sitter");
        if(resting){
          assert.ok(!pixels.includes("1"),"unexpected newspaper ink");
          if(facing[0]==="s"){
            // In front views the lowest changed pixel is the near shoe.
            // A cub's feet dangle, even while the near leg swings out.
            const shoe=(Math.floor(last/sprite.w)-sprite.anchor[1])/scale;
            assert.ok(age==="cub" ? shoe>1&&shoe<2.5 : shoe>=3&&shoe<=4.5,"seated foot height");
          }
        }
        if(phase===2)assert.ok(paper>=4*area,"missing newspaper");
        if(phase===2||resting){
          for(const key of new Set(pixels))if(key!==T)assert.ok(hasKey(dusk[key]??key));
        }
        count++;
      }
      assert.equal(poses.size,8,"five reading and three resting poses for "+standing.name);
      assert.equal(standing.rows.join(""),before);
    }
    assert.equal(bare.rows.join(""),empty);
  }
  assert.equal(views.size,4);
}
console.log("Bench art passed. 12 empty views and",count,"seated poses with native resident art.");
