// A tiny sculpting kit: describe a shape as a signed distance function, blend
// parts together like clay, then turn it into a mesh with surface nets.
import * as THREE from "three";

// Math.hypot guards against overflow, which makes it several times slower
const hypot = (a, b, c = 0) => Math.sqrt(a * a + b * b + c * c);

export const sphere = (x, y, z, cx, cy, cz, r) =>
  hypot(x - cx, y - cy, z - cz) - r;

export const ellipsoid = (x, y, z, cx, cy, cz, rx, ry, rz) => {
  const px = x - cx, py = y - cy, pz = z - cz;
  const k0 = hypot(px / rx, py / ry, pz / rz);
  const k1 = hypot(px / (rx * rx), py / (ry * ry), pz / (rz * rz));
  return k1 < 1e-6 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
};

// Capsule from a to b whose radius runs from r1 to r2.
export const capsule = (x, y, z, ax, ay, az, bx, by, bz, r1, r2 = r1) => {
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  const t = Math.min(1, Math.max(0,
    ((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / (dx * dx + dy * dy + dz * dz)));
  return hypot(x - ax - dx * t, y - ay - dy * t, z - az - dz * t) - (r1 + (r2 - r1) * t);
};

// Torus lying in the XZ plane.
export const torus = (x, y, z, cx, cy, cz, R, r) =>
  hypot(hypot(x - cx, z - cz) - R, y - cy) - r;

export const smin = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
export const smax = (a, b, k) => -smin(-a, -b, k);

// Everything is meshed coarser than it needs to be; that's the style.
const CHUNK = 1.75;

/**
 * @param sdf    (x, y, z) => distance
 * @param min    [x, y, z] lower corner of the volume
 * @param max    [x, y, z] upper corner
 * @param step   cell size
 * @param tint   optional (x, y, z, color) => void, per-vertex colour
 */
export function sculpt(sdf, min, max, step, tint) {
  step *= CHUNK;
  const n = [0, 1, 2].map((i) => Math.ceil((max[i] - min[i]) / step) + 1);
  const [nx, ny, nz] = n;
  const field = new Float32Array(nx * ny * nz);
  const at = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++)
        field[at(i, j, k)] = sdf(min[0] + i * step, min[1] + j * step, min[2] + k * step);

  const cell = new Int32Array(nx * ny * nz).fill(-1);
  const pos = [], idx = [];
  const corner = [0, 1, 2, 3, 4, 5, 6, 7].map((c) => [c & 1, (c >> 1) & 1, c >> 2]);
  const edges = [];
  for (let a = 0; a < 8; a++)
    for (const bit of [1, 2, 4]) if (!(a & bit)) edges.push([a, a | bit]);

  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const v = corner.map(([a, b, c]) => field[at(i + a, j + b, k + c)]);
        const inside = v.filter((d) => d < 0).length;
        if (inside === 0 || inside === 8) continue;
        let x = 0, y = 0, z = 0, count = 0;
        for (const [a, b] of edges) {
          if (v[a] < 0 === v[b] < 0) continue;
          const t = v[a] / (v[a] - v[b]);
          x += corner[a][0] + (corner[b][0] - corner[a][0]) * t;
          y += corner[a][1] + (corner[b][1] - corner[a][1]) * t;
          z += corner[a][2] + (corner[b][2] - corner[a][2]) * t;
          count++;
        }
        cell[at(i, j, k)] = pos.length / 3;
        pos.push(
          min[0] + (i + x / count) * step,
          min[1] + (j + y / count) * step,
          min[2] + (k + z / count) * step
        );
      }

  const quad = (a, b, c, d, flip) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) idx.push(a, c, b, a, d, c);
    else idx.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const s = field[at(i, j, k)] < 0;
        if (s !== field[at(i + 1, j, k)] < 0)
          quad(cell[at(i, j - 1, k - 1)], cell[at(i, j, k - 1)], cell[at(i, j, k)], cell[at(i, j - 1, k)], !s);
        if (s !== field[at(i, j + 1, k)] < 0)
          quad(cell[at(i - 1, j, k - 1)], cell[at(i - 1, j, k)], cell[at(i, j, k)], cell[at(i, j, k - 1)], !s);
        if (s !== field[at(i, j, k + 1)] < 0)
          quad(cell[at(i - 1, j - 1, k)], cell[at(i, j - 1, k)], cell[at(i, j, k)], cell[at(i - 1, j, k)], !s);
      }

  // Smooth normals from the field, plus cheap ambient occlusion in the folds.
  const count = pos.length / 3;
  const normal = new Float32Array(count * 3);
  const color = new Float32Array(count * 3);
  const c = new THREE.Color();
  const e = step * 0.6;
  for (let i = 0; i < count; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    let a = sdf(x + e, y, z) - sdf(x - e, y, z);
    let b = sdf(x, y + e, z) - sdf(x, y - e, z);
    let d = sdf(x, y, z + e) - sdf(x, y, z - e);
    const l = hypot(a, b, d) || 1;
    a /= l; b /= l; d /= l;
    normal.set([a, b, d], i * 3);
    let open = 0;
    for (const r of [0.03, 0.07]) open += Math.min(1, Math.max(0, sdf(x + a * r, y + b * r, z + d * r) / r));
    const ao = 0.55 + 0.45 * (open / 2);
    c.set(1, 1, 1);
    tint?.(x, y, z, c);
    color.set([c.r * ao, c.g * ao, c.b * ao], i * 3);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(normal, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(color, 3));
  geo.setIndex(idx);
  return geo;
}

// Walk along a ray until it touches the shape; used to stick features on a face.
export function touch(sdf, origin, dir) {
  const p = origin.clone();
  for (let i = 0; i < 60; i++) {
    const d = sdf(p.x, p.y, p.z);
    if (d < 0.0005) break;
    p.addScaledVector(dir, d * 0.8);
  }
  return p;
}
