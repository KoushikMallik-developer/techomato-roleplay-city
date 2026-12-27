// node places.js [names] : the pictures of places used in the windows of the game, drawn from the city itself -> public/assets/ui/place and city.webp. Run it again when a building changes
import { THREE, renderer, shot, hdr, fs } from './headless.js'; import sharp from 'sharp';
import { Materials } from '../../client/src/engine/materials.js'; import { CityView } from '../../client/src/engine/cityview.js'; import { Sky } from '../../client/src/engine/sky.js'; import { Cars } from '../../client/src/engine/cars.js'; import { farFiles, farReady } from './farfiles.js'; import { toWorld, SITES } from '../../shared/city.js';
const ROOT = new URL('../../public', import.meta.url).pathname, W = 1440, H = 810, r = renderer(W, H); r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; fs.mkdirSync(`${ROOT}/assets/ui/place`, { recursive: true });
const scene = new THREE.Scene(), mats = new Materials({ base: ROOT }), sky = new Sky({ scene, renderer: r, shadow: 4096, loadHdr: async (f) => hdr(`${ROOT}/assets/sky/${f}.hdr`) }); await sky.ready; const cars = new Cars({ far: 2 }), city = new CityView({ base: ROOT, loadFar: farFiles, scene, mats, cars, radius: 2 }); const far = await farReady(city, sky); const cam = new THREE.PerspectiveCamera(46, W / H, 0.1, 1800);
// site, then where the camera stands and what it looks at, both in metres from the middle of the building with its front to +z, and the hour
const S = {
  medical: ['hospital', [25, 2.6, 31], [-9, 9, -6]], police: ['police', [24, 2.4, 30], [-8, 7.8, -6]], fire: ['fire', [23, 2.4, 28], [-9, 7, -4]], gov: ['cityhall', [21, 3.2, 37], [-3, 9.6, -6]], roads: ['roads', [21, 2.2, 21], [-8, 4.6, -4]], utility: ['works', [8, 3, 34], [-9, 7.4, -4]], transport: ['station', [15, 2.4, 19], [-6, 5, -4]], school: ['school', [7, 2.4, 28], [-4, 6.2, -6]],
  courier: ['courier', [20, 2.2, 21], [-8, 4.6, -4]], bank: ['bank', [-20, 2.6, 30], [4, 8, -4]], dealer: ['dealer', [4, 2, 25], [-12, 3, 0]], sports: ['sports', [32, 6, 40], [-6, 1.5, -4]], hotel: ['hotel', [13, 2.4, 23], [-3, 9.4, -4]], agency: ['agency', [9, 2.6, 19], [-1, 3.6, -2]], flats: ['flats', [14, 2.4, 25], [-3, 11, -4]], store: ['store', [8, 2.2, 17], [-1.4, 3.4, -2]], fbi: ['fbi', [16, 3, 56], [-4, 11, 10]],
  gunshop: ['gunshop', [9, 2.6, 19], [-1, 3.6, -2]], city: ['hotel', [-150, 118, 235], [50, 52, -60], 18.1],
};
const own = sky.update.bind(sky); for (const n of process.argv[2]?.split(',') || Object.keys(S)) {
  const q = SITES[S[n][0]], big = Math.min(q.d, 90) / 2, [, p = [-big * 0.55, 4.6, big + 6], l = [big * 0.06, 5.4, 0], hour] = S[n], to = ([x, y, z]) => { const [a, b] = toWorld(q, x, z); return [a, q.y + y, b]; }, P = to(p), L = to(l);
  // the hour at which the sun lights the front from the side
  const h = hour ?? [8.6, 9.4, 10.2, 11, 12, 13, 14, 15, 15.8, 16.4].map((t) => { own(t, new THREE.Vector3(...L), 60); const d = sky.u.sunDir.value, f = Math.sin(q.h) * d.x + Math.cos(q.h) * d.z, e = Math.cos(q.h) * d.x - Math.sin(q.h) * d.z; return [t, -Math.abs(f - 0.55) + Math.min(0.25, Math.abs(e)) - (d.y < 0.35 ? 0.15 : 0)]; }).sort((a, b) => b[1] - a[1])[0][0];
  let k = 0; while (!city.update(L[0], L[2], 9) && k++ < 400); await mats.ready(); await new Promise((e) => setTimeout(e, 250)); k = 0; while (!city.update(L[0], L[2], 9) && k++ < 400); await mats.ready();
  cam.position.set(...P); cam.lookAt(...L); own(h, new THREE.Vector3(...L), 60); mats.setNight(sky.night); city.trees?.setNight?.(sky.night); city.animate?.(1000.4); far.light(sky); for (let i = 0; i < 2; i++) far.paint(r, scene, cam);
  const f = `/tmp/shots/pl_${n}.png`; await shot(r, f); if (!process.env.TRY) await sharp(f).resize(n === 'city' ? 1440 : 960).webp({ quality: n === 'city' ? 80 : 74 }).toFile(`${ROOT}/assets/ui/${n === 'city' ? '' : 'place/'}${n}.webp`); console.log(n);
}
process.exit(0);
