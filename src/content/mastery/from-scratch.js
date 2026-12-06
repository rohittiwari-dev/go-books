// Mastery: build it from scratch.
const r = String.raw;

export const partsMastery = [
  {
    part: 'Mastery: build it from scratch',
    lessons: [
      {
        id: 'build-lru',
        title: 'Build an LRU cache',
        tag: 'container/list, map + doubly linked list, O(1) get/put, generics, concurrency safety',
        official: 'https://pkg.go.dev/container/list',
        intro: 'An LRU (least recently used) cache evicts the entry untouched for the longest when it’s full. The classic design pairs a hash map (key → list element) with a doubly linked list ordered by recency. Both operations are O(1). We make it generic and safe for concurrent use.',
        points: [
          'Map gives O(1) lookup of the list element; the list gives O(1) move-to-front and remove-from-back.',
          'Get: on hit, move the element to the front.',
          'Put: update and move to front if present; otherwise insert at front, and evict the back if over capacity.',
          'container/list stores `any`; wrap it in a generic type so callers get static types.',
          'A single mutex is fine to start; shard by key hash for heavy contention.',
          'Production caches add TTLs, metrics (hits/misses) and size-based limits.',
        ],
        examples: [
          {
            title: 'A generic, thread-safe LRU',
            note: 'Capacity 2: touching “a” makes “b” the least recently used, so adding “c” evicts “b”.',
            code: r`package main

import (
    "container/list"
    "fmt"
    "sync"
)

type entry[K comparable, V any] struct {
    key K
    val V
}

type LRU[K comparable, V any] struct {
    mu    sync.Mutex
    cap   int
    ll    *list.List
    items map[K]*list.Element
    OnEvict func(K, V)
}

func NewLRU[K comparable, V any](capacity int) *LRU[K, V] {
    return &LRU[K, V]{cap: capacity, ll: list.New(), items: make(map[K]*list.Element)}
}

func (c *LRU[K, V]) Get(k K) (V, bool) {
    c.mu.Lock()
    defer c.mu.Unlock()
    if el, ok := c.items[k]; ok {
        c.ll.MoveToFront(el)
        return el.Value.(*entry[K, V]).val, true
    }
    var zero V
    return zero, false
}

func (c *LRU[K, V]) Put(k K, v V) {
    c.mu.Lock()
    defer c.mu.Unlock()
    if el, ok := c.items[k]; ok {
        el.Value.(*entry[K, V]).val = v
        c.ll.MoveToFront(el)
        return
    }
    c.items[k] = c.ll.PushFront(&entry[K, V]{k, v})
    if c.ll.Len() > c.cap {
        oldest := c.ll.Back()
        c.ll.Remove(oldest)
        e := oldest.Value.(*entry[K, V])
        delete(c.items, e.key)
        if c.OnEvict != nil {
            c.OnEvict(e.key, e.val)
        }
    }
}

func (c *LRU[K, V]) Keys() []K {
    c.mu.Lock()
    defer c.mu.Unlock()
    var keys []K
    for el := c.ll.Front(); el != nil; el = el.Next() {
        keys = append(keys, el.Value.(*entry[K, V]).key)
    }
    return keys
}

func main() {
    c := NewLRU[string, int](2)
    c.OnEvict = func(k string, v int) { fmt.Println("evicted", k, v) }
    c.Put("a", 1)
    c.Put("b", 2)
    c.Get("a")
    c.Put("c", 3)
    _, okB := c.Get("b")
    a, okA := c.Get("a")
    fmt.Println(okB, a, okA, c.Keys())

    var wg sync.WaitGroup
    big := NewLRU[int, int](100)
    for g := range 8 {
        wg.Go(func() {
            for i := range 1000 {
                big.Put(g*1000+i, i)
                big.Get(i)
            }
        })
    }
    wg.Wait()
    fmt.Println("size bounded:", len(big.Keys()) == 100)
}`,
            output: r`evicted b 2
false 1 true [a c]
size bounded: true`,
            experiments: [
              { label: 'Forget to move on Get', find: '        c.ll.MoveToFront(el)\n        return el.Value.(*entry[K, V]).val, true', replace: '        return el.Value.(*entry[K, V]).val, true', explain: 'Without the move, Get doesn’t refresh recency, so this becomes FIFO: adding “c” evicts “a” instead of “b”.' },
            ],
          },
        ],
        remember: [
          'Map + doubly linked list = O(1) LRU.',
          'Get moves to front; Put evicts from back.',
          'Wrap container/list in generics.',
          'Lock (or shard) for concurrency.',
        ],
        mistake: {
          bad: r`package main

import (
    "container/list"
    "fmt"
)

func main() {
    l := list.New()
    l.PushBack(42)
    n := l.Front().Value + 1
    fmt.Println(n)
}`,
          why: 'list.Element.Value is `any`; assert the type first: l.Front().Value.(int) + 1.',
          fix: r`package main

import (
    "container/list"
    "fmt"
)

func main() {
    l := list.New()
    l.PushBack(42)
    n := l.Front().Value.(int) + 1
    fmt.Println(n)
}`,
        },
        quiz: { q: 'Which pair of structures gives O(1) LRU operations?', options: ['Slice + sort', 'Hash map + doubly linked list', 'Binary tree', 'Two slices'], answer: 1, why: 'The map finds the node; the list reorders and evicts in constant time.' },
      },
      {
        id: 'build-router',
        title: 'Build an HTTP router',
        tag: 'path segment trie, wildcards, method dispatch, 404 vs 405, http.Handler, context params',
        official: 'https://pkg.go.dev/net/http#ServeMux',
        intro: 'Go 1.22’s ServeMux does all this for you — which makes it a great thing to build yourself and compare. A router splits paths into segments, stores routes in a trie with literal and parameter children, and dispatches by method.',
        points: [
          'Trie node: literal children map, one param child (":id"), and handlers per method.',
          'Matching prefers literal segments over parameters (specificity), like ServeMux.',
          'If the path matches but the method doesn’t: 405 with an Allow header. No path match: 404.',
          'Store captured params in the request context (ServeMux uses r.SetPathValue / r.PathValue).',
          'Implementing ServeHTTP makes the router an http.Handler — composable with middleware.',
          'Real routers add catch-all segments, trailing-slash rules and route conflict detection.',
        ],
        examples: [
          {
            title: 'A trie router with params, 404 and 405',
            note: '/users/me is a literal and wins over /users/:id; params are stored with r.SetPathValue so handlers use r.PathValue, just like ServeMux.',
            code: r`package main

import (
    "fmt"
    "net/http"
    "net/http/httptest"
    "slices"
    "strings"
)

type node struct {
    children map[string]*node
    param    *node
    name     string
    handlers map[string]http.HandlerFunc
}

func newNode() *node { return &node{children: map[string]*node{}, handlers: map[string]http.HandlerFunc{}} }

type Router struct{ root *node }

func NewRouter() *Router { return &Router{root: newNode()} }

func segments(path string) []string {
    return strings.FieldsFunc(path, func(r rune) bool { return r == '/' })
}

func (rt *Router) Handle(method, path string, h http.HandlerFunc) {
    n := rt.root
    for _, seg := range segments(path) {
        if strings.HasPrefix(seg, ":") {
            if n.param == nil {
                n.param = newNode()
                n.param.name = seg[1:]
            }
            n = n.param
            continue
        }
        if n.children[seg] == nil {
            n.children[seg] = newNode()
        }
        n = n.children[seg]
    }
    n.handlers[method] = h
}

func (rt *Router) ServeHTTP(w http.ResponseWriter, r *http.Request) {
    n := rt.root
    params := map[string]string{}
    for _, seg := range segments(r.URL.Path) {
        if child, ok := n.children[seg]; ok {
            n = child
        } else if n.param != nil {
            params[n.param.name] = seg
            n = n.param
        } else {
            http.NotFound(w, r)
            return
        }
    }
    h, ok := n.handlers[r.Method]
    if !ok {
        if len(n.handlers) == 0 {
            http.NotFound(w, r)
            return
        }
        var allow []string
        for m := range n.handlers {
            allow = append(allow, m)
        }
        slices.Sort(allow)
        w.Header().Set("Allow", strings.Join(allow, ", "))
        http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
        return
    }
    for k, v := range params {
        r.SetPathValue(k, v)
    }
    h(w, r)
}

func main() {
    rt := NewRouter()
    rt.Handle("GET", "/users/:id", func(w http.ResponseWriter, r *http.Request) {
        fmt.Fprintf(w, "user %s", r.PathValue("id"))
    })
    rt.Handle("GET", "/users/me", func(w http.ResponseWriter, r *http.Request) { fmt.Fprint(w, "it's you") })
    rt.Handle("POST", "/users", func(w http.ResponseWriter, r *http.Request) { fmt.Fprint(w, "created") })
    rt.Handle("GET", "/users/:id/posts/:post", func(w http.ResponseWriter, r *http.Request) {
        fmt.Fprintf(w, "post %s by %s", r.PathValue("post"), r.PathValue("id"))
    })

    for _, req := range []string{"GET /users/42", "GET /users/me", "POST /users", "GET /users",
        "GET /users/7/posts/99", "DELETE /users/42", "GET /nope"} {
        m, p, _ := strings.Cut(req, " ")
        rec := httptest.NewRecorder()
        rt.ServeHTTP(rec, httptest.NewRequest(m, p, nil))
        fmt.Printf("%-24s %d %-22q allow=%q\n", req, rec.Code, strings.TrimSpace(rec.Body.String()), rec.Header().Get("Allow"))
    }
}`,
            output: r`GET /users/42            200 "user 42"              allow=""
GET /users/me            200 "it's you"             allow=""
POST /users              200 "created"              allow=""
GET /users               405 "method not allowed"   allow="POST"
GET /users/7/posts/99    200 "post 99 by 7"         allow=""
DELETE /users/42         405 "method not allowed"   allow="GET"
GET /nope                404 "404 page not found"   allow=""`,
            experiments: [
              { label: 'Check params before literals', find: '        if child, ok := n.children[seg]; ok {\n            n = child\n        } else if n.param != nil {\n            params[n.param.name] = seg\n            n = n.param\n        } else {', replace: '        if n.param != nil {\n            params[n.param.name] = seg\n            n = n.param\n        } else if child, ok := n.children[seg]; ok {\n            n = child\n        } else {', explain: 'Now /users/me is captured as id=me and prints “user me”. Specificity rules (literal beats wildcard) matter.' },
            ],
          },
        ],
        remember: [
          'Trie of segments: literal children + param child.',
          'Literal beats parameter.',
          '404 for no path, 405 + Allow for wrong method.',
          'Implement ServeHTTP to compose.',
        ],
        mistake: {
          bad: r`package main

import (
    "fmt"
    "net/http"
)

type Router struct{}

func (rt Router) Serve(w http.ResponseWriter, r *http.Request) {}

func main() {
    var h http.Handler = Router{}
    fmt.Println(h != nil)
}`,
          why: 'http.Handler requires a method named ServeHTTP: “Router does not implement http.Handler (missing method ServeHTTP)”.',
          fix: r`package main

import (
    "fmt"
    "net/http"
)

type Router struct{}

func (rt Router) ServeHTTP(w http.ResponseWriter, r *http.Request) {}

func main() {
    var h http.Handler = Router{}
    fmt.Println(h != nil)
}`,
        },
        quiz: { q: 'GET is registered for /items/:id. DELETE /items/1 arrives. Correct response?', options: ['404', '405 with Allow: GET', '200', '500'], answer: 1, why: 'The resource exists, the method doesn’t: 405 and an Allow header.' },
      },
      {
        id: 'build-kv',
        title: 'Build a key-value store with a write-ahead log',
        tag: 'append-only log, CRC checksums, replay on start, compaction, RWMutex, crash safety',
        official: 'https://pkg.go.dev/hash/crc32',
        intro: 'Databases survive crashes by writing every change to an append-only log before applying it in memory. On restart they replay the log. We build that core: a map guarded by an RWMutex, a write-ahead log with length-prefixed, checksummed records, recovery that stops at a torn write, and compaction.',
        points: [
          'Record format: [crc32][op][keyLen][valLen][key][val] in binary, so values may contain any bytes.',
          'Write the log first, then update the map. A real store would fsync (f.Sync) before acknowledging.',
          'Replay reads records until EOF or a bad checksum (a torn last write after a crash) and ignores the remainder.',
          'Deletes are tombstone records.',
          'Compaction rewrites only live keys into a new log, then swaps it in atomically (rename).',
          'RWMutex lets many readers proceed while a writer appends.',
        ],
        examples: [
          {
            title: 'WAL, crash recovery and compaction (in memory)',
            note: 'The “disk” is a bytes.Buffer. We simulate a crash by cutting the last record in half: recovery keeps everything before it.',
            code: r`package main

import (
    "bytes"
    "encoding/binary"
    "errors"
    "fmt"
    "hash/crc32"
    "io"
    "maps"
    "slices"
    "sync"
)

const (
    opPut byte = 1
    opDel byte = 2
)

type KV struct {
    mu   sync.RWMutex
    data map[string]string
    log  *bytes.Buffer
}

func encode(op byte, k, v string) []byte {
    body := []byte{op}
    body = binary.BigEndian.AppendUint32(body, uint32(len(k)))
    body = binary.BigEndian.AppendUint32(body, uint32(len(v)))
    body = append(body, k...)
    body = append(body, v...)
    rec := binary.BigEndian.AppendUint32(nil, crc32.ChecksumIEEE(body))
    return append(rec, body...)
}

func Open(log *bytes.Buffer) (*KV, int) {
    kv := &KV{data: map[string]string{}, log: log}
    r := bytes.NewReader(log.Bytes())
    n := 0
    for {
        var hdr [13]byte
        if _, err := io.ReadFull(r, hdr[:]); err != nil {
            break
        }
        kl, vl := binary.BigEndian.Uint32(hdr[5:]), binary.BigEndian.Uint32(hdr[9:])
        payload := make([]byte, kl+vl)
        if _, err := io.ReadFull(r, payload); err != nil {
            break // torn write
        }
        if crc32.ChecksumIEEE(append(hdr[4:13:13], payload...)) != binary.BigEndian.Uint32(hdr[:4]) {
            break // corrupted
        }
        k, v := string(payload[:kl]), string(payload[kl:])
        if hdr[4] == opPut {
            kv.data[k] = v
        } else {
            delete(kv.data, k)
        }
        n++
    }
    return kv, n
}

func (kv *KV) Put(k, v string) {
    kv.mu.Lock()
    defer kv.mu.Unlock()
    kv.log.Write(encode(opPut, k, v))
    kv.data[k] = v
}

func (kv *KV) Delete(k string) error {
    kv.mu.Lock()
    defer kv.mu.Unlock()
    if _, ok := kv.data[k]; !ok {
        return errors.New("not found")
    }
    kv.log.Write(encode(opDel, k, ""))
    delete(kv.data, k)
    return nil
}

func (kv *KV) Get(k string) (string, bool) {
    kv.mu.RLock()
    defer kv.mu.RUnlock()
    v, ok := kv.data[k]
    return v, ok
}

func (kv *KV) Compact() {
    kv.mu.Lock()
    defer kv.mu.Unlock()
    fresh := &bytes.Buffer{}
    for _, k := range slices.Sorted(maps.Keys(kv.data)) {
        fresh.Write(encode(opPut, k, kv.data[k]))
    }
    *kv.log = *fresh
}

func main() {
    disk := &bytes.Buffer{}
    kv, _ := Open(disk)
    kv.Put("lang", "go")
    kv.Put("mascot", "gopher")
    kv.Put("lang", "Go 1.27")
    kv.Delete("mascot")
    kv.Put("year", "2009")
    fmt.Println("log bytes:", disk.Len())

    crashed := bytes.NewBuffer(disk.Bytes()[:disk.Len()-3]) // power cut mid-write
    kv2, replayed := Open(crashed)
    v, _ := kv2.Get("lang")
    _, hasYear := kv2.Get("year")
    fmt.Println("replayed:", replayed, "lang:", v, "year survived:", hasYear)

    kv.Compact()
    fmt.Println("compacted bytes:", disk.Len())
    kv3, n := Open(disk)
    fmt.Println("after compaction:", n, "records", kv3.data)
}`,
            output: r`log bytes: 108
replayed: 4 lang: Go 1.27 year survived: false
compacted bytes: 45
after compaction: 2 records map[lang:Go 1.27 year:2009]`,
            experiments: [
              { label: 'Skip the checksum check', find: '        if crc32.ChecksumIEEE(append(hdr[4:13:13], payload...)) != binary.BigEndian.Uint32(hdr[:4]) {\n            break // corrupted\n        }', replace: '', explain: 'The torn tail is still caught by ReadFull here, but flipped bits inside a complete record would now be applied silently. Checksums are what make corruption detectable.' },
            ],
          },
        ],
        remember: [
          'Log first, then apply.',
          'Length-prefixed, checksummed records.',
          'Replay stops at the first torn/corrupt record.',
          'Compaction rewrites live keys.',
        ],
        mistake: {
          bad: r`package main

import (
    "encoding/binary"
    "fmt"
)

func main() {
    buf := []byte{}
    binary.BigEndian.PutUint32(buf, 7)
    fmt.Println(buf)
}`,
          why: 'PutUint32 writes into existing bytes; an empty slice panics (“index out of range [3] with length 0”). Allocate 4 bytes or use AppendUint32.',
          fix: r`package main

import (
    "encoding/binary"
    "fmt"
)

func main() {
    buf := binary.BigEndian.AppendUint32(nil, 7)
    fmt.Println(buf)
}`,
        },
        quiz: { q: 'Why write to the log before updating memory?', options: ['Speed', 'So acknowledged writes can be recovered after a crash', 'To save memory', 'Required by Go'], answer: 1, why: 'Write-ahead logging makes durability possible: replay rebuilds state.' },
      },
      {
        id: 'build-interpreter',
        title: 'Build an expression interpreter',
        tag: 'lexer, Pratt / recursive-descent parser, AST, tree-walking evaluator, variables, error positions',
        official: 'https://interpreterbook.com/',
        intro: 'Interpreters are three small programs in a row: a lexer turns text into tokens, a parser turns tokens into a tree, and an evaluator walks the tree. Go’s structs, interfaces and type switches make each stage short and clear. (Go’s own go/scanner, go/parser and go/ast follow the same design.)',
        points: [
          'Lexer: scan runes into tokens (numbers, identifiers, operators, parens) with positions.',
          'Parser: precedence climbing — parseExpr(minPrec) handles + - * / ^ with correct precedence and associativity.',
          'AST: small node types implementing an interface (Num, Var, Binary, Assign).',
          'Evaluator: a type switch over node types; environment map for variables.',
          'Errors carry positions so messages point at the problem.',
          'Extend with functions, closures and a REPL loop reading bufio.Scanner lines.',
        ],
        examples: [
          {
            title: 'A calculator language with variables',
            note: '^ is right-associative and binds tighter than * /, which bind tighter than + -.',
            code: r`package main

import (
    "fmt"
    "math"
    "strconv"
    "unicode"
)

type token struct {
    kind string // num, ident, op, eof
    text string
    pos  int
}

func lex(src string) ([]token, error) {
    var toks []token
    rs := []rune(src)
    for i := 0; i < len(rs); {
        c := rs[i]
        switch {
        case unicode.IsSpace(c):
            i++
        case unicode.IsDigit(c) || c == '.':
            j := i
            for j < len(rs) && (unicode.IsDigit(rs[j]) || rs[j] == '.') {
                j++
            }
            toks = append(toks, token{"num", string(rs[i:j]), i})
            i = j
        case unicode.IsLetter(c):
            j := i
            for j < len(rs) && unicode.IsLetter(rs[j]) {
                j++
            }
            toks = append(toks, token{"ident", string(rs[i:j]), i})
            i = j
        case c == '+' || c == '-' || c == '*' || c == '/' || c == '^' || c == '(' || c == ')' || c == '=':
            toks = append(toks, token{"op", string(c), i})
            i++
        default:
            return nil, fmt.Errorf("pos %d: unexpected %q", i, c)
        }
    }
    return append(toks, token{"eof", "", len(rs)}), nil
}

type Node interface{}
type Num float64
type Var string
type Binary struct {
    Op   string
    L, R Node
}
type Assign struct {
    Name string
    Val  Node
}

type parser struct {
    toks []token
    i    int
}

func (p *parser) peek() token { return p.toks[p.i] }
func (p *parser) next() token { t := p.toks[p.i]; p.i++; return t }

var prec = map[string]int{"+": 1, "-": 1, "*": 2, "/": 2, "^": 3}

func (p *parser) parseExpr(minPrec int) (Node, error) {
    left, err := p.parseAtom()
    if err != nil {
        return nil, err
    }
    for {
        t := p.peek()
        pr, ok := prec[t.text]
        if t.kind != "op" || !ok || pr < minPrec {
            return left, nil
        }
        p.next()
        nextMin := pr + 1
        if t.text == "^" {
            nextMin = pr // right-associative
        }
        right, err := p.parseExpr(nextMin)
        if err != nil {
            return nil, err
        }
        left = Binary{t.text, left, right}
    }
}

func (p *parser) parseAtom() (Node, error) {
    t := p.next()
    switch {
    case t.kind == "num":
        f, err := strconv.ParseFloat(t.text, 64)
        return Num(f), err
    case t.kind == "ident":
        if p.peek().text == "=" {
            p.next()
            v, err := p.parseExpr(1)
            return Assign{t.text, v}, err
        }
        return Var(t.text), nil
    case t.text == "(":
        n, err := p.parseExpr(1)
        if err != nil {
            return nil, err
        }
        if p.next().text != ")" {
            return nil, fmt.Errorf("pos %d: expected )", t.pos)
        }
        return n, nil
    case t.text == "-":
        n, err := p.parseAtom()
        return Binary{"-", Num(0), n}, err
    }
    return nil, fmt.Errorf("pos %d: unexpected %q", t.pos, t.text)
}

func eval(n Node, env map[string]float64) (float64, error) {
    switch n := n.(type) {
    case Num:
        return float64(n), nil
    case Var:
        v, ok := env[string(n)]
        if !ok {
            return 0, fmt.Errorf("undefined variable %s", string(n))
        }
        return v, nil
    case Assign:
        v, err := eval(n.Val, env)
        env[n.Name] = v
        return v, err
    case Binary:
        l, err := eval(n.L, env)
        if err != nil {
            return 0, err
        }
        r, err := eval(n.R, env)
        if err != nil {
            return 0, err
        }
        switch n.Op {
        case "+":
            return l + r, nil
        case "-":
            return l - r, nil
        case "*":
            return l * r, nil
        case "/":
            if r == 0 {
                return 0, fmt.Errorf("division by zero")
            }
            return l / r, nil
        case "^":
            return math.Pow(l, r), nil
        }
    }
    return 0, fmt.Errorf("unknown node %T", n)
}

func run(src string, env map[string]float64) (float64, error) {
    toks, err := lex(src)
    if err != nil {
        return 0, err
    }
    p := &parser{toks: toks}
    ast, err := p.parseExpr(1)
    if err != nil {
        return 0, err
    }
    if p.peek().kind != "eof" {
        return 0, fmt.Errorf("pos %d: unexpected %q", p.peek().pos, p.peek().text)
    }
    return eval(ast, env)
}

func main() {
    env := map[string]float64{"pi": math.Pi}
    for _, line := range []string{
        "1 + 2 * 3", "(1 + 2) * 3", "2 ^ 3 ^ 2", "r = 2", "pi * r ^ 2",
        "-4 + 10 / 4", "x + 1", "8 / (2 - 2)", "3 $ 4", "(1 + 2",
    } {
        v, err := run(line, env)
        if err != nil {
            fmt.Printf("%-12s error: %v\n", line, err)
            continue
        }
        fmt.Printf("%-12s = %.4g\n", line, v)
    }
}`,
            output: r`1 + 2 * 3    = 7
(1 + 2) * 3  = 9
2 ^ 3 ^ 2    = 512
r = 2        = 2
pi * r ^ 2   = 12.57
-4 + 10 / 4  = -1.5
x + 1        error: undefined variable x
8 / (2 - 2)  error: division by zero
3 $ 4        error: pos 2: unexpected '$'
(1 + 2       error: pos 0: expected )`,
            experiments: [
              { label: 'Make ^ left-associative', find: '        if t.text == "^" {\n            nextMin = pr // right-associative\n        }', replace: '', explain: '2 ^ 3 ^ 2 becomes (2^3)^2 = 64 instead of 2^(3^2) = 512. Associativity is one line in a precedence-climbing parser.' },
            ],
          },
        ],
        remember: [
          'Lexer → parser → AST → evaluator.',
          'Precedence climbing handles operators compactly.',
          'Type switch over node types to evaluate.',
          'Carry positions for good errors.',
        ],
        mistake: {
          bad: r`package main

import "fmt"

type Node interface{ Eval() float64 }
type Num float64

func main() {
    var n Node = Num(2)
    fmt.Println(n.Eval())
}`,
          why: 'Num has no Eval method, so it doesn’t implement Node: “Num does not implement Node (missing method Eval)”.',
          fix: r`package main

import "fmt"

type Node interface{ Eval() float64 }
type Num float64

func (n Num) Eval() float64 { return float64(n) }

func main() {
    var n Node = Num(2)
    fmt.Println(n.Eval())
}`,
        },
        quiz: { q: 'Which parsing technique handles operator precedence with one function and a table?', options: ['Regex', 'Precedence climbing (Pratt-style)', 'Bubble sort', 'Backtracking only'], answer: 1, why: 'parseExpr(minPrec) loops over operators whose precedence is high enough.' },
      },
      {
        id: 'build-pubsub',
        title: 'Build a pub/sub message broker',
        tag: 'topics, subscriber channels, fan-out, slow consumers, unsubscribe, graceful close, backpressure',
        official: 'https://go.dev/blog/pipelines',
        intro: 'A broker accepts messages on topics and delivers each to every subscriber. The Go version is a map of topic → subscriber channels under a mutex. The interesting decisions are about slow consumers (block, drop, or buffer?), unsubscribing safely, and shutting down without leaks or panics.',
        points: [
          'Subscribe returns a receive-only channel plus an unsubscribe func.',
          'Buffered subscriber channels absorb bursts; when full, choose a policy: drop (count it) or block (backpressure).',
          'Never close a channel while another goroutine might send on it: do sends and closes under the same lock.',
          'Close shuts every subscriber channel so their range loops end.',
          'Publishing after Close returns an error instead of panicking.',
          'Real brokers add persistence, acknowledgements and consumer groups (NATS, Kafka, Redis Streams).',
        ],
        examples: [
          {
            title: 'Topics, drop policy and clean shutdown',
            note: 'The slow subscriber has a buffer of 2 and isn’t reading, so later messages are dropped for it but still reach the fast one.',
            code: r`package main

import (
    "errors"
    "fmt"
    "sync"
)

type Broker struct {
    mu      sync.Mutex
    subs    map[string]map[chan string]struct{}
    closed  bool
    dropped int
}

func NewBroker() *Broker { return &Broker{subs: map[string]map[chan string]struct{}{}} }

func (b *Broker) Subscribe(topic string, buf int) (<-chan string, func()) {
    b.mu.Lock()
    defer b.mu.Unlock()
    ch := make(chan string, buf)
    if b.subs[topic] == nil {
        b.subs[topic] = map[chan string]struct{}{}
    }
    b.subs[topic][ch] = struct{}{}
    unsub := func() {
        b.mu.Lock()
        defer b.mu.Unlock()
        if _, ok := b.subs[topic][ch]; ok {
            delete(b.subs[topic], ch)
            close(ch)
        }
    }
    return ch, unsub
}

var ErrClosed = errors.New("broker closed")

func (b *Broker) Publish(topic, msg string) error {
    b.mu.Lock()
    defer b.mu.Unlock()
    if b.closed {
        return ErrClosed
    }
    for ch := range b.subs[topic] {
        select {
        case ch <- msg:
        default:
            b.dropped++ // slow consumer: drop instead of blocking everyone
        }
    }
    return nil
}

func (b *Broker) Close() {
    b.mu.Lock()
    defer b.mu.Unlock()
    b.closed = true
    for _, set := range b.subs {
        for ch := range set {
            close(ch)
        }
    }
    b.subs = nil
}

func main() {
    b := NewBroker()
    fast, _ := b.Subscribe("orders", 10)
    slow, _ := b.Subscribe("orders", 2)
    audit, unsubAudit := b.Subscribe("audit", 10)

    var wg sync.WaitGroup
    var got []string
    wg.Go(func() {
        for m := range fast {
            got = append(got, m)
        }
    })

    for i := 1; i <= 5; i++ {
        b.Publish("orders", fmt.Sprint("order-", i))
    }
    b.Publish("audit", "login")
    fmt.Println("audit got:", <-audit)
    unsubAudit()
    b.Publish("audit", "ignored")

    b.Close()
    wg.Wait()
    var slowGot []string
    for m := range slow {
        slowGot = append(slowGot, m)
    }
    fmt.Println("fast:", got)
    fmt.Println("slow:", slowGot, "dropped:", b.dropped)
    fmt.Println(b.Publish("orders", "late"))
}`,
            output: r`audit got: login
fast: [order-1 order-2 order-3 order-4 order-5]
slow: [order-1 order-2] dropped: 3
broker closed`,
            experiments: [
              { label: 'Unsubscribe twice', find: '    unsubAudit()\n', replace: '    unsubAudit()\n    unsubAudit()\n', explain: 'Safe: unsubscribe checks membership under the lock, so the channel is closed exactly once. Without that check the second call would panic with “close of closed channel”.' },
            ],
          },
        ],
        remember: [
          'Topic → set of subscriber channels, under a mutex.',
          'Pick a slow-consumer policy deliberately.',
          'Send and close under the same lock.',
          'Close ends every subscriber’s range loop.',
        ],
        mistake: {
          bad: r`package main

import "fmt"

func subscribe() <-chan string {
    ch := make(chan string, 1)
    ch <- "hello"
    return ch
}

func main() {
    ch := subscribe()
    close(ch)
    fmt.Println(<-ch)
}`,
          why: 'You can’t close a receive-only channel: “invalid operation: cannot close receive-only channel ch”. Only the owner (sender side) closes.',
          fix: r`package main

import "fmt"

func subscribe() <-chan string {
    ch := make(chan string, 1)
    ch <- "hello"
    close(ch)
    return ch
}

func main() {
    ch := subscribe()
    for m := range ch {
        fmt.Println(m)
    }
}`,
        },
        quiz: { q: 'A subscriber stops reading. Publish uses select with default. What happens?', options: ['Publish blocks forever', 'Messages for that subscriber are dropped; others still get theirs', 'The program panics', 'All subscribers stop'], answer: 1, why: 'The non-blocking send skips full channels, isolating slow consumers.' },
      },
    ],
  },
];
