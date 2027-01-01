// The game's procedural art only needs a canvas factory. All pixels come from Skia.
import { createCanvas, ImageData } from "@napi-rs/canvas";

globalThis.ImageData = ImageData;
globalThis.document = {
  createElement(tag) {
    if (tag !== "canvas") throw new Error("Unsupported drawing surface " + tag);
    return createCanvas(1, 1);
  }
};

export function surface(width, height) {
  const canvas = createCanvas(width, height);
  Object.defineProperties(canvas, {
    clientWidth: { value: width, writable: true },
    clientHeight: { value: height, writable: true }
  });
  return canvas;
}

// The Windows back buffer expects little-endian BGRX, while Skia provides RGBA.
// Never swap bytes in-place. A cached image may be reused on a later frame.
export function pixels(canvas) {
  const src = canvas.data();
  const rgba = new Uint32Array(src.buffer, src.byteOffset, src.length / 4);
  const out = Buffer.allocUnsafe(src.length);
  const bgr = new Uint32Array(out.buffer, out.byteOffset, rgba.length);
  for (let i = 0; i < rgba.length; ++i) {
    const c = rgba[i];
    bgr[i] = (c & 0xff00ff00) | ((c & 255) << 16) | ((c >>> 16) & 255);
  }
  return out;
}
