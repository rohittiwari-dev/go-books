// Builds the “Fix the error” (go build / go vet) puzzles from the lessons: what-if experiments and common-mistake programs
// that really fail to compile (per content/generated/generated.json), paired with the working version.
import { LESSONS } from '../../content/index.js';
import { GEN } from '../../lib/known-outputs.js';

export const LEVELS = ['Beginner', 'Intermediate', 'Advanced', 'Expert'];
const LEVEL_OF = {
  'Why Go?': 'Beginner', 'Start here': 'Beginner', 'Coming from…': 'Beginner', 'Core data': 'Beginner',
  'Types & interfaces': 'Intermediate', 'Errors & defer': 'Intermediate', 'Generics & iterators': 'Intermediate',
  'Standard library': 'Intermediate', 'Tooling & testing': 'Intermediate', 'Skill builder': 'Intermediate', 'Career & reference': 'Intermediate',
  Concurrency: 'Advanced', 'Concurrency patterns': 'Advanced', 'Web & networking': 'Advanced', 'Data & databases': 'Advanced',
  'Design & architecture': 'Advanced', 'Cloud, CLIs & microservices': 'Advanced', Projects: 'Advanced',
  'Under the hood': 'Expert', 'Performance & observability': 'Expert', 'Mastery: build it from scratch': 'Expert',
};
const ok0 = (g) => g && g.ok && !g.exit;

function buildPuzzles() {
  const out = [];
  for (const l of LESSONS) {
    const level = LEVEL_OF[l.part] || 'Intermediate';
    l.examples.forEach((e, i) => {
      const base = GEN[`${l.id}/ex${i}`];
      if (!ok0(base)) return; // need a clean reference run to compare against
      e.experiments.forEach((x, j) => {
        const g = GEN[`${l.id}/ex${i}/x${j}`];
        if (!g || g.ok !== false) return;
        out.push({ key: `${l.id}/ex${i}/x${j}`, lesson: l.id, lessonTitle: l.title, part: l.part, level, anchor: 'e' + i,
          title: x.label, context: e.title, broken: x.code, fixed: e.code, expected: base.stdout, error: g.stderr, vet: !!g.vet, why: x.explain });
      });
    });
    const bad = GEN[`${l.id}/mistake/xbad`], fix = GEN[`${l.id}/mistake/xfix`];
    if (bad && bad.ok === false && ok0(fix)) {
      out.push({ key: `${l.id}/mistake`, lesson: l.id, lessonTitle: l.title, part: l.part, level, anchor: null,
        title: 'Common mistake', context: l.title, broken: l.mistake.bad, fixed: l.mistake.fix, expected: fix.stdout, error: bad.stderr, vet: !!bad.vet, why: l.mistake.why });
    }
  }
  return out;
}
export const PUZZLES = buildPuzzles();
export const PARTS_IN_GAME = [...new Set(PUZZLES.map((p) => p.part))];


// first line where the broken and fixed programs differ (1-based), for hint #2
export function firstDiff(a, b) {
  const x = a.split('\n'), y = b.split('\n');
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || '').trim() !== (y[i] || '').trim()) return i + 1;
  return 1;
}
// lines that change between broken and fixed, for “reveal”
export function changedLines(a, b) {
  const x = a.split('\n'), y = b.split('\n');
  let s = 0; while (s < x.length && s < y.length && x[s] === y[s]) s++;
  let ex = x.length - 1, ey = y.length - 1;
  while (ex >= s && ey >= s && x[ex] === y[ey]) { ex--; ey--; }
  return { from: x.slice(s, ex + 1), to: y.slice(s, ey + 1), line: s + 1 };
}
export const same = (a, b) => (a || '').trimEnd() === (b || '').trimEnd();

