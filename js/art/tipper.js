// A municipal tipper on the same turning chassis as the street motorcars.
// Rotate the whole timber body about its tail hinge while the cab stays put.
// Two raised positions let the load slide out at the city dump.
export function tipperBody(panel, load, scale) {
  const angle = load === "lift" ? .31 : load === "tip" ? .59 : 0;
  const c = Math.cos(angle), s = Math.sin(angle);
  const point = ([x,y,z]) => [
    -5.95 + (x + 5.95)*c - (z - 4)*s/2.4, y,
    4 + (z - 4)*c + (x + 5.95)*s*2.4,
  ];
  const sheet = (ink, ...p) => panel(ink, ...p.map(point));
  function crate(x, r, y, b, z, h, top, side, end) {
    sheet(top, [x,y,h],[r,y,h],[r,b,h],[x,b,h]);
    for (const v of [y,b]) sheet(side,[x,v,z],[r,v,z],[r,v,h],[x,v,h]);
    for (const u of [x,r]) sheet(end,[u,y,z],[u,b,z],[u,b,h],[u,y,h]);
  }
  // Open bed, a clamped tailgate and brass battens. The dark floor is
  // visible once the collected sacks drop out.
  crate(-6.41,-.47,-2,2,3.64,4.58,"2","j","1");
  for (const sign of [-1, 1]) {
    const y = sign * 2.02;
    crate(-6.4,-.51,y-.08,y+.08,4.52,9.74,"V",sign === 1 ? "]" : "[","s");
    for (const z of [6,7.66]) sheet("}",[-6.41,y*1.045,z],[-.49,y*1.045,z],[-.49,y*1.045,z+.16],[-6.41,y*1.045,z+.16]);
    for (const x of [-6.42,-4.56,-2.63,-.84]) {
      crate(x,x+.24,y-.16,y+.16,4.2,10,"|","j","k");
      if (scale > 1) for (const h of [5.04,8.89])
        sheet("V",[x+.04,y*1.084,h],[x+.2,y*1.084,h],[x+.2,y*1.084,h+.38],[x+.04,y*1.084,h+.38]);
    }
    crate(-6.57,-.44,y-.16,y+.16,9.55,10.1,"l","j","j");
  }
  crate(-.77,-.43,-2.06,2.06,4.2,10.41,"|","j","k");
  crate(-6.58,-6.27,-2.06,2.06,4.16,8.3,"l","j","k");
  for (let v=-1.9;v<1.9;v+=.68)
    sheet("]",[-6.6,v,4.7],[-6.6,v+.3,4.7],[-6.6,v+.75,6.7],[-6.6,v+.45,6.7]);
  for (const z of [7.42,8.21]) crate(-6.68,-6.26,-2.07,2.07,z,z+.24,"|","j","j");
  if (load === "empty" || load === "tip") return;
  // Folded paper parcels, zinc cans and tied canvas sacks break the rim.
  crate(-6.17,-.89,-1.8,1.8,4.6,8.94,"1","2","<");
  const shift = load === "lift" ? -.65 : 0;
  for (const [x,y,r,h,a,b] of [[-5.25,-.87,.78,10.6,"*","^"],[-5.04,.85,.79,11,"R","Q"],
      [-3.24,-.54,1.02,11.64,"S","Q"],[-3.53,1.14,.62,10.2,"s","r"],[-1.74,.67,.74,11.3,"&",">"],
      [-1.62,-1.01,.58,10.9,"V","t"]]) {
    const u = x + shift;
    crate(u-r,u+r,y-r,y+r,8.12,h-1,b,b,"1");
    crate(u-r*.8,u+r*.8,y-r*.84,y+r*.84,h-1,h,a,b,b);
    if (a==="S" || a==="R") crate(u-.16,u+.23,y-.18,y+.18,h,h+.87,b,"T","Q");
  }
}
