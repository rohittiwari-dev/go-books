// All lessons, in course order. Each part file exports an array of { part, lessons: [...] }.
// Code in the lesson files is written with 4-space indentation and converted to tabs here
// (gofmt style), so every snippet the page runs is real, formatted Go. Because lesson code lives in JS template
// literals, a Go backtick (raw strings, struct tags) is written as ‵ (U+2035) and converted here.
import { partsWhy } from './intro/why-go.js';
import { partsStart } from './basics/start-here.js';
import { partsFrom } from './intro/coming-from.js';
import { partsData } from './basics/data.js';
import { partsTypes } from './core/types-interfaces.js';
import { partsErrors } from './core/errors.js';
import { partsGenerics } from './core/generics.js';
import { partsConc } from './concurrency/concurrency.js';
import { partsConc2 } from './concurrency/concurrency-2.js';
import { partsStd } from './stdlib/std-tour.js';
import { partsTooling } from './tooling/tooling.js';
import { partsWeb } from './web/web.js';
import { partsData2 } from './web/data-db.js';
import { partsHood } from './internals/under-the-hood.js';
import { partsPerf } from './internals/performance.js';
import { partsDesign } from './practice/design.js';
import { partsCloud } from './practice/cloud.js';
import { partsMastery } from './mastery/from-scratch.js';
import { partsProjects } from './projects/projects.js';
import { partsSkill } from './practice/skill-career.js';

const tabs = (s) => (typeof s === 'string' ? s.replace(/^(?: {4})+/gm, (m) => '\t'.repeat(m.length / 4)).replace(/‵/g, '`') : s);
const applyEdit = (code, x) => (code.includes(x.find) ? code.replace(x.find, x.replace) : null);

function build() {
  const ordered = [
    ...partsWhy, ...partsStart, ...partsFrom, ...partsData, ...partsTypes, ...partsErrors, ...partsGenerics,
    ...partsConc, ...partsConc2, ...partsStd, ...partsTooling, ...partsWeb, ...partsData2,
    ...partsHood, ...partsPerf, ...partsDesign, ...partsCloud, ...partsMastery, ...partsProjects, ...partsSkill,
  ];
  // Parts with the same name (split across files) are merged.
  const parts = [];
  for (const p of ordered) {
    const have = parts.find((q) => q.part === p.part);
    if (have) have.lessons.push(...p.lessons); else parts.push({ part: p.part, lessons: [...p.lessons] });
  }
  for (const p of parts) {
    p.lessons = p.lessons.map((l) => {
      const deep = (l.deep || []).map((d) => ({ text: [], ...d, code: d.lang ? d.code : tabs(d.code) }));
      const examples = (l.examples || []).map((e) => {
        const code = tabs(e.code);
        return { ...e, code, experiments: (e.experiments || []).map((x) => ({ ...x, find: tabs(x.find), replace: tabs(x.replace), code: applyEdit(code, { find: tabs(x.find), replace: tabs(x.replace) }) })) };
      });
      const mistake = { ...l.mistake, bad: tabs(l.mistake.bad), fix: tabs(l.mistake.fix) };
      return { ...l, part: p.part, deep, examples, mistake };
    });
  }
  return parts;
}

export const PARTS = build();
export const LESSONS = PARTS.flatMap((p) => p.lessons);
// every snippet the page can run: key -> code
import { STARTERS } from './starters.js';

export function snippets() {
  const out = STARTERS.map((s, i) => ({ key: `starter/${i}`, code: s.code })); // free-playground templates
  for (const l of LESSONS) {
    l.deep.forEach((d, k) => { if (d.code && !d.lang && d.run !== false) out.push({ key: `${l.id}/deep${k}`, code: d.code }); });
    l.examples.forEach((e, i) => {
      if (e.verify === false) return;
      out.push({ key: `${l.id}/ex${i}`, code: e.code });
      e.experiments.forEach((x, j) => out.push({ key: `${l.id}/ex${i}/x${j}`, code: x.code, label: x.label }));
    });
    // Common-mistake cards that are whole programs feed the “Fix the error” game.
    // Keys contain /x so gen.mjs treats them like experiments (allowed to fail).
    if (/func main\(\)/.test(l.mistake.bad) && /func main\(\)/.test(l.mistake.fix)) {
      out.push({ key: `${l.id}/mistake/xbad`, code: l.mistake.bad });
      out.push({ key: `${l.id}/mistake/xfix`, code: l.mistake.fix });
    }
  }
  return out;
}
export const BY_ID = Object.fromEntries(LESSONS.map((l) => [l.id, l]));
