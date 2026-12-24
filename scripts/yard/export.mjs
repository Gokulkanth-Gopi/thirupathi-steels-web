// Writes the yard vertices for Blender: node scripts/yard/export.mjs <dir>
import fs from 'node:fs';
import { buildYard } from '../../components/home/yardModel.mjs';
const dir = process.argv[2];
const parts = buildYard();
fs.writeFileSync(dir + '/pos.f32', Buffer.from(new Float32Array(parts.flatMap((p) => p.pos)).buffer));
fs.writeFileSync(dir + '/uv.f32', Buffer.from(new Float32Array(parts.flatMap((p) => p.uv)).buffer));
fs.writeFileSync(dir + '/idx.u32', Buffer.from(new Uint32Array(parts.flatMap((p) => p.idx)).buffer));
fs.writeFileSync(
  dir + '/parts.json',
  JSON.stringify(
    parts.map((p) => ({ name: p.name, tex: p.tex, color: p.color, nv: p.pos.length / 3, ni: p.idx.length })),
  ),
);
console.log(
  parts.length,
  'parts',
  parts.reduce((a, p) => a + p.pos.length / 3, 0),
  'verts',
  parts.reduce((a, p) => a + p.idx.length / 3, 0),
  'tris',
);
