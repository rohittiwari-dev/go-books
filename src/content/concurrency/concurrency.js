// Concurrency I: goroutines, channels, select, sync, context.
const r = String.raw;

export const partsConc = [
  {
    part: 'Concurrency',
    lessons: [
      {
        id: 'goroutines',
        title: 'Goroutines and WaitGroup',
        tag: 'go f(), main exits early, sync.WaitGroup, wg.Go, loop variables, GOMAXPROCS',
        official: 'https://go.dev/tour/concurrency/1',
        intro: 'A goroutine is a function running concurrently with the rest of the program. Start one with `go f()`. They are cheap — a few KB of stack that grows as needed — so a program can run hundreds of thousands. The hard part is knowing when they finish.',
        points: [
          '`go f(x)` starts f in a new goroutine; arguments are evaluated immediately.',
          'When main returns the program exits, killing all other goroutines. Wait for them.',
          '`sync.WaitGroup`: Add before starting, Done when finished, Wait to block. Go 1.25’s `wg.Go(func(){…})` does Add/Done for you.',
          'Since Go 1.22 each loop iteration has its own variable, so closures capturing `i` are safe.',
          'Goroutines run in parallel on up to GOMAXPROCS OS threads (default: CPU count, container-aware since 1.25).',
          'Output order between goroutines is not guaranteed. Write results to per-index slots to keep them deterministic.',
        ],
        examples: [
          {
            title: 'Fan out work, wait, then print in order',
            note: 'Each goroutine writes only its own slot, so no locking is needed and the printed order is stable.',
            code: r`package main

import (
    "fmt"
    "strings"
    "sync"
)

func work(word string) string { return strings.ToUpper(word) }

func main() {
    words := []string{"gophers", "love", "goroutines"}
    results := make([]string, len(words))

    var wg sync.WaitGroup
    for i, w := range words {
        wg.Add(1)
        go func() {
            defer wg.Done()
            results[i] = work(w)
        }()
    }
    wg.Wait()
    fmt.Println(results)

    // Go 1.25+: wg.Go handles Add and Done
    squares := make([]int, 5)
    var wg2 sync.WaitGroup
    for i := range squares {
        wg2.Go(func() { squares[i] = i * i })
    }
    wg2.Wait()
    fmt.Println(squares)
}`,
            output: r`[GOPHERS LOVE GOROUTINES]
[0 1 4 9 16]`,
            experiments: [
              { label: 'Forget wg.Wait', find: '    wg.Wait()\n    fmt.Println(results)', replace: '    fmt.Println(results)', explain: 'main prints before the goroutines finish, so you usually see empty strings — and the race detector would flag it. Always wait.' },
              { label: 'Pass the WaitGroup by value', find: '    for i, w := range words {\n        wg.Add(1)\n        go func() {\n            defer wg.Done()\n            results[i] = work(w)\n        }()\n    }', replace: '    for i, w := range words {\n        wg.Add(1)\n        go func(wg sync.WaitGroup) {\n            defer wg.Done()\n            results[i] = work(w)\n        }(wg)\n    }', explain: 'go vet: “func passes lock by value: sync.WaitGroup contains sync.noCopy”. The copy’s Done never reaches the original.' },
            ],
          },
        ],
        remember: [
          'go f() starts a goroutine; main exiting ends everything.',
          'WaitGroup (or wg.Go) to wait.',
          'Never copy a WaitGroup.',
          'Per-index result slots keep output deterministic.',
        ],
        mistake: {
          bad: r`package main

import (
    "fmt"
    "sync"
)

func worker(id int, wg sync.WaitGroup) {
    defer wg.Done()
    fmt.Println("worker", id)
}

func main() {
    var wg sync.WaitGroup
    wg.Add(1)
    go worker(1, wg)
    wg.Wait()
}`,
          why: 'The WaitGroup is copied into worker, so wg.Done never reaches main’s WaitGroup (go vet: “passes lock by value”). Pass a pointer.',
          fix: r`package main

import (
    "fmt"
    "sync"
)

func worker(id int, wg *sync.WaitGroup) {
    defer wg.Done()
    fmt.Println("worker", id)
}

func main() {
    var wg sync.WaitGroup
    wg.Add(1)
    go worker(1, &wg)
    wg.Wait()
}`,
        },
        quiz: { q: 'What happens to running goroutines when main returns?', options: ['They finish first', 'They are killed', 'They become daemons', 'Build error'], answer: 1, why: 'The program exits when main returns, regardless of other goroutines.' },
      },
      {
        id: 'channels',
        title: 'Channels',
        tag: 'make(chan T), send/receive, buffered vs unbuffered, close, range, direction types',
        official: 'https://go.dev/tour/concurrency/2',
        diagram: 'channel',
        intro: '“Don’t communicate by sharing memory; share memory by communicating.” A channel is a typed pipe between goroutines. An unbuffered send waits for a receiver — a handoff. A buffered channel queues up to cap values before senders block.',
        points: [
          '`ch := make(chan int)` unbuffered; `make(chan int, 3)` buffered with capacity 3.',
          '`ch <- v` sends, `v := <-ch` receives, `v, ok := <-ch` reports ok=false once the channel is closed and drained.',
          'Only the sender should `close(ch)`. Sending on a closed channel panics; receiving yields zero values.',
          '`for v := range ch` receives until the channel is closed.',
          'Direction types document intent: `chan<- int` send-only, `<-chan int` receive-only.',
          'A nil channel blocks forever on send and receive — useful to switch off a select case.',
        ],
        examples: [
          {
            title: 'Producer, consumer and a buffered queue',
            note: 'produce owns the channel and closes it; main ranges until it’s done.',
            code: r`package main

import "fmt"

func produce(n int) <-chan int {
    out := make(chan int)
    go func() {
        defer close(out)
        for i := 1; i <= n; i++ {
            out <- i * i
        }
    }()
    return out
}

func main() {
    sum := 0
    for v := range produce(5) {
        fmt.Print(v, " ")
        sum += v
    }
    fmt.Println("sum", sum)

    jobs := make(chan string, 2)
    jobs <- "build"
    jobs <- "test" // fits: buffer of 2
    fmt.Println(len(jobs), cap(jobs))
    close(jobs)
    for j := range jobs {
        fmt.Println("job:", j)
    }
    v, ok := <-jobs
    fmt.Printf("%q %v\n", v, ok)

    done := make(chan struct{})
    go func() {
        fmt.Println("worker finished")
        close(done)
    }()
    <-done
}`,
            output: r`1 4 9 16 25 sum 55
2 2
job: build
job: test
"" false
worker finished`,
            experiments: [
              { label: 'Overfill the buffer', find: '    jobs <- "test" // fits: buffer of 2', replace: '    jobs <- "test"\n    jobs <- "deploy"', explain: 'No one is receiving and the buffer is full, so main blocks forever: “fatal error: all goroutines are asleep - deadlock!”.' },
              { label: 'Send on a closed channel', find: '    close(jobs)\n', replace: '    close(jobs)\n    jobs <- "late"\n', explain: '“panic: send on closed channel”. Only close when no more sends can happen.' },
              { label: 'Send on a receive-only channel', find: '    sum := 0', replace: '    produce(1) <- 5\n    sum := 0', explain: '“invalid operation: cannot send to receive-only channel produce(1)”. Direction types are checked by the compiler.' },
            ],
          },
        ],
        remember: [
          'Unbuffered = handoff; buffered = queue.',
          'Sender closes; range drains until closed.',
          'Send on closed panics; receive on closed gives zero, false.',
          'Use <-chan / chan<- in signatures.',
        ],
        mistake: {
          bad: r`package main

import "fmt"

func main() {
    ch := make(chan int)
    ch <- 1
    fmt.Println(<-ch)
}`,
          why: 'An unbuffered send waits for a receiver, but the receiver is the next line of the same goroutine: deadlock. Send from another goroutine or buffer the channel.',
          fix: r`package main

import "fmt"

func main() {
    ch := make(chan int, 1)
    ch <- 1
    fmt.Println(<-ch)
}`,
        },
        quiz: { q: 'What does receiving from a closed, empty channel return?', options: ['It blocks', 'It panics', 'The zero value and ok=false', 'The last value sent'], answer: 2, why: 'Closed channels deliver remaining values, then zero values with ok=false forever.' },
      },
      {
        id: 'select',
        title: 'select, timeouts and tickers',
        tag: 'select cases, default, time.After, nil channels, quit signals',
        official: 'https://go.dev/tour/concurrency/5',
        intro: '`select` waits on several channel operations and runs whichever is ready first. Add `time.After` for a timeout, `default` for a non-blocking try, or a done channel to stop. If several are ready, one is picked at random.',
        points: [
          '`select { case v := <-a: … case b <- x: … }` blocks until one case can proceed.',
          '`default:` makes it non-blocking: try to send/receive, otherwise move on.',
          '`case <-time.After(d):` implements a timeout. Since Go 1.23 unused timers are garbage collected, so this is fine in loops.',
          'Setting a channel variable to nil disables its case — the standard way to merge until both inputs close.',
          'An empty `select {}` blocks forever.',
          'When multiple cases are ready the choice is uniformly random: don’t rely on order.',
        ],
        examples: [
          {
            title: 'Timeout, non-blocking send and merging',
            note: 'The slow call takes 200ms but we only wait 20ms. merge uses nil channels to stop selecting on closed inputs.',
            code: r`package main

import (
    "fmt"
    "time"
)

func slow() <-chan string {
    ch := make(chan string, 1)
    go func() {
        time.Sleep(200 * time.Millisecond)
        ch <- "result"
    }()
    return ch
}

func gen(vals ...int) <-chan int {
    ch := make(chan int)
    go func() {
        defer close(ch)
        for _, v := range vals {
            ch <- v
        }
    }()
    return ch
}

func mergeSum(a, b <-chan int) int {
    sum := 0
    for a != nil || b != nil {
        select {
        case v, ok := <-a:
            if !ok {
                a = nil
                continue
            }
            sum += v
        case v, ok := <-b:
            if !ok {
                b = nil
                continue
            }
            sum += v
        }
    }
    return sum
}

func main() {
    select {
    case r := <-slow():
        fmt.Println(r)
    case <-time.After(20 * time.Millisecond):
        fmt.Println("timed out")
    }

    queue := make(chan int, 1)
    for i := range 3 {
        select {
        case queue <- i:
            fmt.Println("queued", i)
        default:
            fmt.Println("full, dropped", i)
        }
    }

    fmt.Println("sum:", mergeSum(gen(1, 2, 3), gen(10, 20)))
}`,
            output: r`timed out
queued 0
full, dropped 1
full, dropped 2
sum: 36`,
            experiments: [
              { label: 'Forget to nil a closed channel', find: '            if !ok {\n                a = nil\n                continue\n            }', replace: '            if !ok {\n                continue\n            }', explain: 'A closed channel is always ready, so the loop condition a != nil never becomes false: the program spins forever (the sandbox kills it).' },
            ],
          },
        ],
        remember: [
          'select runs whichever case is ready; random among ties.',
          'time.After for timeouts; default for non-blocking.',
          'nil channels disable cases.',
          'Closed channels are always ready.',
        ],
        mistake: {
          bad: r`package main

import "fmt"

func main() {
    ch := make(chan int)
    select {
    case v := <-ch:
        fmt.Println(v)
    case ch <- 1:
        fmt.Println("sent")
    }
}`,
          why: 'With one goroutine, nothing can ever be on the other side of ch: neither case can proceed, so select blocks forever — deadlock. Add a default or another goroutine.',
          fix: r`package main

import "fmt"

func main() {
    ch := make(chan int)
    select {
    case v := <-ch:
        fmt.Println(v)
    default:
        fmt.Println("nothing ready")
    }
}`,
        },
        quiz: { q: 'Two select cases are ready at once. Which runs?', options: ['The first one', 'The last one', 'One chosen at random', 'Both'], answer: 2, why: 'Go picks pseudo-randomly to avoid starvation.' },
      },
      {
        id: 'sync',
        title: 'Mutexes and shared state',
        tag: 'sync.Mutex, RWMutex, defer Unlock, sync.Once, OnceValue, data races',
        official: 'https://pkg.go.dev/sync',
        intro: 'Channels aren’t always the right tool. When goroutines share a map or a counter, protect it with a mutex. Keep critical sections short, always unlock (defer helps), and never copy a struct containing a lock.',
        points: [
          '`mu.Lock(); defer mu.Unlock()` around every access to the shared data — reads too.',
          '`sync.RWMutex` allows many readers or one writer; worth it only for read-heavy, contended data.',
          'Put the mutex next to the fields it guards, as an unexported field `mu sync.Mutex`.',
          'Never copy a mutex: use pointer receivers on types containing one (go vet’s copylocks check).',
          '`sync.Once` runs initialisation exactly once; `sync.OnceValue(f)` returns a func that computes and caches a value.',
          'A data race (unsynchronised access with at least one write) is undefined behaviour. Find them with `go test -race` / `go run -race`.',
        ],
        examples: [
          {
            title: 'A safe counter and lazy config',
            note: '1000 goroutines increment concurrently; the mutex makes the total exact.',
            code: r`package main

import (
    "fmt"
    "sync"
)

type Counter struct {
    mu sync.Mutex
    m  map[string]int
}

func (c *Counter) Inc(key string) {
    c.mu.Lock()
    defer c.mu.Unlock()
    c.m[key]++
}

func (c *Counter) Get(key string) int {
    c.mu.Lock()
    defer c.mu.Unlock()
    return c.m[key]
}

var loadConfig = sync.OnceValue(func() string {
    fmt.Println("loading config (once)")
    return "port=8080"
})

func main() {
    c := Counter{m: map[string]int{}}
    var wg sync.WaitGroup
    for i := range 1000 {
        wg.Go(func() {
            if i%2 == 0 {
                c.Inc("even")
            } else {
                c.Inc("odd")
            }
        })
    }
    wg.Wait()
    fmt.Println(c.Get("even"), c.Get("odd"))

    for range 3 {
        wg.Go(func() { _ = loadConfig() })
    }
    wg.Wait()
    fmt.Println(loadConfig())
}`,
            output: r`500 500
loading config (once)
port=8080`,
            experiments: [
              { label: 'Use a value receiver', find: 'func (c *Counter) Inc(key string) {', replace: 'func (c Counter) Inc(key string) {', explain: 'go vet: “Inc passes lock by value: …Counter contains sync.Mutex”. Each call would lock its own copy, protecting nothing.' },
              { label: 'Forget to unlock', find: '    c.mu.Lock()\n    defer c.mu.Unlock()\n    c.m[key]++', replace: '    c.mu.Lock()\n    c.m[key]++', explain: 'The second Inc waits forever for a lock nobody releases: “fatal error: all goroutines are asleep - deadlock!”.' },
            ],
          },
        ],
        remember: [
          'Lock around every access, reads included.',
          'defer Unlock right after Lock.',
          'Pointer receivers for types holding locks.',
          'sync.Once / OnceValue for lazy init; -race to find races.',
        ],
        mistake: {
          bad: r`package main

import (
    "fmt"
    "sync"
)

type Stats struct {
    mu   sync.Mutex
    hits int
}

func show(s Stats) { fmt.Println(s.hits) }

func main() {
    var s Stats
    s.hits = 3
    show(s)
}`,
          why: 'show takes Stats by value, copying its Mutex. go vet: “call of show copies lock value”. Pass *Stats.',
          fix: r`package main

import (
    "fmt"
    "sync"
)

type Stats struct {
    mu   sync.Mutex
    hits int
}

func show(s *Stats) {
    s.mu.Lock()
    defer s.mu.Unlock()
    fmt.Println(s.hits)
}

func main() {
    var s Stats
    s.hits = 3
    show(&s)
}`,
        },
        quiz: { q: 'Which tool finds data races?', options: ['go vet', 'The -race flag', 'gofmt', 'go mod tidy'], answer: 1, why: 'The race detector instruments memory accesses at runtime: go test -race, go run -race.' },
      },
      {
        id: 'context',
        title: 'context: cancellation and deadlines',
        tag: 'context.Background, WithCancel, WithTimeout, ctx.Done, ctx.Err, WithValue, AfterFunc',
        official: 'https://go.dev/blog/context',
        intro: 'A context carries a cancellation signal, a deadline and request-scoped values across API boundaries and goroutines. Every blocking or long-running function in a server should take `ctx context.Context` as its first parameter and stop when ctx.Done() closes.',
        points: [
          'Start with `context.Background()` (in main/tests) or the request’s `r.Context()`.',
          '`ctx, cancel := context.WithTimeout(parent, 2*time.Second); defer cancel()` — always call cancel to free resources.',
          'Watch `<-ctx.Done()` in select; `ctx.Err()` is context.Canceled or context.DeadlineExceeded.',
          'Cancellation flows down: cancelling a parent cancels every child.',
          '`context.WithValue` is for request-scoped data (request IDs, auth), with an unexported key type — not for optional parameters.',
          'Newer helpers: `context.WithCancelCause`, `context.AfterFunc`, `context.WithoutCancel`, and `t.Context()` in tests.',
        ],
        examples: [
          {
            title: 'A worker that respects cancellation',
            note: 'The work needs 5 steps of 10ms, but the deadline is 35ms, so it stops part-way with DeadlineExceeded.',
            code: r`package main

import (
    "context"
    "errors"
    "fmt"
    "time"
)

type ctxKey string

func process(ctx context.Context, steps int) (int, error) {
    done := 0
    for range steps {
        select {
        case <-ctx.Done():
            return done, ctx.Err()
        case <-time.After(10 * time.Millisecond):
            done++
        }
    }
    return done, nil
}

func main() {
    ctx, cancel := context.WithTimeout(context.Background(), 35*time.Millisecond)
    defer cancel()
    n, err := process(ctx, 5)
    fmt.Println("steps:", n >= 2 && n <= 4, "err:", err)
    fmt.Println(errors.Is(err, context.DeadlineExceeded))

    parent, stop := context.WithCancel(context.Background())
    child, cancelChild := context.WithTimeout(parent, time.Hour)
    defer cancelChild()
    stop()
    <-child.Done()
    fmt.Println("child:", child.Err())

    reqCtx := context.WithValue(context.Background(), ctxKey("requestID"), "req-42")
    fmt.Println(reqCtx.Value(ctxKey("requestID")))

    n, err = process(context.Background(), 2)
    fmt.Println(n, err)
}`,
            output: r`steps: true err: context deadline exceeded
true
child: context canceled
req-42
2 <nil>`,
            experiments: [
              { label: 'Drop the cancel func', find: '    ctx, cancel := context.WithTimeout(context.Background(), 35*time.Millisecond)\n    defer cancel()', replace: '    ctx, _ := context.WithTimeout(context.Background(), 35*time.Millisecond)', explain: 'go vet’s lostcancel check: “the cancel function returned by context.WithTimeout should be called, not discarded, to avoid a context leak”.' },
            ],
          },
        ],
        remember: [
          'ctx context.Context is the first parameter.',
          'Always defer cancel().',
          'select on ctx.Done(); return ctx.Err().',
          'WithValue only for request-scoped data, typed keys.',
        ],
        mistake: {
          bad: r`package main

import (
    "context"
    "fmt"
    "time"
)

func main() {
    ctx, _ := context.WithCancel(context.Background())
    select {
    case <-ctx.Done():
    case <-time.After(time.Millisecond):
        fmt.Println("done")
    }
}`,
          why: 'Discarding cancel leaks the context’s resources. go vet: “the cancel function returned by context.WithCancel should be called”.',
          fix: r`package main

import (
    "context"
    "fmt"
    "time"
)

func main() {
    ctx, cancel := context.WithCancel(context.Background())
    defer cancel()
    select {
    case <-ctx.Done():
    case <-time.After(time.Millisecond):
        fmt.Println("done")
    }
}`,
        },
        quiz: { q: 'You cancel a parent context. What happens to its children?', options: ['Nothing', 'They are cancelled too', 'They panic', 'Only those with values'], answer: 1, why: 'Cancellation propagates from parent to all derived contexts.' },
      },
    ],
  },
];
