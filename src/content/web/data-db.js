// Data & databases.
const r = String.raw;

export const partsData2 = [
  {
    part: 'Data & databases',
    lessons: [
      {
        id: 'database-sql',
        title: 'database/sql and drivers',
        tag: 'sql.Open, connection pool, QueryContext, QueryRow, Scan, ErrNoRows, placeholders, driver interface',
        official: 'https://go.dev/doc/database/',
        intro: 'database/sql is a driver-agnostic API with a built-in connection pool. You import a driver for its side effect (Postgres, MySQL, SQLite), then use the same methods for every database. Here we even write a toy driver to see the contract from the other side.',
        points: [
          '`db, err := sql.Open("pgx", dsn)` doesn’t connect yet — call `db.PingContext(ctx)` to check.',
          'sql.DB is a pool, safe for concurrent use: create one at startup and share it. Tune SetMaxOpenConns, SetMaxIdleConns, SetConnMaxLifetime.',
          '`QueryRowContext(...).Scan(&a, &b)` for one row (sql.ErrNoRows if none); `QueryContext` + `for rows.Next()` + `rows.Err()` + `defer rows.Close()` for many.',
          'Always use placeholders (`$1` for Postgres, `?` for MySQL/SQLite) — never build SQL with fmt.Sprintf (SQL injection).',
          '`sql.NullString` / pointer fields for NULLable columns; Go 1.22 added generic `sql.Null[T]`.',
          'Popular stack: pgx (Postgres driver/pool), sqlc (generate type-safe Go from SQL), goose or migrate for migrations.',
        ],
        deep: [
          {
            h: 'With a real Postgres driver',
            text: ['The same calls work with any driver; only the import and DSN change.'],
            code: r`import (
    "database/sql"
    _ "github.com/jackc/pgx/v5/stdlib"
)

func userName(ctx context.Context, db *sql.DB, id int) (string, error) {
    var name string
    err := db.QueryRowContext(ctx, "SELECT name FROM users WHERE id = $1", id).Scan(&name)
    if errors.Is(err, sql.ErrNoRows) {
        return "", ErrNotFound
    }
    return name, err
}`,
            run: false,
          },
        ],
        examples: [
          {
            title: 'A toy in-memory driver behind database/sql',
            note: 'The driver understands only “SELECT id, name FROM users [WHERE id = ?]”, but database/sql treats it like any real database: pooling, Scan, ErrNoRows and all.',
            code: r`package main

import (
    "context"
    "database/sql"
    "database/sql/driver"
    "errors"
    "fmt"
    "io"
    "strings"
)

var table = [][]driver.Value{{int64(1), "ada"}, {int64(2), "grace"}, {int64(3), "ken"}}

type memDriver struct{}
type memConn struct{}
type memStmt struct{ query string }
type memRows struct {
    data [][]driver.Value
    i    int
}

func (memDriver) Open(string) (driver.Conn, error)         { return memConn{}, nil }
func (memConn) Prepare(q string) (driver.Stmt, error)      { return memStmt{q}, nil }
func (memConn) Close() error                               { return nil }
func (memConn) Begin() (driver.Tx, error)                  { return nil, errors.New("no tx") }
func (s memStmt) Close() error                             { return nil }
func (s memStmt) NumInput() int                            { return strings.Count(s.query, "?") }
func (s memStmt) Exec([]driver.Value) (driver.Result, error) { return nil, errors.New("read-only") }

func (s memStmt) Query(args []driver.Value) (driver.Rows, error) {
    if !strings.HasPrefix(s.query, "SELECT id, name FROM users") {
        return nil, fmt.Errorf("unsupported query %q", s.query)
    }
    var out [][]driver.Value
    for _, row := range table {
        if len(args) == 1 && row[0] != args[0] {
            continue
        }
        out = append(out, row)
    }
    return &memRows{data: out}, nil
}

func (r *memRows) Columns() []string { return []string{"id", "name"} }
func (r *memRows) Close() error      { return nil }
func (r *memRows) Next(dest []driver.Value) error {
    if r.i >= len(r.data) {
        return io.EOF
    }
    copy(dest, r.data[r.i])
    r.i++
    return nil
}

func main() {
    sql.Register("mem", memDriver{})
    db, err := sql.Open("mem", "")
    if err != nil {
        panic(err)
    }
    defer db.Close()
    ctx := context.Background()

    rows, err := db.QueryContext(ctx, "SELECT id, name FROM users")
    if err != nil {
        panic(err)
    }
    defer rows.Close()
    for rows.Next() {
        var id int
        var name string
        if err := rows.Scan(&id, &name); err != nil {
            panic(err)
        }
        fmt.Println(id, name)
    }
    fmt.Println("rows err:", rows.Err())

    var name string
    err = db.QueryRowContext(ctx, "SELECT id, name FROM users WHERE id = ?", 2).Scan(new(int), &name)
    fmt.Println(name, err)

    err = db.QueryRowContext(ctx, "SELECT id, name FROM users WHERE id = ?", 99).Scan(new(int), &name)
    fmt.Println(errors.Is(err, sql.ErrNoRows))

    _, err = db.QueryContext(ctx, "DROP TABLE users")
    fmt.Println(err)
}`,
            output: r`1 ada
2 grace
3 ken
rows err: <nil>
grace <nil>
true
unsupported query "DROP TABLE users"`,
            experiments: [
              { label: 'Scan into too few variables', find: '        if err := rows.Scan(&id, &name); err != nil {\n            panic(err)\n        }', replace: '        if err := rows.Scan(&id); err != nil {\n            fmt.Println(err)\n            break\n        }', explain: 'Scan must receive one destination per column: “sql: expected 2 destination arguments in Scan, not 1”.' },
              { label: 'Pass the wrong number of args', find: '"SELECT id, name FROM users WHERE id = ?", 2)', replace: '"SELECT id, name FROM users WHERE id = ?", 2, 3)', explain: 'database/sql checks NumInput: “sql: expected 1 arguments, got 2”, so name stays empty.' },
            ],
          },
        ],
        remember: [
          'One sql.DB per database, shared: it’s a pool.',
          'QueryRow+Scan; Query+Next+Err+Close.',
          'Placeholders, never Sprintf.',
          'errors.Is(err, sql.ErrNoRows).',
        ],
        mistake: {
          bad: r`package main

import (
    "database/sql"
    "fmt"
)

func find(db *sql.DB, id int) (string, error) {
    var name string
    row, err := db.QueryRow("SELECT name FROM users WHERE id = ?", id)
    if err != nil {
        return "", err
    }
    err = row.Scan(&name)
    return name, err
}

func main() {
    fmt.Println("ok")
}`,
          why: 'QueryRow returns a single *sql.Row; its error is reported later by Scan. Write db.QueryRow(…).Scan(&name) and check that error.',
          fix: r`package main

import (
    "database/sql"
    "fmt"
)

func find(db *sql.DB, id int) (string, error) {
    var name string
    err := db.QueryRow("SELECT name FROM users WHERE id = ?", id).Scan(&name)
    return name, err
}

func main() {
    fmt.Println("ok")
}`,
        },
        quiz: { q: 'When does sql.Open connect to the database?', options: ['Immediately', 'Lazily, on first use (or PingContext)', 'Never', 'At import time'], answer: 1, why: 'sql.Open only validates arguments and prepares the pool.' },
      },
      {
        id: 'db-patterns',
        title: 'Repositories, transactions and testable data access',
        tag: 'repository interfaces, WithTx helper, context timeouts, fakes in tests, sqlc',
        official: 'https://go.dev/doc/database/execute-transactions',
        intro: 'Keep SQL in one layer behind small interfaces defined by the code that uses them. Business logic then works with a Postgres repository in production and an in-memory fake in tests. Transactions get a helper that always commits or rolls back.',
        points: [
          'Define `type UserStore interface { Get(ctx, id) (User, error); Create(ctx, u) error }` in the service package.',
          'Translate driver errors into domain errors (ErrNotFound, ErrConflict) at the repository boundary.',
          'Transaction helper: begin, run fn(tx), roll back on error or panic, commit otherwise.',
          'Put a timeout on every query: `ctx, cancel := context.WithTimeout(ctx, 2*time.Second)`.',
          'sqlc generates the repository code from SQL queries, so you write SQL and get typed Go.',
          'Integration tests run against real Postgres (testcontainers or a CI service); unit tests use fakes.',
        ],
        deep: [
          {
            h: 'A WithTx helper',
            text: ['The deferred function guarantees a rollback on error or panic.'],
            code: r`func WithTx(ctx context.Context, db *sql.DB, fn func(*sql.Tx) error) (err error) {
    tx, err := db.BeginTx(ctx, nil)
    if err != nil {
        return err
    }
    defer func() {
        if p := recover(); p != nil {
            tx.Rollback()
            panic(p)
        }
        if err != nil {
            tx.Rollback()
            return
        }
        err = tx.Commit()
    }()
    return fn(tx)
}`,
            run: false,
          },
        ],
        examples: [
          {
            title: 'A service tested against an in-memory repository',
            note: 'Transfer only sees the AccountStore interface. The fake also simulates a transaction by snapshotting state.',
            code: r`package main

import (
    "context"
    "errors"
    "fmt"
    "maps"
    "sync"
)

var (
    ErrNotFound     = errors.New("account not found")
    ErrInsufficient = errors.New("insufficient funds")
)

type AccountStore interface {
    Balance(ctx context.Context, id string) (int, error)
    SetBalance(ctx context.Context, id string, v int) error
    InTx(ctx context.Context, fn func(AccountStore) error) error
}

type memStore struct {
    mu   sync.Mutex
    data map[string]int
}

func (m *memStore) Balance(_ context.Context, id string) (int, error) {
    v, ok := m.data[id]
    if !ok {
        return 0, ErrNotFound
    }
    return v, nil
}

func (m *memStore) SetBalance(_ context.Context, id string, v int) error {
    m.data[id] = v
    return nil
}

func (m *memStore) InTx(ctx context.Context, fn func(AccountStore) error) error {
    m.mu.Lock()
    defer m.mu.Unlock()
    snapshot := maps.Clone(m.data)
    if err := fn(m); err != nil {
        m.data = snapshot // rollback
        return err
    }
    return nil // commit
}

func Transfer(ctx context.Context, s AccountStore, from, to string, amt int) error {
    return s.InTx(ctx, func(tx AccountStore) error {
        fb, err := tx.Balance(ctx, from)
        if err != nil {
            return fmt.Errorf("transfer: %w", err)
        }
        if fb < amt {
            return fmt.Errorf("transfer %d from %s: %w", amt, from, ErrInsufficient)
        }
        tx.SetBalance(ctx, from, fb-amt)
        tb, err := tx.Balance(ctx, to)
        if err != nil {
            return fmt.Errorf("transfer: %w", err)
        }
        return tx.SetBalance(ctx, to, tb+amt)
    })
}

func main() {
    ctx := context.Background()
    s := &memStore{data: map[string]int{"alice": 100, "bob": 20}}

    fmt.Println(Transfer(ctx, s, "alice", "bob", 30), s.data)
    err := Transfer(ctx, s, "bob", "alice", 500)
    fmt.Println(err, errors.Is(err, ErrInsufficient), s.data)
    err = Transfer(ctx, s, "alice", "carol", 10)
    fmt.Println(err, s.data)
}`,
            output: r`<nil> map[alice:70 bob:50]
transfer 500 from bob: insufficient funds true map[alice:70 bob:50]
transfer: account not found map[alice:70 bob:50]`,
            experiments: [
              { label: 'Remove the rollback', find: '        m.data = snapshot // rollback\n', replace: '        _ = snapshot\n', explain: 'The failed transfer to carol has already debited alice, and without rollback the 10 disappears: alice 60 instead of 70. That’s why money moves happen in transactions.' },
            ],
          },
        ],
        remember: [
          'Small store interfaces defined by consumers.',
          'Map driver errors to domain errors.',
          'WithTx: rollback on error/panic, else commit.',
          'Fakes for unit tests, real DB for integration tests.',
        ],
        mistake: {
          bad: r`package main

import (
    "errors"
    "fmt"
)

var ErrNotFound = errors.New("not found")

func get(id int) (string, error) {
    return "", fmt.Errorf("get %d: %w", id, ErrNotFound)
}

func main() {
    _, err := get(1)
    if err == ErrNotFound {
        fmt.Println("404")
    } else {
        fmt.Println("500?!")
    }
}`,
          why: 'The error is wrapped, so == fails and a missing row becomes a 500. Use errors.Is(err, ErrNotFound).',
          fix: r`package main

import (
    "errors"
    "fmt"
)

var ErrNotFound = errors.New("not found")

func get(id int) (string, error) {
    return "", fmt.Errorf("get %d: %w", id, ErrNotFound)
}

func main() {
    _, err := get(1)
    if errors.Is(err, ErrNotFound) {
        fmt.Println("404")
    } else {
        fmt.Println("500?!")
    }
}`,
        },
        quiz: { q: 'Where should a UserStore interface usually be declared?', options: ['Next to the Postgres implementation', 'In the package that uses it', 'In main', 'In a shared interfaces package'], answer: 1, why: 'Consumer-defined interfaces stay small and avoid import cycles.' },
      },
      {
        id: 'caching',
        title: 'Caching: TTL caches, LRU and request coalescing',
        tag: 'generic TTL cache, expiry, singleflight pattern, cache stampedes, Redis',
        official: 'https://pkg.go.dev/golang.org/x/sync/singleflight',
        intro: 'A cache trades memory and staleness for speed. In Go you can start with a generic in-process map with expiry, then add request coalescing so a thousand concurrent misses for the same key cause one database query, not a thousand — the singleflight pattern.',
        points: [
          'In-process caches are fastest but per instance; Redis/Memcached share across instances.',
          'Every entry needs a TTL or a size limit (LRU) or memory grows forever.',
          'Cache stampede: many requests miss at once and hammer the backend. Coalesce them (x/sync/singleflight).',
          'Inject a clock (func() time.Time) so expiry is testable without sleeping.',
          'Cache-aside: read cache → on miss load from DB → store. Invalidate on writes.',
          'Go 1.24’s weak pointers and runtime.AddCleanup enable caches that let the GC reclaim entries.',
        ],
        examples: [
          {
            title: 'A generic TTL cache with a fake clock, plus singleflight',
            note: '10 goroutines ask for the same key at once; the loader runs once.',
            code: r`package main

import (
    "fmt"
    "sync"
    "sync/atomic"
    "time"
)

type entry[V any] struct {
    val     V
    expires time.Time
}

type Cache[K comparable, V any] struct {
    mu   sync.Mutex
    ttl  time.Duration
    now  func() time.Time
    data map[K]entry[V]
}

func NewCache[K comparable, V any](ttl time.Duration, now func() time.Time) *Cache[K, V] {
    return &Cache[K, V]{ttl: ttl, now: now, data: map[K]entry[V]{}}
}

func (c *Cache[K, V]) Get(k K) (V, bool) {
    c.mu.Lock()
    defer c.mu.Unlock()
    e, ok := c.data[k]
    if !ok || c.now().After(e.expires) {
        var zero V
        return zero, false
    }
    return e.val, true
}

func (c *Cache[K, V]) Set(k K, v V) {
    c.mu.Lock()
    defer c.mu.Unlock()
    c.data[k] = entry[V]{v, c.now().Add(c.ttl)}
}

// group coalesces concurrent calls for the same key (like x/sync/singleflight).
type call struct {
    wg  sync.WaitGroup
    val string
}

type group struct {
    mu sync.Mutex
    m  map[string]*call
}

func (g *group) Do(key string, fn func() string) string {
    g.mu.Lock()
    if c, ok := g.m[key]; ok {
        g.mu.Unlock()
        c.wg.Wait()
        return c.val
    }
    c := &call{}
    c.wg.Add(1)
    g.m[key] = c
    g.mu.Unlock()

    c.val = fn()
    c.wg.Done()

    g.mu.Lock()
    delete(g.m, key)
    g.mu.Unlock()
    return c.val
}

func main() {
    clock := time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)
    c := NewCache[string, int](time.Minute, func() time.Time { return clock })
    c.Set("views", 42)
    v, ok := c.Get("views")
    fmt.Println(v, ok)
    clock = clock.Add(2 * time.Minute)
    v, ok = c.Get("views")
    fmt.Println(v, ok)

    var loads atomic.Int32
    g := &group{m: map[string]*call{}}
    var wg sync.WaitGroup
    results := make([]string, 10)
    start := make(chan struct{})
    for i := range 10 {
        wg.Go(func() {
            <-start
            results[i] = g.Do("user:1", func() string {
                loads.Add(1)
                time.Sleep(50 * time.Millisecond)
                return "ada"
            })
        })
    }
    close(start)
    wg.Wait()
    fmt.Println(results[0], results[9], "loads:", loads.Load())
}`,
            output: r`42 true
0 false
ada ada loads: 1`,
            experiments: [
              { label: 'Skip coalescing', find: '            results[i] = g.Do("user:1", func() string {\n                loads.Add(1)\n                time.Sleep(50 * time.Millisecond)\n                return "ada"\n            })', replace: '            _ = g\n            loads.Add(1)\n            time.Sleep(50 * time.Millisecond)\n            results[i] = "ada"', explain: 'Every goroutine loads for itself: loads becomes 10. Under real traffic that’s a cache stampede on your database.' },
            ],
          },
        ],
        remember: [
          'Every cache needs TTL or size bounds.',
          'Inject the clock for tests.',
          'Coalesce concurrent misses (singleflight).',
          'Invalidate on writes.',
        ],
        mistake: {
          bad: r`package main

import "fmt"

type Cache[K comparable, V any] struct{ m map[K]V }

func main() {
    var c Cache[string, int]
    c.m["a"] = 1
    fmt.Println(c.m)
}`,
          why: 'The zero Cache has a nil map, and writing to it panics. Provide a constructor that makes the map.',
          fix: r`package main

import "fmt"

type Cache[K comparable, V any] struct{ m map[K]V }

func NewCache[K comparable, V any]() *Cache[K, V] {
    return &Cache[K, V]{m: map[K]V{}}
}

func main() {
    c := NewCache[string, int]()
    c.m["a"] = 1
    fmt.Println(c.m)
}`,
        },
        quiz: { q: 'What problem does singleflight solve?', options: ['Memory leaks', 'Many concurrent misses for one key all hitting the backend', 'Deadlocks', 'Serialization'], answer: 1, why: 'It lets one caller load while the others wait for and share the result.' },
      },
      {
        id: 'encodings',
        title: 'CSV, XML, binary, base64 and gob',
        tag: 'encoding/csv, encoding/xml, encoding/binary, encoding/base64, encoding/hex, encoding/gob',
        official: 'https://pkg.go.dev/encoding',
        intro: 'Beyond JSON, the standard library reads and writes most everyday formats. They all follow the same patterns: Marshal/Unmarshal for whole values, Encoder/Decoder for streams over an io.Reader or io.Writer.',
        points: [
          '`csv.NewReader(r).ReadAll()` handles quoting and embedded commas; csv.Writer needs Flush.',
          'encoding/xml uses struct tags like json: `xml:"name,attr"`, `xml:"item"`.',
          '`binary.BigEndian.PutUint32(buf, v)` and `binary.Read/Write` for wire protocols; `binary.AppendUvarint` for varints.',
          'base64.StdEncoding / URLEncoding / RawURLEncoding (no padding — JWTs use it); encoding/hex for hex dumps.',
          'gob is Go-to-Go binary encoding: self-describing and fast, but only for Go programs.',
          'For cross-language schemas use Protocol Buffers (google.golang.org/protobuf).',
        ],
        examples: [
          {
            title: 'One record, many formats',
            note: 'The same Product is encoded as CSV, XML, a binary header, base64 and gob.',
            code: r`package main

import (
    "bytes"
    "encoding/base64"
    "encoding/binary"
    "encoding/csv"
    "encoding/gob"
    "encoding/hex"
    "encoding/xml"
    "fmt"
    "os"
    "strings"
)

type Product struct {
    XMLName xml.Name ‵xml:"product"‵
    SKU     string   ‵xml:"sku,attr"‵
    Name    string   ‵xml:"name"‵
    Cents   uint32   ‵xml:"price"‵
}

func main() {
    in := "sku,name,cents\nG-1,\"Gopher, plush\",1999\nG-2,Sticker,299\n"
    rows, _ := csv.NewReader(strings.NewReader(in)).ReadAll()
    fmt.Println(len(rows), rows[1][1])

    w := csv.NewWriter(os.Stdout)
    w.Write([]string{"G-3", "Mug, \"large\"", "1250"})
    w.Flush()

    p := Product{SKU: "G-1", Name: "Gopher plush", Cents: 1999}
    x, _ := xml.Marshal(p)
    fmt.Println(string(x))

    buf := make([]byte, 6)
    binary.BigEndian.PutUint16(buf[0:], 0xCAFE)
    binary.BigEndian.PutUint32(buf[2:], p.Cents)
    fmt.Println(hex.EncodeToString(buf), binary.BigEndian.Uint32(buf[2:]))
    fmt.Println(binary.AppendUvarint(nil, 300))

    token := base64.RawURLEncoding.EncodeToString([]byte(‵{"sub":"gopher"}‵))
    raw, _ := base64.RawURLEncoding.DecodeString(token)
    fmt.Println(token, string(raw))

    var g bytes.Buffer
    gob.NewEncoder(&g).Encode(p)
    var back Product
    gob.NewDecoder(&g).Decode(&back)
    fmt.Println(back.SKU, back.Name, back.Cents)
}`,
            output: r`3 Gopher, plush
G-3,"Mug, ""large""",1250
<product sku="G-1"><name>Gopher plush</name><price>1999</price></product>
cafe000007cf 1999
[172 2]
eyJzdWIiOiJnb3BoZXIifQ {"sub":"gopher"}
G-1 Gopher plush 1999`,
            experiments: [
              { label: 'Write past the buffer', find: '    buf := make([]byte, 6)', replace: '    buf := make([]byte, 4)', explain: 'PutUint32 at offset 2 needs bytes 2..5: “panic: runtime error: index out of range [3] with length 2”. Size buffers for the full header.' },
            ],
          },
        ],
        remember: [
          'Marshal/Unmarshal for values, Encoder/Decoder for streams.',
          'csv handles quoting; Flush writers.',
          'binary.BigEndian for network byte order.',
          'RawURLEncoding for tokens; gob for Go-only.',
        ],
        mistake: {
          bad: r`package main

import (
    "encoding/base64"
    "fmt"
)

func main() {
    s := base64.StdEncoding.EncodeToString("hello")
    fmt.Println(s)
}`,
          why: 'EncodeToString takes []byte. Convert: []byte("hello").',
          fix: r`package main

import (
    "encoding/base64"
    "fmt"
)

func main() {
    s := base64.StdEncoding.EncodeToString([]byte("hello"))
    fmt.Println(s)
}`,
        },
        quiz: { q: 'Which base64 variant fits JWT segments?', options: ['StdEncoding', 'URLEncoding', 'RawURLEncoding', 'hex'], answer: 2, why: 'JWTs use URL-safe characters without = padding.' },
      },
    ],
  },
];
