// Under the hood: runtime and compiler internals.
const r = String.raw;

export const partsHood = [
  {
    part: 'Under the hood',
    lessons: [
      {
        id: 'gmp',
        title: 'The scheduler: G, M and P',
        tag: 'goroutines (G), OS threads (M), processors (P), run queues, work stealing, preemption, GOMAXPROCS',
        official: 'https://go.dev/src/runtime/HACKING',
        intro: 'The Go runtime multiplexes many goroutines (G) onto a few OS threads (M). A thread needs a P — a logical processor holding a local run queue — to run Go code. There are GOMAXPROCS Ps. Idle Ps steal work from busy ones, and long-running goroutines are preempted asynchronously.',
        points: [
          'G = goroutine (stack starts at 2 KB, grows by copying); M = OS thread; P = scheduling context with a local run queue of up to 256 Gs.',
          'An M must hold a P to run Go code. GOMAXPROCS = number of Ps = maximum parallelism for Go code.',
          'When a G blocks in a syscall, its M releases the P so another M can keep running Gs. Network I/O instead parks the G on the netpoller.',
          'Work stealing: an idle P takes half of another P’s run queue; the global queue and netpoller are checked too.',
          'Since Go 1.14, goroutines are preempted asynchronously (via signals), so a tight loop can’t starve others.',
          'Go 1.25: GOMAXPROCS respects cgroup CPU limits in containers and updates if the limit changes.',
        ],
        deep: [
          {
            h: 'Seeing the scheduler',
            text: ['GODEBUG=schedtrace prints scheduler state periodically; the execution tracer shows every goroutine transition on a timeline.'],
            code: r`GODEBUG=schedtrace=1000 ./server
# SCHED 1004ms: gomaxprocs=8 idleprocs=6 threads=12 spinningthreads=1 runqueue=0 [0 1 0 0 0 0 0 0]

go test -trace=trace.out ./... && go tool trace trace.out`,
            lang: 'bash',
          },
        ],
        examples: [
          {
            title: 'One P, cooperative yields, and many goroutines',
            note: 'With GOMAXPROCS(1) only one goroutine runs at a time; Gosched yields the P so the others take turns.',
            code: r`package main

import (
    "fmt"
    "runtime"
    "strings"
    "sync"
)

func main() {
    prev := runtime.GOMAXPROCS(1)
    fmt.Println("had at least 1 P:", prev >= 1)

    var mu sync.Mutex
    var order []string
    var wg sync.WaitGroup
    for _, name := range []string{"a", "b"} {
        wg.Go(func() {
            for i := range 3 {
                mu.Lock()
                order = append(order, fmt.Sprint(name, i))
                mu.Unlock()
                runtime.Gosched()
            }
        })
    }
    wg.Wait()
    fmt.Println("total steps:", len(order))
    fmt.Println("each ran 3 times:", strings.Count(strings.Join(order, ""), "a") == 3)

    var wg2 sync.WaitGroup
    for range 100_000 {
        wg2.Go(func() {})
    }
    wg2.Wait()
    fmt.Println("100k goroutines started and finished")
    runtime.GOMAXPROCS(prev)
}`,
            output: r`had at least 1 P: true
total steps: 6
each ran 3 times: true
100k goroutines started and finished`,
            experiments: [],
          },
        ],
        remember: [
          'G on M, scheduled via P.',
          'GOMAXPROCS = number of Ps.',
          'Blocking syscalls hand off the P; network I/O parks the G.',
          'Work stealing + async preemption keep things fair.',
        ],
        mistake: {
          bad: r`package main

import (
    "fmt"
    "runtime"
)

func main() {
    n := runtime.GOMAXPROCS()
    fmt.Println(n)
}`,
          why: 'GOMAXPROCS takes an argument: GOMAXPROCS(0) queries without changing it.',
          fix: r`package main

import (
    "fmt"
    "runtime"
)

func main() {
    n := runtime.GOMAXPROCS(0)
    fmt.Println(n >= 1)
}`,
        },
        quiz: { q: 'What does a P represent?', options: ['An OS process', 'A logical processor with a run queue, needed to run Go code', 'A goroutine', 'A CPU core exactly'], answer: 1, why: 'Ps hold scheduling resources; there are GOMAXPROCS of them.' },
      },
      {
        id: 'channel-internals',
        title: 'How channels work inside',
        tag: 'hchan, ring buffer, sendq/recvq, direct handoff, select implementation, closing',
        official: 'https://go.dev/src/runtime/chan.go',
        intro: 'A channel is a pointer to a runtime struct, hchan: a lock, a circular buffer, and two queues of waiting goroutines. Knowing this explains the rules — why unbuffered sends block, why close wakes everyone, and why channels are slower than a mutex for simple counters.',
        points: [
          'hchan holds: buf (ring buffer), qcount, dataqsiz (capacity), sendx/recvx indexes, closed flag, recvq and sendq (queues of sudogs = waiting Gs), and a mutex.',
          'Send: if a receiver is waiting, copy the value straight to its stack and wake it (direct handoff); else if buffer space, enqueue; else park on sendq.',
          'Receive mirrors this; on a closed and empty channel it returns the zero value immediately.',
          'close sets the flag and wakes every waiting receiver (zero values) and sender (they panic).',
          'select locks all involved channels in a fixed order, checks for a ready case in random order, otherwise enqueues on all and parks.',
          'Each operation takes a lock — tens of nanoseconds. Great for coordination, not for hot counters.',
        ],
        examples: [
          {
            title: 'Observing buffer state and handoff',
            note: 'len and cap read qcount and dataqsiz. The unbuffered handoff completes only when both sides meet.',
            code: r`package main

import (
    "fmt"
    "time"
)

func main() {
    ch := make(chan int, 3)
    ch <- 1
    ch <- 2
    fmt.Println("len/cap:", len(ch), cap(ch))
    <-ch
    ch <- 3
    ch <- 4 // wraps around the ring buffer
    fmt.Println("len/cap:", len(ch), cap(ch), "next:", <-ch)

    handoff := make(chan string)
    start := time.Now()
    go func() {
        time.Sleep(20 * time.Millisecond)
        fmt.Println("receiver ready")
        fmt.Println("got:", <-handoff)
    }()
    handoff <- "baton" // blocks until the receiver arrives
    fmt.Println("sender waited:", time.Since(start) >= 20*time.Millisecond)
    time.Sleep(5 * time.Millisecond)

    done := make(chan struct{})
    results := make(chan int, 3)
    for i := range 3 {
        go func() { <-done; results <- i }()
    }
    close(done) // wakes all three waiters at once
    sum := 0
    for range 3 {
        sum += <-results
    }
    fmt.Println("all woke, sum:", sum)
}`,
            output: r`len/cap: 2 3
len/cap: 3 3 next: 2
receiver ready
got: baton
sender waited: true
all woke, sum: 3`,
            experiments: [],
          },
        ],
        remember: [
          'hchan = lock + ring buffer + send/recv wait queues.',
          'Waiting receiver ⇒ direct handoff.',
          'close wakes all waiters.',
          'Channels coordinate; mutexes/atomics count.',
        ],
        mistake: {
          bad: r`package main

import "fmt"

func main() {
    ch := make(chan int, 1)
    close(ch)
    close(ch)
    fmt.Println("closed twice")
}`,
          why: 'Closing an already-closed channel panics: “close of closed channel”. Make one owner responsible for closing (or use sync.Once).',
          fix: r`package main

import (
    "fmt"
    "sync"
)

func main() {
    ch := make(chan int, 1)
    var once sync.Once
    for range 2 {
        once.Do(func() { close(ch) })
    }
    fmt.Println("closed once")
}`,
        },
        quiz: { q: 'A receiver is already waiting when you send on a channel. What happens?', options: ['Value goes into the buffer', 'Value is copied directly to the receiver and it is woken', 'The send blocks', 'Panic'], answer: 1, why: 'The runtime does a direct handoff, skipping the buffer.' },
      },
      {
        id: 'memory-model',
        title: 'The Go memory model',
        tag: 'happens-before, synchronizing operations, data races are bugs, publication, DRF-SC',
        official: 'https://go.dev/ref/mem',
        intro: 'The memory model says when a write in one goroutine is guaranteed to be visible to a read in another. The answer: only if they’re ordered by happens-before, created by synchronisation — channels, mutexes, WaitGroup, atomics, Once. Programs without data races behave as if sequentially consistent.',
        points: [
          'Within one goroutine, things happen in program order. Across goroutines, only synchronisation creates order.',
          'A send happens before the corresponding receive completes; closing happens before a receive that sees the close.',
          'For buffered channels of capacity C, the k-th receive happens before the (k+C)-th send completes — the basis of channel semaphores.',
          'Unlock happens before a later Lock; wg.Done before Wait returns; once.Do(f) completion before any Do returns.',
          'Atomics are sequentially consistent and also synchronise.',
          '“Data-race-free programs are sequentially consistent” (DRF-SC). Racy programs may see torn or stale values — Go only promises the damage is limited.',
        ],
        examples: [
          {
            title: 'Publishing data safely',
            note: 'The write to msg happens before close(ready), which happens before the receive — so the reader must see “hello”.',
            code: r`package main

import (
    "fmt"
    "sync"
    "sync/atomic"
)

type Config struct{ Name string; Port int }

func main() {
    var msg string
    ready := make(chan struct{})
    go func() {
        msg = "hello"
        close(ready)
    }()
    <-ready
    fmt.Println(msg)

    var cfg atomic.Pointer[Config]
    var wg sync.WaitGroup
    wg.Go(func() { cfg.Store(&Config{"api", 8080}) })
    wg.Wait()
    c := cfg.Load()
    fmt.Println(c.Name, c.Port)

    var once sync.Once
    var conn string
    for range 3 {
        wg.Go(func() {
            once.Do(func() { conn = "connected" })
            _ = conn // safe: Do's completion happens before every Do returns
        })
    }
    wg.Wait()
    fmt.Println(conn)
}`,
            output: r`hello
api 8080
connected`,
            experiments: [],
          },
        ],
        remember: [
          'No synchronisation ⇒ no visibility guarantee.',
          'Channels, locks, WaitGroup, Once, atomics create happens-before.',
          'Race-free ⇒ sequentially consistent.',
          'Run -race to find violations.',
        ],
        mistake: {
          bad: r`package main

import (
    "fmt"
    "sync"
)

type Settings struct {
    mu   sync.Mutex
    name string
}

func main() {
    var s Settings
    s.name = "x"
    copied := s
    fmt.Println(copied.name)
}`,
          why: 'Copying a struct that contains a Mutex copies its lock state too. go vet: “assignment copies lock value to copied”.',
          fix: r`package main

import (
    "fmt"
    "sync"
)

type Settings struct {
    mu   sync.Mutex
    name string
}

func main() {
    var s Settings
    s.name = "x"
    s.mu.Lock()
    name := s.name
    s.mu.Unlock()
    fmt.Println(name)
}`,
        },
        quiz: { q: 'Goroutine A sets x = 1 then closes ch. Goroutine B receives from ch then reads x. Is B guaranteed to see 1?', options: ['No', 'Yes: close happens before the receive', 'Only on x86', 'Only with GOMAXPROCS=1'], answer: 1, why: 'Close is a synchronising operation that orders A’s earlier writes before B’s later reads.' },
      },
      {
        id: 'escape-analysis',
        title: 'Stack vs heap: escape analysis',
        tag: 'go build -gcflags=-m, what escapes, allocations per op, returning pointers, interfaces and closures',
        official: 'https://go.dev/doc/faq#stack_or_heap',
        intro: 'You never choose stack or heap in Go — the compiler does, through escape analysis. If a value might outlive its function (returned pointer, stored in a global, captured by a goroutine), it escapes to the heap. Heap allocations cost GC work, so hot paths try to avoid them.',
        points: [
          '`go build -gcflags=-m` prints decisions: “moved to heap: x”, “… escapes to heap”, “does not escape”.',
          'Common escapes: returning &local, storing in an interface (often), closures outliving the call, slices whose size isn’t constant, values sent on channels.',
          'Returning a pointer isn’t automatically bad — small functions are inlined and the value may stay on the caller’s stack.',
          'Measure with `testing.AllocsPerRun` or `-benchmem` rather than guessing.',
          'Avoid escapes in hot code: pass buffers in (`AppendXxx(dst []byte, …)`), preallocate, use value receivers for small types.',
          'Go 1.25 can stack-allocate variable-size make() backing stores in more cases.',
        ],
        deep: [
          {
            h: 'Reading -m output',
            text: ['Run it on the example below:'],
            code: r`$ go build -gcflags=-m prog.go
./prog.go:9:6: can inline newOnHeap
./prog.go:10:2: moved to heap: p
./prog.go:15:13: sumLocal p does not escape
./prog.go:22:16: ... argument escapes to heap`,
            lang: 'text',
          },
        ],
        examples: [
          {
            title: 'Counting allocations',
            note: 'AllocsPerRun reports average heap allocations per call. //go:noinline stops the compiler from optimising the escape away.',
            code: r`package main

import (
    "fmt"
    "strconv"
    "testing"
)

type Point struct{ X, Y int }

//go:noinline
func newOnHeap() *Point {
    p := Point{1, 2}
    return &p // outlives the call: escapes
}

//go:noinline
func sumLocal() int {
    p := Point{1, 2} // stays on the stack
    return p.X + p.Y
}

var sink any
var sinkStr string

func main() {
    x := 3
    fmt.Println("return &local:", testing.AllocsPerRun(100, func() { _ = newOnHeap() }))
    fmt.Println("local value:  ", testing.AllocsPerRun(100, func() { _ = sumLocal() }))
    fmt.Println("into any:     ", testing.AllocsPerRun(100, func() { sink = Point{x, 4} }))

    buf := make([]byte, 0, 64)
    fmt.Println("AppendInt:    ", testing.AllocsPerRun(100, func() { buf = strconv.AppendInt(buf[:0], 12345, 10) }))
    fmt.Println("Itoa:         ", testing.AllocsPerRun(100, func() { sinkStr = strconv.Itoa(123456) }))
}`,
            output: r`return &local: 1
local value:   0
into any:      1
AppendInt:     0
Itoa:          1`,
            experiments: [
              { label: 'Box a constant instead', find: '    fmt.Println("into any:     ", testing.AllocsPerRun(100, func() { sink = Point{x, 4} }))', replace: '    _ = x\n    fmt.Println("into any:     ", testing.AllocsPerRun(100, func() { sink = Point{3, 4} }))', explain: 'Drops to 0 allocations: a constant composite value is laid out once in read-only data, so the interface can just point at it.' },
            ],
          },
        ],
        remember: [
          'The compiler decides stack vs heap.',
          '-gcflags=-m shows why.',
          'Measure allocs (AllocsPerRun, -benchmem).',
          'Append-style APIs reuse caller buffers.',
        ],
        mistake: {
          bad: r`package main

import "fmt"

func newCounter() *int {
    n := 0
    return n
}

func main() {
    fmt.Println(*newCounter())
}`,
          why: 'Return the address: return &n. That’s perfectly safe in Go — escape analysis moves n to the heap.',
          fix: r`package main

import "fmt"

func newCounter() *int {
    n := 0
    return &n
}

func main() {
    fmt.Println(*newCounter())
}`,
        },
        quiz: { q: 'Is returning a pointer to a local variable safe in Go?', options: ['No, it dangles', 'Yes: the variable escapes to the heap', 'Only with new()', 'Only for structs'], answer: 1, why: 'Escape analysis keeps it alive on the heap as long as it’s referenced.' },
      },
      {
        id: 'gc-tuning',
        title: 'Garbage collector and GOGC / GOMEMLIMIT',
        tag: 'concurrent tri-color mark-sweep, write barriers, pacer, GOGC, GOMEMLIMIT, Green Tea GC, memstats',
        official: 'https://go.dev/doc/gc-guide',
        intro: 'Go’s GC is concurrent and non-moving: it marks reachable objects while your program runs, with short stop-the-world pauses (typically well under a millisecond). Two knobs control it: GOGC (how much the heap may grow between cycles) and GOMEMLIMIT (a soft memory cap).',
        points: [
          'Tri-color mark-sweep with a write barrier during marking; sweeping is lazy and concurrent.',
          'GOGC=100 (default): start the next cycle when the live heap has grown 100%. Higher = less CPU, more memory.',
          'GOMEMLIMIT=1GiB: the GC runs harder as the total approaches the limit — set it to ~90% of a container’s memory.',
          'GOGC=off + GOMEMLIMIT gives “only collect when near the limit” for batch jobs.',
          'Go 1.26 made the Green Tea GC default: it scans memory span-by-span for better locality, cutting GC CPU noticeably.',
          'Fewer allocations beats tuning: reduce pointers, reuse buffers, avoid needless []byte↔string conversions.',
        ],
        examples: [
          {
            title: 'Watching GC cycles and changing the knobs',
            note: 'debug.SetGCPercent and SetMemoryLimit return the previous values; MemStats counts cycles.',
            code: r`package main

import (
    "fmt"
    "math"
    "runtime"
    "runtime/debug"
)

var keep [][]byte

func churn(n int) {
    for i := range n {
        b := make([]byte, 64<<10)
        if i%100 == 0 {
            keep = append(keep, b) // a little live data
        }
    }
}

func cycles() uint32 {
    var m runtime.MemStats
    runtime.ReadMemStats(&m)
    return m.NumGC
}

func main() {
    fmt.Println("GOGC default:", debug.SetGCPercent(100))
    fmt.Println("no limit set:", debug.SetMemoryLimit(-1) == math.MaxInt64)

    before := cycles()
    churn(2000)
    normal := cycles() - before

    debug.SetGCPercent(400)
    before = cycles()
    churn(2000)
    relaxed := cycles() - before

    fmt.Println("GC ran:", normal > 0)
    fmt.Println("GOGC=400 ran fewer cycles:", relaxed < normal)

    debug.SetGCPercent(100)
    runtime.GC()
    var m runtime.MemStats
    runtime.ReadMemStats(&m)
    fmt.Println("live heap under 10 MiB:", m.HeapAlloc < 10<<20, "kept:", len(keep))
}`,
            output: r`GOGC default: 100
no limit set: true
GC ran: true
GOGC=400 ran fewer cycles: true
live heap under 10 MiB: true kept: 40`,
            experiments: [],
          },
        ],
        remember: [
          'Concurrent, non-moving, low-pause GC.',
          'GOGC trades CPU for memory.',
          'GOMEMLIMIT ≈ 90% of container memory.',
          'Allocate less before tuning.',
        ],
        mistake: {
          bad: r`package main

import (
    "fmt"
    "runtime"
)

func main() {
    var m runtime.MemStats
    runtime.ReadMemStats(m)
    fmt.Println(m.NumGC >= 0)
}`,
          why: 'ReadMemStats fills a struct through a pointer: runtime.ReadMemStats(&m).',
          fix: r`package main

import (
    "fmt"
    "runtime"
)

func main() {
    var m runtime.MemStats
    runtime.ReadMemStats(&m)
    fmt.Println(m.HeapAlloc > 0)
}`,
        },
        quiz: { q: 'Your container has 2 GiB. A good GOMEMLIMIT is about…', options: ['512MiB', '1800MiB', '2GiB exactly', '4GiB'], answer: 1, why: 'Leave headroom (~10%) for non-heap memory and spikes.' },
      },
      {
        id: 'interface-internals',
        title: 'Interface values and method dispatch',
        tag: 'iface vs eface, itab, dynamic dispatch, boxing allocations, devirtualization',
        official: 'https://research.swtch.com/interfaces',
        intro: 'An interface value is two words. For empty interfaces (any) it’s (type, data); for non-empty ones it’s (itab, data), where the itab caches the method table for that concrete-type/interface pair. Calls go through the itab — an indirect call the compiler sometimes devirtualizes.',
        points: [
          'eface = {_type, data}; iface = {tab *itab, data}. The itab holds the interface type, concrete type and function pointers.',
          'data points to the value. Storing a non-pointer value usually allocates a copy on the heap (“boxing”) — small ints and zero-size values are special-cased.',
          'itabs are computed once and cached in a global hash table.',
          'Method calls through interfaces are indirect: no inlining unless the compiler can prove the concrete type (devirtualization, helped by PGO).',
          'Type assertions compare type pointers — cheap. Type switches can use hashes.',
          'unsafe.Sizeof(any(nil)) is 16 bytes on 64-bit platforms: two words.',
        ],
        examples: [
          {
            title: 'Two words, and the cost of boxing',
            note: 'Storing a pointer in an interface doesn’t allocate; storing a large struct value does.',
            code: r`package main

import (
    "fmt"
    "testing"
    "unsafe"
)

type Shape interface{ Area() float64 }

type Big struct{ a, b, c, d float64 }

func (b Big) Area() float64 { return b.a * b.b }

var sink Shape

func main() {
    var e any
    var s Shape
    fmt.Println("any size:", unsafe.Sizeof(e), "Shape size:", unsafe.Sizeof(s))

    big := Big{2, 3, 0, 0}
    ptr := &Big{2, 3, 0, 0}
    fmt.Println("box value:  ", testing.AllocsPerRun(100, func() { sink = big }))
    fmt.Println("box pointer:", testing.AllocsPerRun(100, func() { sink = ptr }))

    s = big
    _, isBig := s.(Big)
    _, isPtr := s.(*Big)
    fmt.Println(s.Area(), isBig, isPtr)
}`,
            output: r`any size: 16 Shape size: 16
box value:   1
box pointer: 0
6 true false`,
            experiments: [],
          },
        ],
        remember: [
          'Interface = 2 words: (type/itab, data).',
          'Boxing values may allocate; pointers don’t.',
          'Interface calls are indirect; PGO can devirtualize.',
          'Assertions are cheap pointer compares.',
        ],
        mistake: {
          bad: r`package main

import "fmt"

type Shape interface{ Area() float64 }
type Sq struct{ s float64 }

func (q Sq) Area() float64 { return q.s * q.s }

func main() {
    var s Shape = Sq{2}
    q := s.(Circle)
    fmt.Println(q)
}`,
          why: 'Circle isn’t defined anywhere: “undefined: Circle”. Assert to a type that exists (and that implements Shape).',
          fix: r`package main

import "fmt"

type Shape interface{ Area() float64 }
type Sq struct{ s float64 }

func (q Sq) Area() float64 { return q.s * q.s }

func main() {
    var s Shape = Sq{2}
    q := s.(Sq)
    fmt.Println(q.Area())
}`,
        },
        quiz: { q: 'What does an itab cache?', options: ['Goroutine state', 'The method table for a concrete type implementing an interface', 'GC metadata', 'String data'], answer: 1, why: 'It maps interface methods to the concrete type’s functions.' },
      },
      {
        id: 'map-slice-internals',
        title: 'Maps and slices inside the runtime',
        tag: 'slice headers, growth formula, Swiss Table maps (Go 1.24), groups and control words, iteration randomness',
        official: 'https://go.dev/blog/swisstable',
        intro: 'A slice is a three-word header (pointer, len, cap) over an array. A map, since Go 1.24, is a Swiss Table: slots grouped in eights with a control word of hash fragments, probed with fast bit tricks, split into independent tables that grow incrementally.',
        points: [
          'Slice header = 24 bytes on 64-bit. Passing a slice copies the header, not the data.',
          'append growth: doubles while small, then about 1.25× plus a smoothing term above 256 elements; capacity is then rounded up to an allocator size class.',
          'Go 1.24 maps: Swiss Tables. Each group has 8 slots and an 8-byte control word holding 7 bits of each key’s hash, compared in parallel.',
          'Tables are capped (1024 slots) and split independently, so growth doesn’t pause on one huge rehash.',
          'Maps never shrink: deleting entries doesn’t return memory. Rebuild the map if it once held millions of keys.',
          'A map value is a pointer to the runtime structure — passing a map lets the callee modify it.',
        ],
        examples: [
          {
            title: 'Header sizes, growth and map aliasing',
            note: 'We print capacities as append grows a slice; the exact numbers come from the growth formula plus size-class rounding.',
            code: r`package main

import (
    "fmt"
    "unsafe"
)

func addKey(m map[string]int) { m["added"] = 1 }

func main() {
    var s []int
    fmt.Println("slice header bytes:", unsafe.Sizeof(s))

    prev := -1
    var caps []int
    for i := range 2000 {
        s = append(s, i)
        if cap(s) != prev {
            prev = cap(s)
            caps = append(caps, prev)
        }
    }
    fmt.Println("caps:", caps)

    m := map[string]int{}
    fmt.Println("map variable bytes:", unsafe.Sizeof(m))
    addKey(m)
    fmt.Println(m)

    big := make(map[int]int)
    for i := range 100_000 {
        big[i] = i
    }
    for i := range 100_000 {
        delete(big, i)
    }
    fmt.Println("len after deletes:", len(big), "(memory is kept)")
}`,
            output: r`slice header bytes: 24
caps: [4 8 16 32 64 128 256 512 848 1280 1792 2560]
map variable bytes: 8
map[added:1]
len after deletes: 0 (memory is kept)`,
            experiments: [],
          },
        ],
        remember: [
          'Slice header: ptr, len, cap (24 bytes).',
          'Growth ≈ 2× small, ≈1.25× large, rounded to size classes.',
          'Swiss Table maps since 1.24.',
          'Maps don’t shrink.',
        ],
        mistake: {
          bad: r`package main

import "fmt"

func main() {
    m := map[string]int{"a": 1}
    p := &m["a"]
    fmt.Println(*p)
}`,
          why: 'You can’t take the address of a map element: “invalid operation: cannot take address of m["a"]”. Entries move when the map grows.',
          fix: r`package main

import "fmt"

func main() {
    m := map[string]int{"a": 1}
    v := m["a"]
    p := &v
    fmt.Println(*p)
}`,
        },
        quiz: { q: 'Why can’t you take the address of a map element?', options: ['Maps are read-only', 'Elements can move when the map grows', 'Maps live on the stack', 'It’s allowed'], answer: 1, why: 'Growth relocates entries, which would leave dangling pointers.' },
      },
      {
        id: 'reflection',
        title: 'Reflection',
        tag: 'reflect.TypeOf, ValueOf, Kind, struct tags, settability, Elem, when not to use it',
        official: 'https://go.dev/blog/laws-of-reflection',
        intro: 'reflect lets a program inspect types and values at runtime — it’s how encoding/json, fmt and ORMs work. It is slow, loses compile-time checks, and panics on misuse, so keep it at the edges of your program.',
        points: [
          '`reflect.TypeOf(x)` gives a Type (Name, Kind, NumField, Field(i).Tag); `reflect.ValueOf(x)` gives a Value.',
          'Kind is the underlying category (Struct, Slice, Ptr, Int…); Type is the exact type.',
          'To modify through reflection you need a pointer: `reflect.ValueOf(&x).Elem()`, then check `CanSet()`.',
          'Only exported fields can be set (or even read via Interface()).',
          'Struct tags: `field.Tag.Get("json")`; `reflect.TypeFor[T]()` (Go 1.22) avoids dummy values.',
          'Go 1.26 adds iterator methods like Type.Fields() and Value.Fields().',
        ],
        examples: [
          {
            title: 'A tiny struct-tag validator',
            note: 'validate walks struct fields, reads `validate` tags, and checks values — the core trick behind validation libraries.',
            code: r`package main

import (
    "fmt"
    "reflect"
    "strconv"
    "strings"
)

type Signup struct {
    Name  string ‵validate:"required"‵
    Age   int    ‵validate:"min=13"‵
    Email string ‵validate:"required"‵
    note  string
}

func validate(v any) []string {
    var errs []string
    rv := reflect.ValueOf(v)
    rt := rv.Type()
    for i := range rt.NumField() {
        f := rt.Field(i)
        rule := f.Tag.Get("validate")
        val := rv.Field(i)
        switch {
        case rule == "required" && val.IsZero():
            errs = append(errs, f.Name+" is required")
        case strings.HasPrefix(rule, "min="):
            min, _ := strconv.Atoi(strings.TrimPrefix(rule, "min="))
            if val.Int() < int64(min) {
                errs = append(errs, fmt.Sprintf("%s must be >= %d", f.Name, min))
            }
        }
    }
    return errs
}

func main() {
    s := Signup{Name: "ada", Age: 9}
    fmt.Println(validate(s))

    t := reflect.TypeOf(s)
    fmt.Println(t.Name(), t.Kind(), t.NumField())

    p := reflect.ValueOf(&s).Elem()
    p.FieldByName("Email").SetString("ada@go.dev")
    fmt.Println(s.Email, p.FieldByName("note").CanSet())
    fmt.Println(reflect.TypeFor[map[string][]int]())
}`,
            output: r`[Age must be >= 13 Email is required]
Signup struct 4
ada@go.dev false
map[string][]int`,
            experiments: [
              { label: 'Set a field through a non-pointer', find: '    p := reflect.ValueOf(&s).Elem()', replace: '    p := reflect.ValueOf(s)', explain: 'ValueOf(s) holds a copy, so it isn’t addressable: “panic: reflect: reflect.Value.SetString using unaddressable value”.' },
            ],
          },
        ],
        remember: [
          'TypeOf for types, ValueOf for values.',
          'Need a pointer + Elem() to set.',
          'Only exported fields are settable.',
          'Keep reflection at the edges.',
        ],
        mistake: {
          bad: r`package main

import (
    "fmt"
    "reflect"
)

func main() {
    x := 3
    v := reflect.ValueOf(x)
    v.SetInt(4)
    fmt.Println(x)
}`,
          why: 'v holds a copy of x, so it can’t be set: “panic: reflect: reflect.Value.SetInt using unaddressable value”. Use reflect.ValueOf(&x).Elem().',
          fix: r`package main

import (
    "fmt"
    "reflect"
)

func main() {
    x := 3
    v := reflect.ValueOf(&x).Elem()
    v.SetInt(4)
    fmt.Println(x)
}`,
        },
        quiz: { q: 'How do you make a reflect.Value settable?', options: ['Call MakeSettable', 'Get it from a pointer with .Elem()', 'Use TypeOf', 'Any Value is settable'], answer: 1, why: 'Settable values must be addressable, which means reaching them through a pointer.' },
      },
      {
        id: 'unsafe-cgo',
        title: 'unsafe and cgo',
        tag: 'unsafe.Pointer rules, Sizeof/Alignof/Offsetof, unsafe.String/Slice, cgo costs, when to avoid',
        official: 'https://pkg.go.dev/unsafe',
        intro: 'unsafe steps outside the type system: converting between pointer types, reading struct layouts, zero-copy string/byte conversions. cgo calls C code. Both are sometimes necessary, both give up Go’s safety and portability guarantees, and both are best avoided in application code.',
        points: [
          '`unsafe.Sizeof`, `Alignof`, `Offsetof` are compile-time constants — handy for understanding layout.',
          '`unsafe.Pointer` converts between pointer types, only following the documented patterns (see package docs).',
          '`unsafe.String(ptr, len)`, `unsafe.StringData(s)`, `unsafe.Slice(ptr, len)` replace old header hacks. Never mutate bytes behind a string.',
          'cgo: `import "C"` with a preamble comment. Calls cost tens of nanoseconds and complicate cross-compiling and static builds.',
          'Rules for passing Go pointers to C: C must not keep them after the call (cgo pointer passing rules).',
          'Prefer pure-Go libraries (e.g. modernc.org/sqlite) to keep CGO_ENABLED=0.',
        ],
        deep: [
          {
            h: 'A minimal cgo call',
            text: ['Needs a C compiler and CGO_ENABLED=1, so it won’t run in the Playground.'],
            code: r`package main

/*
#include <stdlib.h>
static int add(int a, int b) { return a + b; }
*/
import "C"
import "fmt"

func main() {
    fmt.Println(C.add(2, 3))
}`,
            run: false,
          },
        ],
        examples: [
          {
            title: 'Struct layout and zero-copy conversions',
            note: 'Field order changes padding: the same fields take 24 or 16 bytes.',
            code: r`package main

import (
    "fmt"
    "unsafe"
)

type Padded struct {
    A bool
    B int64
    C bool
}

type Packed struct {
    B int64
    A bool
    C bool
}

func bytesToString(b []byte) string {
    return unsafe.String(unsafe.SliceData(b), len(b)) // no copy: b must never change afterwards
}

func main() {
    fmt.Println("Padded:", unsafe.Sizeof(Padded{}), "Packed:", unsafe.Sizeof(Packed{}))
    fmt.Println("offset of B in Padded:", unsafe.Offsetof(Padded{}.B), "align:", unsafe.Alignof(int64(0)))

    b := []byte("gopher")
    s := bytesToString(b)
    fmt.Println(s, len(s))

    nums := []int32{1, 2, 3}
    raw := unsafe.Slice((*byte)(unsafe.Pointer(&nums[0])), len(nums)*4)
    fmt.Println(raw)
}`,
            output: r`Padded: 24 Packed: 16
offset of B in Padded: 8 align: 8
gopher 6
[1 0 0 0 2 0 0 0 3 0 0 0]`,
            experiments: [
              { label: 'Mutate after the zero-copy conversion', find: '    fmt.Println(s, len(s))', replace: '    b[0] = \'G\'\n    fmt.Println(s, len(s))', explain: 'The “immutable” string changes to Gopher, because it shares b’s memory. This breaks Go’s string guarantees — exactly why unsafe is unsafe.' },
            ],
          },
        ],
        remember: [
          'Sizeof/Alignof/Offsetof reveal layout.',
          'Order fields large-to-small to cut padding.',
          'unsafe.String/Slice for zero-copy; never mutate afterwards.',
          'Avoid cgo when a pure-Go option exists.',
        ],
        mistake: {
          bad: r`package main

import (
    "fmt"
    "unsafe"
)

func main() {
    x := 42
    p := (*float64)(&x)
    fmt.Println(*p, unsafe.Sizeof(x))
}`,
          why: 'Go won’t convert *int to *float64 directly: “cannot convert &x (value of type *int) to type *float64”. Going through unsafe.Pointer would compile — and reinterpret the bits, not convert the number. Use float64(x).',
          fix: r`package main

import (
    "fmt"
    "unsafe"
)

func main() {
    x := 42
    f := float64(x)
    fmt.Println(f, unsafe.Sizeof(x))
}`,
        },
        quiz: { q: 'Why does field order matter in a struct?', options: ['It doesn’t', 'Alignment padding can change its size', 'GC scans in order', 'JSON order'], answer: 1, why: 'Fields are aligned to their size; mixing small and large fields adds padding.' },
      },
      {
        id: 'compiler',
        title: 'The compiler: SSA, inlining, bounds checks and PGO',
        tag: 'parse → typecheck → IR → SSA → machine code, inlining budget, BCE, -gcflags, GOSSAFUNC, PGO',
        official: 'https://go.dev/src/cmd/compile/README',
        intro: 'gc, the Go compiler, parses and type-checks your code, lowers it to an IR for inlining and escape analysis, then converts each function to SSA form where dozens of passes optimise it before generating machine code. You can watch every stage — and feed it a CPU profile so it optimises the paths that matter (PGO).',
        points: [
          'Pipeline: parse → types2 type-check → IR (inlining, devirtualization, escape analysis) → SSA passes → machine code.',
          'Inlining: small functions (budget ~80 nodes) are copied into callers. `-gcflags=-m` shows “can inline” / “inlining call to”.',
          'Bounds-check elimination: the compiler removes index checks it can prove safe. A hint like `_ = s[3]` before using s[0..3] removes four checks.',
          '`GOSSAFUNC=Fn go build` writes ssa.html showing every pass for that function.',
          'PGO: put a CPU profile at `default.pgo` in the main package; builds use it for hotter inlining and devirtualization (typically 2–14% faster).',
          '`go build -gcflags=-d=ssa/check_bce` reports remaining bounds checks.',
        ],
        deep: [
          {
            h: 'Looking inside',
            text: ['A few commands worth knowing:'],
            code: r`go build -gcflags='-m=2' ./...                # inlining + escape decisions, verbose
go build -gcflags='-d=ssa/check_bce' ./...      # where bounds checks remain
GOSSAFUNC=sum go build prog.go                 # writes ssa.html
go tool objdump -s 'main.sum' ./prog           # final assembly
curl -o default.pgo 'http://localhost:6060/debug/pprof/profile?seconds=30'
go build ./cmd/server                          # picks up default.pgo automatically`,
            lang: 'bash',
          },
        ],
        examples: [
          {
            title: 'Bounds-check elimination you can feel',
            note: 'readBE32hint checks once up front; the plain version may check each index. Results are identical — only the timing differs, so we print the result and a relative check.',
            code: r`package main

import (
    "fmt"
    "testing"
)

//go:noinline
func readPlain(b []byte) uint32 {
    return uint32(b[3]) | uint32(b[2])<<8 | uint32(b[1])<<16 | uint32(b[0])<<24
}

//go:noinline
func readHint(b []byte) uint32 {
    _ = b[3] // one check: proves indexes 0..3 are valid
    return uint32(b[3]) | uint32(b[2])<<8 | uint32(b[1])<<16 | uint32(b[0])<<24
}

func sum(s []int) int {
    total := 0
    for i := range s { // range: no bounds checks needed
        total += s[i]
    }
    return total
}

func main() {
    b := []byte{0xCA, 0xFE, 0xBA, 0xBE}
    fmt.Printf("%#x %#x\n", readPlain(b), readHint(b))
    fmt.Println(sum([]int{1, 2, 3, 4}))

    plain := testing.Benchmark(func(tb *testing.B) {
        for tb.Loop() {
            readPlain(b)
        }
    })
    fmt.Println("benchmark ran:", plain.N > 0)
}`,
            output: r`0xcafebabe 0xcafebabe
10
benchmark ran: true`,
            experiments: [
              { label: 'Pass a short slice', find: '    fmt.Printf("%#x %#x\\n", readPlain(b), readHint(b))', replace: '    fmt.Printf("%#x\\n", readHint(b[:2]))', explain: 'The hint’s single check fires: “panic: runtime error: index out of range [3] with length 2”. BCE never removes safety — it only removes checks it can prove redundant.' },
            ],
          },
        ],
        remember: [
          'parse → types → IR → SSA → asm.',
          '-gcflags=-m for inlining/escape.',
          '_ = s[n] hints remove bounds checks.',
          'default.pgo enables PGO automatically.',
        ],
        mistake: {
          bad: r`package main

import "fmt"

//go:noinline
func first(s []int) int {
    return s[0]
}

func main() {
    fmt.Println(first(nil))
}`,
          why: 'Indexing an empty slice panics: “index out of range [0] with length 0”. Check len(s) first.',
          fix: r`package main

import "fmt"

//go:noinline
func first(s []int) (int, bool) {
    if len(s) == 0 {
        return 0, false
    }
    return s[0], true
}

func main() {
    fmt.Println(first(nil))
}`,
        },
        quiz: { q: 'Where does PGO look for a profile by default?', options: ['~/.pgo', 'default.pgo in the main package directory', 'go.sum', '/tmp/cpu.prof'], answer: 1, why: 'go build uses default.pgo automatically since Go 1.21.' },
      },
    ],
  },
];
