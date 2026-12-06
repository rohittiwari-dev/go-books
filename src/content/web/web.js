// Web & networking.
const r = String.raw;

export const partsWeb = [
  {
    part: 'Web & networking',
    lessons: [
      {
        id: 'http-server',
        title: 'HTTP servers and Go 1.22 routing',
        tag: 'http.HandleFunc, ServeMux patterns, methods, {id} wildcards, r.PathValue, httptest',
        official: 'https://go.dev/blog/routing-enhancements',
        intro: 'net/http is production-grade out of the box: each request runs in its own goroutine, and since Go 1.22 the standard ServeMux understands methods and path wildcards. For most APIs you no longer need a third-party router.',
        points: [
          'Handlers implement `ServeHTTP(w http.ResponseWriter, r *http.Request)`; `http.HandlerFunc` adapts plain functions.',
          'Patterns: `"GET /users/{id}"`, `"POST /users"`, `"/static/{path...}"` (rest of path), `"GET /{$}"` (exact root).',
          '`r.PathValue("id")` reads wildcards. The most specific pattern wins; conflicting patterns panic at registration.',
          'Wrong method → automatic 405 with an Allow header; no match → 404.',
          'Write the status with `w.WriteHeader(code)` before the body; headers must be set before that.',
          '`httptest.NewRecorder()` + `mux.ServeHTTP(rec, req)` tests handlers without a network.',
        ],
        examples: [
          {
            title: 'A tiny router, exercised with httptest',
            note: 'No port is opened: httptest records each response so we can print it.',
            code: r`package main

import (
    "fmt"
    "net/http"
    "net/http/httptest"
    "strings"
)

func newMux() *http.ServeMux {
    mux := http.NewServeMux()
    mux.HandleFunc("GET /{$}", func(w http.ResponseWriter, r *http.Request) {
        fmt.Fprint(w, "home")
    })
    mux.HandleFunc("GET /users/{id}", func(w http.ResponseWriter, r *http.Request) {
        fmt.Fprintf(w, "user %s", r.PathValue("id"))
    })
    mux.HandleFunc("POST /users", func(w http.ResponseWriter, r *http.Request) {
        w.WriteHeader(http.StatusCreated)
        fmt.Fprint(w, "created")
    })
    mux.HandleFunc("GET /files/{path...}", func(w http.ResponseWriter, r *http.Request) {
        fmt.Fprintf(w, "file %q", r.PathValue("path"))
    })
    return mux
}

func main() {
    mux := newMux()
    for _, req := range []string{
        "GET /", "GET /users/42", "POST /users", "DELETE /users/42",
        "GET /files/docs/a.txt", "GET /nope",
    } {
        method, path, _ := strings.Cut(req, " ")
        rec := httptest.NewRecorder()
        mux.ServeHTTP(rec, httptest.NewRequest(method, path, nil))
        body := strings.TrimSpace(rec.Body.String())
        fmt.Printf("%-22s %d %s\n", req, rec.Code, body)
    }
}`,
            output: r`GET /                  200 home
GET /users/42          200 user 42
POST /users            201 created
DELETE /users/42       405 Method Not Allowed
GET /files/docs/a.txt  200 file "docs/a.txt"
GET /nope              404 404 page not found`,
            experiments: [
              { label: 'Register a conflicting pattern', find: '    return mux\n}', replace: '    mux.HandleFunc("GET /users/{name}", func(w http.ResponseWriter, r *http.Request) {})\n    return mux\n}', explain: 'Two patterns match exactly the same requests, so registration panics: “pattern "GET /users/{name}" … conflicts with pattern "GET /users/{id}"”.' },
            ],
          },
        ],
        remember: [
          '"METHOD /path/{wildcard}" patterns since Go 1.22.',
          'r.PathValue reads wildcards.',
          'Set headers, then WriteHeader, then body.',
          'httptest for handler tests.',
        ],
        mistake: {
          bad: r`package main

import (
    "fmt"
    "net/http"
    "net/http/httptest"
)

func hello(w http.ResponseWriter) {
    fmt.Fprint(w, "hi")
}

func main() {
    mux := http.NewServeMux()
    mux.HandleFunc("/", hello)
    rec := httptest.NewRecorder()
    mux.ServeHTTP(rec, httptest.NewRequest("GET", "/", nil))
    fmt.Println(rec.Body)
}`,
          why: 'A handler func must take (http.ResponseWriter, *http.Request) — even if you don’t use the request.',
          fix: r`package main

import (
    "fmt"
    "net/http"
    "net/http/httptest"
)

func hello(w http.ResponseWriter, r *http.Request) {
    fmt.Fprint(w, "hi")
}

func main() {
    mux := http.NewServeMux()
    mux.HandleFunc("/", hello)
    rec := httptest.NewRecorder()
    mux.ServeHTTP(rec, httptest.NewRequest("GET", "/", nil))
    fmt.Println(rec.Body)
}`,
        },
        quiz: { q: 'A route is registered as "GET /items/{id}". What happens on DELETE /items/3?', options: ['404', '405 Method Not Allowed', 'It calls the GET handler', 'Panic'], answer: 1, why: 'The path matches but the method doesn’t, so ServeMux replies 405 with an Allow header.' },
      },
      {
        id: 'middleware',
        title: 'Middleware',
        tag: 'func(http.Handler) http.Handler, logging, recovery, auth, chaining, context values',
        official: 'https://pkg.go.dev/net/http#Handler',
        intro: 'Middleware is just a function that takes a handler and returns a new handler that does something before and/or after calling it. Logging, panic recovery, authentication, CORS and timeouts are all written this way and stacked like onion layers.',
        points: [
          'Signature: `func(next http.Handler) http.Handler`.',
          'To see the status code, wrap the ResponseWriter in a struct that records WriteHeader.',
          'Recovery middleware: defer + recover, then respond 500 instead of dropping the connection.',
          'Pass request-scoped data down with `r.WithContext(context.WithValue(...))`.',
          'Order matters: the first middleware in the chain sees the request first and the response last.',
          'Go 1.25 adds `http.CrossOriginProtection` for CSRF defence; `http.TimeoutHandler` and `http.MaxBytesHandler` are built in.',
        ],
        examples: [
          {
            title: 'Logging, recovery and auth',
            note: 'chain applies middleware so the first listed is outermost.',
            code: r`package main

import (
    "context"
    "fmt"
    "net/http"
    "net/http/httptest"
)

type ctxKey string

type statusRecorder struct {
    http.ResponseWriter
    status int
}

func (s *statusRecorder) WriteHeader(code int) {
    s.status = code
    s.ResponseWriter.WriteHeader(code)
}

func logging(next http.Handler) http.Handler {
    return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
        rec := &statusRecorder{ResponseWriter: w, status: 200}
        next.ServeHTTP(rec, r)
        fmt.Printf("log: %s %s -> %d\n", r.Method, r.URL.Path, rec.status)
    })
}

func recovery(next http.Handler) http.Handler {
    return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
        defer func() {
            if err := recover(); err != nil {
                http.Error(w, "internal error", http.StatusInternalServerError)
            }
        }()
        next.ServeHTTP(w, r)
    })
}

func auth(next http.Handler) http.Handler {
    return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
        token := r.Header.Get("Authorization")
        if token != "Bearer s3cret" {
            http.Error(w, "unauthorized", http.StatusUnauthorized)
            return
        }
        ctx := context.WithValue(r.Context(), ctxKey("user"), "ada")
        next.ServeHTTP(w, r.WithContext(ctx))
    })
}

func chain(h http.Handler, mws ...func(http.Handler) http.Handler) http.Handler {
    for i := len(mws) - 1; i >= 0; i-- {
        h = mws[i](h)
    }
    return h
}

func main() {
    mux := http.NewServeMux()
    mux.HandleFunc("GET /me", func(w http.ResponseWriter, r *http.Request) {
        fmt.Fprintf(w, "hello %s", r.Context().Value(ctxKey("user")))
    })
    mux.HandleFunc("GET /boom", func(w http.ResponseWriter, r *http.Request) {
        panic("bug")
    })
    app := chain(mux, logging, recovery, auth)

    for _, tc := range []struct{ path, token string }{
        {"/me", "Bearer s3cret"}, {"/me", ""}, {"/boom", "Bearer s3cret"},
    } {
        req := httptest.NewRequest("GET", tc.path, nil)
        req.Header.Set("Authorization", tc.token)
        rec := httptest.NewRecorder()
        app.ServeHTTP(rec, req)
        fmt.Printf("   body: %q\n", rec.Body.String())
    }
}`,
            output: r`log: GET /me -> 200
   body: "hello ada"
log: GET /me -> 401
   body: "unauthorized\n"
log: GET /boom -> 500
   body: "internal error\n"`,
            experiments: [
              { label: 'Remove the recovery middleware', find: '    app := chain(mux, logging, recovery, auth)', replace: '    app := chain(mux, logging, auth)', explain: 'Now the panic in /boom escapes ServeHTTP. A real http.Server would recover per-connection and log it; here nothing does, so the program crashes with “panic: bug”.' },
            ],
          },
        ],
        remember: [
          'Middleware = func(http.Handler) http.Handler.',
          'Wrap ResponseWriter to capture status.',
          'Recover panics into 500s.',
          'First in chain = outermost layer.',
        ],
        mistake: {
          bad: r`package main

import (
    "fmt"
    "net/http"
    "net/http/httptest"
)

func requireJSON(next http.Handler) http.Handler {
    return func(w http.ResponseWriter, r *http.Request) {
        next.ServeHTTP(w, r)
    }
}

func main() {
    h := requireJSON(http.NotFoundHandler())
    rec := httptest.NewRecorder()
    h.ServeHTTP(rec, httptest.NewRequest("GET", "/", nil))
    fmt.Println(rec.Code)
}`,
          why: 'A plain func literal isn’t an http.Handler. Convert it: return http.HandlerFunc(func(w, r) {…}).',
          fix: r`package main

import (
    "fmt"
    "net/http"
    "net/http/httptest"
)

func requireJSON(next http.Handler) http.Handler {
    return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
        next.ServeHTTP(w, r)
    })
}

func main() {
    h := requireJSON(http.NotFoundHandler())
    rec := httptest.NewRecorder()
    h.ServeHTTP(rec, httptest.NewRequest("GET", "/", nil))
    fmt.Println(rec.Code)
}`,
        },
        quiz: { q: 'chain(mux, logging, auth): which runs first on a request?', options: ['mux', 'auth', 'logging', 'Random'], answer: 2, why: 'logging wraps everything else, so it sees the request first and the response last.' },
      },
      {
        id: 'json-api',
        title: 'Building a JSON REST API',
        tag: 'decode requests, validate, encode responses, error envelopes, MaxBytesReader, status codes',
        official: 'https://go.dev/doc/tutorial/web-service-gin',
        intro: 'A JSON API handler does the same few things every time: limit and decode the body, validate, do the work, encode the response with the right status. Write small helpers for those steps and your handlers become short and uniform.',
        points: [
          'Limit bodies: `r.Body = http.MaxBytesReader(w, r.Body, 1<<20)`.',
          'Decode with `json.NewDecoder(r.Body)` and `DisallowUnknownFields()`; answer 400 on errors.',
          'Validate explicitly and return 422 with field errors.',
          'Set `Content-Type: application/json` before WriteHeader; encode with json.NewEncoder(w).',
          'Consistent error envelope: `{"error": "…"}`. Never leak internal error text for 500s.',
          'Guard shared state with a mutex — handlers run concurrently.',
        ],
        examples: [
          {
            title: 'A todo API with helpers',
            note: 'writeJSON and readJSON keep each handler to a few lines.',
            code: r`package main

import (
    "encoding/json"
    "fmt"
    "net/http"
    "net/http/httptest"
    "strconv"
    "strings"
    "sync"
)

type Todo struct {
    ID    int    ‵json:"id"‵
    Title string ‵json:"title"‵
    Done  bool   ‵json:"done"‵
}

type store struct {
    mu     sync.Mutex
    nextID int
    todos  map[int]Todo
}

func writeJSON(w http.ResponseWriter, status int, v any) {
    w.Header().Set("Content-Type", "application/json")
    w.WriteHeader(status)
    json.NewEncoder(w).Encode(v)
}

func readJSON(w http.ResponseWriter, r *http.Request, dst any) error {
    r.Body = http.MaxBytesReader(w, r.Body, 1<<20)
    dec := json.NewDecoder(r.Body)
    dec.DisallowUnknownFields()
    return dec.Decode(dst)
}

func (s *store) create(w http.ResponseWriter, r *http.Request) {
    var in struct {
        Title string ‵json:"title"‵
    }
    if err := readJSON(w, r, &in); err != nil {
        writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
        return
    }
    if strings.TrimSpace(in.Title) == "" {
        writeJSON(w, http.StatusUnprocessableEntity, map[string]string{"error": "title is required"})
        return
    }
    s.mu.Lock()
    s.nextID++
    t := Todo{ID: s.nextID, Title: in.Title}
    s.todos[t.ID] = t
    s.mu.Unlock()
    writeJSON(w, http.StatusCreated, t)
}

func (s *store) get(w http.ResponseWriter, r *http.Request) {
    id, err := strconv.Atoi(r.PathValue("id"))
    if err != nil {
        writeJSON(w, http.StatusBadRequest, map[string]string{"error": "bad id"})
        return
    }
    s.mu.Lock()
    t, ok := s.todos[id]
    s.mu.Unlock()
    if !ok {
        writeJSON(w, http.StatusNotFound, map[string]string{"error": "not found"})
        return
    }
    writeJSON(w, http.StatusOK, t)
}

func main() {
    s := &store{todos: map[int]Todo{}}
    mux := http.NewServeMux()
    mux.HandleFunc("POST /todos", s.create)
    mux.HandleFunc("GET /todos/{id}", s.get)

    do := func(method, path, body string) {
        rec := httptest.NewRecorder()
        mux.ServeHTTP(rec, httptest.NewRequest(method, path, strings.NewReader(body)))
        fmt.Printf("%s %s -> %d %s", method, path, rec.Code, rec.Body.String())
    }
    do("POST", "/todos", ‵{"title": "learn Go"}‵)
    do("POST", "/todos", ‵{"title": ""}‵)
    do("POST", "/todos", ‵{"titel": "typo"}‵)
    do("GET", "/todos/1", "")
    do("GET", "/todos/9", "")
    do("GET", "/todos/abc", "")
}`,
            output: r`POST /todos -> 201 {"id":1,"title":"learn Go","done":false}
POST /todos -> 422 {"error":"title is required"}
POST /todos -> 400 {"error":"json: unknown field \"titel\""}
GET /todos/1 -> 200 {"id":1,"title":"learn Go","done":false}
GET /todos/9 -> 404 {"error":"not found"}
GET /todos/abc -> 400 {"error":"bad id"}`,
            experiments: [
              { label: 'Set the header after WriteHeader', find: '    w.Header().Set("Content-Type", "application/json")\n    w.WriteHeader(status)', replace: '    w.WriteHeader(status)\n    w.Header().Set("Content-Type", "application/json")', explain: 'Headers are sent with WriteHeader, so setting Content-Type afterwards silently does nothing. (The output looks the same here because httptest only shows the body — check rec.Header() to see it missing.)' },
            ],
          },
        ],
        remember: [
          'Limit, decode, validate, act, encode.',
          'Headers before WriteHeader.',
          '400 bad JSON, 422 invalid, 404 missing, 201 created.',
          'Handlers are concurrent: lock shared state.',
        ],
        mistake: {
          bad: r`package main

import (
    "encoding/json"
    "fmt"
    "strings"
)

type Req struct{ Title string }

func main() {
    var in Req
    err := json.NewDecoder(strings.NewReader(‵{"Title":"x"}‵)).Decode(in)
    fmt.Println(in, err)
}`,
          why: 'Decode needs a pointer to fill in. go vet: “call of Decode passes non-pointer”.',
          fix: r`package main

import (
    "encoding/json"
    "fmt"
    "strings"
)

type Req struct{ Title string }

func main() {
    var in Req
    err := json.NewDecoder(strings.NewReader(‵{"Title":"x"}‵)).Decode(&in)
    fmt.Println(in, err)
}`,
        },
        quiz: { q: 'Which status fits “valid JSON, but title is empty”?', options: ['400', '404', '422', '500'], answer: 2, why: '422 Unprocessable Entity: the syntax is fine but the content fails validation.' },
      },
      {
        id: 'http-client',
        title: 'HTTP clients done right',
        tag: 'http.Client timeouts, NewRequestWithContext, closing bodies, status checks, retries',
        official: 'https://pkg.go.dev/net/http#Client',
        intro: 'http.Get is handy for scripts, but the default client has no timeout — a slow server can hang your program forever. Production code uses a configured http.Client, attaches a context, always closes the body, and checks the status code.',
        points: [
          'Create one `&http.Client{Timeout: 10 * time.Second}` and reuse it; it pools connections.',
          '`http.NewRequestWithContext(ctx, "GET", url, nil)` for per-request deadlines and cancellation.',
          '`defer resp.Body.Close()` — and read the body to completion so the connection can be reused.',
          'Non-2xx responses are not errors: check `resp.StatusCode` yourself.',
          'Retry only idempotent requests, with backoff and jitter, and respect Retry-After.',
          '`httptest.NewServer` spins up a real local server for client tests.',
        ],
        examples: [
          {
            title: 'A client with timeouts, status checks and a retry',
            note: 'The test server fails the first call with 503 and then succeeds; the /slow endpoint exceeds the client timeout.',
            code: r`package main

import (
    "context"
    "errors"
    "fmt"
    "io"
    "net/http"
    "net/http/httptest"
    "sync/atomic"
    "time"
)

func fetch(ctx context.Context, c *http.Client, url string) (string, error) {
    req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
    if err != nil {
        return "", err
    }
    resp, err := c.Do(req)
    if err != nil {
        return "", err
    }
    defer resp.Body.Close()
    body, err := io.ReadAll(resp.Body)
    if err != nil {
        return "", err
    }
    if resp.StatusCode != http.StatusOK {
        return "", fmt.Errorf("status %d", resp.StatusCode)
    }
    return string(body), nil
}

func withRetry(attempts int, f func() (string, error)) (string, error) {
    var err error
    for i := range attempts {
        var s string
        if s, err = f(); err == nil {
            return s, nil
        }
        fmt.Printf("attempt %d failed: %v\n", i+1, err)
        time.Sleep(time.Duration(i+1) * 10 * time.Millisecond)
    }
    return "", err
}

func main() {
    var calls atomic.Int32
    srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
        switch r.URL.Path {
        case "/flaky":
            if calls.Add(1) == 1 {
                w.WriteHeader(http.StatusServiceUnavailable)
                return
            }
            fmt.Fprint(w, "ok after retry")
        case "/slow":
            time.Sleep(300 * time.Millisecond)
        }
    }))
    defer srv.Close()

    client := &http.Client{Timeout: 100 * time.Millisecond}
    ctx := context.Background()

    out, err := withRetry(3, func() (string, error) { return fetch(ctx, client, srv.URL+"/flaky") })
    fmt.Println(out, err)

    _, err = fetch(ctx, client, srv.URL+"/slow")
    var ne interface{ Timeout() bool }
    fmt.Println("timeout:", errors.As(err, &ne) && ne.Timeout())
}`,
            output: r`attempt 1 failed: status 503
ok after retry <nil>
timeout: true`,
            experiments: [],
          },
        ],
        remember: [
          'Never use a client without a timeout.',
          'NewRequestWithContext + client.Do.',
          'defer resp.Body.Close().',
          'Check StatusCode; retry idempotent calls only.',
        ],
        mistake: {
          bad: r`package main

import (
    "fmt"
    "net/http"
)

func main() {
    resp, err := http.Get("http://localhost:1/")
    defer resp.Body.Close()
    if err != nil {
        fmt.Println("error")
        return
    }
}`,
          why: 'If Get fails, resp is nil and the deferred Close panics. go vet: “using resp before checking for errors”. Check err first, then defer Close.',
          fix: r`package main

import (
    "fmt"
    "net/http"
)

func main() {
    resp, err := http.Get("http://localhost:1/")
    if err != nil {
        fmt.Println("request failed")
        return
    }
    defer resp.Body.Close()
}`,
        },
        quiz: { q: 'What timeout does http.DefaultClient have?', options: ['30s', '10s', 'None', '1 minute'], answer: 2, why: 'Zero means no timeout. Always configure your own client.' },
      },
      {
        id: 'tcp',
        title: 'TCP servers and the net package',
        tag: 'net.Listen, Accept loop, goroutine per connection, deadlines, bufio framing, net.Pipe',
        official: 'https://pkg.go.dev/net',
        intro: 'Below HTTP is plain TCP. net.Listen returns a Listener; each Accept gives a net.Conn, which is an io.Reader and io.Writer. The classic Go server is a loop that accepts connections and handles each in its own goroutine.',
        points: [
          '`ln, _ := net.Listen("tcp", ":9000")`; `conn, _ := ln.Accept()`; `go handle(conn)`.',
          'Listen on ":0" to get a free port (`ln.Addr()`), ideal for tests.',
          'Frame messages yourself: lines with bufio, or length prefixes with encoding/binary.',
          'Set deadlines with `conn.SetDeadline(time.Now().Add(d))` so dead clients don’t pin goroutines.',
          '`net.Pipe()` gives an in-memory, synchronous connection pair — perfect for protocol tests.',
          'The runtime’s netpoller (epoll/kqueue) parks blocked goroutines, so blocking-style code scales to many connections.',
        ],
        examples: [
          {
            title: 'A line-based echo server with a tiny protocol',
            note: 'The server runs on a random local port; the client sends three commands and prints the replies.',
            code: r`package main

import (
    "bufio"
    "fmt"
    "net"
    "strings"
)

func handle(conn net.Conn) {
    defer conn.Close()
    sc := bufio.NewScanner(conn)
    for sc.Scan() {
        cmd, arg, _ := strings.Cut(sc.Text(), " ")
        switch strings.ToUpper(cmd) {
        case "ECHO":
            fmt.Fprintln(conn, arg)
        case "UPPER":
            fmt.Fprintln(conn, strings.ToUpper(arg))
        case "QUIT":
            fmt.Fprintln(conn, "bye")
            return
        default:
            fmt.Fprintln(conn, "ERR unknown command")
        }
    }
}

func main() {
    ln, err := net.Listen("tcp", "127.0.0.1:0")
    if err != nil {
        panic(err)
    }
    defer ln.Close()
    go func() {
        for {
            conn, err := ln.Accept()
            if err != nil {
                return
            }
            go handle(conn)
        }
    }()

    conn, err := net.Dial("tcp", ln.Addr().String())
    if err != nil {
        panic(err)
    }
    defer conn.Close()
    replies := bufio.NewScanner(conn)
    for _, line := range []string{"ECHO hello gopher", "UPPER shout", "JUMP", "QUIT"} {
        fmt.Fprintln(conn, line)
        replies.Scan()
        fmt.Printf("%-18s => %s\n", line, replies.Text())
    }
}`,
            output: r`ECHO hello gopher  => hello gopher
UPPER shout        => SHOUT
JUMP               => ERR unknown command
QUIT               => bye`,
            experiments: [
              { label: 'Send without a newline', find: '        fmt.Fprintln(conn, line)', replace: '        fmt.Fprint(conn, line)', explain: 'The server’s Scanner waits for a newline that never comes, and the client waits for a reply: both block forever (the sandbox times out). Framing matters.' },
            ],
          },
        ],
        remember: [
          'Listen, Accept loop, go handle(conn).',
          'Port 0 for tests.',
          'Frame your messages.',
          'Deadlines stop dead clients.',
        ],
        mistake: {
          bad: r`package main

import (
    "fmt"
    "net"
)

func main() {
    a, b := net.Pipe()
    a.Write("ping")
    buf := make([]byte, 4)
    b.Read(buf)
    fmt.Println(string(buf))
}`,
          why: 'Conn.Write takes []byte, not a string. (And net.Pipe is synchronous, so the write must also happen in another goroutine.)',
          fix: r`package main

import (
    "fmt"
    "net"
)

func main() {
    a, b := net.Pipe()
    go a.Write([]byte("ping"))
    buf := make([]byte, 4)
    b.Read(buf)
    fmt.Println(string(buf))
}`,
        },
        quiz: { q: 'Why can Go servers use one goroutine per connection?', options: ['Goroutines are OS threads', 'Goroutines are cheap and the netpoller parks blocked ones', 'TCP is fast', 'They can’t'], answer: 1, why: 'Blocked network I/O parks the goroutine; the thread runs others.' },
      },
      {
        id: 'html-template',
        title: 'Server-rendered HTML with html/template',
        tag: 'contextual auto-escaping, layouts with define/block, template.HTML, XSS',
        official: 'https://pkg.go.dev/html/template',
        intro: 'html/template has the same syntax as text/template but understands HTML, attributes, URLs, CSS and JavaScript contexts. It escapes data for each context automatically, making cross-site scripting hard to write by accident.',
        points: [
          'Same actions as text/template: `{{.Name}}`, `{{range}}`, `{{if}}`, `{{template "name" .}}`, `{{block}}`.',
          'Escaping depends on where the value appears: element text, attribute, href (javascript: URLs are neutralised), script.',
          '`template.HTML(s)` marks trusted HTML — never use it on user input.',
          'Parse templates once at startup (template.ParseFS with embed) and execute per request.',
          'Execute into a bytes.Buffer first, so a template error doesn’t leave a half-written 200 response.',
          'Pair with htmx or plain forms for interactive apps without a JS framework.',
        ],
        examples: [
          {
            title: 'Auto-escaping in different contexts',
            note: 'The same malicious input is rendered safely in text, an attribute and a link.',
            code: r`package main

import (
    "html/template"
    "os"
)

const page = ‵{{define "layout"}}<h1>{{.Title}}</h1>
{{block "content" .}}{{end}}{{end}}
{{define "content"}}<ul>
{{range .Comments}}  <li title="{{.Author}}"><a href="{{.Link}}">{{.Author}}</a>: {{.Text}}</li>
{{end}}</ul>
{{.Footer}}{{end}}‵

type Comment struct{ Author, Text, Link string }

func main() {
    t := template.Must(template.New("page").Parse(page))
    data := map[string]any{
        "Title": "Comments & <Replies>",
        "Comments": []Comment{
            {"ada", "Go is great", "https://go.dev"},
            {‵"><script>alert(1)</script>‵, "<b>bold?</b>", "javascript:alert(1)"},
        },
        "Footer": template.HTML("<footer>trusted footer</footer>"),
    }
    if err := t.ExecuteTemplate(os.Stdout, "layout", data); err != nil {
        panic(err)
    }
}`,
            output: r`<h1>Comments &amp; &lt;Replies&gt;</h1>
<ul>
  <li title="ada"><a href="https://go.dev">ada</a>: Go is great</li>
  <li title="&#34;&gt;&lt;script&gt;alert(1)&lt;/script&gt;"><a href="#ZgotmplZ">&#34;&gt;&lt;script&gt;alert(1)&lt;/script&gt;</a>: &lt;b&gt;bold?&lt;/b&gt;</li>
</ul>
<footer>trusted footer</footer>`,
            experiments: [
              { label: 'Switch to text/template', find: '    "html/template"', replace: '    "text/template"', explain: 'It doesn’t compile: template.HTML only exists in html/template. Remove the Footer line and it would run — and emit the <script> tag unescaped. That’s why HTML must use html/template.' },
            ],
          },
        ],
        remember: [
          'html/template escapes by context.',
          'template.HTML only for trusted content.',
          'Parse once, execute per request.',
          'Render to a buffer, then write.',
        ],
        mistake: {
          bad: r`package main

import (
    "html/template"
    "os"
)

func main() {
    t := template.Must(template.New("x").Parse("<p>{{.Name}</p>"))
    t.Execute(os.Stdout, map[string]string{"Name": "go"})
}`,
          why: 'Unclosed action: {{.Name} is missing a brace, so Parse fails and template.Must panics with the parse error.',
          fix: r`package main

import (
    "html/template"
    "os"
)

func main() {
    t := template.Must(template.New("x").Parse("<p>{{.Name}}</p>"))
    t.Execute(os.Stdout, map[string]string{"Name": "go"})
}`,
        },
        quiz: { q: 'A user sets their link to javascript:alert(1). What does html/template put in href?', options: ['The same string', '#ZgotmplZ (a safe placeholder)', 'An empty string', 'It panics'], answer: 1, why: 'Unsafe URL schemes in URL contexts are replaced with #ZgotmplZ.' },
      },
      {
        id: 'graceful-shutdown',
        title: 'Production servers: timeouts and graceful shutdown',
        tag: 'http.Server fields, ReadHeaderTimeout, Shutdown(ctx), signal.NotifyContext, health checks',
        official: 'https://pkg.go.dev/net/http#Server.Shutdown',
        intro: 'http.ListenAndServe with no timeouts is fine for demos. In production, configure an http.Server with timeouts, and on SIGTERM stop accepting new connections while letting in-flight requests finish — that’s Server.Shutdown.',
        points: [
          'Set `ReadHeaderTimeout` (Slowloris defence), `ReadTimeout`, `WriteTimeout`, `IdleTimeout`.',
          '`ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)` turns signals into cancellation.',
          '`srv.Shutdown(ctx)` closes listeners, waits for active requests, then returns; ListenAndServe returns http.ErrServerClosed.',
          'Give shutdown its own timeout (e.g. 10s) so a stuck request can’t block forever.',
          'Expose /healthz (liveness) and /readyz (readiness); flip readiness to failing at shutdown start.',
          'Kubernetes sends SIGTERM, waits terminationGracePeriodSeconds, then SIGKILL.',
        ],
        deep: [
          {
            h: 'The main function of a real service',
            text: ['This is the shape almost every Go service’s main ends up with.'],
            code: r`func main() {
    ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
    defer stop()

    srv := &http.Server{
        Addr:              ":8080",
        Handler:           routes(),
        ReadHeaderTimeout: 5 * time.Second,
        ReadTimeout:       15 * time.Second,
        WriteTimeout:      30 * time.Second,
        IdleTimeout:       2 * time.Minute,
    }
    go func() {
        if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
            log.Fatal(err)
        }
    }()

    <-ctx.Done()
    shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
    defer cancel()
    if err := srv.Shutdown(shutdownCtx); err != nil {
        log.Printf("forced shutdown: %v", err)
    }
}`,
            run: false,
          },
        ],
        examples: [
          {
            title: 'Shutdown waits for in-flight requests',
            note: 'A request taking 100ms is running when Shutdown starts. It completes successfully; new connections are refused.',
            code: r`package main

import (
    "context"
    "errors"
    "fmt"
    "io"
    "net"
    "net/http"
    "time"
)

func main() {
    mux := http.NewServeMux()
    mux.HandleFunc("/work", func(w http.ResponseWriter, r *http.Request) {
        time.Sleep(100 * time.Millisecond)
        fmt.Fprint(w, "finished work")
    })
    srv := &http.Server{Handler: mux, ReadHeaderTimeout: time.Second}
    ln, _ := net.Listen("tcp", "127.0.0.1:0")
    url := "http://" + ln.Addr().String()

    served := make(chan error, 1)
    go func() { served <- srv.Serve(ln) }()

    result := make(chan string, 1)
    go func() {
        resp, err := http.Get(url + "/work")
        if err != nil {
            result <- "error: " + err.Error()
            return
        }
        defer resp.Body.Close()
        b, _ := io.ReadAll(resp.Body)
        result <- string(b)
    }()

    time.Sleep(30 * time.Millisecond) // let the request start
    ctx, cancel := context.WithTimeout(context.Background(), time.Second)
    defer cancel()
    fmt.Println("shutdown:", srv.Shutdown(ctx))
    fmt.Println("in-flight:", <-result)
    fmt.Println("serve returned ErrServerClosed:", errors.Is(<-served, http.ErrServerClosed))

    _, err := http.Get(url + "/work")
    fmt.Println("new request refused:", err != nil)
}`,
            output: r`shutdown: <nil>
in-flight: finished work
serve returned ErrServerClosed: true
new request refused: true`,
            experiments: [
              { label: 'Use Close instead of Shutdown', find: '    fmt.Println("shutdown:", srv.Shutdown(ctx))', replace: '    _ = ctx\n    fmt.Println("close:", srv.Close())', explain: 'Close drops active connections immediately, so the in-flight request fails with an EOF-style error instead of “finished work”.' },
            ],
          },
        ],
        remember: [
          'Always set ReadHeaderTimeout.',
          'signal.NotifyContext for SIGTERM.',
          'Shutdown drains; Close drops.',
          'Bound shutdown with its own timeout.',
        ],
        mistake: {
          bad: r`package main

import (
    "context"
    "fmt"
    "net/http"
    "time"
)

func main() {
    srv := &http.Server{Addr: "127.0.0.1:0"}
    ctx, _ := context.WithTimeout(context.Background(), time.Second)
    fmt.Println(srv.Shutdown(ctx))
}`,
          why: 'The cancel function is discarded. go vet: “the cancel function returned by context.WithTimeout should be called”.',
          fix: r`package main

import (
    "context"
    "fmt"
    "net/http"
    "time"
)

func main() {
    srv := &http.Server{Addr: "127.0.0.1:0"}
    ctx, cancel := context.WithTimeout(context.Background(), time.Second)
    defer cancel()
    fmt.Println(srv.Shutdown(ctx))
}`,
        },
        quiz: { q: 'What does srv.Shutdown do with requests already running?', options: ['Kills them', 'Lets them finish (until ctx expires)', 'Restarts them', 'Ignores them and returns'], answer: 1, why: 'Shutdown stops accepting, then waits for active connections to go idle.' },
      },
    ],
  },
];
