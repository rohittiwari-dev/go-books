// Performance & observability.
const r = String.raw;

export const partsPerf = [
  {
    part: 'Performance & observability',
    lessons: [
      {
        id: 'pprof',
        title: 'Profiling with pprof',
        tag: 'CPU, heap, allocs, goroutine, block and mutex profiles, net/http/pprof, go tool pprof, flame graphs',
        official: 'https://go.dev/blog/pprof',
        intro: 'Never optimise by guessing. pprof samples where your program spends CPU time and where it allocates, and shows the result as top lists, call graphs or flame graphs. Collect from tests, from a running server via net/http/pprof, or programmatically with runtime/pprof.',
        points: [
          '`go test -cpuprofile cpu.out -memprofile mem.out -bench .` then `go tool pprof -http=:0 cpu.out`.',
          'Servers: `import _ "net/http/pprof"` registers /debug/pprof/* — serve it on an internal-only port.',
          'Profiles: profile (CPU), heap (live), allocs (all), goroutine, block, mutex (enable with SetBlockProfileRate / SetMutexProfileFraction), threadcreate.',
          'In pprof: `top`, `list FuncName`, `web`, and the flame graph view; flat = in the function itself, cum = including callees.',
          'Compare two profiles with `-diff_base old.out`.',
          'Continuous profiling (Pyroscope, Parca, Cloud Profiler) keeps profiles from production, and those profiles feed PGO.',
        ],
        deep: [
          {
            h: 'Profiling a server',
            text: ['Grab a 30-second CPU profile from a running service and open it in the browser:'],
            code: r`go tool pprof -http=:0 'http://localhost:6060/debug/pprof/profile?seconds=30'
go tool pprof -http=:0 http://localhost:6060/debug/pprof/heap
curl -s 'http://localhost:6060/debug/pprof/goroutine?debug=2' | less   # every goroutine's stack`,
            lang: 'bash',
          },
        ],
        examples: [
          {
            title: 'Collecting a CPU profile programmatically',
            note: 'We profile a deliberately slow function into an in-memory buffer. The profile itself is binary; we print only facts that are stable.',
            code: r`package main

import (
    "bytes"
    "fmt"
    "runtime/pprof"
    "strings"
)

func slowJoin(n int) string {
    s := ""
    for i := range n {
        s += fmt.Sprint(i)
    }
    return s
}

func fastJoin(n int) string {
    var b strings.Builder
    for i := range n {
        fmt.Fprint(&b, i)
    }
    return b.String()
}

func main() {
    var prof bytes.Buffer
    if err := pprof.StartCPUProfile(&prof); err != nil {
        fmt.Println("profiling unavailable:", err)
        return
    }
    a := slowJoin(20000)
    b := fastJoin(20000)
    pprof.StopCPUProfile()

    fmt.Println("same result:", a == b, len(a))
    fmt.Println("profile collected:", prof.Len() > 0)

    var goroutines bytes.Buffer
    pprof.Lookup("goroutine").WriteTo(&goroutines, 1)
    fmt.Println("goroutine profile mentions main:", strings.Contains(goroutines.String(), "main.main"))
}`,
            output: r`same result: true 88890
profile collected: true
goroutine profile mentions main: true`,
            experiments: [],
          },
        ],
        remember: [
          'Measure first: pprof shows where time goes.',
          'net/http/pprof on an internal port.',
          'flat vs cum; top, list, flame graph.',
          'Profiles feed PGO.',
        ],
        mistake: {
          bad: r`package main

import (
    "bytes"
    "fmt"
    "runtime/pprof"
)

func main() {
    var buf bytes.Buffer
    pprof.StartCPUProfile(buf)
    pprof.StopCPUProfile()
    fmt.Println(buf.Len())
}`,
          why: 'StartCPUProfile needs an io.Writer; bytes.Buffer’s Write has a pointer receiver, so pass &buf.',
          fix: r`package main

import (
    "bytes"
    "fmt"
    "runtime/pprof"
)

func main() {
    var buf bytes.Buffer
    pprof.StartCPUProfile(&buf)
    pprof.StopCPUProfile()
    fmt.Println(buf.Len() >= 0)
}`,
        },
        quiz: { q: 'In pprof, what does “cum” mean?', options: ['Time in the function only', 'Time in the function plus everything it calls', 'Number of calls', 'Memory'], answer: 1, why: 'flat is self time; cum includes callees.' },
      },
      {
        id: 'exec-trace',
        title: 'The execution tracer and flight recorder',
        tag: 'runtime/trace, go tool trace, tasks and regions, latency analysis, FlightRecorder (1.25)',
        official: 'https://go.dev/blog/execution-traces-2024',
        intro: 'pprof tells you where CPU goes on average. The execution tracer records what every goroutine did over time — when it ran, blocked, was scheduled, and when GC happened. It answers latency questions like “why did this request take 300ms when it uses 2ms of CPU?”.',
        points: [
          '`trace.Start(w)` / `trace.Stop()`, or `go test -trace trace.out`, or /debug/pprof/trace?seconds=5.',
          '`go tool trace trace.out` opens a timeline: goroutines, processors, GC, syscalls, network blocking.',
          'Annotate with `trace.NewTask(ctx, "checkout")` and `trace.WithRegion(ctx, "db", fn)` to see your own operations.',
          'Overhead is low (around 1–2% since Go 1.21), so tracing in production is feasible.',
          'Go 1.25’s `trace.FlightRecorder` keeps the last few seconds in memory; snapshot it when something goes wrong.',
          'Look for: goroutines waiting on locks, long GC assists, too few running Ps, scheduler latency.',
        ],
        examples: [
          {
            title: 'Tracing annotated work',
            note: 'A task with two regions is recorded; the trace file would show them on the timeline in go tool trace.',
            code: r`package main

import (
    "bytes"
    "context"
    "fmt"
    "runtime/trace"
    "sync"
    "time"
)

func handle(ctx context.Context, id int) {
    ctx, task := trace.NewTask(ctx, "request")
    defer task.End()
    trace.Log(ctx, "id", fmt.Sprint(id))
    trace.WithRegion(ctx, "db", func() { time.Sleep(2 * time.Millisecond) })
    trace.WithRegion(ctx, "render", func() { time.Sleep(time.Millisecond) })
}

func main() {
    var buf bytes.Buffer
    if err := trace.Start(&buf); err != nil {
        fmt.Println("trace unavailable:", err)
        return
    }
    fmt.Println("tracing:", trace.IsEnabled())
    var wg sync.WaitGroup
    for i := range 4 {
        wg.Go(func() { handle(context.Background(), i) })
    }
    wg.Wait()
    trace.Stop()
    fmt.Println("trace bytes recorded:", buf.Len() > 1000)
}`,
            output: r`tracing: true
trace bytes recorded: true`,
            experiments: [],
          },
        ],
        remember: [
          'Tracer = timeline of goroutines, GC and scheduling.',
          'Tasks and regions annotate your code.',
          'Use it for latency, pprof for throughput.',
          'FlightRecorder for production incidents.',
        ],
        mistake: {
          bad: r`package main

import (
    "context"
    "fmt"
    "runtime/trace"
)

func main() {
    ctx, task := trace.NewTask(context.Background(), "job")
    fmt.Println(ctx != nil)
}`,
          why: 'task is declared and not used — and every task must be ended: defer task.End().',
          fix: r`package main

import (
    "context"
    "fmt"
    "runtime/trace"
)

func main() {
    ctx, task := trace.NewTask(context.Background(), "job")
    defer task.End()
    fmt.Println(ctx != nil)
}`,
        },
        quiz: { q: 'Requests are slow but CPU usage is low. Which tool helps most?', options: ['CPU profile', 'Execution tracer', 'go vet', 'gofmt'], answer: 1, why: 'Low CPU with high latency means waiting; the tracer shows what goroutines wait on.' },
      },
      {
        id: 'perf-patterns',
        title: 'Performance patterns that matter',
        tag: 'preallocation, fewer allocations, strings.Builder, avoiding conversions, struct of arrays, batching, benchstat',
        official: 'https://go.dev/doc/diagnostics',
        intro: 'Most Go performance wins come from a short list: allocate less, preallocate what you must, avoid needless conversions and copies, batch I/O, and keep hot data compact. Always confirm with a benchmark — and with benchstat over multiple runs.',
        points: [
          'Preallocate: `make([]T, 0, n)`, `make(map[K]V, n)`, `strings.Builder.Grow(n)`.',
          'Avoid []byte↔string conversions in loops; many APIs have both forms (bytes.* / strings.*), and map lookups with m[string(b)] don’t allocate.',
          'Reuse buffers (sync.Pool, append into dst), avoid fmt in hot paths (strconv is much faster).',
          'Batch I/O: bufio.Writer, bulk DB inserts, fewer syscalls.',
          'Pointer-free data is cheaper for the GC to scan; slices of structs beat slices of pointers for locality.',
          'Concurrency helps CPU-bound work only up to GOMAXPROCS; beyond that it adds overhead.',
        ],
        examples: [
          {
            title: 'Before and after, measured',
            note: 'Each pair produces identical results; only allocations per operation are printed, because they’re stable across machines.',
            code: r`package main

import (
    "fmt"
    "strconv"
    "strings"
    "testing"
)

func idsNaive(n int) []string {
    var out []string
    for i := range n {
        out = append(out, fmt.Sprintf("id-%d", i))
    }
    return out
}

func idsFast(n int) []string {
    // Build every id into one buffer, convert once, then slice substrings:
    // substrings share the big string’s memory, so this costs only a few allocations.
    buf := make([]byte, 0, n*8)
    ends := make([]int, 0, n)
    for i := range n {
        buf = append(buf, "id-"...)
        buf = strconv.AppendInt(buf, int64(i), 10)
        ends = append(ends, len(buf))
    }
    all := string(buf)
    out := make([]string, n)
    start := 0
    for i, end := range ends {
        out[i] = all[start:end]
        start = end
    }
    return out
}

func indexNaive(n int) map[int]int {
    m := map[int]int{}
    for i := range n {
        m[i] = i * i
    }
    return m
}

func indexFast(n int) map[int]int {
    m := make(map[int]int, n) // sized once: no incremental growth
    for i := range n {
        m[i] = i * i
    }
    return m
}

func main() {
    fmt.Println(strings.Join(idsNaive(3), ","), strings.Join(idsFast(3), ","))
    a := testing.AllocsPerRun(50, func() { idsNaive(1000) })
    b := testing.AllocsPerRun(50, func() { idsFast(1000) })
    fmt.Println("ids allocs/op   naive:", a, " fast:", b)

    fmt.Println(len(indexNaive(1000)) == len(indexFast(1000)))
    c := testing.AllocsPerRun(50, func() { indexNaive(1000) })
    d := testing.AllocsPerRun(50, func() { indexFast(1000) })
    fmt.Println("map allocs/op   naive:", c, " fast:", d)
}`,
            output: r`id-0,id-1,id-2 id-0,id-1,id-2
ids allocs/op   naive: 1753  fast: 4
true
map allocs/op   naive: 20  fast: 5`,
            experiments: [],
          },
        ],
        remember: [
          'Benchmark, change one thing, benchstat.',
          'Preallocate slices, maps, builders.',
          'strconv over fmt in hot paths.',
          'Batch I/O; compact, pointer-free data.',
        ],
        mistake: {
          bad: r`package main

import "fmt"

func main() {
    out := make([]int, 3)
    for i := range 3 {
        out = append(out, i)
    }
    fmt.Println(out)
}`,
          why: 'make([]int, 3) already has length 3, so append adds after three zeros: [0 0 0 0 1 2]. For preallocation use make([]int, 0, 3).',
          fix: r`package main

import "fmt"

func main() {
    out := make([]int, 0, 3)
    for i := range 3 {
        out = append(out, i)
    }
    fmt.Println(out)
}`,
        },
        quiz: { q: 'make([]int, 5) followed by append(s, 1) gives…', options: ['[1]', '[0 0 0 0 0 1]', '[1 0 0 0 0]', 'A panic'], answer: 1, why: 'The length is already 5; append adds a sixth element.' },
      },
      {
        id: 'observability',
        title: 'Observability: logs, metrics and traces',
        tag: 'slog, expvar, Prometheus metrics, OpenTelemetry, request IDs, RED method, runtime/metrics',
        official: 'https://opentelemetry.io/docs/languages/go/',
        intro: 'In production you need to see what your service is doing. The three pillars: structured logs (slog), metrics (counters, gauges, histograms — usually Prometheus), and distributed traces (OpenTelemetry). Tie them together with request IDs and trace IDs in the context.',
        points: [
          'RED method for services: Rate, Errors, Duration (latency histogram) per endpoint.',
          '`expvar` publishes JSON counters at /debug/vars with zero dependencies; Prometheus client_golang is the de-facto standard.',
          'OpenTelemetry: `otelhttp.NewHandler` wraps handlers to create spans; context carries the trace across calls.',
          '`runtime/metrics` exposes GC, scheduler and memory metrics in a stable API.',
          'Log with the request’s logger (request_id, trace_id) and keep log levels meaningful.',
          'Health endpoints and readiness probes are observability too.',
        ],
        examples: [
          {
            title: 'A metrics middleware with expvar and runtime/metrics',
            note: 'Each request updates counters and a simple latency bucket; expvar renders them as JSON.',
            code: r`package main

import (
    "expvar"
    "fmt"
    "net/http"
    "net/http/httptest"
    "runtime/metrics"
    "strconv"
)

var (
    requests = expvar.NewMap("requests_total")
    errors   = expvar.NewInt("errors_total")
)

type statusWriter struct {
    http.ResponseWriter
    code int
}

func (s *statusWriter) WriteHeader(c int) { s.code = c; s.ResponseWriter.WriteHeader(c) }

func instrument(next http.Handler) http.Handler {
    return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
        sw := &statusWriter{w, 200}
        next.ServeHTTP(sw, r)
        requests.Add(r.Method+" "+strconv.Itoa(sw.code), 1)
        if sw.code >= 500 {
            errors.Add(1)
        }
    })
}

func main() {
    mux := http.NewServeMux()
    mux.HandleFunc("GET /ok", func(w http.ResponseWriter, r *http.Request) {})
    mux.HandleFunc("GET /fail", func(w http.ResponseWriter, r *http.Request) {
        http.Error(w, "boom", 500)
    })
    h := instrument(mux)
    for _, p := range []string{"/ok", "/ok", "/fail", "/missing"} {
        h.ServeHTTP(httptest.NewRecorder(), httptest.NewRequest("GET", p, nil))
    }
    fmt.Println(requests.String())
    fmt.Println("errors:", errors.Value())

    sample := []metrics.Sample{{Name: "/sched/goroutines:goroutines"}}
    metrics.Read(sample)
    fmt.Println("goroutines metric available:", sample[0].Value.Kind() == metrics.KindUint64)
}`,
            output: r`{"GET 200": 2, "GET 404": 1, "GET 500": 1}
errors: 1
goroutines metric available: true`,
            experiments: [],
          },
        ],
        remember: [
          'Logs + metrics + traces, linked by IDs.',
          'RED: rate, errors, duration.',
          'expvar / Prometheus for metrics; OpenTelemetry for traces.',
          'runtime/metrics for runtime health.',
        ],
        mistake: {
          bad: r`package main

import (
    "expvar"
    "fmt"
)

var hits = expvar.NewInt("hits")

func main() {
    hits++
    fmt.Println(hits)
}`,
          why: 'hits is an *expvar.Int, not a number. Use hits.Add(1) and hits.Value().',
          fix: r`package main

import (
    "expvar"
    "fmt"
)

var hits = expvar.NewInt("hits")

func main() {
    hits.Add(1)
    fmt.Println(hits.Value())
}`,
        },
        quiz: { q: 'What does the RED method measure?', options: ['Reads, Edits, Deletes', 'Rate, Errors, Duration', 'RAM, Energy, Disk', 'Retries, Events, Drops'], answer: 1, why: 'Request rate, error rate and latency distribution per endpoint.' },
      },
    ],
  },
];
