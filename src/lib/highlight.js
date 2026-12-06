// Tiny Go syntax highlighter -> HTML string (escaped).
const KW = new Set(('break case chan const continue default defer else fallthrough for func go goto if import interface map package range return select struct switch type var').split(' '));
const PRIM = new Set(('bool byte complex64 complex128 error float32 float64 int int8 int16 int32 int64 rune string uint uint8 uint16 uint32 uint64 uintptr any comparable').split(' '));
const BUILTIN = new Set(('append cap clear close complex copy delete imag len make max min new panic print println real recover iota nil true false').split(' '));

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const RE = new RegExp([
  String.raw`(\/\/[^\n]*|\/\*[\s\S]*?\*\/)`,                 // 1 comment
  String.raw`("(?:\\.|[^"\\\n])*"|` + '`[^`]*`' + `)`,     // 2 string (interpreted or raw)
  String.raw`('(?:\\.|[^'\\])+')`,                           // 3 rune
  String.raw`(\b(?:0[xXbBoO][\da-fA-F_]+|\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?i?)\b)`, // 4 number
  String.raw`([A-Za-z_]\w*)`,                                // 5 ident
].join('|'), 'g');

export function highlight(code) {
  let out = '';
  let last = 0;
  code.replace(RE, (m, com, str, ch, num, id, off) => {
    out += esc(code.slice(last, off));
    let cls = null;
    if (com) cls = 'c';
    else if (str || ch) cls = 's';
    else if (num) cls = 'n';
    else if (id) {
      if (KW.has(id)) cls = 'k';
      else if (BUILTIN.has(id)) cls = 'm';
      else if (PRIM.has(id)) cls = 't';
      else if (code[off + id.length] === '(') cls = 'f';
      else if (/^[A-Z]/.test(id)) cls = 't';
    }
    out += cls ? `<span class="t-${cls}">${esc(m)}</span>` : esc(m);
    last = off + m.length;
    return m;
  });
  return out + esc(code.slice(last));
}
