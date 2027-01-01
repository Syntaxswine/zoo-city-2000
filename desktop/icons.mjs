// Rasterize the existing crest and palette at high DPI during packaging.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { remoteIcon } from "../js/remote-icons.js";
import { TOOLS } from "../js/tools.js";

const output = process.argv[2];
mkdirSync(output,{recursive:true});
async function png(name,svg,size) {
  const image = await loadImage(Buffer.from(svg.replace(/width="\d+" height="\d+"/,
    'width="'+size+'" height="'+size+'"')));
  const canvas = createCanvas(size,size);
  canvas.getContext("2d").drawImage(image,0,0,size,size);
  const bytes = canvas.toBuffer("image/png");
  writeFileSync(join(output,name+".png"),bytes);
  return bytes;
}
const crest = await png("crest",readFileSync(new URL("../img/crest.svg",import.meta.url),"utf8"),128);
const icon = Buffer.from([0,0,1,0,1,0,128,128,0,0,1,0,32,0,0,0,0,0,22,0,0,0]);
icon.writeUInt32LE(crest.length,14);
writeFileSync(join(output,"crest.ico"),Buffer.concat([icon,crest]));
for (const tool of TOOLS) await png(tool.id,remoteIcon(tool.id),72);
