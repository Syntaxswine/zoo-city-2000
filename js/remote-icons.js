// Small, self-contained illustrations for the build palette. The ink outline
// stays the same on paper and on selected tools. Plain fills add the lit face
// and shadow without putting an extra line around every detail at 24 px.
const ink = "#263e39", ivory = "#fff3d1", gold = "#f2c357", ochre = "#d79437";
const copper = "#c87943", brick = "#bd5041", wood = "#935732", wine = "#843c41";
const leaf = "#90b757", pine = "#42815c", teal = "#347674";
const blue = "#437fa9", glass = "#a3d7e2", slate = "#506372", steel = "#96a5a7";

const shape = (fill, d) => `<path fill="${fill}" d="${d}"/>`;
const flat = (fill, d) => `<path fill="${fill}" stroke="none" d="${d}"/>`;
const line = (d, stroke = ink) => `<path stroke="${stroke}" d="${d}"/>`;
const disk = (fill, x, y, r) => `<circle fill="${fill}" cx="${x}" cy="${y}" r="${r}"/>`;

const icons = Object.freeze({
  R: [
    shape(copper, "M16 3h3v7h-3Z"),
    shape("#d3df98", "M4 11l8-7 8 7v10H4Z"),
    flat(leaf, "M5 13l7-6 7 6v2l-7-5-7 5Z"),
    shape(pine, "M1.5 11 12 2l10.5 9-2.5 2-8-7-8 7Z"),
    shape(wood, "M10 21v-7h4v7Z"),
    flat(teal, "M6 15h2v3H6zm10 0h2v3h-2Z"),
  ],
  C: [
    shape(blue, "M4 8h16v13H4Z"),
    shape(glass, "M6 12h6v6H6zm8 0h4v9h-4Z"),
    line("M7.5 15.5 10 13", ivory),
    shape(blue, "M5 4h14l3 5q-2 3-4 0-2 3-4 0-2 3-4 0-2 3-4 0-2 3-4 0Z"),
    flat(ivory, "M8 4.7h2.4L9.5 9q-1.5 1.6-3 0zm5.6 0H16L17.5 9q-1.5 1.6-3 0Z"),
  ],
  I: [
    shape(copper, "M16 3h4l1 16h-6Z"),
    flat(ivory, "M16.5 5h3v2h-3Z"),
    shape(gold, "M2 21V11l7-5v5l7-5v8h6v7Z"),
    flat(ochre, "M3 19h12v-4h6v5H3Z"),
    flat(ink, "M5 14h3v3H5zm5 0h3v3h-3zm6 2h3v5h-3Z"),
  ],
  market: [
    shape(ivory, "M8 13l3 3-4 4q.5 3-2.5 2c-1.1 0-1.5-1-1.5-2-3 0-2.5-4 1-3Z"),
    shape(wine, "M7 9c6-7 10-8 14-4 4 5-2 13-9 14-5 1-9-5-5-10Z"),
    shape(brick, "M7 8c4-6 10-8 13-4 3 4-3 11-9 12-5 .5-7-4-4-8Z"),
    disk(ivory, 15, 7.5, 2.2),
    line("M9 10q-1 3 2 3", "#f4b38e"),
  ],
  largeMarket: [
    shape(ochre, "M2 10h20v11H2Z"),
    shape(ivory, "M7 20V9h10v11Z"),
    shape(wine, "M1 10l3-5h16l3 5Z"),
    shape(brick, "M5 10V7l7-5 7 5v3Z"),
    flat(ink, "M3 12h2v6H3zm16 0h2v6h-2Z"),
    shape(brick, "M9 15q2-5 5-3t-1 6q-5 2-4-3Z"),
    disk(ivory, 13.1, 14.2, 1),
    flat(gold, "M12 4.5 14.2 7 12 9 9.8 7Z"),
  ],
  road: [
    shape(slate, "M7 3h10l5 18H2Z"),
    flat(steel, "M7.5 4h1L5 20H3zm8 0h1L21 20h-2Z"),
    flat(gold, "M11.5 4h1v3h-1zM11.3 9h1.4v4h-1.4zM11 15h2v5h-2Z"),
  ],
  footpath: [
    shape(leaf, "M2 10 12 5l10 5v9l-10 3-10-3Z"),
    shape("#e6bc77", "M10 5h4c9 5-9 8 3 15l-5 2-5-1c-5-7 13-11 3-16Z"),
    line("M12 17l-.5-1.4M10 14l.6-1.2M14 11l.8-1.3", wood),
    line("M5 4v8"), shape(ivory, "M3 3h6l2 2-2 2H3Z"),
    line("M18 16l1-3m0 3 1.5-2", pine),
  ],
  wall: [
    shape("#d68a5e", "M2 6h20v14H2Z"),
    flat(brick, "M3 11h5v4H3zm11-4h7v3h-7zm0 9h7v3h-7Z"),
    line("M2 10.5h20M2 15h20M13 6v4.5M8 11v4m9-4v4m-4 0v5"),
    shape("#d5b98c", "M2 6l2-2h17l1 2Z"),
  ],
  rail: [
    shape(copper, "M5 4h14v2H5ZM4 10h16v2.5H4ZM2 17h20v3H2Z"),
    shape(steel, "M8 2h1.5L6 22H3.5zM16 2h-1.5L18 22h2.5Z"),
  ],
  railYard: [
    shape(brick, "M2 19V8L8 4l4 3 4-3 6 4v11Z"),
    shape(slate, "m1 8 7-5 4 3 4-3 7 5-1 2-6-4-4 3-4-3-6 4Z"),
    shape(ink,"M5 19v-6a3 3 0 0 1 6 0v6Zm9 0v-6a3 3 0 0 1 6 0v6Z"),
    flat(ochre,"M5.5 14h5v4h-5ZM14.5 13h5v2h-5Z"),
    disk(ivory,8,15.7,.9),
    line("m6 18-2 4m6-4 1 4m4-4-1 4m5-4 2 4"),
  ],
  freightYard: [
    shape(brick, "M3 17V8L10 3l7 5v9Z"),
    shape(slate, "M1 8 10 2l9 6-1 2-8-5-8 5Z"),
    flat(ivory, "M7 8h6v2H7Z"),
    line("M2 22h20"),
    disk(slate,6,19,2), disk(slate,18,19,2),
    shape(wood, "M2 12h13v6H2Z"),
    line("M5 13v4m3-4v4",gold),
    shape(ochre, "M12 9h10v10H12Z"),
    line("m13 10 8 8m-8 0 8-8",wood),
  ],
  passengerStation: [
    shape(ivory, "M2 11h20v9H2Z"),
    shape(teal, "M1 12l3-4h16l3 4Z"),
    shape(ivory, "M7 20V8a5 5 0 0 1 10 0v12Z"),
    disk(gold,12,7,3.8),
    line("M12 5v2l1.5 1"),
    shape(glass, "M9 20v-4a3 3 0 0 1 6 0v4Z"),
    line("M12 14v6m-7-6v3m14-3v3M1 20h22M6 22h12"),
  ],
  station: [
    shape(ivory, "M6 5C1 3 7 0 9 2c2-3 7 0 4 2Z"),
    shape(slate, "M3 5h5L7 9H4Z"),
    shape(teal, "M3 9h11V6h7v10H3Z"),
    shape(copper, "M13 4h9v2h-9Z"),
    flat(glass, "M16 7h3v4h-3Z"),
    line("M4 11h8", gold),
    shape(brick, "M3 15h19v2H5l-4 2Z"),
    disk(steel, 7, 18, 2.5), disk(slate, 13, 18, 3), disk(slate, 19, 18, 3),
    line("M12 18h7", ivory),
    line("M2 22h20"),
  ],
  tree: [
    shape(leaf, "M5 16C1 15 1 9 5 8 5 0 17 0 18 7c6 1 5 10-1 10H8Z"),
    flat(pine, "M4 13q5 2 9-2 4-4 2-7l2 4q4 0 4 4-1 5-8 4l-7-1Z"),
    shape(copper, "M9 22q2-3 2-7l-3-4 4 3 4-4-3 6q0 4 2 6Z"),
  ],
  park: [
    flat(leaf, "M1 20q3-5 11-4 9 0 11 4l-11 2Z"),
    line("M7 8v6m10-6v6M6 15l-1 5m13-5 1 5"),
    shape(copper, "M4 5h16v6H4Z"),
    line("M5 8h14", gold),
    shape(ochre, "M2 13h20v3H2Z"),
  ],
  largePark: [
    shape(leaf, "m1 17 11-4 11 4-11 5Z"),
    shape(pine, "M2 15l3-5H3l5-8 5 8h-2l3 5Z"),
    disk("#a2bd5c", 17, 10, 5),
    line("M8 15v2m9-7v7m0-4 2-2"),
    flat(blue, "M9 18q5-2 8 .5l-5 2Z"),
  ],
  zoo: [
    shape(copper, "M3 21V10a9 9 0 0 1 18 0v11Z"),
    shape(slate, "M6 21V11a6 6 0 0 1 12 0v10Z"),
    line("M9 7v13m3-14v14m3-13v13M7 13h10", "#c6d4d5"),
    shape(ochre, "M10 2h4v5h-4Z"),
    line("M2 21h20"),
  ],
  centre: [
    shape(steel, "M4 21V9l8-4 8 4v12Z"),
    shape(teal, "M2 10V7l10-5 10 5v3L12 5Z"),
    flat(ink, "M6 13h2v4H6zm10 0h2v4h-2zm-6 2h4v6h-4Z"),
    disk(ivory, 12, 10, 3),
    line("M10.5 10h3", wine),
  ],
  police: [
    shape(blue, "m12 2 9 3v6q0 7-9 11-9-4-9-11V5Z"),
    flat("#35557c", "M12 3v18q8-4 8-10V6Z"),
    shape(gold, "m12 5 2 4 4.5.5-3.3 3.2.8 4.6-4-2.2-4 2.2.8-4.6-3.3-3.2L10 9Z"),
  ],
  fire: [
    shape(brick, "M8 12C5 8 13 7 11 1q6 3 5 11 3-2 2-5c7 7 3 15-6 15-7 0-11-7-6-14q0 3 2 4Z"),
    flat(gold, "M12 21q-6-2-3-7l1 2q3-3 3-6 7 8-1 11Z"),
  ],
  inspect: [
    shape(copper, "m13 16 3-3 6 6-3 3Z"),
    disk(gold, 10, 10, 8),
    disk(glass, 10, 10, 5.6),
    line("M7 10q0-3 3-3", ivory),
  ],
  bulldoze: [
    shape(gold, "M3 16V5h8l2 5h3v6Z"),
    shape(glass, "M5 10V7h5l1 3Z"),
    shape(slate, "M5 20a3 3 0 0 1 0-6h8a3 3 0 0 1 0 6Z"),
    line("M5 17h8", steel),
    shape(ochre, "M15 14h4v3h-4ZM18 19V9h3q-2 5 1 11h-4Z"),
    line("M2 5h10m3 5V7"),
  ],
  camera: [
    line("M9 13v6H3m0-3v6"),
    shape(slate, "M3 11 6 5l15 6-3 7Z"),
    shape(glass, "M18 11l4 1-3 6-4-1Z"),
    shape(steel, "M2 10 5 3l17 6-5 2-2 4Z"),
    line("M6 6l9 3.5", ivory),
  ],
  library: [
    shape(wine, "M2 5h20v15H2Z"),
    shape(ivory, "M3 4q6-1 9 2 3-3 9-2v13q-6-1-9 2-3-3-9-2Z"),
    line("M12 6v13"),
    line("M6 8l3 .5M6 11l3 .5m6-3 3-.5m-3 3.5 3-.5", "#b9945d"),
  ],
  university: [
    shape(blue, "M5 10v6q7 6 14 0v-6Z"),
    shape(slate, "M1 9l11-6 11 6-11 6Z"),
    line("M12 9 3 10v7", gold),
    shape(ochre, "m3 15 1.5 5h-3Z"),
  ],
  gallery: [
    shape(gold, "M2 3h20v18H2Z"),
    shape(glass, "M5 6h14v12H5Z"),
    disk(ivory, 15, 9, 1.5),
    shape(pine, "m5 15 5-5 4 5 3-2 2 2v3H5Z"),
  ],
  amphitheater: [
    shape("#d59e79", "M2 10c0-5 20-5 20 0v7q-10 8-20 0Z"),
    shape(wood, "M2 10c0-5 20-5 20 0S2 15 2 10Z"),
    flat(ink, "M4 17v-2a1 1 0 0 1 2 0v3zm4 2v-3a1 1 0 0 1 2 0v3zm6 0v-3a1 1 0 0 1 2 0v3zm4-1v-3a1 1 0 0 1 2 0v2Z"),
    line("M5 10V3m14 7V3"),
    shape(brick, "M5 2l5 2-5 2Z"),
    shape(gold, "M19 2l-5 2 5 2Z"),
  ],
  farm: [
    shape(brick, "M3 21V11l3-6 6-3 6 3 3 6v10Z"),
    shape(slate, "M1 11l4-6 7-3 7 3 4 6h-3l-3-4-5-2-5 2-3 4Z"),
    shape(wood, "M7 21V11h10v10Z"),
    line("m8 12 8 8m0-8-8 8", ivory),
    flat(gold, "M10 7h4v2h-4Z"),
  ],
  cemetery: [
    shape(steel, "M5 19V9a7 7 0 0 1 14 0v10Z"),
    flat("#c8d2cf", "M6 17V9q1-6 6-6 4 0 5 4Z"),
    line("M12 6v8M9 9h6"),
    shape(pine, "M3 18h18v3H3Z"),
  ],
  sanitation: [
    shape(brick, "M3 13 4 2h3l1 11Zm6 0 1-9h3l1 9Z"),
    line("M4.5 5h2M10.5 7h2", ivory),
    shape(copper, "M2 11h13v9H2Z"),
    flat(ink, "M4 13h3v4H4zm5 0h3v4H9Z"),
    shape(gold, "M16 17V6h6v2h-4v9Z"),
    line("M21 8v4"),
    shape(wood, "M1 21l4-5 4 1 4-4 4 2 2-1 4 7Z"),
    flat(ochre, "m5 17 3 1-3 1Zm6 0 2-3 3 2Z"),
  ],
  delivery: [
    shape(ivory, "M2 6a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v2h3l3 5q2 0 2 3v2H2Z"),
    flat(teal, "M3 14h18v3H3Z"),
    shape(glass, "M14 8h3l3 5h-6Z"),
    shape(gold, "M5 7h6v5H5Z"), line("M8 7v2"),
    disk(ink, 6, 18, 2.5), disk(ink, 18, 18, 2.5),
    disk(ivory, 6, 18, .7), disk(ivory, 18, 18, .7),
  ],
  warehouse: [
    shape(copper, "M2 8 12 2l10 6v10H2Z"), shape(ivory, "M6 18V9h12v9Z"),
    shape(wine, "M1 8l11-6 11 6-1 2-10-5-10 5Z"),
    shape(steel, "M1 11h12v8H1Z"), flat(ivory, "M2 12h10v2H2Z"),
    shape(brick, "M14 12h4l4 4v3h-8Z"), flat(glass, "M15 13h2.5l2 2H15Z"),
    line("M1 18h20"), disk(ink, 4, 19, 2), disk(ink, 9, 19, 2), disk(ink, 18, 19, 2),
  ],
  garbage: [
    shape("#d0a756", "M1 6 4 4h9v12H3Z"),
    flat("#a87a2e", "M2 8h10v2H2zm1 4h9v2H3Z"),
    shape(teal, "M13 7h6v5l3 1v4H3v-2h10Z"),
    shape(ivory, "M12 7l1-2h6l1 2Z"),
    flat(glass, "M14.5 8H18v4h-3.5Z"),
    line("M20 14h1", gold),
    disk(ink, 6, 17.5, 3), disk(ink, 18, 17.5, 3),
    flat(steel, "M4.8 16.3h2.4v2.4H4.8Zm12 0h2.4v2.4h-2.4Z"),
  ],
  doctor: [
    line("M8 13v3a5 5 0 0 0 10 0v-3"),
    shape(teal, "M3 4h2v4a3 3 0 0 0 6 0V4h2v4a5 5 0 0 1-10 0Z"),
    disk(gold, 5, 4, 1.6),
    disk(gold, 11, 4, 1.6),
    disk(brick, 18, 11, 3),
    flat(ivory, "M17 10h2v2h-2Z"),
  ],
  hospital: [
    shape(glass, "M2 21V9h20v12Z"),
    shape(ivory, "M6 21V3h12v18Z"),
    flat(brick, "M10.5 5h3v2.5H16v3h-2.5V13h-3v-2.5H8v-3h2.5Z"),
    shape(teal, "M10 21v-6h4v6Z"),
    line("M3 13h2m-2 3h2m14-3h2m-2 3h2"),
  ],
  governor: [
    shape("#e8cd9c", "M4 10h16v10H4Z"),
    shape(teal, "M2 10l10-6 10 6Z"),
    shape(ochre, "M2 19h20v2H2Z"),
    line("M7 11v7m10-7v7M12 4V1"),
    flat(ink, "M10 19v-4a2 2 0 0 1 4 0v4Z"),
    flat(brick, "M13 1h5l-1 1.5L18 4h-5Z"),
  ],
  interview: [
    shape(teal, "M7 9h15v10h-2v3l-5-3H7Z"),
    shape(ivory, "M2 3h17v12h-8l-6 4v-4H2Z"),
    line("M6 7h9M6 11h6"),
  ],
  collect: [
    shape(blue, "M2 20v-3a7 6 0 0 1 14 0v3Z"),
    disk("#e0a769", 9, 7, 4),
    shape(gold, "M11 14h6v-3l6 5-6 5v-3h-6Z"),
  ],
});

export function remoteIcon(id) {
  if (!Object.hasOwn(icons, id)) throw new Error(`Missing remote icon: ${id}`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="${ink}" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${icons[id].join("")}</svg>`;
}
