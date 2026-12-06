// Concurrency II: patterns.
const r = String.raw;

export const partsConc2 = [
  {
    part: 'Concurrency patterns',
    lessons: [
      {
        id: 'pipelines',
        title: 'Pipelines, fan-out and fan-in',
        tag: 'stages connected by channels, fan-out workers, fan-in merge, cancellation with done/ctx',
        official: 'https://go.dev/blog/pipelines',
        intro: 'A pipeline is a series of stages connected by channels. Each stage receives values, does work, and sends results on. Fan-out runs several copies of a slow stage; fan-in merges their outputs back into one channel.',
        points: [
          'Each stage owns its output channel and closes it when its input is drained.',
          'Fan-out: start N goroutines reading the same input channel; work is shared automatically.',
          'Fan-in: merge N channels into one with a WaitGroup that closes the output when all inputs finish.',
          'Pass a ctx (or done channel) to every stage so a downstream failure can stop upstream senders — otherwise they leak, blocked on send.',
          'Fan-out loses ordering; carry an index with each item if you need to restore it.',
          'Buffered channels between stages smooth bursts but don’t increase throughput beyond the slowest stage.',
        ],
        examples: [
          {
            title: 'gen → square (×3 workers) → merge → sum',
            note: 'Three square workers share the input. The sum is the same however the work was split.',
            code: r`package main

import (
    "context"
    "fmt"
    "sync"
)

func gen(ctx context.Context, n int) <-chan int {
    out := make(chan int)
    go func() {
        defer close(out)
        for i := 1; i <= n; i++ {
            select {
            case out <- i:
            case <-ctx.Done():
                return
            }
        }
    }()
    return out
}

func square(ctx context.Context, in <-chan int) <-chan int {
    out := make(chan int)
    go func() {
        defer close(out)
        for v := range in {
            select {
            case out <- v * v:
            case <-ctx.Done():
                return
            }
        }
    }()
    return out
}

func merge(chans ...<-chan int) <-chan int {
    out := make(chan int)
    var wg sync.WaitGroup
    for _, c := range chans {
        wg.Go(func() {
            for v := range c {
                out <- v
            }
        })
    }
    go func() { wg.Wait(); close(out) }()
    return out
}

func main() {
    ctx, cancel := context.WithCancel(context.Background())
    defer cancel()

    src := gen(ctx, 100)
    total, count := 0, 0
    for v := range merge(square(ctx, src), square(ctx, src), square(ctx, src)) {
        total += v
        count++
    }
    fmt.Println(count, total)
}`,
            output: r`100 338350`,
            experiments: [
              { label: 'Never close merge’s output', find: '    go func() { wg.Wait(); close(out) }()', replace: '', explain: 'The range in main never ends: after the last value every goroutine is blocked: “fatal error: all goroutines are asleep - deadlock!”.' },
            ],
          },
        ],
        remember: [
          'Each stage closes its own output.',
          'Fan-out = many readers; fan-in = WaitGroup + close.',
          'Thread ctx through every stage.',
          'Fan-out loses order.',
        ],
        mistake: {
          bad: r`package main

import "fmt"

func main() {
    out := make(chan int)
    go func() {
        for i := range 3 {
            out <- i
        }
    }()
    for v := range out {
        fmt.Println(v)
    }
}`,
          why: 'The producer never closes out, so range waits forever after the last value: deadlock. Add defer close(out) in the producer.',
          fix: r`package main

import "fmt"

func main() {
    out := make(chan int)
    go func() {
        defer close(out)
        for i := range 3 {
            out <- i
        }
    }()
    for v := range out {
        fmt.Println(v)
    }
}`,
        },
        quiz: { q: 'Who should close a pipeline stage’s output channel?', options: ['The consumer', 'The stage that sends on it', 'main', 'Nobody'], answer: 1, why: 'Only the sender knows when there are no more values.' },
      },
      {
        id: 'worker-pool',
        title: 'Worker pools and bounded concurrency',
        tag: 'jobs/results channels, fixed N workers, semaphores with buffered channels, ordering results',
        official: 'https://gobyexample.com/worker-pools',
        intro: 'Starting a goroutine per item is fine for hundreds, risky for millions when each one opens a connection or file. Bound the concurrency: a fixed pool of workers reading a jobs channel, or a semaphore that only lets N run at once.',
        points: [
          'Pool: N workers `for job := range jobs`, a results channel, close jobs when done submitting.',
          'Semaphore: `sem := make(chan struct{}, N)`; acquire with `sem <- struct{}{}`, release with `<-sem`.',
          'golang.org/x/sync/semaphore offers weighted semaphores; errgroup.SetLimit bounds a group.',
          'Carry the job index in results to put them back in order.',
          'Size pools by the bottleneck: CPU-bound ≈ GOMAXPROCS; I/O-bound can be much larger.',
          'Track the peak concurrency in tests to prove the bound holds.',
        ],
        examples: [
          {
            title: 'A 3-worker pool with ordered results, and a semaphore',
            note: 'peak records the most goroutines inside the semaphore at once; it never exceeds the limit.',
            code: r`package main

import (
    "fmt"
    "sync"
    "sync/atomic"
    "time"
)

type job struct{ idx, n int }
type result struct{ idx, val int }

func main() {
    inputs := []int{5, 3, 8, 1, 9, 2}
    jobs := make(chan job)
    results := make(chan result)

    var wg sync.WaitGroup
    for range 3 {
        wg.Go(func() {
            for j := range jobs {
                results <- result{j.idx, j.n * 10}
            }
        })
    }
    go func() {
        for i, n := range inputs {
            jobs <- job{i, n}
        }
        close(jobs)
    }()
    go func() { wg.Wait(); close(results) }()

    ordered := make([]int, len(inputs))
    for r := range results {
        ordered[r.idx] = r.val
    }
    fmt.Println(ordered)

    sem := make(chan struct{}, 2)
    var active, peak atomic.Int32
    var wg2 sync.WaitGroup
    for range 8 {
        wg2.Go(func() {
            sem <- struct{}{}
            defer func() { <-sem }()
            now := active.Add(1)
            for {
                p := peak.Load()
                if now <= p || peak.CompareAndSwap(p, now) {
                    break
                }
            }
            time.Sleep(5 * time.Millisecond)
            active.Add(-1)
        })
    }
    wg2.Wait()
    fmt.Println("peak <= 2:", peak.Load() <= 2)
}`,
            output: r`[50 30 80 10 90 20]
peak <= 2: true`,
            experiments: [
              { label: 'Forget to close jobs', find: '        close(jobs)\n', replace: '', explain: 'Workers wait for more jobs forever, so wg.Wait never returns, results is never closed, and main deadlocks.' },
            ],
          },
        ],
        remember: [
          'Bound concurrency for expensive work.',
          'Pool: jobs channel + N workers + close.',
          'Semaphore: buffered chan struct{}.',
          'Index results to restore order.',
        ],
        mistake: {
          bad: r`package main

import "fmt"

func main() {
    sem := make(chan struct{})
    sem <- struct{}{}
    fmt.Println("acquired")
    <-sem
}`,
          why: 'An unbuffered channel can’t act as a semaphore: the first acquire blocks forever. Give it capacity N.',
          fix: r`package main

import "fmt"

func main() {
    sem := make(chan struct{}, 2)
    sem <- struct{}{}
    fmt.Println("acquired")
    <-sem
}`,
        },
        quiz: { q: 'How do you build a simple semaphore allowing 4 concurrent tasks?', options: ['make(chan struct{})', 'make(chan struct{}, 4)', 'sync.Mutex', 'runtime.GOMAXPROCS(4)'], answer: 1, why: 'A buffered channel of capacity 4: sends block once 4 slots are taken.' },
      },
      {
        id: 'errgroup',
        title: 'Error groups: first error cancels the rest',
        tag: 'errgroup.WithContext, g.Go, g.Wait, SetLimit — and building one yourself',
        official: 'https://pkg.go.dev/golang.org/x/sync/errgroup',
        intro: 'WaitGroup doesn’t collect errors. In real code you usually want: run these tasks concurrently, return the first error, and cancel the others. That is `golang.org/x/sync/errgroup`. Here we build a tiny version with only the standard library to see how it works.',
        points: [
          '`g, ctx := errgroup.WithContext(ctx)` — ctx is cancelled when any task fails.',
          '`g.Go(func() error {…})` starts a task; `err := g.Wait()` waits and returns the first non-nil error.',
          '`g.SetLimit(n)` bounds concurrency; `g.TryGo` doesn’t block when at the limit.',
          'Tasks must watch ctx to actually stop early.',
          'The implementation is a WaitGroup, a sync.Once to record the first error, and a cancel func.',
          'For collecting all errors instead of the first, append under a mutex and errors.Join them.',
        ],
        deep: [
          {
            h: 'The real thing',
            text: ['With the module added (`go get golang.org/x/sync`), the same program looks like this:'],
            code: r`g, ctx := errgroup.WithContext(ctx)
g.SetLimit(4)
for _, url := range urls {
    g.Go(func() error {
        return fetch(ctx, url)
    })
}
if err := g.Wait(); err != nil {
    return err
}`,
            run: false,
          },
        ],
        examples: [
          {
            title: 'A minimal errgroup',
            note: 'Task 3 fails after 5ms. The others wait 500ms or until ctx is cancelled, so they stop early.',
            code: r`package main

import (
    "context"
    "fmt"
    "sync"
    "time"
)

type Group struct {
    wg      sync.WaitGroup
    errOnce sync.Once
    err     error
    cancel  context.CancelFunc
}

func WithContext(ctx context.Context) (*Group, context.Context) {
    ctx, cancel := context.WithCancel(ctx)
    return &Group{cancel: cancel}, ctx
}

func (g *Group) Go(f func() error) {
    g.wg.Go(func() {
        if err := f(); err != nil {
            g.errOnce.Do(func() {
                g.err = err
                g.cancel()
            })
        }
    })
}

func (g *Group) Wait() error {
    g.wg.Wait()
    g.cancel()
    return g.err
}

func main() {
    start := time.Now()
    g, ctx := WithContext(context.Background())
    for id := 1; id <= 4; id++ {
        g.Go(func() error {
            if id == 3 {
                time.Sleep(5 * time.Millisecond)
                return fmt.Errorf("task %d failed", id)
            }
            select {
            case <-time.After(500 * time.Millisecond):
                return nil
            case <-ctx.Done():
                return ctx.Err()
            }
        })
    }
    err := g.Wait()
    fmt.Println("err:", err)
    fmt.Println("stopped early:", time.Since(start) < 400*time.Millisecond)
}`,
            output: r`err: task 3 failed
stopped early: true`,
            experiments: [
              { label: 'Ignore ctx in the tasks', find: '            select {\n            case <-time.After(500 * time.Millisecond):\n                return nil\n            case <-ctx.Done():\n                return ctx.Err()\n            }', replace: '            time.Sleep(500 * time.Millisecond)\n            return ctx.Err()', explain: 'Cancellation is cooperative. Without watching ctx, the other tasks run their full 500ms and “stopped early” becomes false.' },
            ],
          },
        ],
        remember: [
          'errgroup = WaitGroup + first error + cancel.',
          'Tasks must watch ctx.',
          'SetLimit bounds concurrency.',
          'errors.Join to keep every error.',
        ],
        mistake: {
          bad: r`package main

import (
    "fmt"
    "sync"
)

func main() {
    var wg sync.WaitGroup
    var err error
    wg.Go(func() error {
        return fmt.Errorf("boom")
    })
    wg.Wait()
    fmt.Println(err)
}`,
          why: 'WaitGroup.Go takes a func() with no result; WaitGroup can’t collect errors. Record the error yourself (or use errgroup).',
          fix: r`package main

import (
    "fmt"
    "sync"
)

func main() {
    var wg sync.WaitGroup
    var err error
    wg.Go(func() {
        err = fmt.Errorf("boom")
    })
    wg.Wait()
    fmt.Println(err)
}`,
        },
        quiz: { q: 'What does errgroup.Wait return?', options: ['All errors joined', 'The first non-nil error', 'The last error', 'A count'], answer: 1, why: 'It records the first error (and cancels the group’s context when created WithContext).' },
      },
      {
        id: 'atomic',
        title: 'sync/atomic',
        tag: 'atomic.Int64, Add, Load, Store, CompareAndSwap, atomic.Pointer, when to use',
        official: 'https://pkg.go.dev/sync/atomic',
        intro: 'Atomic operations update a single word of memory without locks: counters, flags, and swapping a pointer to an immutable config. They are fast but only cover one value at a time — anything involving two related fields needs a mutex.',
        points: [
          'Use the typed API: `atomic.Int64`, `atomic.Bool`, `atomic.Pointer[T]` (they can’t be misused non-atomically).',
          '`Add`, `Load`, `Store`, `Swap`, `CompareAndSwap` (CAS). Go 1.23 added `And`/`Or` for bit flags.',
          'CAS loops implement lock-free updates: load, compute, CAS, retry on failure.',
          'atomic.Pointer is great for read-mostly config: readers Load, a writer builds a new value and Stores it.',
          'Atomics are sequentially consistent in Go’s memory model; they also create happens-before edges.',
          'Prefer a mutex unless profiling shows contention — atomics are easy to get subtly wrong.',
        ],
        examples: [
          {
            title: 'Counters, CAS max and config swap',
            note: 'Without atomics, 100 goroutines × 1000 increments would lose updates.',
            code: r`package main

import (
    "fmt"
    "sync"
    "sync/atomic"
)

type Config struct {
    Version int
    Mode    string
}

func storeMax(m *atomic.Int64, v int64) {
    for {
        cur := m.Load()
        if v <= cur || m.CompareAndSwap(cur, v) {
            return
        }
    }
}

func main() {
    var hits atomic.Int64
    var max atomic.Int64
    var wg sync.WaitGroup
    for g := range 100 {
        wg.Go(func() {
            for range 1000 {
                hits.Add(1)
            }
            storeMax(&max, int64(g))
        })
    }
    wg.Wait()
    fmt.Println(hits.Load(), max.Load())

    var cfg atomic.Pointer[Config]
    cfg.Store(&Config{1, "dev"})
    old := cfg.Swap(&Config{2, "prod"})
    fmt.Println(old.Mode, "->", cfg.Load().Mode, cfg.Load().Version)

    var ready atomic.Bool
    fmt.Println(ready.CompareAndSwap(false, true), ready.CompareAndSwap(false, true))
}`,
            output: r`100000 99
dev -> prod 2
true false`,
            experiments: [
              { label: 'Copy an atomic value', find: '    fmt.Println(hits.Load(), max.Load())', replace: '    snapshot := hits\n    fmt.Println(snapshot.Load(), max.Load())', explain: 'go vet: “assignment copies lock value to snapshot: sync/atomic.Int64 contains sync/atomic.noCopy”. Load the value instead.' },
            ],
          },
        ],
        remember: [
          'Typed atomics: Int64, Bool, Pointer[T].',
          'CAS loops for lock-free max/min/update.',
          'atomic.Pointer for read-mostly config.',
          'More than one related field? Use a mutex.',
        ],
        mistake: {
          bad: r`package main

import (
    "fmt"
    "sync/atomic"
)

func report(n atomic.Int64) { fmt.Println(n.Load()) }

func main() {
    var n atomic.Int64
    n.Add(5)
    report(n)
}`,
          why: 'Atomic types must not be copied. go vet: “report passes lock by value”. Pass a pointer or the loaded int64.',
          fix: r`package main

import (
    "fmt"
    "sync/atomic"
)

func report(n *atomic.Int64) { fmt.Println(n.Load()) }

func main() {
    var n atomic.Int64
    n.Add(5)
    report(&n)
}`,
        },
        quiz: { q: 'You need to update a balance and a history slice together. Use…', options: ['Two atomics', 'A mutex', 'atomic.Pointer for each', 'Nothing; it’s safe'], answer: 1, why: 'Atomics only protect single values; invariants between fields need a lock (or one atomic pointer to an immutable struct).' },
      },
      {
        id: 'sync-advanced',
        title: 'sync.Pool, sync.Map and sync.Cond',
        tag: 'reusing buffers, concurrent maps for special cases, condition variables',
        official: 'https://pkg.go.dev/sync',
        intro: 'Three specialised tools. sync.Pool reuses temporary objects to reduce GC pressure. sync.Map suits write-once/read-many or disjoint-key workloads. sync.Cond lets goroutines wait for a condition — but channels usually express the same thing more clearly.',
        points: [
          '`sync.Pool{New: func() any {…}}` — Get may return a recycled object or a new one; Reset before Put.',
          'Pools are emptied at GC; never use them for things that must persist (connections).',
          'sync.Map: Load, Store, LoadOrStore, Range, Delete, CompareAndSwap. For general use, a map plus mutex is simpler and typed.',
          'sync.Cond: `c.L.Lock(); for !cond { c.Wait() }; …` — always re-check in a loop.',
          'Broadcast wakes all waiters; Signal wakes one.',
          'Go 1.24 rewrote sync.Map on a concurrent hash-trie, making it faster under contention.',
        ],
        examples: [
          {
            title: 'Pooling buffers, a shared cache and a ready signal',
            note: 'The pool hands back the same buffer after Put (usually); we only print things that are always true.',
            code: r`package main

import (
    "bytes"
    "fmt"
    "sync"
)

var bufPool = sync.Pool{New: func() any { return new(bytes.Buffer) }}

func render(name string) string {
    buf := bufPool.Get().(*bytes.Buffer)
    defer func() {
        buf.Reset()
        bufPool.Put(buf)
    }()
    fmt.Fprintf(buf, "<h1>%s</h1>", name)
    return buf.String()
}

func main() {
    fmt.Println(render("gopher"), render("go"))

    var cache sync.Map
    var wg sync.WaitGroup
    for i := range 10 {
        wg.Go(func() { cache.LoadOrStore(i%3, fmt.Sprint("value-", i%3)) })
    }
    wg.Wait()
    n := 0
    cache.Range(func(k, v any) bool { n++; return true })
    v, _ := cache.Load(1)
    fmt.Println(n, v)

    var mu sync.Mutex
    cond := sync.NewCond(&mu)
    ready := false
    for range 3 {
        wg.Go(func() {
            mu.Lock()
            for !ready {
                cond.Wait()
            }
            mu.Unlock()
        })
    }
    mu.Lock()
    ready = true
    cond.Broadcast()
    mu.Unlock()
    wg.Wait()
    fmt.Println("all waiters released")
}`,
            output: r`<h1>gopher</h1> <h1>go</h1>
3 value-1
all waiters released`,
            experiments: [
              { label: 'Forget to Reset before Put', find: '        buf.Reset()\n', replace: '', explain: 'The second render gets the dirty buffer back and appends to it, so it returns “<h1>gopher</h1><h1>go</h1>”. Always reset pooled objects.' },
            ],
          },
        ],
        remember: [
          'Pool: Get, use, Reset, Put. Emptied at GC.',
          'sync.Map for special cases; map+mutex otherwise.',
          'Cond.Wait in a for loop.',
          'Channels usually beat Cond for clarity.',
        ],
        mistake: {
          bad: r`package main

import (
    "fmt"
    "sync"
)

func main() {
    var m sync.Map
    m.Store("a", 1)
    v, _ := m.Load("a")
    fmt.Println(v + 1)
}`,
          why: 'sync.Map stores values as any, so v is untyped interface. Assert it: v.(int) + 1.',
          fix: r`package main

import (
    "fmt"
    "sync"
)

func main() {
    var m sync.Map
    m.Store("a", 1)
    v, _ := m.Load("a")
    fmt.Println(v.(int) + 1)
}`,
        },
        quiz: { q: 'What happens to objects in a sync.Pool during garbage collection?', options: ['They are kept forever', 'They may be dropped', 'They are written to disk', 'They panic'], answer: 1, why: 'Pools are caches the runtime may clear at any GC (with a victim cache softening it).' },
      },
      {
        id: 'races-leaks',
        title: 'Races, deadlocks and goroutine leaks',
        tag: 'race detector, deadlock detector, leaked goroutines, happens-before, debugging',
        official: 'https://go.dev/doc/articles/race_detector',
        intro: 'Concurrency bugs come in three flavours: data races (two goroutines touch memory, one writes, no sync), deadlocks (everyone waits), and leaks (goroutines blocked forever that the program forgets). Go gives you tools for each.',
        points: [
          'Races: run tests with `-race`. It finds races that actually happen in that run, with both stack traces.',
          'Deadlocks: the runtime detects when ALL goroutines are blocked (“all goroutines are asleep”). Partial deadlocks are silent — look at goroutine dumps.',
          'Leaks: a goroutine blocked on a channel nobody will touch. Fix with ctx cancellation or buffered result channels.',
          'Check `runtime.NumGoroutine()` in tests or use go.uber.org/goleak; pprof’s goroutine profile shows where they block.',
          'Go 1.25’s testing/synctest runs concurrent code in a bubble with a fake clock — deterministic tests for timeouts.',
          'Go 1.26 adds an experimental goroutine-leak profile (GOEXPERIMENT=goroutineleakprofile).',
        ],
        examples: [
          {
            title: 'A leak and its fix',
            note: 'leaky returns on timeout, but its goroutine is stuck sending forever. fixed uses a buffered channel so the send always completes.',
            code: r`package main

import (
    "fmt"
    "runtime"
    "time"
)

func query(ch chan<- string) {
    time.Sleep(30 * time.Millisecond)
    ch <- "answer"
}

func leaky() string {
    ch := make(chan string)
    go query(ch)
    select {
    case v := <-ch:
        return v
    case <-time.After(5 * time.Millisecond):
        return "timeout"
    }
}

func fixed() string {
    ch := make(chan string, 1)
    go query(ch)
    select {
    case v := <-ch:
        return v
    case <-time.After(5 * time.Millisecond):
        return "timeout"
    }
}

func main() {
    base := runtime.NumGoroutine()
    for range 5 {
        leaky()
    }
    time.Sleep(60 * time.Millisecond)
    fmt.Println("leaked:", runtime.NumGoroutine()-base)

    base = runtime.NumGoroutine()
    for range 5 {
        fixed()
    }
    time.Sleep(60 * time.Millisecond)
    fmt.Println("leaked:", runtime.NumGoroutine()-base)
}`,
            output: r`leaked: 5
leaked: 0`,
            experiments: [],
          },
        ],
        remember: [
          '-race in CI for tests.',
          'Runtime only detects total deadlock.',
          'Every goroutine needs a way to finish.',
          'Buffered result channels and ctx prevent leaks.',
        ],
        mistake: {
          bad: r`package main

import (
    "fmt"
    "sync"
)

func main() {
    var mu sync.Mutex
    mu.Lock()
    mu.Lock()
    fmt.Println("never")
}`,
          why: 'Go mutexes aren’t re-entrant: locking twice in the same goroutine deadlocks.',
          fix: r`package main

import (
    "fmt"
    "sync"
)

func main() {
    var mu sync.Mutex
    mu.Lock()
    fmt.Println("locked once")
    mu.Unlock()
}`,
        },
        quiz: { q: 'Is sync.Mutex re-entrant (can the same goroutine lock it twice)?', options: ['Yes', 'No — it deadlocks', 'Only RWMutex', 'Only in tests'], answer: 1, why: 'Go deliberately has no recursive mutexes.' },
      },
    ],
  },
];
