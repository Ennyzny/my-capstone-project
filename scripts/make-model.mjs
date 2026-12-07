// Generates public/models/reed-vase.glb, the default model for /viewer.
// No dependencies: it writes the glTF 2.0 binary by hand so the model stays
// tiny (a few tens of KB) and reproducible. Run: node scripts/make-model.mjs
import { writeFileSync } from "node:fs";

const SEGMENTS = 40;

/** Lathe a (radius, y) profile around the Y axis into indexed triangles. */
function lathe(profile) {
  const positions = [];
  const normals = [];
  const indices = [];
  const n = profile.length;
  for (let i = 0; i < n; i++) {
    const prev = profile[Math.max(0, i - 1)];
    const next = profile[Math.min(n - 1, i + 1)];
    // Outward normal in the (r, y) plane is the tangent rotated by -90 deg.
    const dr = next[0] - prev[0];
    const dy = next[1] - prev[1];
    const len = Math.hypot(dr, dy) || 1;
    const nr = dy / len;
    const ny = -dr / len;
    for (let s = 0; s <= SEGMENTS; s++) {
      const a = (s / SEGMENTS) * Math.PI * 2;
      const c = Math.cos(a);
      const sn = Math.sin(a);
      positions.push(profile[i][0] * c, profile[i][1], profile[i][0] * sn);
      normals.push(nr * c, ny, nr * sn);
    }
  }
  const row = SEGMENTS + 1;
  for (let i = 0; i < n - 1; i++) {
    for (let s = 0; s < SEGMENTS; s++) {
      const a = i * row + s;
      const b = a + row;
      indices.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  return { positions, normals, indices };
}

// Body: a belly-shaped vase with woven ridges, 0.06 to 1.8 tall.
const body = [];
const STEPS = 70;
for (let i = 0; i <= STEPS; i++) {
  const t = i / STEPS;
  const y = 0.06 + 1.74 * t;
  const belly = 0.3 + 0.42 * Math.sin(Math.PI * Math.min(1, 0.08 + 0.9 * Math.pow(t, 0.85)));
  const weave = 0.012 * Math.sin(t * 2 * Math.PI * 14);
  body.push([Math.max(0.28, belly + weave), y]);
}

// Rim: a small round bead sitting on the mouth of the vase.
const rimR = body[body.length - 1][0];
const rim = [];
for (let i = 0; i <= 16; i++) {
  const a = (i / 16) * Math.PI * 2 - Math.PI / 2;
  rim.push([rimR + 0.04 * Math.cos(a), 1.8 + 0.04 * Math.sin(a)]);
}

// Base: a flat wooden plinth, closed at the top and bottom.
const base = [
  [0.001, 0],
  [0.62, 0],
  [0.62, 0.06],
  [0.001, 0.06],
];

const meshes = [
  { name: "Reed body", geo: lathe(body), color: [0.78, 0.63, 0.38, 1], metal: 0, rough: 0.85, ds: true },
  { name: "Rim", geo: lathe(rim), color: [0.18, 0.42, 0.23, 1], metal: 0, rough: 0.5, ds: false },
  { name: "Base", geo: lathe(base), color: [0.36, 0.25, 0.15, 1], metal: 0, rough: 0.7, ds: false },
];

const chunks = [];
let byteLength = 0;
const bufferViews = [];
const accessors = [];

function push(array, TypedArray, target) {
  const data = new TypedArray(array);
  const buf = Buffer.from(data.buffer);
  const pad = (4 - (buf.length % 4)) % 4;
  chunks.push(buf, Buffer.alloc(pad));
  bufferViews.push({ buffer: 0, byteOffset: byteLength, byteLength: buf.length, target });
  byteLength += buf.length + pad;
  return bufferViews.length - 1;
}

function bounds(positions) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k], positions[i + k]);
      max[k] = Math.max(max[k], positions[i + k]);
    }
  }
  return { min, max };
}

const gltf = {
  asset: { version: "2.0", generator: "ekotrstika make-model.mjs" },
  scene: 0,
  scenes: [{ nodes: [0, 1, 2] }],
  nodes: [],
  meshes: [],
  materials: [],
  accessors,
  bufferViews,
  buffers: [{ byteLength: 0 }],
};

meshes.forEach((m, i) => {
  const { min, max } = bounds(m.geo.positions);
  const pos = push(m.geo.positions, Float32Array, 34962);
  const nor = push(m.geo.normals, Float32Array, 34962);
  const idx = push(m.geo.indices, Uint16Array, 34963);
  accessors.push({ bufferView: pos, componentType: 5126, count: m.geo.positions.length / 3, type: "VEC3", min, max });
  accessors.push({ bufferView: nor, componentType: 5126, count: m.geo.normals.length / 3, type: "VEC3" });
  accessors.push({ bufferView: idx, componentType: 5123, count: m.geo.indices.length, type: "SCALAR" });
  gltf.materials.push({
    name: m.name,
    doubleSided: m.ds,
    pbrMetallicRoughness: { baseColorFactor: m.color, metallicFactor: m.metal, roughnessFactor: m.rough },
  });
  gltf.meshes.push({
    name: m.name,
    primitives: [{ attributes: { POSITION: i * 3, NORMAL: i * 3 + 1 }, indices: i * 3 + 2, material: i }],
  });
  gltf.nodes.push({ name: m.name, mesh: i });
});

const bin = Buffer.concat(chunks);
gltf.buffers[0].byteLength = bin.length;

let json = Buffer.from(JSON.stringify(gltf), "utf8");
json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 0x20)]);

const header = Buffer.alloc(12);
header.writeUInt32LE(0x46546c67, 0); // "glTF"
header.writeUInt32LE(2, 4);
header.writeUInt32LE(12 + 8 + json.length + 8 + bin.length, 8);
const jsonHead = Buffer.alloc(8);
jsonHead.writeUInt32LE(json.length, 0);
jsonHead.writeUInt32LE(0x4e4f534a, 4); // "JSON"
const binHead = Buffer.alloc(8);
binHead.writeUInt32LE(bin.length, 0);
binHead.writeUInt32LE(0x004e4942, 4); // "BIN\0"

const out = Buffer.concat([header, jsonHead, json, binHead, bin]);
writeFileSync(new URL("../public/models/reed-vase.glb", import.meta.url), out);
console.log(`reed-vase.glb: ${out.length} bytes`);
