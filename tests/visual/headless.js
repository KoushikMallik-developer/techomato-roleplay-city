// Draws the real game code in Node, without a browser (headless-gl + a canvas library). Used for screenshots during development.
import * as THREE from 'three';
import { createCanvas as glCanvas } from 'gl';
import { createCanvas, loadImage, ImageData, GlobalFonts } from '@napi-rs/canvas';
for (const [f, n] of [['bricolage-grotesque', 'Bricolage Grotesque']]) for (const w of [600, 700, 800]) { const p = new URL(`../../node_modules/@fontsource/${f}/files/${f}-latin-${w}-normal.woff2`, import.meta.url).pathname; if (fs.existsSync(p)) GlobalFonts.registerFromPath(p, n); }
for (const w of [500, 600, 700]) GlobalFonts.registerFromPath(new URL(`../../public/assets/fonts/barlow-condensed-latin-${w}-normal.woff2`, import.meta.url).pathname, 'Barlow Condensed');
for (const w of [500, 600, 700]) GlobalFonts.registerFromPath(new URL(`../../public/assets/fonts/barlow-condensed-latin-${w}-normal.woff2`, import.meta.url).pathname, 'Barlow Condensed');
import sharp from 'sharp'; import fs from 'fs';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
globalThis.self??=globalThis; globalThis.window??=globalThis;
globalThis.ImageData=ImageData;
const mkc=()=>{const c=createCanvas(64,64);c.addEventListener=()=>{};c.style={};return c};
globalThis.document={createElement:mkc,createElementNS:mkc};
export function renderer(W,H,o={}){const canvas=glCanvas(W,H);canvas.addEventListener??=()=>{};canvas.removeEventListener??=()=>{};canvas.style??={};const r=new THREE.WebGLRenderer({canvas,antialias:true,...o});r.setSize(W,H,false);return r}
export async function shot(r,file){const g=r.getContext();const W=g.drawingBufferWidth,H=g.drawingBufferHeight;const px=new Uint8Array(W*H*4);g.readPixels(0,0,W,H,g.RGBA,g.UNSIGNED_BYTE,px);await sharp(px,{raw:{width:W,height:H,channels:4}}).flip().removeAlpha().png().toFile(file)}
export function hdr(p){const b=fs.readFileSync(p);const d=new RGBELoader().parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.length));const t=new THREE.DataTexture(d.data,d.width,d.height,THREE.RGBAFormat,d.type);t.mapping=THREE.EquirectangularReflectionMapping;t.minFilter=t.magFilter=THREE.LinearFilter;t.flipY=true;t.needsUpdate=true;return t}
// image decode for GLTFLoader: decode to a canvas
export async function decode(buf){const e=buf.length>12&&buf.toString('latin1',8,12)==='WEBP';if(e){const {data,info}=await sharp(buf).ensureAlpha().raw().toBuffer({resolveWithObject:true});return {width:info.width,height:info.height,data:new Uint8Array(data)}}const i=await loadImage(buf);const c=createCanvas(i.width,i.height);const x=c.getContext('2d');x.drawImage(i,0,0);const d=x.getImageData(0,0,i.width,i.height);return {width:i.width,height:i.height,data:new Uint8Array(d.data.buffer.slice(0))}}
globalThis.Image=class{set src(v){this.height=1;queueMicrotask(()=>this.onload?.())}};
globalThis.createImageBitmap=async(blob)=>decode(Buffer.from(await blob.arrayBuffer()));
Object.defineProperty(THREE.Texture.prototype,'isDataTexture',{get(){return !this.isDataArrayTexture&&ArrayBuffer.isView(this.source?.data?.data)},set(){},configurable:true});
// the game's own loader (engine/load.js) asks for the bare picture
THREE.ImageLoader.prototype.load=function(url,ok,_,err){const f=url.startsWith('/assets')?new URL('../../public'+url,import.meta.url).pathname:url;decode(fs.readFileSync(f)).then(ok,(e)=>err?err(e):console.error(e))};
THREE.TextureLoader.prototype.load=function(url,ok,_,err){const t=new THREE.Texture();(async()=>{const d=await decode(fs.readFileSync(url));t.image=d;t.flipY=true;t.needsUpdate=true;ok?.(t)})().catch(e=>err?err(e):console.error(e));return t};
import { Pictures } from '../../client/src/engine/load.js'; Pictures.prototype.load = THREE.TextureLoader.prototype.load;
export {THREE,fs,sharp};

// the picture without its ground, for the windows of the game. fit: as large as the frame allows, measured on the thing itself and not on its shadow
export async function cutout(r, file, w, h, { fit = false, quality = 84 } = {}) {
  const g = r.getContext(), W = g.drawingBufferWidth, H = g.drawingBufferHeight, px = new Uint8Array(W * H * 4); g.readPixels(0, 0, W, H, g.RGBA, g.UNSIGNED_BYTE, px);
  for (let i = 0; i < px.length; i += 4) { const a = px[i + 3]; if (a && a < 255) for (let k = 0; k < 3; k++) px[i + k] = Math.min(255, (px[i + k] * 255) / a); } // the colours come multiplied by how solid they are
  const raw = async (q, W2, H2) => sharp(await q.raw().toBuffer(), { raw: { width: W2, height: H2, channels: 4 } }); let im = await raw(sharp(px, { raw: { width: W, height: H, channels: 4 } }).flip(), W, H);
  if (fit) {
    let x0 = W, x1 = 0, y0 = H, y1 = 0; for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (px[(y * W + x) * 4 + 3] > 150) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, H - y); y1 = Math.max(y1, H - y); }
    const cw = Math.round(Math.max((x1 - x0) * 1.12, ((y1 - y0) * 1.12 * w) / h)), ch = Math.round((cw * h) / w), l = Math.round((x0 + x1 - cw) / 2), t = Math.round((y0 + y1 - ch) / 2), e = { left: Math.max(0, -l), top: Math.max(0, -t), right: Math.max(0, l + cw - W), bottom: Math.max(0, t + ch - H), background: { r: 0, g: 0, b: 0, alpha: 0 } };
    im = (await raw(im.extend(e), W + e.left + e.right, H + e.top + e.bottom)).extract({ left: l + e.left, top: t + e.top, width: cw, height: ch });
  } else if (w / h < W / H) im = im.extract({ left: Math.round((W - (H * w) / h) / 2), top: 0, width: Math.round((H * w) / h), height: H });
  await im.resize(w, h, { kernel: 'lanczos3' }).webp({ quality, alphaQuality: 90 }).toFile(file);
}
