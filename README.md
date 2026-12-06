# Gosketch · Go, sketched out

A hand-drawn, sketch-style React app that teaches Go from your first program to mastery in plain words. Same architecture as Rust, Sketched; new content, new palette (taken from the Go brand and the colours of the classic Go books), and a new original gopher-ish doodle.

- **116 lessons in 21 parts.** Why Go? (pros and cons, uses, when not to use it, comparisons, philosophy) → Start here → Coming from… (Python, JS/TS, Java/C#, Rust, C/C++) → Core data → Types & interfaces → Errors & defer → Generics & iterators → Concurrency → Concurrency patterns → Standard library → Tooling & testing → Web & networking → Data & databases → **Under the hood** (GMP scheduler, channel internals, memory model, escape analysis, GC tuning, interface/map/slice internals, reflection, unsafe & cgo, the compiler and PGO) → **Performance & observability** → Design & architecture → Cloud, CLIs & microservices → **Mastery: build it from scratch** (LRU cache, HTTP router, WAL key-value store, interpreter, pub/sub broker) → Projects → Skill builder → Career & reference.
- **485 compiled snippets.** Every example, deep-section program, “What if” experiment and common-mistake program has real `go build` + `go vet` + run output from Go 1.27 (`node scripts/gen.mjs` → `src/content/generated/generated.json`).
- **Live Run** on the official Go Playground, a CodeMirror 6 editor with Go highlighting, search (Ctrl/⌘ + K), and the **Fix the error** game (172 puzzles from real `go build` and `go vet` failures).
- **Guided tracks** (`#tracks`): Web backend & APIs, Cloud/DevOps & CLI, Concurrency, Systems & networking, Microservices & gRPC, Data & databases, Performance, Interview prep.
- **Daily review** (`#review`): Leitner-box spaced repetition over 322 questions (every lesson quiz plus 206 extra). Saved in localStorage `gosketch-review`.
- **Cheat sheet** (`#cheat-sheet`): syntax, slices/maps/strings, structs and interfaces, errors, concurrency, fmt verbs, the go command, testing, HTTP server, performance.
- **Glossary** (`#glossary`): 149 Go terms with hover/tap definitions inside lessons.
- **Book-page (light) and deep-navy (dark) themes**, following the OS until you choose.
- **Works offline (PWA)**: manifest, icons and `public/sw.js`. Live Run needs the network.

## Run
```
npm install
npm run dev      # local dev server (with the /play-api proxy)
npm run build    # single-file build in dist/index.html (+ manifest, icons, sw.js)
```

## Scripts (need Go installed locally)
```
node scripts/gen.mjs [lessonId]  # build + vet + run every snippet → src/content/generated/generated.json
node scripts/verify.mjs [runs]   # re-run base examples N times and compare with saved output (catches flakiness)
node scripts/check-content.mjs   # tracks, review questions, glossary and cheat sheet point at real lessons
```
`scripts/gorun.mjs` writes each program to its own temp dir with a `go.mod` (`go 1.27`) so module-mode semantics match the Playground.

## How running code works
- **Precompiled first.** Unchanged lesson code shows its saved real output instantly.
- **Live.** Edited code (or ⚡ Run live) is POSTed form-encoded to `https://play.golang.org/compile` with `withVet=true`. That endpoint sends `access-control-allow-origin: *` and a form POST needs no preflight, so the static site calls it directly. (`go.dev/_/compile` sends no CORS headers, so it isn’t used directly.)
- **Fallback proxy.** If the direct call fails at network level the app retries via `/play-api/compile`, proxied to play.golang.org by Vite in dev and by a Netlify 200-redirect in production (`netlify.toml`). On other static hosts the retry fails and the precompiled output (if any) is shown.
- **Open in Playground** shares the snippet (`/share`, which creates a public snippet) only when you click it.
- Note: the Playground’s clock is fixed at 2009-11-10 23:00 UTC and its network is sandboxed; lessons are written so their output is deterministic both locally and there.

## Fix the error
`#fix` (`src/features/fix-game/`). Puzzles are experiments and common-mistake programs that really fail `go build` or `go vet`, shown with the exact error. A fix passes if it matches the working version, or builds, passes vet and prints the same output (checked live).

See **src/ARCHITECTURE.md** for the folder layout and how to add a lesson, page or feature.
