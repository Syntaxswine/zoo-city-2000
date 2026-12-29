// Exercise live looks through the renderer, including the shared path that
// now composes the outfit for the street and the inspector photograph.
import { art } from "../js/art/index.js";
import { SPECIES_IDS, AGES, FACINGS } from "../js/art/citizens.js";
import { residentSprite, residentStyle, residentFabric } from "../js/art/residents.js";
import { residentPose } from "../js/art/resident-motion.js";
import { createRenderer } from "../js/render.js";
import { createWorld } from "../js/sim/world.js";
import { save } from "../js/sim/save.js";
import { citizenAppearance } from "../js/citizen-appearance.js";
import { installCanvas, createCanvas } from "./headless-canvas.mjs";

export function checkResidents(check) {
  installCanvas();
  const world = createWorld({seed:"fox-trot",w:24,h:24});
  const calls = [];
  const traced = { ...art, citizen(...args) {
    calls.push({species:args[0],appearance:args[4]});
    return art.citizen(...args);
  }};
  const r = createRenderer(createCanvas(480,320),world,traced);
  const make = (id,species) => ({ id, species, look: art.look(id), age:"adult", facing:"se", frame:0, tx:9, ty:9 });
  const singer=make(1,"cat"), tent={...make(2,"rabbit"),tent:true};
  world.campers.push({id:tent.id, tile:9*24+9, kind:"scout"});
  const cart={...make(3,"wolf"),carry:"cart",kind:"cart",leg:1,companion:{...make(4,"mouse"),age:"cub"}};
  const story={...make(5,"fox"),kind:"predation",bag:.1,prey:make(6,"bear")};
  const walkers = {list:()=>[singer,tent,cart,story]};
  const before = save(world);
  r.draw({x:0,y:304,zoom:2},null,walkers,"off",0,null,0);
  const figures = [singer,tent,cart,cart.companion,story,story.prey];
  const missing = figures.filter(w=>!calls.some(c=>c.species===w.species && c.appearance.look===w.look && c.appearance.carry===w.carry));
  calls.length = 0;
  const picked = r.pickWalker(240,146,[singer]);
  const special = citizenAppearance(world, {look:singer.look,hat:true,carry:"sack"});
  check("looks: walking, tent, cart, companion, prey and picking all receive their own stored appearance",
    !missing.length && picked === singer && calls.some(c=>c.appearance.look===singer.look) &&
    special.look===singer.look && special.hat===true && special.carry==="sack",missing.map(w=>w.species).join(", "));

  const styles=new Map();
  for(let id=1;id<=1024;id++){
    const w=make(id,"fox");
    styles.set(residentStyle(w)+"."+residentFabric(w),w);
  }
  const wardrobe = new Set();
  for(const person of styles.values()){
    const w={...person,look:{shade:0,mark:0}};
    const s=residentSprite(world,w,4);
    wardrobe.add(s.rows.join(""));
  }
  check("clothes: eight styles in three fabric combinations dress the same fox differently",
    styles.size===24 && wardrobe.size===24,wardrobe.size+" different outfits");

  const bad=[],faces=new Set();
  let count=0;
  for(const species of SPECIES_IDS)for(const age of AGES)for(const facing of FACINGS) {
    const w={...make(17+count,species),age,facing};
    for(const s of [1,2,4]) {
      const neutral=residentSprite(world,w,s);
      if (s===4 && facing==="se" && age==="adult") faces.add(neutral.rows.slice(16,48).join(""));
      const poses=new Set();
      for(let p=0;p<8;p++) {
        const pose="walk"+p;
        const sprite=residentSprite(world,w,s,pose);
        if(sprite.anchor.join()!==neutral.anchor.join()||sprite.h!==neutral.h||sprite.w!==neutral.w||
           sprite!==residentSprite(world,w,s,pose))bad.push(sprite.name);
        poses.add(sprite.rows.join(""));
        count++;
      }
      if(s===4 && poses.size!==8)bad.push(neutral.name+" "+poses.size+" phases");
    }
  }
  check("walk: all species, ages and directions keep fixed anchors and have eight distinct close-up phases",
    count===4032 && !bad.length && faces.size===14,bad.slice(0,6).join(" · "));
  const idle=new Set(), walking=new Set();
  for(let n=0;n<600;n++) {
    const w={...singer,kind:"meeting",idle:n/30};
    idle.add(residentPose(w));
    walking.add(residentPose({...w,frame:1,idle:0,dist:n/60}));
  }
  check("motion: distance drives the stride, idle meetings include gestures and reduced motion holds the pose",
    ["look","blink","wave","tip","pause"].every(p=>idle.has(p)) && walking.size===8 &&
    residentPose({...singer,idle:1,kind:"meeting"},true)==="still" &&
    residentPose({...singer,frame:1,dist:25},true)==="still" && before===save(world),[...idle].join(", "));
}
