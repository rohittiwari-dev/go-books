// Shared helper: build, vet and run one Go program exactly like the Go Playground does
// (file name prog.go, go vet after a successful build, 10 s limit), and return
// { ok, stdout, stderr, exit, vet? } in the same shape the app uses.
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';

function sh(cmd, args, opts) {
  return new Promise((resolve) => {
    const p = spawn(cmd, args, { ...opts, env: { ...process.env, GOFLAGS: '-mod=mod', GO111MODULE: 'auto', GOTOOLCHAIN: 'local', GOTELEMETRY: 'off', CGO_ENABLED: '0' } });
    let out = '', err = '', killed = false;
    p.stdout.on('data', (d) => { out += d; if (out.length > 200000) p.kill('SIGKILL'); });
    p.stderr.on('data', (d) => { err += d; if (err.length > 200000) p.kill('SIGKILL'); });
    const t = opts.timeout ? setTimeout(() => { killed = true; p.kill('SIGKILL'); }, opts.timeout) : null;
    p.on('close', (code, signal) => { if (t) clearTimeout(t); resolve({ code, signal, out, err, killed }); });
  });
}

// Compiler messages: drop "# command-line-arguments" headers, keep ./prog.go:L:C: lines (the Playground format).
const cleanBuild = (s) => s.split('\n').filter((l) => !/^# /.test(l)).join('\n').trim();
const cleanVet = (s) => s.split('\n').filter((l) => !/^# /.test(l)).map((l) => l.replace(/^\.\/prog\.go/, 'prog.go')).join('\n').trim();
// Runtime traces: stable sandbox path, no goroutine ids that vary, no "exit status" line.
export const cleanRun = (s, dir) => s.split(dir + '/').join('/tmp/sandbox/').replace(/\n?exit status \d+\s*$/, '').trimEnd();

export async function goRun(code, dir) {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'prog.go'), code);
  // Like the Playground: module mode with the current language version (enables
  // Go 1.22+ semantics such as ServeMux method patterns and per-iteration loop vars).
  fs.writeFileSync(path.join(dir, 'go.mod'), 'module play\n\ngo 1.27\n');
  const b = await sh('go', ['build', '-o', 'prog', 'prog.go'], { cwd: dir, timeout: 120000 });
  if (b.code !== 0) return { ok: false, stdout: '', stderr: cleanBuild(b.err), exit: 1 };
  const r = await sh('./prog', [], { cwd: dir, timeout: 10000 });
  const v = await sh('go', ['vet', 'prog.go'], { cwd: dir, timeout: 120000 });
  const stderr = cleanRun(r.err, dir);
  const exit = r.killed ? 139 : r.code == null ? 139 : r.code;
  const res = { ok: true, stdout: r.out, stderr: r.killed ? (stderr + '\n(timeout running program)').trim() : stderr, exit };
  if (v.code !== 0) return { ok: false, vet: true, stdout: r.out, stderr: cleanVet(v.err), exit };
  return res;
}

// Run many in parallel.
export async function pool(items, n, fn) {
  const out = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: n }, async (_, w) => {
    while (i < items.length) { const k = i++; out[k] = await fn(items[k], w); }
  }));
  return out;
}
