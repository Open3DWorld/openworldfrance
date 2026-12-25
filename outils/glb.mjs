// Lecture d'un .glb sans dépendance : triangles et boîte englobante dans la scène.
import fs from "node:fs";

const mul = (a, b) => a.map((_, i) => [0, 1, 2, 3].reduce((s, k) => s + a[k * 4 + (i % 4)] * b[((i / 4) | 0) * 4 + k], 0));
const local = (n) => {
  if (n.matrix) return n.matrix;
  const [x, y, z, w] = n.rotation || [0, 0, 0, 1], [sx, sy, sz] = n.scale || [1, 1, 1], [tx, ty, tz] = n.translation || [0, 0, 0];
  return [(1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0,
    2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0,
    2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0, tx, ty, tz, 1];
};

export function lireGlb(fichier) {
  const b = fs.readFileSync(fichier);
  if (b.length < 20 || b.readUInt32LE(0) !== 0x46546c67 || b.readUInt32LE(4) !== 2 || b.readUInt32LE(8) !== b.length || b.readUInt32LE(16) !== 0x4e4f534a)
    throw new Error("ce n'est pas un fichier glTF 2.0 binaire (.glb)");
  const g = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString("utf8"));
  const externes = [...(g.buffers || []), ...(g.images || [])].filter((x) => x.uri && !x.uri.startsWith("data:")).length;
  const refusees = (g.extensionsUsed || []).filter((x) => /draco|meshopt|basisu|gpu_instancing/i.test(x));
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  let triangles = 0;
  const visit = (i, parent) => {
    const n = g.nodes[i], m = mul(parent, local(n));
    for (const p of n.mesh == null ? [] : g.meshes[n.mesh].primitives) {
      const pos = g.accessors[p.attributes.POSITION], count = p.indices == null ? pos.count : g.accessors[p.indices].count, mode = p.mode ?? 4;
      triangles += mode === 4 ? count / 3 : mode > 4 ? count - 2 : 0;
      const k = pos.normalized ? { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 }[pos.componentType] : 1;
      for (let c = 0; c < 8; c++) {
        const v = [0, 1, 2].map((a) => ((c >> a) & 1 ? pos.max[a] : pos.min[a]) / k);
        for (let a = 0; a < 3; a++) {
          const w = m[a] * v[0] + m[4 + a] * v[1] + m[8 + a] * v[2] + m[12 + a];
          min[a] = Math.min(min[a], w); max[a] = Math.max(max[a], w);
        }
      }
    }
    for (const c of n.children || []) visit(c, m);
  };
  for (const i of g.scenes[g.scene || 0].nodes) visit(i, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  return { octets: b.length, triangles: Math.round(triangles), textures: (g.images || []).length, externes, refusees, min, max };
}
