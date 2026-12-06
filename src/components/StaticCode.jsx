import React from 'react';
import { highlight } from '../lib/highlight.js';
import { playUrl, openInPlayground } from '../lib/playground-api.js';
import { CopyBtn } from './CopyBtn.jsx';

// Read-only code (shell, go.mod, other languages, or Go that needs third-party modules or several files): highlighted, copyable, no Run button.
export function StaticCode({ code, lang }) {
  const html = lang ? code.replace(/&/g, '&amp;').replace(/</g, '&lt;') : highlight(code);
  return (
    <div className="static card">
      <div className="static-bar">
        <span className="lang">{lang || 'go'}</span>
        <span className="grow" />
        <CopyBtn text={code} />
        {!lang && <a className="btn ghost sm" href={playUrl(code)} onClick={(e) => openInPlayground(e, code)} target="_blank" rel="noopener noreferrer">Open in Playground ↗</a>}
      </div>
      <pre className="code" dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  );
}
