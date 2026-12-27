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
export function renderer(W,H){const canvas=glCanvas(W,H);canvas.addEventListener??=()=>{};canvas.removeEventListener??=()=>{};canvas.style??={};const r=new THREE.WebGLRenderer({canvas,antialias:true});r.setSize(W,H,false);return r}
export async function shot(r,file){const g=r.getContext();const W=g.drawingBufferWidth,H=g.drawingBufferHeight;const px=new Uint8Array(W*H*4);g.readPixels(0,0,W,H,g.RGBA,g.UNSIGNED_BYTE,px);await sharp(px,{raw:{width:W,height:H,channels:4}}).flip().removeAlpha().png().toFile(file)}
export function hdr(p){const b=fs.readFileSync(p);const d=new RGBELoader().parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.length));const t=new THREE.DataTexture(d.data,d.width,d.height,THREE.RGBAFormat,d.type);t.mapping=THREE.EquirectangularReflectionMapping;t.minFilter=t.magFilter=THREE.LinearFilter;t.flipY=true;t.needsUpdate=true;return t}
// image decode for GLTFLoader: decode to a canvas
export async function decode(buf){const e=buf.length>12&&buf.toString('latin1',8,12)==='WEBP';if(e){const {data,info}=await sharp(buf).ensureAlpha().raw().toBuffer({resolveWithObject:true});return {width:info.width,height:info.height,data:new Uint8Array(data)}}const i=await loadImage(buf);const c=createCanvas(i.width,i.height);const x=c.getContext('2d');x.drawImage(i,0,0);const d=x.getImageData(0,0,i.width,i.height);return {width:i.width,height:i.height,data:new Uint8Array(d.data.buffer.slice(0))}}
globalThis.Image=class{set src(v){this.height=1;queueMicrotask(()=>this.onload?.())}};
globalThis.createImageBitmap=async(blob)=>decode(Buffer.from(await blob.arrayBuffer()));
Object.defineProperty(THREE.Texture.prototype,'isDataTexture',{get(){return !this.isDataArrayTexture&&ArrayBuffer.isView(this.source?.data?.data)},set(){},configurable:true});
THREE.TextureLoader.prototype.load=function(url,ok,_,err){const t=new THREE.Texture();(async()=>{const d=await decode(fs.readFileSync(url));t.image=d;t.flipY=true;t.needsUpdate=true;ok?.(t)})().catch(e=>err?err(e):console.error(e));return t};
export {THREE,fs,sharp};
