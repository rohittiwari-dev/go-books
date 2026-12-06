// Guided projects: each has goals, a step table, the real-world setup and a
// runnable stdlib-only core with real output, plus stretch goals.
const r = String.raw;

export const partsProjects = [
  {
    part: 'Projects',
    lessons: [
      {
        id: 'proj-logs',
        title: 'Project: a log file analyser',
        tag: 'beginner+ · bufio.Scanner, parsing, maps, sorting, errors',
        official: 'https://pkg.go.dev/bufio#Scanner',
        intro: 'Your first real tool: read a web-server log, skip bad lines with a useful message, and print a report — requests per status, slowest paths, error rate. It practises strings, structs, maps, sorting and error handling, and it’s genuinely useful on real logs.',
        points: [
          'Goal: `loganalyse access.log` (or stdin) prints totals, status counts, slowest paths and skipped lines.',
          'Parse each line into a typed Entry once; never pass raw strings around afterwards.',
          'Read through an io.Reader so files, stdin and test strings all work.',
          'Aggregate with maps, then sort for a stable report.',
          'Practises: strings.Fields, strconv, error wrapping with line numbers, slices.SortFunc.',
        ],
        deep: [
          {
            h: 'Steps',
            text: ['Build it in this order and run it after every step.'],
            table: {
              head: ['Step', 'What to do', 'Concepts'],
              rows: [
                ['1', '`go mod init loganalyse`; take a path from flag.Args() or read os.Stdin', 'modules, flag, io.Reader'],
                ['2', 'Loop with bufio.Scanner, counting line numbers', 'bufio, Scanner.Err'],
                ['3', 'Write `parseLine(string) (Entry, error)`', 'strings.Fields, strconv, errors'],
                ['4', 'Aggregate into a Stats struct with maps', 'maps, structs'],
                ['5', 'Print a sorted, aligned report with text/tabwriter', 'slices.SortFunc, Printf widths'],
                ['6', 'Table-driven tests with strings.NewReader', 'testing'],
              ],
            },
          },
          {
            h: 'Stretch goals',
            text: ['Process huge files concurrently: a reader goroutine feeding a worker pool that parses lines, merging per-worker stats at the end. Add percentiles (p50/p95/p99) per path. Accept gzip input via compress/gzip. Output JSON with -json.'],
          },
        ],
        examples: [
          {
            title: 'The core: parse, aggregate, report',
            note: 'Line 4 is malformed and line 6 has a bad duration; both are reported and skipped.',
            code: r`package main

import (
    "bufio"
    "cmp"
    "fmt"
    "io"
    "maps"
    "slices"
    "strconv"
    "strings"
    "time"
)

type Entry struct {
    Method, Path string
    Status       int
    Took         time.Duration
}

func parseLine(line string) (Entry, error) {
    f := strings.Fields(line)
    if len(f) != 4 {
        return Entry{}, fmt.Errorf("want 4 fields, got %d", len(f))
    }
    status, err := strconv.Atoi(f[2])
    if err != nil {
        return Entry{}, fmt.Errorf("status: %w", err)
    }
    took, err := time.ParseDuration(f[3])
    if err != nil {
        return Entry{}, fmt.Errorf("duration: %w", err)
    }
    return Entry{f[0], f[1], status, took}, nil
}

type Stats struct {
    Total    int
    ByStatus map[int]int
    Slowest  map[string]time.Duration
    Skipped  []string
}

func analyse(r io.Reader) (Stats, error) {
    s := Stats{ByStatus: map[int]int{}, Slowest: map[string]time.Duration{}}
    sc := bufio.NewScanner(r)
    for n := 1; sc.Scan(); n++ {
        e, err := parseLine(sc.Text())
        if err != nil {
            s.Skipped = append(s.Skipped, fmt.Sprintf("line %d: %v", n, err))
            continue
        }
        s.Total++
        s.ByStatus[e.Status]++
        s.Slowest[e.Path] = max(s.Slowest[e.Path], e.Took)
    }
    return s, sc.Err()
}

const logData = ‵GET /api/users 200 12ms
GET /api/users 200 48ms
POST /api/orders 201 130ms
this line is truly broken
GET /api/orders/7 404 3ms
GET /health 200 fast
POST /api/orders 500 900ms
GET /api/users 200 9ms
‵

func main() {
    s, err := analyse(strings.NewReader(logData))
    if err != nil {
        fmt.Println("read error:", err)
        return
    }
    fmt.Println("requests:", s.Total)
    for _, code := range slices.Sorted(maps.Keys(s.ByStatus)) {
        fmt.Printf("  %d  %d\n", code, s.ByStatus[code])
    }
    errors := s.ByStatus[500]
    fmt.Printf("error rate: %.1f%%\n", float64(errors)/float64(s.Total)*100)

    paths := slices.Collect(maps.Keys(s.Slowest))
    slices.SortFunc(paths, func(a, b string) int { return cmp.Compare(s.Slowest[b], s.Slowest[a]) })
    fmt.Println("slowest:")
    for _, p := range paths[:3] {
        fmt.Printf("  %-16s %v\n", p, s.Slowest[p])
    }
    for _, sk := range s.Skipped {
        fmt.Println("skipped", sk)
    }
}`,
            output: r`requests: 6
  200  3
  201  1
  404  1
  500  1
error rate: 16.7%
slowest:
  /api/orders      900ms
  /api/users       48ms
  /api/orders/7    3ms
skipped line 4: want 4 fields, got 5
skipped line 6: duration: time: invalid duration "fast"`,
            experiments: [
              { label: 'Stop on the first bad line', find: '            s.Skipped = append(s.Skipped, fmt.Sprintf("line %d: %v", n, err))\n            continue', replace: '            return s, fmt.Errorf("line %d: %w", n, err)', explain: 'Strict mode: the analyser stops at line 4 with “read error: line 4: want 4 fields, got 5”. Strict vs lenient parsing is a real design decision for log tools.' },
            ],
          },
        ],
        remember: [
          'Parse once into typed structs.',
          'Take io.Reader for testability.',
          'Report skipped lines with numbers.',
          'Sort map keys for stable output.',
        ],
        mistake: {
          bad: r`package main

import (
    "bufio"
    "fmt"
    "strings"
)

func main() {
    sc := bufio.NewScanner(strings.NewReader("a\nb\n"))
    for sc.Scan() {
        fmt.Println(sc.Text)
    }
}`,
          why: 'sc.Text is a method value, not the text. go vet: “fmt.Println arg sc.Text is a func value, not called”. Call it: sc.Text().',
          fix: r`package main

import (
    "bufio"
    "fmt"
    "strings"
)

func main() {
    sc := bufio.NewScanner(strings.NewReader("a\nb\n"))
    for sc.Scan() {
        fmt.Println(sc.Text())
    }
}`,
        },
        quiz: { q: 'Why does analyse take an io.Reader rather than a filename?', options: ['It is faster', 'Files, stdin, gzip streams and test strings all work', 'Go requires it', 'To avoid errors'], answer: 1, why: 'Depending on the interface keeps the code reusable and testable.' },
      },
      {
        id: 'proj-shortener',
        title: 'Project: a URL shortener service',
        tag: 'intermediate · net/http routing, JSON, validation, concurrency-safe store, redirects, tests',
        official: 'https://pkg.go.dev/net/http',
        intro: 'A small but complete web service: POST a URL, get a short code; GET /{code} redirects. It covers routing, JSON, validation, a concurrency-safe store behind an interface, proper status codes, and handler tests with httptest.',
        points: [
          'Goal: `POST /api/links {"url": "…"}` → 201 `{"code": "…", "short": "…"}`; `GET /{code}` → 302 redirect; stats endpoint.',
          'Validate URLs with net/url (scheme http/https, host present).',
          'Store behind an interface: memory now, Postgres or Redis later.',
          'Generate codes from a counter with base62 (no collisions) or random bytes (unguessable).',
          'Practises: Go 1.22 patterns, JSON helpers, atomic counters, httptest.',
        ],
        deep: [
          {
            h: 'Steps',
            text: ['Each step ends with a passing test.'],
            table: {
              head: ['Step', 'What to do', 'Concepts'],
              rows: [
                ['1', 'Define Store interface + memory implementation with a mutex', 'interfaces, sync.Mutex'],
                ['2', 'base62 encoder for IDs', 'strings.Builder, math'],
                ['3', 'POST /api/links handler with validation', 'encoding/json, net/url'],
                ['4', 'GET /{code} redirect + hit counter', 'http.Redirect, PathValue'],
                ['5', 'Middleware: logging, recovery, request IDs', 'middleware'],
                ['6', 'http.Server with timeouts + graceful shutdown', 'signal.NotifyContext'],
              ],
            },
          },
          {
            h: 'Stretch goals',
            text: ['Swap in a Postgres store (pgx + sqlc) and run integration tests with a container. Add per-IP rate limiting with x/time/rate. Expose Prometheus metrics. Add custom aliases and expiry. Deploy as a distroless container.'],
          },
        ],
        examples: [
          {
            title: 'The core service, tested end to end',
            note: 'All requests go through httptest; the redirect’s Location header shows where the browser would go.',
            code: r`package main

import (
    "encoding/json"
    "fmt"
    "net/http"
    "net/http/httptest"
    "net/url"
    "strings"
    "sync"
)

const alphabet = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ"

func base62(n uint64) string {
    if n == 0 {
        return "0"
    }
    var b []byte
    for n > 0 {
        b = append([]byte{alphabet[n%62]}, b...)
        n /= 62
    }
    return string(b)
}

type Store struct {
    mu    sync.Mutex
    next  uint64
    links map[string]string
    hits  map[string]int
}

func (s *Store) Add(u string) string {
    s.mu.Lock()
    defer s.mu.Unlock()
    s.next++
    code := base62(s.next + 100000)
    s.links[code] = u
    return code
}

func (s *Store) Resolve(code string) (string, bool) {
    s.mu.Lock()
    defer s.mu.Unlock()
    u, ok := s.links[code]
    if ok {
        s.hits[code]++
    }
    return u, ok
}

func routes(s *Store) http.Handler {
    mux := http.NewServeMux()
    mux.HandleFunc("POST /api/links", func(w http.ResponseWriter, r *http.Request) {
        var in struct{ URL string ‵json:"url"‵ }
        if err := json.NewDecoder(r.Body).Decode(&in); err != nil {
            http.Error(w, ‵{"error":"bad json"}‵, http.StatusBadRequest)
            return
        }
        u, err := url.Parse(in.URL)
        if err != nil || (u.Scheme != "http" && u.Scheme != "https") || u.Host == "" {
            http.Error(w, ‵{"error":"invalid url"}‵, http.StatusUnprocessableEntity)
            return
        }
        code := s.Add(u.String())
        w.Header().Set("Content-Type", "application/json")
        w.WriteHeader(http.StatusCreated)
        json.NewEncoder(w).Encode(map[string]string{"code": code, "short": "https://go.sk/" + code})
    })
    mux.HandleFunc("GET /{code}", func(w http.ResponseWriter, r *http.Request) {
        u, ok := s.Resolve(r.PathValue("code"))
        if !ok {
            http.NotFound(w, r)
            return
        }
        http.Redirect(w, r, u, http.StatusFound)
    })
    mux.HandleFunc("GET /api/links/{code}/stats", func(w http.ResponseWriter, r *http.Request) {
        s.mu.Lock()
        defer s.mu.Unlock()
        fmt.Fprintf(w, ‵{"hits":%d}‵, s.hits[r.PathValue("code")])
    })
    return mux
}

func main() {
    h := routes(&Store{links: map[string]string{}, hits: map[string]int{}})
    call := func(method, path, body string) *httptest.ResponseRecorder {
        rec := httptest.NewRecorder()
        h.ServeHTTP(rec, httptest.NewRequest(method, path, strings.NewReader(body)))
        return rec
    }
    rec := call("POST", "/api/links", ‵{"url":"https://go.dev/doc/effective_go"}‵)
    fmt.Print(rec.Code, " ", rec.Body.String())
    fmt.Println(call("POST", "/api/links", ‵{"url":"ftp://nope"}‵).Code)

    r1 := call("GET", "/q0V", "")
    call("GET", "/q0V", "")
    fmt.Println(r1.Code, r1.Header().Get("Location"))
    fmt.Println(call("GET", "/api/links/q0V/stats", "").Body.String())
    fmt.Println(call("GET", "/missing", "").Code)
}`,
            output: r`201 {"code":"q0V","short":"https://go.sk/q0V"}
422
302 https://go.dev/doc/effective_go
{"hits":2}
404`,
            experiments: [
              { label: 'Accept any scheme', find: '|| (u.Scheme != "http" && u.Scheme != "https") ', replace: '', explain: 'ftp://nope is now accepted with 201 — and so would javascript: URLs be, if they had a host. Validate schemes on anything you redirect to.' },
            ],
          },
        ],
        remember: [
          'Validate input URLs strictly.',
          'Store behind an interface.',
          '201 + JSON on create, 302 on redirect, 404 unknown.',
          'Test handlers with httptest.',
        ],
        mistake: {
          bad: r`package main

import (
    "fmt"
    "net/url"
)

func main() {
    u := url.Parse("https://go.dev")
    fmt.Println(u.Host)
}`,
          why: 'url.Parse returns (*URL, error): “assignment mismatch: 1 variable but url.Parse returns 2 values”.',
          fix: r`package main

import (
    "fmt"
    "net/url"
)

func main() {
    u, err := url.Parse("https://go.dev")
    if err != nil {
        fmt.Println(err)
        return
    }
    fmt.Println(u.Host)
}`,
        },
        quiz: { q: 'Which status should a short link redirect use if the target may change later?', options: ['301', '302', '200', '404'], answer: 1, why: '302 (Found) isn’t cached permanently by browsers, unlike 301.' },
      },
      {
        id: 'proj-crawler',
        title: 'Project: a concurrent web crawler',
        tag: 'intermediate · goroutines, channels, worker pools, dedup with mutex, depth limits, context',
        official: 'https://go.dev/tour/concurrency/10',
        intro: 'The classic Go Tour exercise grown up: crawl pages concurrently, never fetch a URL twice, respect a depth limit and a concurrency limit, and stop cleanly on cancellation. A fake fetcher makes it deterministic; swap in net/http for the real thing.',
        points: [
          'Goal: crawl from a seed to depth N with at most K concurrent fetches; print each page once.',
          'Fetcher interface: fake for tests, HTTP + html tokenizer (golang.org/x/net/html) for real.',
          'Visited set under a mutex (check-and-mark atomically).',
          'Bound concurrency with a semaphore; WaitGroup tracks outstanding work.',
          'Practises: recursion with goroutines, sync, context cancellation, sorted output.',
        ],
        deep: [
          {
            h: 'Steps',
            text: ['Start sequential, then add concurrency.'],
            table: {
              head: ['Step', 'What to do', 'Concepts'],
              rows: [
                ['1', 'Fetcher interface + fake map-based implementation', 'interfaces'],
                ['2', 'Sequential recursive crawl with depth', 'recursion'],
                ['3', 'Goroutine per link + WaitGroup', 'goroutines, wg.Go'],
                ['4', 'Visited set with a mutex', 'sync.Mutex'],
                ['5', 'Semaphore for max concurrency + ctx cancel', 'channels, context'],
                ['6', 'Real fetcher: http.Client with timeout, robots.txt, same-host filter', 'net/http, net/url'],
              ],
            },
          },
          {
            h: 'Stretch goals',
            text: ['Per-host rate limiting. Persist the frontier so a crawl can resume. Extract titles with x/net/html. Expose progress over a /status endpoint. Benchmark different concurrency limits.'],
          },
        ],
        examples: [
          {
            title: 'Crawler core with a fake web',
            note: 'peak shows the concurrency limit holding. Results are sorted for stable output because completion order varies.',
            code: r`package main

import (
    "context"
    "fmt"
    "slices"
    "sync"
    "sync/atomic"
    "time"
)

type Fetcher interface {
    Fetch(ctx context.Context, url string) (title string, links []string, err error)
}

type fakeWeb map[string]struct {
    title string
    links []string
}

func (f fakeWeb) Fetch(ctx context.Context, url string) (string, []string, error) {
    select {
    case <-time.After(5 * time.Millisecond):
    case <-ctx.Done():
        return "", nil, ctx.Err()
    }
    if p, ok := f[url]; ok {
        return p.title, p.links, nil
    }
    return "", nil, fmt.Errorf("404 %s", url)
}

type Crawler struct {
    f       Fetcher
    sem     chan struct{}
    mu      sync.Mutex
    seen    map[string]bool
    results []string
    active, peak atomic.Int32
    wg      sync.WaitGroup
}

func (c *Crawler) visit(url string) bool {
    c.mu.Lock()
    defer c.mu.Unlock()
    if c.seen[url] {
        return false
    }
    c.seen[url] = true
    return true
}

func (c *Crawler) crawl(ctx context.Context, url string, depth int) {
    if depth <= 0 || !c.visit(url) {
        return
    }
    c.wg.Go(func() {
        c.sem <- struct{}{}
        n := c.active.Add(1)
        for p := c.peak.Load(); n > p && !c.peak.CompareAndSwap(p, n); p = c.peak.Load() {
        }
        title, links, err := c.f.Fetch(ctx, url)
        c.active.Add(-1)
        <-c.sem

        c.mu.Lock()
        if err != nil {
            c.results = append(c.results, "ERR "+err.Error())
        } else {
            c.results = append(c.results, fmt.Sprintf("%s (%s)", url, title))
        }
        c.mu.Unlock()
        for _, l := range links {
            c.crawl(ctx, l, depth-1)
        }
    })
}

func main() {
    web := fakeWeb{
        "go.dev/":         {"The Go Programming Language", []string{"go.dev/doc/", "go.dev/blog/", "go.dev/play/"}},
        "go.dev/doc/":     {"Documentation", []string{"go.dev/", "go.dev/doc/effective_go", "go.dev/ref/spec"}},
        "go.dev/blog/":    {"The Go Blog", []string{"go.dev/", "go.dev/blog/go1.27"}},
        "go.dev/ref/spec": {"The Go Specification", nil},
        "go.dev/doc/effective_go": {"Effective Go", nil},
    }
    c := &Crawler{f: web, sem: make(chan struct{}, 3), seen: map[string]bool{}}
    c.crawl(context.Background(), "go.dev/", 3)
    c.wg.Wait()
    slices.Sort(c.results)
    for _, r := range c.results {
        fmt.Println(r)
    }
    fmt.Println("pages:", len(c.results), "peak concurrency <= 3:", c.peak.Load() <= 3)
}`,
            output: r`ERR 404 go.dev/blog/go1.27
ERR 404 go.dev/play/
go.dev/ (The Go Programming Language)
go.dev/blog/ (The Go Blog)
go.dev/doc/ (Documentation)
go.dev/doc/effective_go (Effective Go)
go.dev/ref/spec (The Go Specification)
pages: 7 peak concurrency <= 3: true`,
            experiments: [
              { label: 'Remove the visited check', find: '    if depth <= 0 || !c.visit(url) {', replace: '    if depth <= 0 {', explain: 'Pages link back to go.dev/, so the same pages are fetched again and again until the depth limit: duplicates appear in the output. The visited set is what makes crawling a graph (not a tree) work.' },
            ],
          },
        ],
        remember: [
          'Visited check-and-mark under one lock.',
          'Semaphore bounds concurrent fetches.',
          'WaitGroup tracks recursive work.',
          'Fake fetchers make crawlers testable.',
        ],
        mistake: {
          bad: r`package main

import (
    "fmt"
    "sync"
)

func main() {
    var wg sync.WaitGroup
    seen := map[string]bool{}
    for _, u := range []string{"a", "b", "a"} {
        wg.Go(func() {
            seen[u] = true
        })
    }
    wg.Wait()
    fmt.Println(len(seen))
}`,
          why: 'Several goroutines write the map without a lock: a data race that can crash with “concurrent map writes”. Guard the map with a mutex. (Tip: go run -race finds this.)',
          fix: r`package main

import (
    "fmt"
    "sync"
)

func main() {
    var wg sync.WaitGroup
    var mu sync.Mutex
    seen := map[string]bool{}
    for _, u := range []string{"a", "b", "a"} {
        wg.Go(func() {
            mu.Lock()
            seen[u] = true
            mu.Unlock()
        })
    }
    wg.Wait()
    fmt.Println(len(seen))
}`,
        },
        quiz: { q: 'Why must “check if seen” and “mark seen” happen under the same lock?', options: ['Style', 'Otherwise two goroutines can both see “not seen” and fetch the page twice', 'Speed', 'Maps require it'], answer: 1, why: 'Check-then-act must be atomic to avoid duplicate work.' },
      },
      {
        id: 'proj-chat',
        title: 'Project: a TCP chat server',
        tag: 'intermediate · net.Listener, goroutine per client, broadcast hub, select, nicknames, slow clients',
        official: 'https://pkg.go.dev/net',
        intro: 'A multi-user chat over raw TCP: connect with `nc localhost 9000`, pick a nickname, and every message is broadcast to everyone else. The design is the classic Go hub: one goroutine owns the client set and receives join/leave/message events on channels — no mutex needed.',
        points: [
          'Goal: join/leave announcements, /nick and /who commands, broadcast to others.',
          'Hub goroutine owns the clients map; connections talk to it over channels (share memory by communicating).',
          'Each client has a buffered outbound channel and a writer goroutine; full buffer = drop or disconnect slow clients.',
          'Read loop per connection with bufio.Scanner; set deadlines to drop idle clients.',
          'Practises: net, goroutines, select, channel ownership, clean shutdown.',
        ],
        deep: [
          {
            h: 'Steps',
            text: ['Test manually with several `nc` terminals, and automatically with net.Pipe or a :0 listener.'],
            table: {
              head: ['Step', 'What to do', 'Concepts'],
              rows: [
                ['1', 'Accept loop; echo lines back', 'net.Listen, Accept'],
                ['2', 'Hub with join/leave/broadcast channels', 'select, channel ownership'],
                ['3', 'Per-client writer goroutine with buffered channel', 'backpressure'],
                ['4', 'Commands: /nick, /who, /quit', 'strings.Cut, switch'],
                ['5', 'Idle timeouts with SetReadDeadline', 'deadlines'],
                ['6', 'Graceful shutdown: close listener, notify clients', 'context, WaitGroup'],
              ],
            },
          },
          {
            h: 'Stretch goals',
            text: ['Rooms (#go, #random). Message history for new joiners. TLS with crypto/tls. A WebSocket front end. Persist messages to SQLite.'],
          },
        ],
        examples: [
          {
            title: 'Hub + clients over real local TCP',
            note: 'Three scripted clients connect; we print what ada receives. Joins are sequenced so output is deterministic.',
            code: r`package main

import (
    "bufio"
    "fmt"
    "net"
    "strings"
    "time"
)

type client struct {
    nick string
    out  chan string
}

type hub struct {
    join, leave chan *client
    msgs        chan [2]string // from, text
}

func (h *hub) run() {
    clients := map[*client]bool{}
    send := func(except *client, line string) {
        for c := range clients {
            if c == except {
                continue
            }
            select {
            case c.out <- line:
            default: // slow client: drop
            }
        }
    }
    for {
        select {
        case c := <-h.join:
            clients[c] = true
            send(c, "* "+c.nick+" joined")
        case c := <-h.leave:
            delete(clients, c)
            close(c.out)
            send(nil, "* "+c.nick+" left")
        case m := <-h.msgs:
            for c := range clients {
                if c.nick != m[0] {
                    select {
                    case c.out <- m[0] + ": " + m[1]:
                    default:
                    }
                }
            }
        }
    }
}

func serve(h *hub, conn net.Conn) {
    defer conn.Close()
    sc := bufio.NewScanner(conn)
    if !sc.Scan() {
        return
    }
    c := &client{nick: strings.TrimSpace(sc.Text()), out: make(chan string, 16)}
    go func() {
        for line := range c.out {
            fmt.Fprintln(conn, line)
        }
    }()
    h.join <- c
    for sc.Scan() {
        text := sc.Text()
        if text == "/quit" {
            break
        }
        h.msgs <- [2]string{c.nick, text}
    }
    h.leave <- c
}

func dial(addr, nick string) net.Conn {
    conn, err := net.Dial("tcp", addr)
    if err != nil {
        panic(err)
    }
    fmt.Fprintln(conn, nick)
    time.Sleep(20 * time.Millisecond) // let the join land before the next step
    return conn
}

func main() {
    h := &hub{join: make(chan *client), leave: make(chan *client), msgs: make(chan [2]string)}
    go h.run()
    ln, _ := net.Listen("tcp", "127.0.0.1:0")
    go func() {
        for {
            conn, err := ln.Accept()
            if err != nil {
                return
            }
            go serve(h, conn)
        }
    }()
    addr := ln.Addr().String()

    ada := dial(addr, "ada")
    bob := dial(addr, "bob")
    fmt.Fprintln(bob, "hi ada!")
    time.Sleep(20 * time.Millisecond)
    cy := dial(addr, "cy")
    fmt.Fprintln(cy, "hello everyone")
    time.Sleep(20 * time.Millisecond)
    fmt.Fprintln(bob, "/quit")
    time.Sleep(20 * time.Millisecond)

    ada.SetReadDeadline(time.Now().Add(100 * time.Millisecond))
    sc := bufio.NewScanner(ada)
    for sc.Scan() {
        fmt.Println("ada sees:", sc.Text())
    }
    ln.Close()
}`,
            output: r`ada sees: * bob joined
ada sees: bob: hi ada!
ada sees: * cy joined
ada sees: cy: hello everyone
ada sees: * bob left`,
            experiments: [],
          },
        ],
        remember: [
          'Hub goroutine owns shared state.',
          'Per-client buffered outbound channel + writer.',
          'Drop or kick slow clients.',
          'Deadlines for idle connections.',
        ],
        mistake: {
          bad: r`package main

import "fmt"

type hub struct{ join chan string }

func main() {
    h := hub{}
    go func() { fmt.Println(<-h.join) }()
    h.join <- "ada"
}`,
          why: 'h.join was never made, so it’s a nil channel: send and receive block forever → “all goroutines are asleep - deadlock!”. Initialise with make.',
          fix: r`package main

import "fmt"

type hub struct{ join chan string }

func main() {
    h := hub{join: make(chan string)}
    done := make(chan struct{})
    go func() { fmt.Println(<-h.join); close(done) }()
    h.join <- "ada"
    <-done
}`,
        },
        quiz: { q: 'Why does the hub not need a mutex around its clients map?', options: ['Maps are thread-safe', 'Only the hub goroutine touches it; others send events on channels', 'It does need one', 'Because of GOMAXPROCS'], answer: 1, why: 'Confining state to one goroutine avoids shared-memory races entirely.' },
      },
      {
        id: 'proj-jobqueue',
        title: 'Project: a job queue with retries',
        tag: 'advanced · worker pool, retries with backoff, dead-letter queue, context, graceful drain, metrics',
        official: 'https://pkg.go.dev/context',
        intro: 'Background work — emails, thumbnails, webhooks — goes into a queue processed by workers. This project builds the core of a production queue: N workers, per-job timeouts, retries with exponential backoff, a dead-letter list for jobs that keep failing, and a graceful drain on shutdown.',
        points: [
          'Goal: Submit(job) returns quickly; workers process with retries; failures after max attempts go to a DLQ.',
          'Each attempt gets a context with a timeout; workers stop when the queue context is cancelled.',
          'Backoff: base × 2^attempt (+ jitter in production).',
          'Shutdown: stop accepting, let workers finish queued jobs, then return stats.',
          'Practises: worker pools, context, errors.Is, atomics, structured concurrency.',
        ],
        deep: [
          {
            h: 'Steps',
            text: ['Keep the queue in memory first; persistence comes later.'],
            table: {
              head: ['Step', 'What to do', 'Concepts'],
              rows: [
                ['1', 'Job type + buffered channel queue + N workers', 'channels, wg.Go'],
                ['2', 'Per-attempt timeout with context.WithTimeout', 'context'],
                ['3', 'Retries with exponential backoff', 'time, loops'],
                ['4', 'Dead-letter list + stats with atomics', 'sync/atomic'],
                ['5', 'Close(): stop intake, drain, wait', 'graceful shutdown'],
                ['6', 'HTTP endpoint to enqueue + /metrics', 'net/http, expvar'],
              ],
            },
          },
          {
            h: 'Stretch goals',
            text: ['Persist jobs in Postgres using SELECT … FOR UPDATE SKIP LOCKED (or use River). Add priorities and scheduled jobs. Idempotency keys so retries don’t double-send. Trace each job with OpenTelemetry.'],
          },
        ],
        examples: [
          {
            title: 'Workers, retries, DLQ and drain',
            note: 'Job 3 always fails and ends in the dead-letter queue; job 2 fails twice then succeeds. Stats are deterministic.',
            code: r`package main

import (
    "context"
    "errors"
    "fmt"
    "slices"
    "sync"
    "sync/atomic"
    "time"
)

type Job struct {
    ID      int
    Run     func(ctx context.Context, attempt int) error
}

type Queue struct {
    jobs     chan Job
    wg       sync.WaitGroup
    maxTries int
    base     time.Duration
    ok, retried atomic.Int32
    mu       sync.Mutex
    dlq      []string
}

func NewQueue(workers, maxTries int) *Queue {
    q := &Queue{jobs: make(chan Job, 100), maxTries: maxTries, base: time.Millisecond}
    for range workers {
        q.wg.Go(q.worker)
    }
    return q
}

func (q *Queue) worker() {
    for job := range q.jobs {
        var err error
        for attempt := 1; attempt <= q.maxTries; attempt++ {
            ctx, cancel := context.WithTimeout(context.Background(), 50*time.Millisecond)
            err = job.Run(ctx, attempt)
            cancel()
            if err == nil {
                q.ok.Add(1)
                break
            }
            if attempt < q.maxTries {
                q.retried.Add(1)
                time.Sleep(q.base << attempt) // exponential backoff
            }
        }
        if err != nil {
            q.mu.Lock()
            q.dlq = append(q.dlq, fmt.Sprintf("job %d: %v", job.ID, err))
            q.mu.Unlock()
        }
    }
}

func (q *Queue) Submit(j Job) { q.jobs <- j }

func (q *Queue) Close() {
    close(q.jobs) // stop intake; workers drain what's left
    q.wg.Wait()
}

func main() {
    q := NewQueue(3, 3)
    for id := 1; id <= 6; id++ {
        q.Submit(Job{ID: id, Run: func(ctx context.Context, attempt int) error {
            switch {
            case id == 3:
                return errors.New("smtp: connection refused")
            case id == 2 && attempt < 3:
                return errors.New("temporary")
            case id == 5:
                select {
                case <-time.After(time.Second):
                    return nil
                case <-ctx.Done():
                    return ctx.Err()
                }
            }
            return nil
        }})
    }
    q.Close()
    slices.Sort(q.dlq)
    fmt.Println("succeeded:", q.ok.Load(), "retries:", q.retried.Load())
    for _, d := range q.dlq {
        fmt.Println("DLQ", d)
    }
}`,
            output: r`succeeded: 4 retries: 6
DLQ job 3: smtp: connection refused
DLQ job 5: context deadline exceeded`,
            experiments: [
              { label: 'Allow only one attempt', find: '    q := NewQueue(3, 3)', replace: '    q := NewQueue(3, 1)', explain: 'No retries: job 2’s temporary failure now lands in the DLQ too. Retries turn transient errors into successes.' },
            ],
          },
        ],
        remember: [
          'Bounded workers reading a channel.',
          'Per-attempt timeouts via context.',
          'Exponential backoff; DLQ after max tries.',
          'Close = stop intake, drain, wait.',
        ],
        mistake: {
          bad: r`package main

import (
    "fmt"
    "time"
)

func main() {
    base := time.Millisecond
    for attempt := 1; attempt <= 3; attempt++ {
        fmt.Println(base << attempt)
    }
    fmt.Println(base * 1.5)
}`,
          why: '1.5 isn’t an integer, and Duration is an int64: “1.5 (untyped float constant) truncated to int64”. Use integer math (base * 3 / 2).',
          fix: r`package main

import (
    "fmt"
    "time"
)

func main() {
    base := time.Millisecond
    for attempt := 1; attempt <= 3; attempt++ {
        fmt.Println(base << attempt)
    }
    fmt.Println(base * 3 / 2)
}`,
        },
        quiz: { q: 'What is a dead-letter queue for?', options: ['Fast jobs', 'Jobs that failed after all retries, kept for inspection', 'Cancelled contexts', 'Logging'], answer: 1, why: 'It stops poison jobs retrying forever while keeping them visible.' },
      },
      {
        id: 'proj-cli',
        title: 'Project: a todo CLI with JSON storage',
        tag: 'beginner+ · flag subcommands, encoding/json, files, atomic writes, testable run()',
        official: 'https://pkg.go.dev/flag',
        intro: 'A practical first CLI: `todo add "buy milk"`, `todo list`, `todo done 2`. It stores tasks in a JSON file with atomic writes (write temp file, rename), so a crash never corrupts your list. The run(args, stdout) structure makes every command testable.',
        points: [
          'Goal: add, list (with -all), done N, rm N; data in ~/.todo.json (configurable with -file).',
          'Load → mutate → save; save atomically via os.CreateTemp + os.Rename.',
          'Subcommands with flag.NewFlagSet.',
          'Friendly errors (“no task 7”), exit code 1 on failure.',
          'Practises: JSON, files, flag, errors, testing with t.TempDir().',
        ],
        deep: [
          {
            h: 'Steps',
            text: ['Write a test for each command as you add it.'],
            table: {
              head: ['Step', 'What to do', 'Concepts'],
              rows: [
                ['1', 'Task struct + load/save JSON', 'encoding/json, os.ReadFile'],
                ['2', 'Atomic save: temp file in same dir + rename', 'os.CreateTemp, os.Rename'],
                ['3', 'run(args, stdout) with add/list', 'flag.FlagSet, io.Writer'],
                ['4', 'done/rm with index validation', 'strconv, errors'],
                ['5', 'Tests using t.TempDir()', 'testing'],
                ['6', 'Release builds for 3 OSes; install with go install', 'GOOS/GOARCH'],
              ],
            },
          },
          {
            h: 'Stretch goals',
            text: ['Due dates with natural-language parsing. Colour output (respect NO_COLOR). Sync to a gist. Interactive TUI with Bubble Tea. Shell completion.'],
          },
        ],
        examples: [
          {
            title: 'The whole CLI, driven by a script',
            note: 'Runs in a temp directory. Each line is one invocation, like typing commands in a shell.',
            code: r`package main

import (
    "encoding/json"
    "errors"
    "flag"
    "fmt"
    "io"
    "os"
    "path/filepath"
    "strconv"
    "strings"
)

type Task struct {
    Title string ‵json:"title"‵
    Done  bool   ‵json:"done"‵
}

func load(path string) ([]Task, error) {
    data, err := os.ReadFile(path)
    if errors.Is(err, os.ErrNotExist) {
        return nil, nil
    }
    if err != nil {
        return nil, err
    }
    var tasks []Task
    return tasks, json.Unmarshal(data, &tasks)
}

func save(path string, tasks []Task) error {
    data, err := json.MarshalIndent(tasks, "", "  ")
    if err != nil {
        return err
    }
    tmp, err := os.CreateTemp(filepath.Dir(path), ".todo-*")
    if err != nil {
        return err
    }
    defer os.Remove(tmp.Name())
    if _, err := tmp.Write(data); err != nil {
        tmp.Close()
        return err
    }
    if err := tmp.Close(); err != nil {
        return err
    }
    return os.Rename(tmp.Name(), path) // atomic replace
}

func run(file string, args []string, out io.Writer) error {
    if len(args) == 0 {
        return errors.New("usage: todo add|list|done|rm")
    }
    tasks, err := load(file)
    if err != nil {
        return err
    }
    index := func(s string) (int, error) {
        n, err := strconv.Atoi(s)
        if err != nil || n < 1 || n > len(tasks) {
            return 0, fmt.Errorf("no task %s", s)
        }
        return n - 1, nil
    }
    switch args[0] {
    case "add":
        tasks = append(tasks, Task{Title: strings.Join(args[1:], " ")})
    case "list":
        fs := flag.NewFlagSet("list", flag.ContinueOnError)
        all := fs.Bool("all", false, "include done tasks")
        fs.Parse(args[1:])
        for i, t := range tasks {
            if t.Done && !*all {
                continue
            }
            mark := " "
            if t.Done {
                mark = "x"
            }
            fmt.Fprintf(out, "%d [%s] %s\n", i+1, mark, t.Title)
        }
        return nil
    case "done", "rm":
        if len(args) < 2 {
            return errors.New(args[0] + " needs a task number")
        }
        i, err := index(args[1])
        if err != nil {
            return err
        }
        if args[0] == "done" {
            tasks[i].Done = true
        } else {
            tasks = append(tasks[:i], tasks[i+1:]...)
        }
    default:
        return fmt.Errorf("unknown command %q", args[0])
    }
    return save(file, tasks)
}

func main() {
    dir, _ := os.MkdirTemp("", "todo")
    defer os.RemoveAll(dir)
    file := filepath.Join(dir, "todo.json")

    for _, line := range []string{
        "add learn goroutines", "add write tests", "add ship it",
        "done 1", "list", "list -all", "rm 2", "done 9", "list -all",
    } {
        fmt.Println("$ todo", line)
        if err := run(file, strings.Fields(line), os.Stdout); err != nil {
            fmt.Println("error:", err)
        }
    }
    data, _ := os.ReadFile(file)
    fmt.Println(strings.Count(string(data), "title"), "tasks on disk")
}`,
            output: r`$ todo add learn goroutines
$ todo add write tests
$ todo add ship it
$ todo done 1
$ todo list
2 [ ] write tests
3 [ ] ship it
$ todo list -all
1 [x] learn goroutines
2 [ ] write tests
3 [ ] ship it
$ todo rm 2
$ todo done 9
error: no task 9
$ todo list -all
1 [x] learn goroutines
2 [ ] ship it
2 tasks on disk`,
            experiments: [
              { label: 'Write the file directly', find: '    return os.Rename(tmp.Name(), path) // atomic replace', replace: '    return os.WriteFile(path, data, 0o644)', explain: 'Output is identical — until the process dies mid-write and leaves half a JSON file. Temp file + rename means readers see either the old or the new file, never a mix.' },
            ],
          },
        ],
        remember: [
          'Load → mutate → save.',
          'Atomic writes: temp file + rename.',
          'run(args, out) keeps commands testable.',
          'Validate user-supplied indexes.',
        ],
        mistake: {
          bad: r`package main

import (
    "encoding/json"
    "fmt"
)

type Task struct {
    title string
    done  bool
}

func main() {
    data, _ := json.Marshal([]Task{{"buy milk", false}})
    fmt.Println(string(data))
}`,
          why: 'Unexported fields are skipped by encoding/json, so every task saves as {}. Capitalise the fields (and add json tags for lower-case keys).',
          fix: r`package main

import (
    "encoding/json"
    "fmt"
)

type Task struct {
    Title string ‵json:"title"‵
    Done  bool   ‵json:"done"‵
}

func main() {
    data, _ := json.Marshal([]Task{{"buy milk", false}})
    fmt.Println(string(data))
}`,
        },
        quiz: { q: 'Why write to a temp file and rename?', options: ['Rename is faster', 'Rename is atomic, so the file is never half-written', 'JSON requires it', 'To save disk space'], answer: 1, why: 'On POSIX filesystems rename within a directory replaces the file atomically.' },
      },
    ],
  },
];
