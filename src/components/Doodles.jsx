import React from 'react';

/* ---------- hand-drawn doodles ---------- */
export const Wobble = () => (
  <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
    <filter id="wobble"><feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="2" seed="7" /><feDisplacementMap in="SourceGraphic" scale="3" /></filter>
  </svg>
);

// An original, gopher-ish mascot: a round blue body, big eyes, two buck teeth and a waving paw.
export function Gopher({ size = 120, wave = false }) {
  return (
    <svg viewBox="0 0 200 170" width={size} height={size * 0.85} className={'gopher' + (wave ? ' wave' : '')} aria-hidden="true">
      <g filter="url(#wobble)" stroke="var(--ink)" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
        <ellipse cx="62" cy="34" rx="11" ry="13" fill="var(--brand-hi)" />
        <ellipse cx="138" cy="34" rx="11" ry="13" fill="var(--brand-hi)" />
        <path d="M46 150 C34 110 38 52 100 40 C162 52 166 110 154 150 Z" fill="var(--brand)" />
        <path d="M70 150 C66 132 76 122 100 122 C124 122 134 132 130 150" fill="var(--brand-hi)" strokeWidth="2.5" />
        <g className="arm-l"><path d="M50 112 C36 116 30 126 34 134" fill="none" /></g>
        <g className="arm-r"><path d="M150 112 C166 104 172 92 170 80" fill="none" /><ellipse cx="170" cy="76" rx="7" ry="6" fill="var(--brand-hi)" /></g>
        <circle cx="78" cy="72" r="17" fill="#ffffff" /><circle cx="122" cy="72" r="17" fill="#ffffff" />
        <circle cx="82" cy="74" r="6" fill="var(--ink)" stroke="none" /><circle cx="126" cy="74" r="6" fill="var(--ink)" stroke="none" />
        <circle cx="84" cy="72" r="2" fill="#ffffff" stroke="none" /><circle cx="128" cy="72" r="2" fill="#ffffff" stroke="none" />
        <ellipse cx="100" cy="94" rx="10" ry="7" fill="#f3d9b1" />
        <ellipse cx="100" cy="90" rx="5" ry="3.5" fill="var(--ink)" stroke="none" />
        <path d="M94 101 L94 111 L106 111 L106 101" fill="#ffffff" strokeWidth="2.5" />
        <path d="M100 101 L100 111" fill="none" strokeWidth="2" />
        <path d="M64 152 l-8 8 M136 152 l8 8" fill="none" />
      </g>
    </svg>
  );
}

// A slice is a small header (pointer, length, capacity) that points into a backing array.
export function SliceDiagram() {
  const cells = [10, 20, 30, 40, 50];
  return (
    <figure className="sketch-fig">
      <svg viewBox="0 0 520 220" role="img" aria-label="Diagram: s := arr[1:3] is a header with ptr, len 2 and cap 4 pointing into a five-element array">
        <g filter="url(#wobble)" stroke="var(--ink)" strokeWidth="2.5" fill="none" strokeLinecap="round">
          <rect x="24" y="24" width="210" height="58" rx="6" fill="var(--note)" />
          <path d="M94 24 L94 82 M164 24 L164 82" />
          {cells.map((v, i) => <rect key={v} x={60 + i * 82} y="140" width="76" height="52" rx="5" fill={i === 1 || i === 2 ? 'var(--hl)' : 'var(--card)'} />)}
          <path d="M58 82 C70 112 120 118 140 136" strokeWidth="3" />
          <path d="M128 132 L142 138 L136 124" strokeWidth="3" />
          <path d="M142 204 L384 204" strokeDasharray="6 6" />
        </g>
        <g className="fig-text">
          <text x="58" y="60" textAnchor="middle">ptr</text>
          <text x="129" y="60" textAnchor="middle">len 2</text>
          <text x="199" y="60" textAnchor="middle">cap 4</text>
          {cells.map((v, i) => <text key={v} x={98 + i * 82} y="172" textAnchor="middle">{v}</text>)}
          <text x="262" y="218" textAnchor="middle" className="small">capacity: from ptr to the end of the array</text>
          <text x="360" y="60" textAnchor="middle" className="small">s := arr[1:3]</text>
        </g>
      </svg>
      <figcaption>A slice is three words: a pointer into an array, a length and a capacity. Two slices can share one array.</figcaption>
    </figure>
  );
}

// Goroutines talk through a channel: sends block when the buffer is full, receives block when it is empty.
export function ChannelDiagram() {
  return (
    <figure className="sketch-fig">
      <svg viewBox="0 0 520 190" role="img" aria-label="Diagram: a sender goroutine puts values into a buffered channel and a receiver goroutine takes them out in order">
        <g filter="url(#wobble)" stroke="var(--ink)" strokeWidth="2.5" fill="none" strokeLinecap="round">
          <circle cx="62" cy="90" r="40" fill="var(--note)" />
          <circle cx="458" cy="90" r="40" fill="var(--hl)" />
          <path d="M150 62 L370 62 M150 118 L370 118" strokeWidth="3" />
          {[0, 1, 2].map((i) => <rect key={i} x={176 + i * 62} y="70" width="46" height="40" rx="6" fill="var(--card)" />)}
          <path d="M104 90 L146 90 M136 82 L146 90 L136 98" strokeWidth="3" />
          <path d="M374 90 L414 90 M404 82 L414 90 L404 98" strokeWidth="3" />
        </g>
        <g className="fig-text">
          <text x="62" y="96" textAnchor="middle">send</text>
          <text x="458" y="96" textAnchor="middle">recv</text>
          {['1', '2', '3'].map((v, i) => <text key={v} x={199 + i * 62} y="97" textAnchor="middle">{v}</text>)}
          <text x="260" y="48" textAnchor="middle" className="small">ch := make(chan int, 3)</text>
          <text x="260" y="152" textAnchor="middle" className="small">ch &lt;- v blocks when full · v := &lt;-ch blocks when empty</text>
        </g>
      </svg>
      <figcaption>Don’t communicate by sharing memory; share memory by communicating. Values come out in the order they went in.</figcaption>
    </figure>
  );
}
