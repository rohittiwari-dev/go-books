// Live runs on the official Go Playground.
//
// How it works (checked December 2026):
// - https://play.golang.org/compile answers with `access-control-allow-origin: *`, and we send a
//   form-encoded POST (a CORS “simple request”, so there is no preflight). Browsers can call it directly.
// - https://go.dev/_/compile does NOT send CORS headers, so it is only used through the proxy.
// - Fallback proxy: /play-api/* → https://play.golang.org/* . It exists in `npm run dev` (vite.config.js)
//   and on Netlify (netlify.toml redirect with status 200). If the direct call fails at the network
//   level we retry through it; on a plain static host the retry just fails and precompiled output is used.
// - “Open in Playground” shares the code (POST /share, also CORS-enabled) and opens go.dev/play/p/<id>.
const API = 'https://play.golang.org/compile';
const PROXY = '/play-api/compile';
const SHARE = 'https://play.golang.org/share';
const SHARE_PROXY = '/play-api/share';
const TIMEOUT_MS = 25000;

export const PLAY_HOME = 'https://go.dev/play/';
// Kept as a plain link target; the click handler (openInPlayground) upgrades it to a shared snippet.
export const playUrl = () => PLAY_HOME;

export class LiveError extends Error {
  constructor(kind, msg) { super(msg); this.kind = kind; } // kind: offline | timeout | rate | http | network | aborted
}

async function post(url, code, signal) {
  const body = new URLSearchParams({ version: '2', body: code, withVet: 'true' });
  return fetch(url, { method: 'POST', body, signal });
}

// The sandbox prints paths like /tmp/sandbox123/prog.go; make them stable.
export const cleanTrace = (s) => s.replace(/\/tmp\/sandbox\d+\//g, '/tmp/sandbox/').replace(/\n*Program exited\.?\s*$/, '');

// Returns the same shape as generated.json entries:
//   { ok, stdout, stderr, exit, vet?, live: true }
// ok = it built and passed go vet. A vet failure is reported like a build failure (vet: true), because
// `go test` and most CI pipelines treat it as one; the program’s output (if any) is still shown.
export async function runLive(code, outer) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new LiveError('offline', 'You seem to be offline.');
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  outer?.addEventListener('abort', () => ctl.abort());
  let res;
  try {
    try {
      res = await post(API, code, ctl.signal);
    } catch (e) {
      if (ctl.signal.aborted) throw e;
      res = await post(PROXY, code, ctl.signal); // direct call blocked: try the same-origin proxy
    }
  } catch (e) {
    if (ctl.signal.aborted && !outer?.aborted) throw new LiveError('timeout', 'The Go Playground took too long to answer.');
    if (outer?.aborted) throw new LiveError('aborted', 'Cancelled.');
    throw new LiveError('network', 'Couldn’t reach the Go Playground.');
  } finally {
    clearTimeout(timer);
  }
  if (res.status === 429) throw new LiveError('rate', 'The Go Playground is rate-limiting requests. Wait a moment and try again.');
  if (!res.ok) throw new LiveError('http', `The Go Playground answered with HTTP ${res.status}.`);
  const j = await res.json();
  if (j.Errors) {
    // Build failed (compile error), or the run timed out ("timeout running program").
    const timedOut = /timeout running program/.test(j.Errors);
    if (timedOut) return { ok: true, stdout: '', stderr: j.Errors.trim(), exit: 139, live: true };
    return { ok: false, stdout: '', stderr: j.Errors.trim(), exit: 1, live: true };
  }
  const ev = j.Events || [];
  const stdout = ev.filter((e) => e.Kind === 'stdout').map((e) => e.Message).join('');
  const stderr = cleanTrace(ev.filter((e) => e.Kind === 'stderr').map((e) => e.Message).join('')).trimEnd();
  const exit = Number(j.Status || 0);
  if (j.VetErrors) return { ok: false, vet: true, stdout, stderr: j.VetErrors.trim(), exit, live: true };
  return { ok: true, stdout, stderr, exit, live: true };
}

// Share the code and open it on go.dev/play. The window is opened synchronously (inside the click)
// so popup blockers allow it, then pointed at the snippet once the share call returns.
export async function openInPlayground(e, code) {
  if (e) e.preventDefault();
  const w = window.open('about:blank', '_blank');
  const go = (url) => { if (w) w.location.href = url; else window.open(url, '_blank'); };
  for (const url of [SHARE, SHARE_PROXY]) {
    try {
      const r = await fetch(url, { method: 'POST', body: code });
      if (r.ok) { const id = (await r.text()).trim(); if (/^[\w-]+$/.test(id)) return go(PLAY_HOME + 'p/' + id); }
    } catch { /* try the next one */ }
  }
  go(PLAY_HOME);
}
