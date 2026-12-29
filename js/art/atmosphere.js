// A bank of cool mist gathered towards the far side of the isometric
// view. Each layer is a small, seamless study in value noise, painted
// once. Parallax and the street clock carry it across a district.
const layers = [];
const size = 512, height = 176;
const clamp = t => Math.min(1,Math.max(0,t));
function noise(x,y,repeat) {
  const ix=Math.floor(x), iy=Math.floor(y);
  let u=x-ix, v=y-iy;
  u*=u*(3-2*u); v*=v*(3-2*v);
  const dot=(a,b)=>{
    let t=Math.imul(a&(repeat-1),374761393)+Math.imul(b,668265263);
    t=Math.imul(t^(t>>>13),1274126177);
    return ((t^(t>>>16))&65535)/65535;
  };
  return (dot(ix,iy)*(1-u)+dot(ix+1,iy)*u)*(1-v)+(dot(ix,iy+1)*(1-u)+dot(ix+1,iy+1)*u)*v;
}
function bank(id) {
  if(layers[id])return layers[id];
  const canvas=document.createElement("canvas");
  // Two widths may be visible together. Repeat in the source, so there is
  // no fractional-pixel join between filtered draws as the cloud moves.
  canvas.width=size*3;canvas.height=height;
  const rgba=new Uint8ClampedArray(size*height*4);
  for(let y=0;y<height;y++) for(let x=0;x<size;x++){
    const j=4*(x+y*size),u=x/size,v=y/height;
    const X=u+(noise(u*8,v*4+id*21,8)-.5)*.075;
    const Y=v+(noise(u*8,v*3+id*9,8)-.5)*.37;
    let haze=0;
    for(let d=4;d<=128;d*=2)haze+=(noise(X*d,Y*d*.57+14*id,d)-.5)*Math.pow(4/d,.82);
    const roll=noise(4*u,1.45+id*9,4);
    const edge=clamp(1-((Y-.35-.24*roll)*2.22)**2);
    const density=clamp((haze*1.04+roll*.64-.012)*edge);
    const opacity=clamp(v*7)*clamp((1-v)*7)*density;
    rgba[j]=182+50*density;rgba[j+1]=186+46*density;rgba[j+2]=190+39*density;
    rgba[j+3]=Math.round(255*opacity);
  }
  const tile=new ImageData(rgba,size,height);
  for(let i=0;i<3;i++)canvas.getContext("2d").putImageData(tile,i*size,0);
  layers[id]=canvas;
  return canvas;
}
export function drawMist(ctx, view, seed, seconds, dusk) {
  const width=view.w*view.zoom, h=view.h*view.zoom;
  const stretch=Math.max(1.25,width/(2*size),Math.min(width/454,h/214));
  ctx.imageSmoothingEnabled=true;
  for(let i=0;i<2;i++){
    const span=stretch*(i?1.45:1);
    const x=-view.left/(i?1.44:1.22)+seconds*(i?2.4:3.6)+(seed&511)+113*i;
    const y=(i?-.44:-.31)*height+Math.sin((view.top+55*i)*.015+seconds*.032)*11;
    ctx.globalAlpha=(i?.53:.65)*(1-dusk*.41);
    ctx.setTransform(span,0,0,span,0,0);
    const texture=bank(i);
    ctx.drawImage(texture,x-Math.ceil(x/size)*size,y);
  }
  ctx.globalAlpha=1;
  ctx.imageSmoothingEnabled=false;
  ctx.setTransform(1,0,0,1,0,0);
}
