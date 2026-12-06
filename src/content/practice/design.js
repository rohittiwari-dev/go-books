// Design: layout, API design, options, resilience, test doubles.
const r = String.raw;

export const partsDesign = [
  {
    part: 'Design & architecture',
    lessons: [
      {
        id: 'project-layout',
        title: 'Project layout and package design',
        tag: 'cmd/, internal/, package naming, avoiding cycles, small main, flat first',
        official: 'https://go.dev/doc/modules/layout',
        intro: 'Go projects start flat and grow structure only when needed. Packages are named for what they provide (http, json, user), not for what they contain (utils, models). internal/ hides code from other modules, and cmd/ holds one directory per binary.',
        points: [
          'Start with one package. Split when a cohesive concept emerges, not by layer (“controllers”, “models”).',
          '`cmd/api/main.go`, `cmd/worker/main.go` — keep main small: parse config, wire dependencies, run.',
          '`internal/…` packages can only be imported from within the parent tree — the compiler enforces it.',
          'Names: short, lower-case, no underscores; avoid stutter (`user.User` is fine, `user.UserService` stutters).',
          'Import cycles are compile errors — they push you towards cleaner dependency directions (domain ← storage ← http).',
          'Avoid `pkg/`, `util`, `common`, `helpers` dumping grounds.',
        ],
        deep: [
          {
            h: 'A service layout that scales',
            text: ['A typical medium-size service. Dependencies point inwards: http and postgres depend on the domain package, never the other way.'],
            code: r`shop/
├── go.mod
├── cmd/
│   ├── api/main.go          # flags/env → wire → run
│   └── migrate/main.go
├── internal/
│   ├── order/               # domain: types, rules, interfaces it needs
│   │   ├── order.go
│   │   └── service.go
│   ├── postgres/            # implements order.Store
│   ├── httpapi/             # handlers, middleware, routing
│   └── platform/            # config, logging, tracing setup
├── migrations/
└── web/                     # embedded UI assets`,
            lang: 'text',
          },
        ],
        examples: [
          {
            title: 'Dependency direction in one file',
            note: 'Imagine each section as its own package. The domain defines the interface; storage and transport depend on it; main wires them.',
            code: r`package main

import (
    "errors"
    "fmt"
)

// ---- package order (domain) ----
type Order struct {
    ID    int
    Total int
}

type Store interface {
    Save(o Order) error
}

var ErrInvalid = errors.New("invalid order")

type Service struct{ store Store }

func NewService(s Store) *Service { return &Service{store: s} }

func (s *Service) Place(total int) (Order, error) {
    if total <= 0 {
        return Order{}, ErrInvalid
    }
    o := Order{ID: 1, Total: total}
    return o, s.store.Save(o)
}

// ---- package memstore (storage) ----
type MemStore struct{ saved []Order }

func (m *MemStore) Save(o Order) error { m.saved = append(m.saved, o); return nil }

// ---- package main (wiring) ----
func main() {
    store := &MemStore{}
    svc := NewService(store)
    o, err := svc.Place(4200)
    fmt.Println(o, err, len(store.saved))
    _, err = svc.Place(0)
    fmt.Println(err)
}`,
            output: r`{1 4200} <nil> 1
invalid order`,
            experiments: [],
          },
        ],
        remember: [
          'Flat first; split by concept, not layer.',
          'cmd/ for binaries, internal/ for private code.',
          'Name packages for what they provide.',
          'Dependencies point inwards to the domain.',
        ],
        mistake: {
          bad: r`package main

import "fmt"

type UserService struct{}

func (UserService) GetUser(id int) string { return fmt.Sprint("user", id) }

func main() {
    var s UserService
    fmt.Println(s.GetUser())
}`,
          why: 'GetUser needs an id: “not enough arguments in call to s.GetUser”. (Style note: in a package user, prefer user.Service and Get.)',
          fix: r`package main

import "fmt"

type UserService struct{}

func (UserService) GetUser(id int) string { return fmt.Sprint("user", id) }

func main() {
    var s UserService
    fmt.Println(s.GetUser(7))
}`,
        },
        quiz: { q: 'Who can import example.com/app/internal/db?', options: ['Anyone', 'Only packages under example.com/app/', 'Only main', 'Only tests'], answer: 1, why: 'internal/ is visible only to the tree rooted at its parent.' },
      },
      {
        id: 'functional-options',
        title: 'Constructors, zero values and functional options',
        tag: 'useful zero values, NewXxx, config structs, functional options, builder alternatives',
        official: 'https://dave.cheney.net/2014/10/17/functional-options-for-friendly-apis',
        intro: 'Go has no constructors, overloading or default arguments. Instead: make the zero value useful when you can, write NewXxx functions when you can’t, and for many optional settings use a config struct or functional options.',
        points: [
          'Useful zero values: sync.Mutex, bytes.Buffer, strings.Builder work without initialisation. Aim for that.',
          '`NewServer(addr string) *Server` when fields need setup (maps, channels, defaults).',
          'Config struct: `NewClient(Config{Timeout: 5 * time.Second})` — simple, discoverable, zero fields mean defaults.',
          'Functional options: `NewServer(addr, WithTimeout(5*time.Second), WithLogger(l))` — extensible without breaking callers.',
          'Options can validate and return errors: `type Option func(*Server) error`.',
          'Don’t overuse options for two or three settings — plain parameters are clearer.',
        ],
        examples: [
          {
            title: 'Functional options with defaults and validation',
            note: 'Defaults are set first; each option overrides one thing.',
            code: r`package main

import (
    "errors"
    "fmt"
    "time"
)

type Server struct {
    addr     string
    timeout  time.Duration
    maxConns int
    tls      bool
}

type Option func(*Server) error

func WithTimeout(d time.Duration) Option {
    return func(s *Server) error {
        if d <= 0 {
            return errors.New("timeout must be positive")
        }
        s.timeout = d
        return nil
    }
}

func WithMaxConns(n int) Option {
    return func(s *Server) error { s.maxConns = n; return nil }
}

func WithTLS() Option {
    return func(s *Server) error { s.tls = true; return nil }
}

func NewServer(addr string, opts ...Option) (*Server, error) {
    s := &Server{addr: addr, timeout: 30 * time.Second, maxConns: 100}
    for _, opt := range opts {
        if err := opt(s); err != nil {
            return nil, fmt.Errorf("new server: %w", err)
        }
    }
    return s, nil
}

func main() {
    s, _ := NewServer(":8080")
    fmt.Printf("%+v\n", *s)
    s, _ = NewServer(":8443", WithTLS(), WithTimeout(5*time.Second), WithMaxConns(1000))
    fmt.Printf("%+v\n", *s)
    _, err := NewServer(":1", WithTimeout(-1))
    fmt.Println(err)
}`,
            output: r`{addr::8080 timeout:30000000000 maxConns:100 tls:false}
{addr::8443 timeout:5000000000 maxConns:1000 tls:true}
new server: timeout must be positive`,
            experiments: [
              { label: 'Call an option without parentheses', find: 'WithTLS(), WithTimeout', replace: 'WithTLS, WithTimeout', explain: 'WithTLS is a func() Option, not an Option: “cannot use WithTLS (value of type func() Option) as Option value”.' },
            ],
          },
        ],
        remember: [
          'Make zero values useful.',
          'NewXxx when setup is needed.',
          'Config struct or functional options for many optional settings.',
          'Options can validate.',
        ],
        mistake: {
          bad: r`package main

import "fmt"

type Registry struct{ items map[string]int }

func main() {
    var r Registry
    r.items["a"] = 1
    fmt.Println(r.items)
}`,
          why: 'The zero Registry has a nil map, so the write panics. Either provide NewRegistry or lazily make the map in a method.',
          fix: r`package main

import "fmt"

type Registry struct{ items map[string]int }

func (r *Registry) Set(k string, v int) {
    if r.items == nil {
        r.items = map[string]int{}
    }
    r.items[k] = v
}

func main() {
    var r Registry // zero value is now useful
    r.Set("a", 1)
    fmt.Println(r.items)
}`,
        },
        quiz: { q: 'Main advantage of functional options?', options: ['Speed', 'New options can be added without breaking existing callers', 'Less code', 'Required by gofmt'], answer: 1, why: 'Variadic options keep the signature stable as features grow.' },
      },
      {
        id: 'resilience',
        title: 'Resilience: timeouts, retries, rate limits and circuit breakers',
        tag: 'token bucket, exponential backoff with jitter, circuit breaker states, bulkheads, x/time/rate',
        official: 'https://pkg.go.dev/golang.org/x/time/rate',
        intro: 'Distributed systems fail partially. Services stay healthy by bounding everything: timeouts on every call, retries with backoff for transient errors, rate limiting to protect themselves, and circuit breakers to stop hammering a dependency that is down.',
        points: [
          'Timeouts everywhere: http.Client, DB queries (ctx), server read/write.',
          'Retry only idempotent operations on transient errors; exponential backoff + jitter avoids thundering herds.',
          'Token bucket: refill r tokens/sec up to burst b; each request takes one. golang.org/x/time/rate implements it.',
          'Circuit breaker: Closed (normal) → Open after N failures (fail fast) → Half-open after a cooldown (probe) → Closed on success.',
          'Bulkheads: separate pools/semaphores per dependency so one slow service can’t exhaust everything.',
          'Inject clocks so these behaviours are testable deterministically.',
        ],
        examples: [
          {
            title: 'A token bucket and a circuit breaker with a fake clock',
            note: 'No real sleeping: time only moves when we advance the fake clock, so the output is deterministic.',
            code: r`package main

import (
    "errors"
    "fmt"
    "time"
)

type Clock struct{ now time.Time }

func (c *Clock) Now() time.Time          { return c.now }
func (c *Clock) Advance(d time.Duration) { c.now = c.now.Add(d) }

type Bucket struct {
    clock  *Clock
    rate   float64 // tokens per second
    burst  float64
    tokens float64
    last   time.Time
}

func (b *Bucket) Allow() bool {
    now := b.clock.Now()
    b.tokens = min(b.burst, b.tokens+now.Sub(b.last).Seconds()*b.rate)
    b.last = now
    if b.tokens >= 1 {
        b.tokens--
        return true
    }
    return false
}

var ErrOpen = errors.New("circuit open")

type Breaker struct {
    clock     *Clock
    failures  int
    threshold int
    cooldown  time.Duration
    openedAt  time.Time
    state     string
}

func (b *Breaker) Call(f func() error) error {
    if b.state == "open" {
        if b.clock.Now().Sub(b.openedAt) < b.cooldown {
            return ErrOpen
        }
        b.state = "half-open"
    }
    if err := f(); err != nil {
        b.failures++
        if b.state == "half-open" || b.failures >= b.threshold {
            b.state, b.openedAt = "open", b.clock.Now()
        }
        return err
    }
    b.state, b.failures = "closed", 0
    return nil
}

func main() {
    clk := &Clock{now: time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)}
    bucket := &Bucket{clock: clk, rate: 2, burst: 3, tokens: 3, last: clk.Now()}
    for range 5 {
        fmt.Print(bucket.Allow(), " ")
    }
    clk.Advance(time.Second)
    fmt.Println("| after 1s:", bucket.Allow(), bucket.Allow(), bucket.Allow())

    br := &Breaker{clock: clk, threshold: 3, cooldown: 10 * time.Second, state: "closed"}
    down := func() error { return errors.New("upstream 503") }
    up := func() error { return nil }
    for range 4 {
        fmt.Println(br.Call(down), br.state)
    }
    clk.Advance(11 * time.Second)
    fmt.Println(br.Call(up), br.state)
}`,
            output: r`true true true false false | after 1s: true true false
upstream 503 closed
upstream 503 closed
upstream 503 open
circuit open open
<nil> closed`,
            experiments: [
              { label: 'Shorten the cooldown wait', find: '    clk.Advance(11 * time.Second)', replace: '    clk.Advance(5 * time.Second)', explain: 'Still inside the cooldown, so the breaker fails fast with “circuit open” instead of probing the upstream.' },
            ],
          },
        ],
        remember: [
          'Timeouts on every external call.',
          'Retry idempotent ops with backoff + jitter.',
          'Token bucket for rate limits.',
          'Circuit breakers fail fast when a dependency is down.',
        ],
        mistake: {
          bad: r`package main

import (
    "fmt"
    "time"
)

func main() {
    backoff := 100 * time.Millisecond
    for attempt := 1; attempt <= 3; attempt++ {
        fmt.Println("attempt", attempt, "wait", backoff)
        backoff *= 2.5
    }
}`,
          why: '2.5 is not representable as a Duration (an int64): “2.5 (untyped float constant) truncated to int64”. Use backoff = backoff * 5 / 2, or compute with float64 and convert.',
          fix: r`package main

import (
    "fmt"
    "time"
)

func main() {
    backoff := 100 * time.Millisecond
    for attempt := 1; attempt <= 3; attempt++ {
        fmt.Println("attempt", attempt, "wait", backoff)
        backoff = backoff * 5 / 2
    }
}`,
        },
        quiz: { q: 'What does a circuit breaker do in the open state?', options: ['Retries faster', 'Fails immediately without calling the dependency', 'Queues requests', 'Logs only'], answer: 1, why: 'It protects both sides by failing fast until a cooldown passes.' },
      },
      {
        id: 'test-doubles',
        title: 'Testable design: fakes, stubs and dependency injection',
        tag: 'constructor injection, small interfaces, fakes vs mocks, clocks, httptest, golden files',
        official: 'https://go.dev/doc/tutorial/add-a-test',
        intro: 'Go favours simple dependency injection: pass dependencies into constructors as small interfaces. Then tests hand in hand-written fakes — no framework required. Time, randomness, the network and the file system are all dependencies.',
        points: [
          'Constructor injection: `NewNotifier(sender Sender, clock func() time.Time)`.',
          'Fakes (working in-memory implementations) usually beat mocks with expectations — tests stay readable.',
          'Function-typed dependencies (`type Sender func(to, msg string) error`) are the lightest fakes.',
          'httptest.Server fakes external HTTP APIs; fstest.MapFS fakes files; testing/synctest fakes time for goroutines.',
          'Test behaviour, not implementation: assert on outputs and recorded effects.',
          'Wire everything in main — the only place that knows concrete types.',
        ],
        examples: [
          {
            title: 'A reminder service with injected clock and sender',
            note: 'The fake sender records messages; the fixed clock decides who is due. Swap in real ones in main.',
            code: r`package main

import (
    "fmt"
    "time"
)

type Sender interface {
    Send(to, msg string) error
}

type Reminder struct {
    To  string
    Due time.Time
}

type Notifier struct {
    sender Sender
    now    func() time.Time
}

func NewNotifier(s Sender, now func() time.Time) *Notifier {
    return &Notifier{sender: s, now: now}
}

func (n *Notifier) SendDue(rs []Reminder) (int, error) {
    sent := 0
    for _, r := range rs {
        if r.Due.After(n.now()) {
            continue
        }
        if err := n.sender.Send(r.To, "reminder due "+r.Due.Format("15:04")); err != nil {
            return sent, fmt.Errorf("send to %s: %w", r.To, err)
        }
        sent++
    }
    return sent, nil
}

type fakeSender struct{ sent []string }

func (f *fakeSender) Send(to, msg string) error {
    f.sent = append(f.sent, to+": "+msg)
    return nil
}

func main() {
    base := time.Date(2026, 3, 1, 9, 0, 0, 0, time.UTC)
    fake := &fakeSender{}
    n := NewNotifier(fake, func() time.Time { return base })

    count, err := n.SendDue([]Reminder{
        {"ada", base.Add(-time.Hour)},
        {"bob", base.Add(time.Hour)},
        {"cy", base},
    })
    fmt.Println(count, err)
    for _, s := range fake.sent {
        fmt.Println(s)
    }
}`,
            output: r`2 <nil>
ada: reminder due 08:00
cy: reminder due 09:00`,
            experiments: [
              { label: 'Give the fake a value receiver', find: 'func (f *fakeSender) Send(to, msg string) error {', replace: 'func (f fakeSender) Send(to, msg string) error {', explain: 'Each Send appends to a copy of the fake, so the count still says 2 but nothing was recorded. Fakes that record calls need pointer receivers.' },
            ],
          },
        ],
        remember: [
          'Inject small interfaces via constructors.',
          'Hand-written fakes over mock frameworks.',
          'Time and I/O are dependencies.',
          'Wire concrete types only in main.',
        ],
        mistake: {
          bad: r`package main

import "fmt"

type Store interface{ Get(id int) (string, error) }

type fakeStore map[int]string

func (f fakeStore) Get(id int) string { return f[id] }

func main() {
    var s Store = fakeStore{1: "ada"}
    fmt.Println(s.Get(1))
}`,
          why: 'The fake’s Get returns only a string, so it doesn’t match Store’s Get(int) (string, error): “wrong type for method Get”.',
          fix: r`package main

import "fmt"

type Store interface{ Get(id int) (string, error) }

type fakeStore map[int]string

func (f fakeStore) Get(id int) (string, error) { return f[id], nil }

func main() {
    var s Store = fakeStore{1: "ada"}
    fmt.Println(s.Get(1))
}`,
        },
        quiz: { q: 'What’s the simplest way to make time-dependent code testable?', options: ['Sleep in tests', 'Inject a clock function', 'Use global time', 'Disable the test'], answer: 1, why: 'Pass func() time.Time (or a Clock interface) and control it in tests.' },
      },
      {
        id: 'concurrency-design',
        title: 'Designing concurrent APIs',
        tag: 'synchronous APIs, caller-controlled concurrency, ownership, ctx first, no leaked goroutines, structured concurrency',
        official: 'https://go.dev/talks/2013/advconc.slide',
        intro: 'Good Go libraries usually expose synchronous functions and let callers add concurrency. When a type does start goroutines, it owns them: it must offer a way to stop them and must wait for them before returning from Close.',
        points: [
          'Prefer synchronous APIs: `func Fetch(ctx, url) (Result, error)`. Callers can wrap it in goroutines.',
          'If you start a goroutine, know how it ends. Provide Close/Stop, and make Close wait (WaitGroup).',
          'Take ctx as the first parameter; honour cancellation.',
          'Return channels as receive-only (`<-chan T`) and close them when done.',
          'Document goroutine-safety: “safe for concurrent use” or not.',
          'Structured concurrency: a function that starts goroutines waits for them before returning (errgroup).',
        ],
        examples: [
          {
            title: 'A background worker that shuts down cleanly',
            note: 'Close cancels the loop and waits for it, so no goroutine outlives the worker.',
            code: r`package main

import (
    "context"
    "fmt"
    "sync"
)

type Worker struct {
    jobs   chan int
    cancel context.CancelFunc
    wg     sync.WaitGroup
    mu     sync.Mutex
    done   []int
}

func NewWorker() *Worker {
    ctx, cancel := context.WithCancel(context.Background())
    w := &Worker{jobs: make(chan int), cancel: cancel}
    w.wg.Go(func() { w.loop(ctx) })
    return w
}

func (w *Worker) loop(ctx context.Context) {
    for {
        select {
        case <-ctx.Done():
            return
        case j := <-w.jobs:
            w.mu.Lock()
            w.done = append(w.done, j*j)
            w.mu.Unlock()
        }
    }
}

func (w *Worker) Submit(ctx context.Context, j int) error {
    select {
    case w.jobs <- j:
        return nil
    case <-ctx.Done():
        return ctx.Err()
    }
}

func (w *Worker) Close() []int {
    w.cancel()
    w.wg.Wait() // structured: the goroutine is gone after Close
    w.mu.Lock()
    defer w.mu.Unlock()
    return w.done
}

func main() {
    w := NewWorker()
    ctx := context.Background()
    for i := 1; i <= 4; i++ {
        w.Submit(ctx, i)
    }
    fmt.Println(w.Close())

    cancelled, cancel := context.WithCancel(ctx)
    cancel()
    w2 := NewWorker()
    w2.Close()
    fmt.Println(w2.Submit(cancelled, 5))
}`,
            output: r`[1 4 9 16]
context canceled`,
            experiments: [],
          },
        ],
        remember: [
          'Synchronous APIs by default.',
          'Whoever starts a goroutine stops it.',
          'Close cancels and waits.',
          'Document concurrency safety.',
        ],
        mistake: {
          bad: r`package main

import "fmt"

func numbers() chan<- int {
    ch := make(chan int)
    go func() {
        defer close(ch)
        ch <- 1
    }()
    return ch
}

func main() {
    for n := range numbers() {
        fmt.Println(n)
    }
}`,
          why: 'The function returns a send-only channel, so callers can’t range over it: “cannot range over numbers() (value of type chan<- int): receive from send-only channel”. Return <-chan int.',
          fix: r`package main

import "fmt"

func numbers() <-chan int {
    ch := make(chan int)
    go func() {
        defer close(ch)
        ch <- 1
    }()
    return ch
}

func main() {
    for n := range numbers() {
        fmt.Println(n)
    }
}`,
        },
        quiz: { q: 'A library type starts a goroutine. What should its Close do?', options: ['Nothing', 'Signal the goroutine to stop and wait for it', 'Call os.Exit', 'Panic'], answer: 1, why: 'Owners must stop and wait for the goroutines they start, or they leak.' },
      },
    ],
  },
];
