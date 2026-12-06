// Optional: when the host page offers Claude (window.claude), it can predict output for edited code and explain code.
let sampleP = null;
export const getSample = () => {
  if (!sampleP) sampleP = window.claude && window.claude.use ? window.claude.use('sample').catch(() => null) : Promise.resolve(null);
  return sampleP;
};

export async function claudeRun(code) {
  const sample = await getSample();
  if (!sample) return null;
  const prompt = `You are acting as the Go toolchain (go1.27: go build, then go vet, then running the binary; standard library only, no network, the clock starts at 2009-11-10 23:00:00 UTC like the Go Playground).
Decide exactly what happens when this program is compiled and run with no stdin and no network.
Reply with ONLY a JSON object, no prose, in this shape:
{"compiles": true|false, "stdout": "exact program output", "vet": "go vet findings in go vet's own format, otherwise empty", "stderr": "go build errors in the compiler's own format (./prog.go:LINE:COL: message) if it does not build, or the panic / runtime output, otherwise empty", "explanation": "one or two short sentences for a beginner about what happened and, if there is an error, how to fix it"}

Program:
${code}`;
  const res = await sample(prompt, { modelTier: 'default' });
  const m = (res.text || '').match(/\{[\s\S]*\}/);
  if (!m) throw new Error('No answer');
  const j = JSON.parse(m[0]);
  if (j.compiles && j.vet) return { ok: false, vet: true, stdout: String(j.stdout || ''), stderr: String(j.vet), exit: 0, explanation: String(j.explanation || ''), claude: true };
  return { ok: !!j.compiles, stdout: String(j.stdout || ''), stderr: String(j.stderr || ''), exit: j.compiles && /^panic:|fatal error:/m.test(j.stderr || '') ? 2 : 0, explanation: String(j.explanation || ''), claude: true };
}

export async function claudeExplain(code, onText) {
  const sample = await getSample();
  if (!sample) return false;
  const prompt = `Explain this Go program to a beginner in plain, friendly English.
Walk through it in small chunks: for each chunk, write the relevant code in backticks, then 1-3 short sentences on what it does and why.
Point out any ideas it shows about types, slices and maps, errors, interfaces or goroutines and channels. End with a line starting "Key idea:".
Under 280 words. No headings, no tables.

${code}`;
  await sample(prompt, { modelTier: 'default', onText: ({ text }) => onText(text) });
  return true;
}
