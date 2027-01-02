// Soft "vinyl toy" shapes: blobs that melt into one another (distance fields), turned into one smooth skin with painted colours.
import * as THREE from 'three';
const C = new THREE.Color(), lerp = (a, b, t) => a + (b - a) * t, cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const col = h => { C.set(h); return [C.r, C.g, C.b]; };
const ell = (x, y, z, r) => { const a = x / r[0], b = y / r[1], c = z / r[2], k0 = Math.hypot(a, b, c), k1 = Math.hypot(a / r[0], b / r[1], c / r[2]); return k1 < 1e-9 ? -Math.min(...r) : k0 * (k0 - 1) / k1; };
const cap = (x, y, z, a, b, ra, rb) => { const ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2], h = cl((px * ex + py * ey + pz * ez) / (ex * ex + ey * ey + ez * ez)); return Math.hypot(px - ex * h, py - ey * h, pz - ez * h) - lerp(ra, rb, h); };
const box = (x, y, z, r, q) => { const a = Math.abs(x) - r[0] + q, b = Math.abs(y) - r[1] + q, c = Math.abs(z) - r[2] + q; return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) + Math.min(Math.max(a, b, c), 0) - q; };
const inv = e => { const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...e)).transpose().elements; return m; };
/* a part: {s:'ell'|'cap'|'box', p:[x,y,z], r:…, b: capsule end, rb, q: box roundness, rot:[x,y,z], c: colour, k: how softly it melts in, op:'add'|'sub'|'paint', m: mirrored left/right, e: paint edge} */
export function clay(parts, { res = 46, pad = 0 } = {}) { pad += .05 + .28 * Math.max(...parts.map(o => o.op === 'paint' ? 0 : o.k ?? .1));
  const P = []; for (const o of parts) { const q = { op: 'add', k: .1, e: .03, p: [0, 0, 0], ...o, c: o.c && (Array.isArray(o.c) ? o.c : col(o.c)) }; P.push(q);
    if (o.m) P.push({ ...q, p: [-q.p[0], q.p[1], q.p[2]], b: q.b && [-q.b[0], q.b[1], q.b[2]], rot: q.rot && [q.rot[0], -q.rot[1], -q.rot[2]] }); }
  for (const q of P) if (q.rot) q.M = inv(q.rot);
  const one = (q, x, y, z) => { if (q.s === 'cap') return cap(x, y, z, q.p, q.b, q.r, q.rb ?? q.r); let a = x - q.p[0], b = y - q.p[1], c = z - q.p[2]; if (q.M) { const m = q.M, u = m[0] * a + m[4] * b + m[8] * c, v = m[1] * a + m[5] * b + m[9] * c, w = m[2] * a + m[6] * b + m[10] * c; a = u; b = v; c = w; } return q.s === 'box' ? box(a, b, c, q.r, q.q ?? .1) : ell(a, b, c, q.r); };
  const f = (x, y, z, out) => { let d = 1e9, r = 1, g = 1, bl = 1;
    for (const q of P) { const e = one(q, x, y, z);
      if (q.op === 'paint') { if (out) { const w = 1 - cl((e + q.e) / (2 * q.e)); r = lerp(r, q.c[0], w); g = lerp(g, q.c[1], w); bl = lerp(bl, q.c[2], w); } continue; }
      if (q.op === 'sub') { const h = cl(.5 - .5 * (e + d) / q.k), nd = lerp(d, -e, h) + q.k * h * (1 - h); if (out && q.c) { const w = cl(h * 2 - .6); r = lerp(r, q.c[0], w); g = lerp(g, q.c[1], w); bl = lerp(bl, q.c[2], w); } d = nd; continue; }
      if (d > 1e8) { d = e; if (out) [r, g, bl] = q.c; continue; }
      const h = cl(.5 + .5 * (d - e) / q.k); if (out) { const w = cl((h - .5) * (q.ck ?? 3) + .5); r = lerp(r, q.c[0], w); g = lerp(g, q.c[1], w); bl = lerp(bl, q.c[2], w); } d = lerp(d, e, h) - q.k * h * (1 - h); }
    if (out) { out[0] = r; out[1] = g; out[2] = bl; } return d; };
  const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const q of P) if (q.op === 'add') for (const [p, r] of q.s === 'cap' ? [[q.p, q.r], [q.b, q.rb ?? q.r]] : [[q.p, q.rot ? Math.max(...q.r) * (q.s === 'box' ? 1.5 : 1) : q.r]]) for (let i = 0; i < 3; i++) { const w = Array.isArray(r) ? r[i] : r; lo[i] = Math.min(lo[i], p[i] - w - pad); hi[i] = Math.max(hi[i], p[i] + w + pad); }
  const S = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / res, n = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / S) + 2), id = (i, j, k) => i + n[0] * (j + n[1] * k), D = new Float32Array(n[0] * n[1] * n[2]);
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) D[id(i, j, k)] = f(lo[0] + i * S, lo[1] + j * S, lo[2] + k * S);
  const V = [], ix = new Int32Array(D.length).fill(-1), I = [];
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    let c = 0, x = 0, y = 0, z = 0; for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) { if (a & b) continue; const e = a | b, d0 = D[id(i + (a & 1), j + (a >> 1 & 1), k + (a >> 2))], d1 = D[id(i + (e & 1), j + (e >> 1 & 1), k + (e >> 2))]; if (d0 < 0 === d1 < 0) continue; const t = d0 / (d0 - d1); c++; x += (a & 1) + (b === 1 ? t : 0); y += (a >> 1 & 1) + (b === 2 ? t : 0); z += (a >> 2) + (b === 4 ? t : 0); }
    if (c) { ix[id(i, j, k)] = V.length / 3; V.push(lo[0] + (i + x / c) * S, lo[1] + (j + y / c) * S, lo[2] + (k + z / c) * S); } }
  const quad = (a, b, c, d, fl) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; fl ? I.push(a, c, b, b, c, d) : I.push(a, b, c, b, d, c); };
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) { const s = D[id(i, j, k)] < 0;
    if (s !== D[id(i + 1, j, k)] < 0) quad(ix[id(i, j - 1, k - 1)], ix[id(i, j, k - 1)], ix[id(i, j - 1, k)], ix[id(i, j, k)], !s);
    if (s !== D[id(i, j + 1, k)] < 0) quad(ix[id(i - 1, j, k - 1)], ix[id(i, j, k - 1)], ix[id(i - 1, j, k)], ix[id(i, j, k)], s);
    if (s !== D[id(i, j, k + 1)] < 0) quad(ix[id(i - 1, j - 1, k)], ix[id(i, j - 1, k)], ix[id(i - 1, j, k)], ix[id(i, j, k)], !s); }
  const N = new Float32Array(V.length), K = new Float32Array(V.length), o = [0, 0, 0], E = S * .35;
  for (let i = 0; i < V.length; i += 3) { let gx, gy, gz;
    for (let t = 0; t < 3; t++) { const x = V[i], y = V[i + 1], z = V[i + 2], d = f(x, y, z); gx = f(x + E, y, z) - f(x - E, y, z); gy = f(x, y + E, z) - f(x, y - E, z); gz = f(x, y, z + E) - f(x, y, z - E); const L = Math.hypot(gx, gy, gz) || 1; gx /= L; gy /= L; gz /= L; if (t < 2) { const m = cl(d, -S * .6, S * .6); V[i] -= gx * m; V[i + 1] -= gy * m; V[i + 2] -= gz * m; } }
    N[i] = gx; N[i + 1] = gy; N[i + 2] = gz; f(V[i], V[i + 1], V[i + 2], o); K[i] = o[0]; K[i + 1] = o[1]; K[i + 2] = o[2]; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(K, 3)); g.setIndex(I); return g;
}
export const vinyl = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .5, clearcoat: .35, clearcoatRoughness: .35, sheen: 0 });
export const soft = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72 });
export const mk = (g, m = vinyl, sh = true) => { const o = new THREE.Mesh(g, m); o.castShadow = sh; o.receiveShadow = true; return o; };
export const plain = (c, o = {}) => new THREE.MeshPhysicalMaterial({ color: c, roughness: .4, clearcoat: .5, clearcoatRoughness: .25, ...o });
// a bendy tube (trunk, tail): points and thickness change every frame
export class Bendy extends THREE.Mesh {
  constructor(c, n = 18, m = 12) { const g = new THREE.BufferGeometry(), I = []; for (let i = 0; i < n + 3; i++) for (let j = 0; j < m; j++) { const a = i * m + j, b = i * m + (j + 1) % m; I.push(a, b, a + m, b, b + m, a + m); } g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((n + 4) * m * 3), 3)); g.setIndex(I); super(g, plain(c, { roughness: .5, clearcoat: .35 })); this.n = n; this.m = m; this.castShadow = true; this.receiveShadow = true; this.frustumCulled = false; }
  shape(pts, r0, r1, bulb = 1) { const cu = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), { n, m } = this, A = this.geometry.attributes.position, fr = cu.computeFrenetFrames(n + 3, false), T = [], up = new THREE.Vector3(1, 0, 0);
    for (let i = 0; i < n + 4; i++) { const e = i === 0 || i === n + 3, t = cl((i - 1) / (n + 1)), p = cu.getPoint(t), d = cu.getTangent(t), a = up.clone().addScaledVector(d, -up.dot(d)).normalize(), b = d.clone().cross(a), r = e ? .0001 : lerp(r0, r1, t) * (i === n + 2 ? .82 * bulb : i > n - 1 ? bulb : 1); if (i === n + 3) p.addScaledVector(d, r1 * .45); for (let j = 0; j < m; j++) { const w = j / m * 6.2832; A.setXYZ(i * m + j, p.x + (a.x * Math.cos(w) + b.x * Math.sin(w)) * r, p.y + (a.y * Math.cos(w) + b.y * Math.sin(w)) * r, p.z + (a.z * Math.cos(w) + b.z * Math.sin(w)) * r); } }
    A.needsUpdate = true; this.geometry.computeVertexNormals(); }
}
