// Builds, vets and runs every snippet with the local Go toolchain and stores the real results in
// src/content/generated/generated.json (key -> { ok, stdout, stderr, exit, vet? }).
// Base examples must build, pass vet and exit 0; experiments and mistake programs may fail.
// Run: node scripts/gen.mjs   (needs `go` on PATH; ~1-3 minutes)
import { snippets, LESSONS } from '../src/content/index.js';
import { goRun, pool } from './gorun.mjs';
import fs from 'fs';
import os from 'os';

const res = {};
let bad = 0;
for (const l of LESSONS) l.examples.forEach((e, i) => e.experiments.forEach((x, j) => { if (!x.code) { bad++; console.log('FIND MISSING', l.id, i, j, x.label); } }));
const list = snippets().filter((s) => s.code);
const only = process.argv[2]; // optional: a lesson id prefix to regenerate just those keys
const todo = only ? list.filter((s) => s.key.startsWith(only + '/')) : list;
const prev = only && fs.existsSync('src/content/generated/generated.json') ? JSON.parse(fs.readFileSync('src/content/generated/generated.json')) : {};
const results = await pool(todo, Math.max(2, Math.min(8, os.cpus().length)), (s, w) => goRun(s.code, `/tmp/gogen/w${w}`));
todo.forEach((s, i) => {
  const r = results[i];
  res[s.key] = r;
  const isX = s.key.includes('/x');
  if (!isX && !r.ok) { bad++; console.log(r.vet ? 'BASE VET FAILS' : 'BASE FAILS', s.key, r.stderr.slice(0, 600)); }
  else if (!isX && r.exit !== 0) { bad++; console.log('BASE EXITS', r.exit, s.key, r.stderr.slice(0, 600)); }
});
const all = only ? { ...prev, ...res } : res;
// keep only keys that still exist
const keys = new Set(list.map((s) => s.key));
for (const k of Object.keys(all)) if (!keys.has(k)) delete all[k];
fs.writeFileSync('src/content/generated/generated.json', JSON.stringify(all));
const xs = Object.entries(all).filter(([k]) => k.includes('/x'));
console.log(Object.keys(all).length, 'snippets;', xs.filter(([, v]) => !v.ok && !v.vet).length, 'experiments fail to build;', xs.filter(([, v]) => v.vet).length, 'fail go vet;', xs.filter(([, v]) => v.ok && v.exit !== 0).length, 'panic or exit non-zero;', 'problems:', bad);
process.exit(bad ? 1 : 0);
