// Why Go? Honest pros and cons, what Go is used for, when to pick it (and when not), comparisons, philosophy.
const r = String.raw;

export const partsWhy = [
  {
    part: 'Why Go?',
    lessons: [
      {
        id: 'why-go',
        title: 'Why Go? The honest pros and cons',
        tag: 'simple, fast builds, one static binary, goroutines; trade-offs: GC, verbosity, small type system',
        official: 'https://go.dev/doc/faq#creating_a_new_language',
        intro: 'Go was designed at Google in 2007 by Robert Griesemer, Rob Pike and Ken Thompson to make large teams productive on large codebases: fast builds, readable code, easy concurrency and boring, reliable deployment. It deliberately leaves features out. That makes it easy to learn and easy to read, and sometimes a little verbose.',
        points: [
          'Small language: about 25 keywords and a spec you can read in an afternoon. Most Go code looks the same because `gofmt` formats everything one way.',
          'Fast compiler and a single static binary: `go build` produces one file you can copy to a server or a `scratch` container. Cross-compiling is one environment variable away.',
          'Concurrency is built in: goroutines are cheap (a few KB of stack) and channels let them talk safely.',
          'Batteries included: the standard library has an HTTP server and client, JSON, crypto, testing, profiling and more.',
          'Trade-offs: a garbage collector (short pauses, some memory overhead), explicit `if err != nil` error handling, no enums or sum types, and generics that are deliberately simpler than in Rust, C++ or Haskell.',
          'Compatibility promise: code written for Go 1.0 in 2012 still builds today.',
        ],
        deep: [
          {
            h: 'Pros and cons at a glance',
            table: {
              head: ['Strength', 'Cost'],
              rows: [
                ['Simple, readable code; quick to onboard new people', 'Less expressive: no sum types, no operator overloading, few abstractions'],
                ['Fast compiles, one static binary', 'Binaries are larger than C (they include the runtime)'],
                ['Goroutines + channels make concurrency approachable', 'Data races are still possible; you need the race detector'],
                ['Garbage collector: no manual memory management', 'GC pauses (sub-millisecond, but not zero) and memory overhead'],
                ['Errors are values you can see in the code', 'if err != nil is repetitive'],
                ['Excellent tooling: fmt, vet, test, pprof, race detector', 'A smaller ecosystem for GUI, ML and games than Python or C++'],
              ],
            },
          },
          {
            h: 'Who uses Go',
            text: ['Docker, Kubernetes, Terraform, Prometheus, Grafana’s backend, etcd, CockroachDB, Hugo, Caddy and most of the cloud-native ecosystem are written in Go. Google, Uber, Cloudflare, Twitch, Dropbox, Monzo and many others run large Go services.'],
          },
        ],
        examples: [
          {
            title: 'A tiny taste: types, a method, goroutines and a channel',
            note: 'Three workers square numbers concurrently and send results over a channel. The results are summed, so the output does not depend on which goroutine finishes first.',
            code: r`package main

import "fmt"

type Job struct{ N int }

func (j Job) Square() int { return j.N * j.N }

func main() {
    jobs := []Job{{1}, {2}, {3}, {4}, {5}}
    results := make(chan int)
    for _, j := range jobs {
        go func() { results <- j.Square() }()
    }
    total := 0
    for range jobs {
        total += <-results
    }
    fmt.Println("jobs:", len(jobs), "sum of squares:", total)
}`,
            output: r`jobs: 5 sum of squares: 55`,
            experiments: [
              { label: 'Declare a variable and never use it', find: '    total := 0\n', replace: '    unused := 42\n    total := 0\n', explain: 'Go refuses to build code with unused local variables (“declared and not used”). It keeps code tidy, and it catches typos.' },
              { label: 'Import a package you don’t use', find: 'import "fmt"', replace: 'import (\n    "fmt"\n    "os"\n)', explain: 'Unused imports are also build errors (“imported and not used”). Tools like goimports add and remove imports for you.' },
            ],
          },
        ],
        remember: [
          'Go optimises for readability, fast builds and simple deployment.',
          'One static binary, cross-compiled with GOOS and GOARCH.',
          'Goroutines and channels are built into the language.',
          'Costs: a GC, verbose error handling, a deliberately small type system.',
        ],
        mistake: {
          bad: r`package main

import "fmt"

func main() {
    count := 3
    name := "gopher"
    fmt.Println(name)
}`,
          why: 'count is declared and never used, which is a build error in Go, not a warning.',
          fix: r`package main

import "fmt"

func main() {
    count := 3
    name := "gopher"
    fmt.Println(name, count)
}`,
        },
        quiz: { q: 'Which is a deliberate trade-off Go makes?', options: ['No garbage collector', 'A small, simple language in exchange for some verbosity', 'Slow compiles for faster code', 'Manual memory management'], answer: 1, why: 'Go keeps the language small and readable. The price is explicit, sometimes repetitive code such as if err != nil.' },
      },
      {
        id: 'go-uses',
        title: 'What Go is used for',
        tag: 'cloud services, APIs, CLIs, DevOps tools, networking, data pipelines',
        official: 'https://go.dev/solutions/',
        intro: 'Go is a general-purpose language, but it shines in a few places: network services, cloud infrastructure, command-line tools and anything that moves data concurrently. It is less common for GUIs, mobile apps, games and machine-learning research.',
        points: [
          'Web backends and APIs: `net/http` is production-ready, and frameworks such as chi, Echo, Gin and Fiber add routing sugar.',
          'Cloud and DevOps: Kubernetes, Docker, Terraform, Helm, Prometheus and Consul are Go. If you work in infrastructure, you will read Go.',
          'CLI tools: a single static binary that starts in milliseconds is ideal (gh, hugo, k9s, lazygit, fzf).',
          'Networking and proxies: Caddy, Traefik, CoreDNS and WireGuard-go use Go’s concurrency for many connections.',
          'Data pipelines and stream processing: goroutines make fan-out and fan-in easy; NATS and many queue consumers are Go.',
          'Less common: desktop GUIs, mobile apps, game engines, ML training. It is possible (Fyne, gomobile, Ebitengine), but other languages lead.',
        ],
        deep: [
          {
            h: 'Domains and the Go projects you will meet',
            table: {
              head: ['Domain', 'Well-known Go software', 'Why Go fits'],
              rows: [
                ['Containers & orchestration', 'Docker, Kubernetes, containerd', 'Static binaries, concurrency, systems access'],
                ['Infrastructure as code', 'Terraform, Pulumi, Packer', 'Plugins as separate processes, cross-compiling'],
                ['Observability', 'Prometheus, Grafana Loki, Jaeger, OpenTelemetry Collector', 'Efficient network servers'],
                ['Databases', 'CockroachDB, etcd, InfluxDB, Dgraph, Vitess', 'Good performance with simpler code than C++'],
                ['Web servers & proxies', 'Caddy, Traefik', 'net/http, TLS in the standard library'],
                ['Developer tools', 'gh, Hugo, golangci-lint, Delve', 'Fast startup, one file to install'],
              ],
            },
          },
        ],
        examples: [
          {
            title: 'A mini log analyser: the kind of tool Go is great at',
            note: 'It parses log lines, counts status codes and prints them in sorted order. Map iteration order is random in Go, so the keys are sorted before printing.',
            code: r`package main

import (
    "fmt"
    "slices"
    "strings"
)

const logs = ‵GET /api/users 200 12ms
POST /api/users 201 30ms
GET /api/users/7 404 3ms
GET /health 200 1ms
GET /api/orders 500 91ms
GET /api/users 200 10ms‵

func main() {
    counts := map[string]int{}
    for _, line := range strings.Split(logs, "\n") {
        fields := strings.Fields(line)
        counts[fields[2]]++
    }
    codes := make([]string, 0, len(counts))
    for code := range counts {
        codes = append(codes, code)
    }
    slices.Sort(codes)
    for _, c := range codes {
        fmt.Printf("%s %s\n", c, strings.Repeat("#", counts[c]))
    }
}`,
            output: r`200 ###
201 #
404 #
500 #`,
            experiments: [
              { label: 'Index a field that doesn’t exist', find: 'counts[fields[2]]++', replace: 'counts[fields[5]]++', explain: 'Each line has only four fields, so fields[5] is out of range. Go checks slice bounds at runtime and panics with “index out of range [5] with length 4”.' },
              { label: 'Use a string where an int is expected', find: 'counts[fields[2]]++', replace: 'counts[fields[2]] += "1"', explain: 'The map’s values are int, and Go never converts between types implicitly, so this is a build error.' },
            ],
          },
        ],
        remember: [
          'Go’s sweet spot: network services, cloud infrastructure, CLIs and data plumbing.',
          'Most cloud-native tools (Kubernetes, Docker, Terraform, Prometheus) are Go.',
          'GUI, mobile, games and ML are possible but not Go’s strength.',
          'Map iteration order is random: sort keys when output order matters.',
        ],
        mistake: {
          bad: r`package main

import "fmt"

func main() {
    ports := map[string]int{"http": 80, "https": 443}
    fmt.Println(ports["http"] + ports.https)
}`,
          why: 'Maps are indexed with brackets; Go has no dot access for map keys (ports.https is a build error).',
          fix: r`package main

import "fmt"

func main() {
    ports := map[string]int{"http": 80, "https": 443}
    fmt.Println(ports["http"] + ports["https"])
}`,
        },
        quiz: { q: 'Which of these is NOT one of Go’s typical strengths?', options: ['CLI tools', 'Cloud infrastructure', 'Training large neural networks', 'HTTP APIs'], answer: 2, why: 'ML training is dominated by Python with C++/CUDA underneath. Go is used around ML (serving, pipelines) more than for training.' },
      },
      {
        id: 'when-go',
        title: 'When to use Go — and when not to',
        tag: 'a decision guide: team size, latency, deployment, ecosystem',
        official: 'https://go.dev/doc/faq',
        intro: 'Picking a language is about trade-offs, not fandom. Go is a strong default for services and tools that many people will maintain for years. It is a weaker choice when you need the last few percent of performance with no GC, rich type-level modelling, or an ecosystem Go doesn’t have.',
        points: [
          'Choose Go when: you build network services, CLIs or infrastructure; many developers share the code; you want simple deployment and quick builds.',
          'Choose Go when you need lots of concurrent I/O (thousands of connections) without callback-heavy code.',
          'Think twice when: hard real-time or zero-GC latency matters (audio engines, kernels, some trading) — consider Rust, C or C++.',
          'Think twice when: the problem is mostly data science or ML — Python’s ecosystem is far ahead.',
          'Think twice when: you want rich modelling with sum types and exhaustive matching (compilers, complex domains) — Rust, OCaml, Kotlin or Scala may fit better.',
          'For quick scripts glued to existing tools, a shell or Python script may be shorter; Go wins once the script grows, needs concurrency, or must ship as a binary.',
        ],
        deep: [
          {
            h: 'A quick decision table',
            table: {
              head: ['Situation', 'Go?', 'Why'],
              rows: [
                ['REST/gRPC microservice', 'Yes', 'net/http, gRPC, fast startup, small containers'],
                ['Kubernetes operator or controller', 'Yes', 'client-go and controller-runtime are the reference'],
                ['CLI shipped to many OSes', 'Yes', 'Cross-compile to one static binary per platform'],
                ['Browser front end', 'Rarely', 'TypeScript rules; Go → WASM binaries are large'],
                ['Embedded microcontroller', 'Sometimes', 'TinyGo works on many boards; C and Rust dominate'],
                ['Game engine', 'Rarely', 'GC pauses and the ecosystem; Ebitengine is fine for 2D games'],
                ['Data science notebook', 'No', 'Python, R and Julia ecosystems'],
                ['Latency-critical system with no GC allowed', 'No', 'Rust, C, C++'],
              ],
            },
          },
          {
            h: 'If your primary language is something else',
            text: [
              'From Python: Go gives you speed, static types and easy concurrency, and you lose notebooks and the data-science stack. Keep Python for analysis and use Go for the services around it.',
              'From Java or C#: Go is lighter (no VM, no class hierarchies, no annotations). You lose a huge enterprise ecosystem and some expressiveness.',
              'From Rust: Go compiles faster and is easier for a team to learn; you lose zero-cost abstractions, sum types and compile-time data-race safety.',
              'From JavaScript/TypeScript: Go gives you real threads and a simpler toolchain; you lose sharing code with the browser.',
            ],
          },
        ],
        examples: [
          {
            title: 'A decision helper written in Go',
            note: 'A table of requirements is scored against a few languages. It is a toy, but it shows structs, slices of structs and a sorted, deterministic result.',
            code: r`package main

import (
    "fmt"
    "sort"
)

type Need struct {
    Name   string
    Weight int
    Scores map[string]int // 0..3 per language
}

func main() {
    langs := []string{"Go", "Python", "Rust"}
    needs := []Need{
        {"fast builds and simple deploys", 3, map[string]int{"Go": 3, "Python": 2, "Rust": 1}},
        {"lots of concurrent I/O", 3, map[string]int{"Go": 3, "Python": 1, "Rust": 3}},
        {"no GC pauses", 1, map[string]int{"Go": 1, "Python": 0, "Rust": 3}},
        {"data-science libraries", 1, map[string]int{"Go": 0, "Python": 3, "Rust": 1}},
    }
    total := map[string]int{}
    for _, n := range needs {
        for _, l := range langs {
            total[l] += n.Weight * n.Scores[l]
        }
    }
    sort.Slice(langs, func(i, j int) bool { return total[langs[i]] > total[langs[j]] })
    for _, l := range langs {
        fmt.Printf("%-6s %2d\n", l, total[l])
    }
}`,
            output: r`Go     19
Rust   16
Python 12`,
            experiments: [
              { label: 'Leave a field out of a positional literal', find: '{"no GC pauses", 1, map[string]int{"Go": 1, "Python": 0, "Rust": 3}},', replace: '{"no GC pauses", map[string]int{"Go": 1, "Python": 0, "Rust": 3}},', explain: 'Positional struct literals must list every field, in order. Use named fields (Name: ..., Weight: ...) to leave some out; they get their zero value.' },
              { label: 'Compare a string with an int', find: 'return total[langs[i]] > total[langs[j]]', replace: 'return total[langs[i]] > langs[j]', explain: 'Mismatched types (int and string) can’t be compared. Go has no implicit conversions at all.' },
            ],
          },
        ],
        remember: [
          'Go is a great default for services, CLIs and infrastructure maintained by teams.',
          'Avoid it for zero-GC latency, data science, or rich type-level modelling.',
          'Many teams mix: Python for analysis, Go for services, Rust/C for hot paths.',
          'Decide with requirements, not hype.',
        ],
        mistake: {
          bad: r`package main

import "fmt"

func main() {
    var latencyMs int = 12.5
    fmt.Println(latencyMs)
}`,
          why: '12.5 is not representable as an int (“constant 12.5 truncated”). Go won’t silently drop the fraction.',
          fix: r`package main

import "fmt"

func main() {
    var latencyMs float64 = 12.5
    fmt.Println(latencyMs)
}`,
        },
        quiz: { q: 'You need a service handling 50,000 concurrent websocket connections, maintained by a team of 20. Good fit for Go?', options: ['No, Go can’t do websockets', 'Yes: cheap goroutines per connection and simple code for a large team', 'Only with a C extension', 'Only on Windows'], answer: 1, why: 'Many concurrent, I/O-bound connections plus a large team is exactly Go’s sweet spot.' },
      },
      {
        id: 'go-compare',
        title: 'Go compared with Python, Java, JavaScript, Rust and C++',
        tag: 'typing, memory, concurrency, speed, deployment side by side',
        official: 'https://go.dev/doc/faq#Why_doesnt_Go_have_feature_X',
        intro: 'Every language answers the same questions differently: how types work, who frees memory, how concurrency works, and how you ship. This lesson lines them up so you can place Go on the map quickly.',
        points: [
          'Typing: Go is statically typed with inference (`x := 3`), structural interfaces (no `implements`), and generics since 1.18.',
          'Memory: garbage collected like Java, Python and JS; unlike Rust (ownership) and C++ (manual/RAII). Go also has value types and pointers, so you control layout better than in Java.',
          'Concurrency: goroutines are M:N green threads scheduled by the runtime, closer to Java’s virtual threads than to JS’s single-threaded event loop or Python’s GIL-bound threads.',
          'Speed: usually 2–10× faster than CPython and close to Java; Rust and C++ are faster for CPU-bound hot loops.',
          'Deployment: one static binary, no runtime to install — simpler than JVM, Node or Python environments.',
          'Errors: values returned explicitly, instead of exceptions (Python, Java, JS, C++) or a `Result` type (Rust).',
        ],
        deep: [
          {
            h: 'Side by side',
            table: {
              head: ['', 'Go', 'Python', 'Java', 'JS/TS', 'Rust', 'C++'],
              rows: [
                ['Types', 'Static, structural interfaces', 'Dynamic (+ hints)', 'Static, nominal', 'Dynamic / TS static', 'Static, traits', 'Static, templates'],
                ['Memory', 'GC', 'GC + refcount', 'GC', 'GC', 'Ownership', 'Manual / RAII'],
                ['Concurrency', 'Goroutines, channels', 'GIL threads, asyncio', 'Threads, virtual threads', 'Event loop, workers', 'Threads, async', 'Threads, coroutines'],
                ['Errors', 'error values', 'Exceptions', 'Exceptions', 'Exceptions, promises', 'Result<T, E>', 'Exceptions / codes'],
                ['Build output', 'Static binary', 'Source + interpreter', 'JAR + JVM', 'Bundle + runtime', 'Binary', 'Binary'],
                ['Learning curve', 'Gentle', 'Gentle', 'Moderate', 'Gentle', 'Steep', 'Steep'],
              ],
            },
          },
        ],
        examples: [
          {
            title: 'Structural interfaces: no “implements” keyword',
            note: 'Any type with the right methods satisfies an interface automatically. This is the feature people coming from Java and C# notice first.',
            code: r`package main

import (
    "fmt"
    "math"
)

type Shape interface {
    Area() float64
}

type Circle struct{ R float64 }
type Square struct{ Side float64 }

func (c Circle) Area() float64 { return math.Pi * c.R * c.R }
func (s Square) Area() float64 { return s.Side * s.Side }

func main() {
    shapes := []Shape{Circle{1}, Square{2}}
    for _, s := range shapes {
        fmt.Printf("%T %.2f\n", s, s.Area())
    }
}`,
            output: r`main.Circle 3.14
main.Square 4.00`,
            experiments: [
              { label: 'Misspell the method name', find: 'func (s Square) Area() float64', replace: 'func (s Square) Aera() float64', explain: 'Square no longer has an Area method, so it doesn’t satisfy Shape, and the build fails where Square is used as a Shape.' },
              { label: 'Change the return type', find: 'func (c Circle) Area() float64 { return math.Pi * c.R * c.R }', replace: 'func (c Circle) Area() int { return int(math.Pi * c.R * c.R) }', explain: 'The method signature must match exactly. Area() int is a different method from Area() float64.' },
            ],
          },
        ],
        remember: [
          'Go: static types, GC, goroutines, error values, static binaries.',
          'Interfaces are satisfied implicitly by method sets.',
          'Faster than Python, close to Java, usually behind Rust and C++ in hot loops.',
          'Simplest deployment of the bunch.',
        ],
        mistake: {
          bad: r`package main

import "fmt"

type Greeter interface{ Greet() string }

type English struct{}

func (English) Hello() string { return "hello" }

func main() {
    var g Greeter = English{}
    fmt.Println(g.Greet())
}`,
          why: 'English has Hello, not Greet, so it does not implement Greeter. The build error names the missing method.',
          fix: r`package main

import "fmt"

type Greeter interface{ Greet() string }

type English struct{}

func (English) Greet() string { return "hello" }

func main() {
    var g Greeter = English{}
    fmt.Println(g.Greet())
}`,
        },
        quiz: { q: 'How does a Go type declare that it implements an interface?', options: ['implements keyword', 'An annotation', 'It doesn’t: having the methods is enough', 'Registering it at runtime'], answer: 2, why: 'Go interfaces are structural: a type satisfies an interface when its method set includes the interface’s methods.' },
      },
      {
        id: 'go-philosophy',
        title: 'The Go way: simplicity, proverbs and idioms',
        tag: 'gofmt, clear is better than clever, errors are values, small interfaces',
        official: 'https://go-proverbs.github.io/',
        intro: 'Go has a strong culture. Rob Pike’s “Go Proverbs” sum it up: clear is better than clever, a little copying is better than a little dependency, errors are values, and don’t communicate by sharing memory — share memory by communicating. Knowing the culture makes code reviews smoother.',
        points: [
          '`gofmt` ends style debates: everyone’s code is formatted the same way, with tabs.',
          'Clear is better than clever: prefer a plain loop to a clever abstraction.',
          'The bigger the interface, the weaker the abstraction: most Go interfaces have one or two methods (`io.Reader`, `fmt.Stringer`).',
          'Make the zero value useful: `var b bytes.Buffer` and `var mu sync.Mutex` work without constructors.',
          'Errors are values: handle them where they happen, add context, and don’t panic in libraries.',
          'Accept interfaces, return structs; and a little copying is better than a little dependency.',
        ],
        deep: [
          {
            h: 'Proverbs with a one-line meaning',
            table: {
              head: ['Proverb', 'In practice'],
              rows: [
                ['Don’t communicate by sharing memory, share memory by communicating.', 'Pass data through channels instead of guarding it everywhere with locks.'],
                ['Concurrency is not parallelism.', 'Structure code as independent tasks; running them at the same time is a bonus.'],
                ['The empty interface says nothing.', 'Avoid any/interface{} in APIs when a real type works.'],
                ['Make the zero value useful.', 'Types should work without an explicit constructor.'],
                ['Errors are values.', 'Program with errors: wrap, inspect, aggregate.'],
                ['Don’t just check errors, handle them gracefully.', 'Add context with fmt.Errorf("...: %w", err).'],
                ['A little copying is better than a little dependency.', 'Don’t import a module for a ten-line function.'],
              ],
            },
          },
        ],
        examples: [
          {
            title: 'Useful zero values',
            note: 'bytes.Buffer, strings.Builder, sync.Mutex and a nil slice all work without initialisation. Your own types can do the same.',
            code: r`package main

import (
    "fmt"
    "strings"
    "sync"
)

type Counter struct {
    mu sync.Mutex
    n  map[string]int
}

func (c *Counter) Inc(key string) {
    c.mu.Lock()
    defer c.mu.Unlock()
    if c.n == nil {
        c.n = map[string]int{} // lazily make the map: the zero Counter is ready to use
    }
    c.n[key]++
}

func main() {
    var sb strings.Builder
    sb.WriteString("go")
    sb.WriteString("pher")

    var tags []string // nil slice: append works
    tags = append(tags, "zero", "values")

    var c Counter
    c.Inc("a")
    c.Inc("a")
    fmt.Println(sb.String(), tags, c.n["a"])
}`,
            output: r`gopher [zero values] 2`,
            experiments: [
              { label: 'Write to a nil map', find: '    if c.n == nil {\n        c.n = map[string]int{} // lazily make the map: the zero Counter is ready to use\n    }\n', replace: '', explain: 'Reading a nil map is fine, but writing to one panics: “assignment to entry in nil map”. That is why the type makes its map lazily.' },
              { label: 'Copy a value that contains a Mutex', find: 'func (c *Counter) Inc(key string) {', replace: 'func (c Counter) Inc(key string) {', explain: 'With a value receiver, each call locks a copy of the mutex, and go vet reports “passes lock by value”. The update is also lost, because it changes the copy.' },
            ],
          },
        ],
        remember: [
          'gofmt everything; tabs for indentation.',
          'Clear over clever; small interfaces; useful zero values.',
          'Errors are values: wrap with %w and handle them.',
          'Share memory by communicating.',
        ],
        mistake: {
          bad: r`package main

import (
    "fmt"
    "sync"
)

func work(id int, wg sync.WaitGroup, out []int) {
    defer wg.Done()
    out[id] = id * 10
}

func main() {
    var wg sync.WaitGroup
    out := make([]int, 3)
    for i := range 3 {
        wg.Add(1)
        go work(i, wg, out)
    }
    wg.Wait()
    fmt.Println(out)
}`,
          why: 'The WaitGroup is passed by value, so each goroutine calls Done on its own copy and Wait would never return. go vet catches it: “work passes lock by value”. Pass a pointer.',
          fix: r`package main

import (
    "fmt"
    "sync"
)

func work(id int, wg *sync.WaitGroup, out []int) {
    defer wg.Done()
    out[id] = id * 10
}

func main() {
    var wg sync.WaitGroup
    out := make([]int, 3)
    for i := range 3 {
        wg.Add(1)
        go work(i, &wg, out)
    }
    wg.Wait()
    fmt.Println(out)
}`,
        },
        quiz: { q: 'What does “make the zero value useful” mean?', options: ['Always write a constructor', 'A type should work correctly when declared with var and no initialisation', 'Use zero for errors', 'Avoid zero values'], answer: 1, why: 'For example var mu sync.Mutex is an unlocked mutex and var b bytes.Buffer is an empty buffer, ready to use.' },
      },
    ],
  },
];
