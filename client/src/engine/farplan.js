// The net of heights that is seen from far away: a knot every 48 metres, so two fit into a square of the city, and 16 more squares of land around the world.
const P = 96, OUT = 16;
export const FAR = { step: P / 2, x0: -(45.5 + OUT) * P, z0: -(44.5 + OUT) * P, nx: (91 + 2 * OUT) * 2 + 1, nz: (86 + 2 * OUT) * 2 + 1 };
