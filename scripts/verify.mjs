// Builds and runs every lesson example (except verify:false ones that need outside modules). Where a lesson
// states its output, the real output must match it exactly — run it a few times to catch nondeterminism
// (map order, goroutine scheduling). Run: node scripts/verify.mjs [runs=1]
import { LESSONS } from '../src/content/index.js';
import { goRun, pool } from './gorun.mjs';

const runs = Number(process.argv[2] || 1);
const items = [];
for (const l of LESSONS) l.examples.forEach((e, i) => { if (e.verify !== false) for (let k = 0; k < runs; k++) items.push({ l, e, i }); });
let fail = 0;
const res = await pool(items, 8, ({ e }, w) => goRun(e.code, `/tmp/goverify/w${w}`));
const seen = new Set();
items.forEach(({ l, e, i }, k) => {
  const r = res[k];
  const id = `${l.id}#${i}`;
  if (!r.ok || r.exit !== 0) { fail++; if (!seen.has(id)) console.log(`ERROR ${id}\n${r.stderr.slice(0, 1500)}`); seen.add(id); return; }
  const out = r.stdout.replace(/\n$/, '');
  if (e.output !== undefined && out !== e.output) { fail++; if (!seen.has(id)) console.log(`MISMATCH ${id}\n--- got\n${out}\n--- want\n${e.output}`); seen.add(id); }
});
console.log(`${items.length} checked (${runs} run${runs > 1 ? 's' : ''} each), ${fail} failed`);
process.exit(fail ? 1 : 0);
