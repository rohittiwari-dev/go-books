// Tooling: modules, testing, benchmarks & fuzzing, builds, embed & ldflags, generate & vet.
const r = String.raw;

export const partsTooling = [
  {
    part: 'Tooling & testing',
    lessons: [
      {
        id: 'modules',
        title: 'Modules, versions and workspaces',
        tag: 'go.mod, go.sum, go get, go mod tidy, semantic import versioning, MVS, go.work, tool directives',
        official: 'https://go.dev/doc/modules/managing-dependencies',
        intro: 'A module is a tree of packages with a go.mod file at its root. go.mod names the module path, the Go version, and the minimum versions of dependencies; go.sum pins their hashes. Go picks versions with Minimal Version Selection — predictable, no SAT solver, no lock file needed.',
        points: [
          '`go mod init github.com/you/app` creates go.mod. `go get pkg@v1.4.0` adds or upgrades; `go mod tidy` syncs with imports.',
          'Semantic import versioning: v2+ of a module has `/v2` in its path, so v1 and v2 can coexist.',
          'MVS: for each module, use the highest of the minimum versions anyone requires — never “latest” automatically.',
          'go.sum holds checksums verified against sum.golang.org; commit it.',
          '`go work init ./api ./lib` creates a workspace so local modules use each other without replace directives.',
          'Go 1.24 `tool` directives: `go get -tool golang.org/x/tools/cmd/stringer`, then `go tool stringer`.',
        ],
        deep: [
          {
            h: 'A typical go.mod',
            text: ['The go line sets language semantics; toolchain suggests a minimum toolchain to download.'],
            code: r`module github.com/gopher/shop

go 1.27

require (
	github.com/jackc/pgx/v5 v5.7.1
	golang.org/x/sync v0.10.0
)

tool golang.org/x/tools/cmd/stringer`,
            lang: 'go.mod',
          },
          {
            h: 'Everyday commands',
            text: ['These cover 95% of module work.'],
            code: r`go mod init github.com/gopher/shop
go get golang.org/x/sync@latest     # add / upgrade
go get example.com/old@none         # remove
go mod tidy                         # add missing, drop unused
go list -m all                      # full build list
go mod why -m golang.org/x/text     # who needs this?
go work init ./shop ./shared        # multi-module workspace`,
            lang: 'bash',
          },
        ],
        examples: [
          {
            title: 'Minimal Version Selection, simulated',
            note: 'Each module lists minimum requirements. MVS walks the graph and keeps the maximum required version of each module — here B v1.3 wins even though v1.4 exists.',
            code: r`package main

import (
    "fmt"
    "maps"
    "slices"
    "strconv"
    "strings"
)

type mod struct{ name, ver string }

var graph = map[mod][]mod{
    {"app", "v0"}:    {{"A", "v1.1"}, {"B", "v1.2"}},
    {"A", "v1.1"}:    {{"B", "v1.3"}, {"C", "v1.0"}},
    {"B", "v1.2"}:    {},
    {"B", "v1.3"}:    {{"C", "v1.1"}},
    {"C", "v1.0"}:    {},
    {"C", "v1.1"}:    {},
}

func minor(v string) int {
    n, _ := strconv.Atoi(strings.Split(v, ".")[1])
    return n
}

func mvs(root mod) map[string]string {
    chosen := map[string]string{}
    var visit func(m mod)
    visit = func(m mod) {
        if cur, ok := chosen[m.name]; ok && minor(cur) >= minor(m.ver) {
            return
        }
        chosen[m.name] = m.ver
        for _, dep := range graph[m] {
            visit(dep)
        }
    }
    visit(root)
    delete(chosen, root.name)
    return chosen
}

func main() {
    build := mvs(mod{"app", "v0"})
    for _, name := range slices.Sorted(maps.Keys(build)) {
        fmt.Println(name, build[name])
    }
}`,
            output: r`A v1.1
B v1.3
C v1.1`,
            experiments: [
              { label: 'Make A require a newer C', find: '    {"A", "v1.1"}:    {{"B", "v1.3"}, {"C", "v1.0"}},', replace: '    {"A", "v1.1"}:    {{"B", "v1.3"}, {"C", "v1.5"}},\n    {"C", "v1.5"}:    {},', explain: 'Now C v1.5 is the highest minimum anyone asks for, so the build list picks it. Upgrades only happen when someone requires them.' },
            ],
          },
        ],
        remember: [
          'go.mod = module path + go version + minimum deps.',
          'MVS picks the max of the minimums.',
          'v2+ lives at /v2 in the import path.',
          'go work for multi-module development.',
        ],
        mistake: {
          bad: r`package main

import (
    "fmt"
    "strings"
    "os"
)

func main() {
    fmt.Println(strings.ToUpper("go"))
}`,
          why: 'Unused imports are compile errors: “"os" imported and not used”. goimports (or gopls) adds and removes imports for you.',
          fix: r`package main

import (
    "fmt"
    "strings"
)

func main() {
    fmt.Println(strings.ToUpper("go"))
}`,
        },
        quiz: { q: 'A needs B ≥ v1.3 and C needs B ≥ v1.2. B v1.6 exists. Which B does MVS choose?', options: ['v1.2', 'v1.3', 'v1.6', 'It asks you'], answer: 1, why: 'MVS picks the highest of the stated minimums, not the newest release.' },
      },
      {
        id: 'testing',
        title: 'Testing with go test',
        tag: '_test.go, TestXxx(t *testing.T), table-driven tests, t.Run subtests, t.Helper, httptest, coverage',
        official: 'https://pkg.go.dev/testing',
        intro: 'Testing is built in. Put `func TestXxx(t *testing.T)` in a file ending `_test.go` and run `go test ./...`. The Go idiom is the table-driven test: a slice of cases and one loop, with t.Run giving each case a name.',
        points: [
          'Test files live beside the code: `parse.go` + `parse_test.go`. `package parse_test` tests only the public API.',
          '`t.Errorf` reports and continues; `t.Fatalf` stops this test. Name failures “got X, want Y”.',
          '`t.Run(name, func(t *testing.T){…})` creates subtests: `go test -run TestParse/negative`.',
          '`t.Helper()` makes failures point at the caller; `t.Cleanup`, `t.TempDir()`, `t.Setenv`, `t.Context()` (1.24).',
          '`t.Parallel()` runs tests concurrently. `go test -race -cover ./...` in CI.',
          'testdata/ directories hold fixtures; golden files compare big outputs.',
        ],
        deep: [
          {
            h: 'The real test file',
            text: ['This is what parse_test.go would contain. The runnable example below runs the same table inside main so you can play with it in the browser.'],
            code: r`package parse

import "testing"

func TestParseSize(t *testing.T) {
    tests := []struct {
        name    string
        in      string
        want    int64
        wantErr bool
    }{
        {"bytes", "512", 512, false},
        {"kilobytes", "2K", 2048, false},
        {"megabytes", "1M", 1 << 20, false},
        {"empty", "", 0, true},
        {"junk", "12Q", 0, true},
    }
    for _, tc := range tests {
        t.Run(tc.name, func(t *testing.T) {
            got, err := ParseSize(tc.in)
            if (err != nil) != tc.wantErr {
                t.Fatalf("ParseSize(%q) err = %v, wantErr %v", tc.in, err, tc.wantErr)
            }
            if got != tc.want {
                t.Errorf("ParseSize(%q) = %d, want %d", tc.in, got, tc.want)
            }
        })
    }
}`,
            run: false,
          },
        ],
        examples: [
          {
            title: 'A table-driven test, run from main',
            note: 'check plays the role of t.Run + t.Errorf. One case is deliberately wrong to show a failure message.',
            code: r`package main

import (
    "errors"
    "fmt"
    "strconv"
    "strings"
)

func ParseSize(s string) (int64, error) {
    if s == "" {
        return 0, errors.New("empty size")
    }
    mult := int64(1)
    switch {
    case strings.HasSuffix(s, "K"):
        mult, s = 1<<10, strings.TrimSuffix(s, "K")
    case strings.HasSuffix(s, "M"):
        mult, s = 1<<20, strings.TrimSuffix(s, "M")
    }
    n, err := strconv.ParseInt(s, 10, 64)
    if err != nil {
        return 0, fmt.Errorf("parse size: %w", err)
    }
    return n * mult, nil
}

func main() {
    tests := []struct {
        name    string
        in      string
        want    int64
        wantErr bool
    }{
        {"bytes", "512", 512, false},
        {"kilobytes", "2K", 2048, false},
        {"megabytes", "1M", 1 << 20, false},
        {"empty", "", 0, true},
        {"junk", "12Q", 0, true},
        {"wrong on purpose", "1K", 1000, false},
    }
    failed := 0
    for _, tc := range tests {
        got, err := ParseSize(tc.in)
        switch {
        case (err != nil) != tc.wantErr:
            fmt.Printf("--- FAIL: %s: err = %v, wantErr %v\n", tc.name, err, tc.wantErr)
            failed++
        case got != tc.want:
            fmt.Printf("--- FAIL: %s: ParseSize(%q) = %d, want %d\n", tc.name, tc.in, got, tc.want)
            failed++
        default:
            fmt.Printf("--- PASS: %s\n", tc.name)
        }
    }
    fmt.Printf("%d/%d passed\n", len(tests)-failed, len(tests))
}`,
            output: r`--- PASS: bytes
--- PASS: kilobytes
--- PASS: megabytes
--- PASS: empty
--- PASS: junk
--- FAIL: wrong on purpose: ParseSize("1K") = 1024, want 1000
5/6 passed`,
            experiments: [
              { label: 'Introduce a bug in ParseSize', find: '        mult, s = 1<<20, strings.TrimSuffix(s, "M")', replace: '        mult, s = 1<<10, strings.TrimSuffix(s, "M")', explain: 'The megabytes case now fails with a clear got/want message — exactly why table tests are worth writing.' },
            ],
          },
        ],
        remember: [
          'TestXxx(t *testing.T) in _test.go files.',
          'Table-driven + t.Run subtests.',
          'got X, want Y messages.',
          'go test -race -cover ./...',
        ],
        mistake: {
          bad: r`package main

import "fmt"

func Add(a, b int) int { return a + b }

func main() {
    got := Add(2, 2)
    want := 4
    if got != want {
        fmt.Printf("Add(2, 2) = %s, want %d\n", got, want)
    }
    fmt.Println("ok")
}`,
          why: 'go vet’s printf check: “fmt.Printf format %s has arg got of wrong type int”. Use %d. Vet runs automatically during go test.',
          fix: r`package main

import "fmt"

func Add(a, b int) int { return a + b }

func main() {
    got := Add(2, 2)
    want := 4
    if got != want {
        fmt.Printf("Add(2, 2) = %d, want %d\n", got, want)
    }
    fmt.Println("ok")
}`,
        },
        quiz: { q: 'What does t.Fatalf do that t.Errorf doesn’t?', options: ['Logs louder', 'Stops the current test immediately', 'Fails all tests', 'Exits the process'], answer: 1, why: 'Fatalf marks failure and calls runtime.Goexit for that test goroutine.' },
      },
      {
        id: 'bench-fuzz',
        title: 'Benchmarks, fuzzing and examples',
        tag: 'b.Loop, -benchmem, benchstat, FuzzXxx(f *testing.F), ExampleXxx with // Output:',
        official: 'https://go.dev/doc/security/fuzz/',
        intro: 'go test also benchmarks, fuzzes and checks documentation examples. Benchmarks measure ns/op and allocations; fuzzing generates inputs to break your invariants; Example functions are tests that double as docs.',
        points: [
          'Go 1.24 `for b.Loop() { … }` replaces `for i := 0; i < b.N; i++`, and keeps the compiler from optimising the work away.',
          '`go test -bench=. -benchmem -count=10 | tee new.txt` then `benchstat old.txt new.txt` for statistically sound comparisons.',
          'Fuzz: `func FuzzX(f *testing.F)`, `f.Add(seed)`, `f.Fuzz(func(t *testing.T, s string){…})`; run `go test -fuzz=FuzzX`.',
          'Failing fuzz inputs are saved in testdata/fuzz and re-run as regular tests forever after.',
          '`func ExampleReverse() { fmt.Println(Reverse("go")) // Output: og }` is run and shown in pkg.go.dev.',
          '`testing.Benchmark(f)` runs a benchmark from ordinary code (used below).',
        ],
        deep: [
          {
            h: 'Benchmark and fuzz test',
            text: ['In a _test.go file. The fuzz target checks a round-trip property: reversing twice gives back the input.'],
            code: r`func BenchmarkJoin(b *testing.B) {
    parts := []string{"a", "b", "c", "d"}
    for b.Loop() {
        _ = strings.Join(parts, ",")
    }
}

func FuzzReverse(f *testing.F) {
    f.Add("hello")
    f.Add("héllo, 世界")
    f.Fuzz(func(t *testing.T, s string) {
        if !utf8.ValidString(s) {
            t.Skip()
        }
        if got := Reverse(Reverse(s)); got != s {
            t.Errorf("Reverse twice = %q, want %q", got, s)
        }
    })
}`,
            run: false,
          },
        ],
        examples: [
          {
            title: 'Concatenation vs strings.Builder',
            note: 'Timings vary by machine, so we print only the allocation counts and which approach was faster — those are stable.',
            code: r`package main

import (
    "fmt"
    "strings"
    "testing"
)

func concat(n int) string {
    s := ""
    for range n {
        s += "x"
    }
    return s
}

func builder(n int) string {
    var b strings.Builder
    b.Grow(n)
    for range n {
        b.WriteByte('x')
    }
    return b.String()
}

func main() {
    plus := testing.Benchmark(func(b *testing.B) {
        b.ReportAllocs()
        for b.Loop() {
            _ = concat(200)
        }
    })
    sb := testing.Benchmark(func(b *testing.B) {
        b.ReportAllocs()
        for b.Loop() {
            _ = builder(200)
        }
    })
    fmt.Println("concat allocs/op: ", plus.AllocsPerOp() > 100)
    fmt.Println("builder allocs/op:", sb.AllocsPerOp())
    fmt.Println("builder faster:   ", sb.NsPerOp() < plus.NsPerOp())
}`,
            output: r`concat allocs/op:  true
builder allocs/op: 1
builder faster:    true`,
            experiments: [
              { label: 'Drop the Grow call', find: '    b.Grow(n)\n', replace: '', explain: 'Without preallocating, the Builder grows a few times: builder allocs/op rises from 1 to a small number (still far fewer than concat).' },
            ],
          },
        ],
        remember: [
          'for b.Loop() in benchmarks.',
          '-benchmem and benchstat for real comparisons.',
          'Fuzz properties, not exact outputs.',
          'Examples are tested docs.',
        ],
        mistake: {
          bad: r`package main

import "fmt"

func main() {
    total := 0
    for i := 0; i < 10; i++ {
        total += i
    }
    fmt.Printf("total: %d %d\n", total)
}`,
          why: 'go vet: “fmt.Printf format %d reads arg #2, but call has 1 arg”. Vet’s printf check catches format/argument mismatches.',
          fix: r`package main

import "fmt"

func main() {
    total := 0
    for i := 0; i < 10; i++ {
        total += i
    }
    fmt.Printf("total: %d\n", total)
}`,
        },
        quiz: { q: 'Where does go test save a failing fuzz input?', options: ['/tmp', 'testdata/fuzz/FuzzName/', 'go.sum', 'Nowhere'], answer: 1, why: 'Saved corpus entries become permanent regression tests.' },
      },
      {
        id: 'builds',
        title: 'Building: cross-compiling, build tags and flags',
        tag: 'GOOS/GOARCH, CGO_ENABLED=0, //go:build, _linux.go suffixes, -trimpath, static binaries',
        official: 'https://pkg.go.dev/cmd/go#hdr-Build_constraints',
        intro: 'go build produces one static binary. Set GOOS and GOARCH to build for another platform from your laptop — no cross toolchain needed (as long as you avoid cgo). Build constraints pick files per OS, architecture or custom tag.',
        points: [
          '`GOOS=linux GOARCH=arm64 go build -o app ./cmd/app` — `go tool dist list` shows all targets.',
          '`CGO_ENABLED=0` gives a fully static binary that runs in scratch/distroless containers.',
          'File suffixes `_linux.go`, `_windows.go`, `_arm64.go` are automatic constraints.',
          '`//go:build linux && !arm` at the top of a file; custom tags with `go build -tags integration`.',
          '`-trimpath` removes local paths; `-ldflags="-s -w"` strips symbol tables for smaller binaries.',
          '`runtime.GOOS`, `runtime.GOARCH` tell code where it runs; `go version -m ./app` shows how a binary was built.',
        ],
        deep: [
          {
            h: 'Per-platform files',
            text: ['Two files, one function. Only one is compiled for any target.'],
            code: r`// file: notify_linux.go
//go:build linux

package notify

func Send(msg string) error { return sendDBus(msg) }

// file: notify_other.go
//go:build !linux

package notify

func Send(msg string) error { return errUnsupported }`,
            run: false,
          },
          {
            h: 'A release build',
            text: ['Build for three operating systems and two architectures in a loop.'],
            code: r`for os in linux darwin windows; do
  for arch in amd64 arm64; do
    GOOS=$os GOARCH=$arch CGO_ENABLED=0 \
      go build -trimpath -ldflags="-s -w" -o dist/app-$os-$arch ./cmd/app
  done
done`,
            lang: 'bash',
          },
        ],
        examples: [
          {
            title: 'Where am I running?',
            note: 'Both the Playground and the box that generated these outputs are linux/amd64.',
            code: r`package main

import (
    "fmt"
    "runtime"
    "strconv"
)

func main() {
    fmt.Println(runtime.GOOS, runtime.GOARCH, runtime.Compiler)
    fmt.Println("int size:", strconv.IntSize, "bits")
    switch runtime.GOOS {
    case "windows":
        fmt.Println(‵config at %APPDATA%\app‵)
    case "darwin":
        fmt.Println("config at ~/Library/Application Support/app")
    default:
        fmt.Println("config at ~/.config/app")
    }
}`,
            output: r`linux amd64 gc
int size: 64 bits
config at ~/.config/app`,
            experiments: [],
          },
        ],
        remember: [
          'GOOS/GOARCH cross-compile in one command.',
          'CGO_ENABLED=0 for static binaries.',
          '//go:build lines and _os.go suffixes.',
          '-trimpath -ldflags="-s -w" for releases.',
        ],
        mistake: {
          bad: r`package main

import (
    "fmt"
    "runtime"
)

func main() {
    if runtime.GOOS = "linux" {
        fmt.Println("linux")
    }
}`,
          why: '= is assignment; comparisons use ==. (You also can’t assign to runtime.GOOS — it’s a constant.)',
          fix: r`package main

import (
    "fmt"
    "runtime"
)

func main() {
    if runtime.GOOS == "linux" {
        fmt.Println("linux")
    }
}`,
        },
        quiz: { q: 'Which env var disables cgo for a static, cross-compilable binary?', options: ['GOSTATIC=1', 'CGO_ENABLED=0', 'GOFLAGS=-static', 'GOARCH=none'], answer: 1, why: 'With cgo off the toolchain needs no C compiler and links statically.' },
      },
      {
        id: 'embed-ldflags',
        title: 'embed, version stamping and build info',
        tag: '//go:embed, embed.FS, -ldflags -X, debug.ReadBuildInfo, single-binary deploys',
        official: 'https://pkg.go.dev/embed',
        intro: 'Ship one binary with everything inside. //go:embed bakes files — templates, SQL migrations, a whole web UI — into the executable. -ldflags "-X" sets string variables at link time, perfect for version and commit stamps.',
        points: [
          '`//go:embed hello.txt` above `var s string` (or []byte) embeds one file; `var files embed.FS` embeds trees.',
          'Patterns are relative to the package directory and can’t use .. ; `all:` includes dotfiles.',
          '`http.FileServerFS(sub)` serves an embedded web UI (use fs.Sub to strip a prefix).',
          '`go build -ldflags "-X main.version=1.4.2 -X main.commit=$(git rev-parse --short HEAD)"`.',
          'Only package-level string variables (not constants) can be set with -X.',
          '`debug.ReadBuildInfo()` reports module versions and VCS info (vcs.revision, vcs.time) stamped automatically by go build.',
        ],
        deep: [
          {
            h: 'Embedding a web UI and migrations',
            text: ['These directives need real files next to the source, so this snippet isn’t runnable in the browser.'],
            code: r`package main

import (
    "embed"
    "io/fs"
    "net/http"
)

//go:embed migrations/*.sql
var migrations embed.FS

//go:embed all:web/dist
var webDist embed.FS

func main() {
    ui, _ := fs.Sub(webDist, "web/dist")
    http.Handle("/", http.FileServerFS(ui))
    http.ListenAndServe(":8080", nil)
}`,
            run: false,
          },
        ],
        examples: [
          {
            title: 'Version variables set at link time',
            note: 'Built normally, the defaults print. With -ldflags "-X main.version=1.4.2" the binary reports 1.4.2.',
            code: r`package main

import (
    "fmt"
    "testing/fstest"
    "io/fs"
)

var (
    version = "dev"
    commit  = "none"
)

func main() {
    fmt.Printf("app %s (commit %s)\n", version, commit)

    // fstest.MapFS behaves like an embed.FS: handy for tests.
    files := fstest.MapFS{
        "migrations/001_init.sql":  {Data: []byte("CREATE TABLE users (id int);")},
        "migrations/002_email.sql": {Data: []byte("ALTER TABLE users ADD email text;")},
    }
    names, _ := fs.Glob(files, "migrations/*.sql")
    for _, n := range names {
        data, _ := fs.ReadFile(files, n)
        fmt.Printf("%s: %s\n", n, data)
    }
}`,
            output: r`app dev (commit none)
migrations/001_init.sql: CREATE TABLE users (id int);
migrations/002_email.sql: ALTER TABLE users ADD email text;`,
            experiments: [
              { label: 'Make version a constant', find: 'var (\n    version = "dev"\n    commit  = "none"\n)', replace: 'const (\n    version = "dev"\n    commit  = "none"\n)', explain: 'It still runs, but -X can only set variables: with constants the linker flag is silently ignored and every build says “dev”.' },
            ],
          },
        ],
        remember: [
          '//go:embed for files inside the binary.',
          'embed.FS + fs.Sub + http.FileServerFS for UIs.',
          '-ldflags "-X pkg.var=value" for versions.',
          'debug.ReadBuildInfo for VCS stamps.',
        ],
        mistake: {
          bad: r`package main

import (
    "fmt"
    "io/fs"
    "testing/fstest"
)

func main() {
    files := fstest.MapFS{"a.txt": {Data: []byte("hi")}}
    data := fs.ReadFile(files, "a.txt")
    fmt.Println(string(data))
}`,
          why: 'fs.ReadFile returns ([]byte, error): “assignment mismatch: 1 variable but fs.ReadFile returns 2 values”.',
          fix: r`package main

import (
    "fmt"
    "io/fs"
    "testing/fstest"
)

func main() {
    files := fstest.MapFS{"a.txt": {Data: []byte("hi")}}
    data, err := fs.ReadFile(files, "a.txt")
    fmt.Println(string(data), err)
}`,
        },
        quiz: { q: 'What can -ldflags "-X" set?', options: ['Any constant', 'Package-level string variables', 'Struct fields', 'Environment variables'], answer: 1, why: 'The linker rewrites the initial value of string variables only.' },
      },
      {
        id: 'generate-vet',
        title: 'go generate, go vet and linters',
        tag: '//go:generate, stringer, go vet analyzers, staticcheck, golangci-lint, gofmt, go fix modernizers',
        official: 'https://pkg.go.dev/cmd/vet',
        intro: 'Go’s tooling catches bugs before tests do. gofmt ends style debates, go vet finds suspicious code (printf mismatches, copied locks, lost cancels), staticcheck goes deeper, and go generate runs code generators you declare in comments.',
        points: [
          '`gofmt -l .` lists unformatted files; most editors run gofmt/goimports on save.',
          '`go vet ./...` runs analyzers: printf, copylocks, lostcancel, unusedresult, structtag, loopclosure, and more. go test runs a subset automatically.',
          '`//go:generate stringer -type=Color` + `go generate ./...` writes color_string.go. Generated files start with “// Code generated … DO NOT EDIT.”',
          'staticcheck and golangci-lint add hundreds of checks; run them in CI.',
          'Go 1.26 rebuilt `go fix` around modernizers that rewrite old idioms (interface{} → any, loops → slices.Contains, etc.).',
          'gopls (the language server) shows vet and staticcheck diagnostics live in your editor.',
        ],
        examples: [
          {
            title: 'What stringer generates',
            note: 'This String method is the shape of code stringer writes for you: one string with all names and an index table.',
            code: r`package main

import (
    "fmt"
    "strconv"
)

//go:generate stringer -type=Color
type Color int

const (
    Red Color = iota
    Green
    Blue
)

// Code like this is what "stringer -type=Color" generates.
const colorName = "RedGreenBlue"

var colorIndex = [...]uint8{0, 3, 8, 12}

func (c Color) String() string {
    if c < 0 || int(c) >= len(colorIndex)-1 {
        return "Color(" + strconv.Itoa(int(c)) + ")"
    }
    return colorName[colorIndex[c]:colorIndex[c+1]]
}

func main() {
    fmt.Println(Red, Green, Blue, Color(7))
    fmt.Printf("%v %d %s\n", Blue, Blue, Green)
}`,
            output: r`Red Green Blue Color(7)
Blue 2 Green`,
            experiments: [
              { label: 'Call String inside its own Sprintf', find: '    return colorName[colorIndex[c]:colorIndex[c+1]]', replace: '    return fmt.Sprintf("color %v", c)', explain: 'go vet: “fmt.Sprintf format %v with arg c causes recursive String method call”. At runtime this would overflow the stack.' },
            ],
          },
        ],
        remember: [
          'gofmt everything.',
          'go vet in CI; staticcheck/golangci-lint for more.',
          '//go:generate documents code generators.',
          'go fix modernizes old idioms (1.26+).',
        ],
        mistake: {
          bad: r`package main

import "fmt"

type Point struct {
    X int ‵json:x‵
}

func main() {
    fmt.Println(Point{1})
}`,
          why: 'Malformed struct tag. go vet: “struct field tag `json:x` not compatible with reflect.StructTag.Get: bad syntax for struct tag value”. Values must be quoted: `json:"x"`.',
          fix: r`package main

import "fmt"

type Point struct {
    X int ‵json:"x"‵
}

func main() {
    fmt.Println(Point{1})
}`,
        },
        quiz: { q: 'Which tool reports “Printf format %d has arg of wrong type string”?', options: ['gofmt', 'go vet', 'go mod tidy', 'go generate'], answer: 1, why: 'The printf analyzer in go vet checks format strings against arguments.' },
      },
    ],
  },
];
