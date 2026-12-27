// Reads the packed number files made by tools/people: a table of contents, then plain arrays.
const KIND = { f4: Float32Array, i2: Int16Array, u2: Uint16Array, i1: Int8Array, u1: Uint8Array, u4: Uint32Array };
export function unpack(buf) {
  const n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), out = { ...head }; delete out.at;
  for (const [k, [t, o, c]] of Object.entries(head.at)) out[k] = new KIND[t](buf, 4 + n + o, c); return out;
}
export const fetchBuf = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(`${u}: ${r.status}`); return r.arrayBuffer(); };
