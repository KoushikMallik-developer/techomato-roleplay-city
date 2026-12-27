// What a car reflects: the sky above, but also the road, houses and trees around it. Three small pictures, made once while the city loads.
import * as THREE from 'three';

const seed = (n) => { const x = Math.sin(n * 12.9898) * 43758.5453; return x - Math.floor(x); };
const LOOK = { day: { road: '#5a5b5d', walk: '#a7a298', wall: ['#cbbfa8', '#a8765c', '#d8d4ca', '#8f9499', '#b89c7a'], glass: '#5d7486', tree: '#4d5a40', k: 1.3 }, sunset: { road: '#2b2628', walk: '#5e5048', wall: ['#8a6a55', '#6e4638', '#94806f', '#54525a', '#7a5a44'], glass: '#c98c5a', tree: '#232c18', k: 0.8 }, night: { road: '#1c1e25', walk: '#34343a', wall: ['#39363a', '#3a2e2c', '#404044', '#2f3138', '#3a332c'], glass: '#ffca7a', tree: '#12161a', k: 1 } };
export function streets(renderer, sky) {
  const pm = new THREE.PMREMGenerator(renderer), out = {}, box = new THREE.BoxGeometry(1, 1, 1), ball = new THREE.SphereGeometry(1, 10, 8), ring = new THREE.CircleGeometry(60, 40).rotateX(-Math.PI / 2);
  for (const [name, L] of Object.entries(LOOK)) {
    const s = new THREE.Scene(), mat = (c, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k * L.k), toneMapped: false }), put = (g, m, x, y, z, a, b, c) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.scale.set(a, b, c); s.add(o); }; s.background = sky.env[name]; s.backgroundIntensity = name === 'day' ? 1.5 : 1;
    const road = mat(L.road), walk = mat(L.walk), glass = mat(L.glass, name === 'night' ? 1.6 : 1), tree = [mat(L.tree), mat(L.tree, 1.3)], walls = L.wall.map((c) => [mat(c), mat(c, 0.55)]);
    put(ring, road, 0, -1, 0, 1, 1, 1); for (const e of [-1, 1]) { put(box, walk, e * 9, -0.98, 0, 5, 0.1, 110);
      for (let i = 0, z = -52; z < 52; i++) { const w = 9 + seed(i + e * 7) * 9, h = 4 + seed(i * 3 + e) * 6, m = walls[Math.floor(seed(i * 5 + e * 2) * 5)][e > 0 ? 0 : 1], x = e * (17 + seed(i * 9) * 4); put(box, m, x, h / 2 - 1, z + w / 2, 6, h, w - 0.6); for (let y = 1.6; y < h - 2; y += 3.1) put(box, name === 'night' && seed(i + y) > 0.5 ? m : glass, x - e * 3.02, y - 0.4, z + w / 2, 0.05, 1.5, w - 2.4); z += w; }
      for (let i = 0; i < 9; i++) { const z = -46 + i * 11 + seed(i + e) * 3; put(ball, tree[i % 2], e * 9.6, 3.1, z, 2, 1.9, 2.1); put(box, tree[0], e * 9.6, 0.4, z, 0.25, 3, 0.25); } if (name === 'night') for (let i = 0; i < 6; i++) put(ball, mat('#ffd9a0', 14), e * 7, 5.4, -42 + i * 17, 0.35, 0.2, 0.35); }
    for (const e of [-1, 1]) for (let i = 0; i < 9; i++) put(ball, tree[i % 2], -24 + i * 6, 2, e * (48 + seed(i) * 5), 4, 4 + seed(i * 2) * 3, 3);
    out[name] = pm.fromScene(s, 0.012, 0.1, 200).texture; s.traverse((o) => o.material?.dispose?.());
  }
  box.dispose(); ball.dispose(); ring.dispose(); pm.dispose(); return out;
}
