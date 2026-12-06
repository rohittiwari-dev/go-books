import React, { useState } from 'react';
import { Playground } from './Playground.jsx';
import { STARTERS } from '../../content/starters.js';

export default function FreePlay() {
  const [pick, setPick] = useState(0);
  const ex = STARTERS[pick];
  return (
    <div className="free">
      <h1 className="hand title">Playground</h1>
      <p className="lede">Your own scratch pad. Start from a template or paste any Go program (package main). Programs from the lessons show their real output straight away; new code is built live on the official Go Playground (go.dev/play).</p>
      <div className="exps">
        <span className="exps-label hand">Start from</span>
        {STARTERS.map((s, i) => <button key={s.title} className={'chip' + (pick === i ? ' on' : '')} onClick={() => setPick(i)}>{s.title}</button>)}
      </div>
      <Playground key={pick} example={ex} storeKey={'gosketch-scratch-' + pick} />
      <section className="card tips">
        <h2 className="hand">Playground tips</h2>
        <ul>
          <li>Ctrl + Enter (⌘ + Enter on Mac) runs the code. Tab indents, Ctrl/⌘ + Z undoes.</li>
          <li>Brackets and quotes close themselves, and matching brackets light up.</li>
          <li>The Go Playground runs <code>go vet</code> too, can run tests (a file with <code>func TestX</code> and no <code>main</code>) and fetches public modules. Time starts at 2009-11-10 23:00 UTC there, and the sandbox has no network.</li>
        </ul>
      </section>
    </div>
  );
}
