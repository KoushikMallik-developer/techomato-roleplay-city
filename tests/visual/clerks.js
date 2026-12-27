// The faces of the receptionists for their window, drawn in what they wear: node clerks.js [id,id]
import { THREE, cutout } from './headless.js';
import { stage, person } from './figures.js';
import { outfitOf } from '../../shared/clothes.js'; import { RECEPTIONS } from '../../shared/reception.js';
const only = process.argv[2]?.split(','), W = 360, H = 420, GL = 2;
for (const r of Object.values(RECEPTIONS)) {
  if (only && !only.includes(r.id)) continue; const S = stage(W * GL, H * GL, { bg: null });
  S.s.children.filter((m) => m.isMesh).forEach((m) => { m.visible = false; }); const p = await person(S, { look: r.look, wear: Object.fromEntries(outfitOf(r, r.uniform).map(({ part, ...w }) => [part, w])), move: 'idle', smile: 0.5, ry: 0.18 }), pos = p.mesh.geometry.attributes.position, cap = outfitOf(r, r.uniform).some((q) => q.part === 'hat'); let y = 0; for (let i = 0; i < pos.count; i++) y = Math.max(y, pos.getY(i)); y -= cap ? 0.26 : 0.17; p.root.updateMatrixWorld(true);
  const c = new THREE.PerspectiveCamera(13, W / H, 0.05, 50); c.position.set(0, y + 0.03, 2.5); c.lookAt(0, y - 0.03, 0); S.r.render(S.s, c);
  await cutout(S.r, new URL(`../../public/assets/ui/thumbs/clerk_${r.id}.webp`, import.meta.url).pathname, 270, 315, { quality: 86 }); console.log(r.id);
}
process.exit(0);
