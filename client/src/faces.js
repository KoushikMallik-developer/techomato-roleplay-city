// Portraits of citizens with a look of their own are drawn on this device, by the game (engine/booth.js). The lists only ask here.
import { PRESETS } from '../../shared/looks.js';
import { outfitOf } from '../../shared/clothes.js';
export const faces = { get: null, own: new Map() }; // own: pictures that are there already, look by look
export const hasFile = (look) => Object.hasOwn(PRESETS, look);
export async function faceOf(look) { if (faces.own.has(look)) return faces.own.get(look); const src = await faces.get?.(look, outfitOf({ look, wear: { t: 'top1' } })); if (src) { if (faces.own.size > 200) faces.own.delete(faces.own.keys().next().value); faces.own.set(look, src); } return src || null; }
