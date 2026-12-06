import React from 'react';
import { Rich } from './Rich.jsx';
import { TOOLCHAIN } from '../lib/known-outputs.js';
import { PLAY_HOME, openInPlayground } from '../lib/playground-api.js';

// The terminal panel under every playground: idle, running, offline, fail or done (with the result).
export function Console({ state, code, idleText }) {
  const open = (e) => openInPlayground(e, code || '');
  const link = (cls, text) => <a className={cls} href={PLAY_HOME} onClick={open} target="_blank" rel="noopener noreferrer">{text}</a>;
  if (state.kind === 'idle') return <div className="console idle"><span className="prompt">$</span> {idleText || <>Press <b>Run</b> (or Ctrl/⌘ + Enter). Unchanged examples show their precompiled output instantly; edited code runs live on the official Go Playground.</>}</div>;
  if (state.kind === 'running') return <div className="console" aria-live="polite"><span className="prompt">$</span> {state.msg}<span className="blink">▌</span></div>;
  if (state.kind === 'offline') {
    return (
      <div className="console" aria-live="polite">
        <p className="c-note">{state.reason ? state.reason + ' ' : ''}This edited version hasn’t been compiled here before, so there is no saved output to fall back on. Run it on the official Go Playground instead; it takes a couple of seconds.</p>
        {link('btn primary sm', 'Run it on go.dev/play ↗')}
      </div>
    );
  }
  if (state.kind === 'fail') return <div className="console" aria-live="polite"><p className="c-err">{state.msg}</p>{link('btn sm', 'Open in Go Playground ↗')}</div>;
  const r = state.res;
  const failed = r.ok && r.exit && r.exit !== 0;
  const src = r.live ? 'Live · go.dev/play'
    : r.claude ? 'Predicted by Claude — confirm on the official Playground'
    : r.manual ? 'Output from the official Playground'
    : r.fallback ? `Precompiled output · ${TOOLCHAIN} (live run failed: ${r.fallback.replace(/\.$/, '')})`
    : `Real output · ${TOOLCHAIN}`;
  const pill = !r.ok ? (r.vet ? <span className="pill bad">go vet failed</span> : <span className="pill bad">Build failed</span>)
    : r.exit === 139 ? <span className="pill warn">Timed out / crashed</span>
    : failed ? <span className="pill warn">Panicked / exited {r.exit}</span>
    : <span className="pill good">Ran fine</span>;
  return (
    <div className="console" aria-live="polite">
      <div className="c-head">{pill}<span className={'src ' + (r.claude ? 'ai' : r.live ? 'live' : '')}>{src}</span></div>
      {(r.ok || (r.vet && r.stdout)) && <pre className="c-out">{r.stdout || '(no output)'}</pre>}
      {r.stderr && <pre className={'c-err-out' + (!r.ok || failed ? ' red' : '')}>{r.stderr}</pre>}
      {r.explanation && <p className="c-note"><Rich text={r.explanation} /></p>}
    </div>
  );
}
