// Cloud, CLIs & microservices.
const r = String.raw;

export const partsCloud = [
  {
    part: 'Cloud, CLIs & microservices',
    lessons: [
      {
        id: 'cli-tools',
        title: 'Command-line tools',
        tag: 'flag package, subcommands with FlagSet, os.Args, exit codes, stdin/stdout, cobra',
        official: 'https://pkg.go.dev/flag',
        intro: 'Go is a favourite for CLIs: one static binary, fast start-up, easy cross-compiling (kubectl, docker, gh, terraform, hugo). The flag package covers most needs; FlagSet gives you git-style subcommands; cobra and urfave/cli add help generation and completions.',
        points: [
          '`flag.String("name", "default", "usage")` returns a pointer; call `flag.Parse()`, then `flag.Args()` for positional args.',
          '`flag.NewFlagSet("add", flag.ContinueOnError)` per subcommand; dispatch on os.Args[1].',
          'Write results to stdout, diagnostics to stderr, and exit non-zero on failure (`os.Exit(1)` — deferred calls don’t run).',
          'Read stdin when no file is given, so the tool composes in pipelines.',
          'Structure: `func run(args []string, stdout io.Writer) error` called from main — fully testable.',
          'cobra (kubectl, gh) for big CLIs with nested commands, help and shell completion.',
        ],
        examples: [
          {
            title: 'A testable CLI with subcommands',
            note: 'run takes args and writers instead of touching os.Args/os.Stdout, so we can call it like a test would.',
            code: r`package main

import (
    "bytes"
    "errors"
    "flag"
    "fmt"
    "io"
    "strings"
)

func run(args []string, stdout, stderr io.Writer) error {
    if len(args) < 1 {
        return errors.New("usage: tool <greet|count> [flags]")
    }
    switch args[0] {
    case "greet":
        fs := flag.NewFlagSet("greet", flag.ContinueOnError)
        fs.SetOutput(stderr)
        name := fs.String("name", "gopher", "who to greet")
        shout := fs.Bool("shout", false, "upper-case output")
        if err := fs.Parse(args[1:]); err != nil {
            return err
        }
        msg := "hello, " + *name
        if *shout {
            msg = strings.ToUpper(msg)
        }
        fmt.Fprintln(stdout, msg)
    case "count":
        fs := flag.NewFlagSet("count", flag.ContinueOnError)
        if err := fs.Parse(args[1:]); err != nil {
            return err
        }
        fmt.Fprintln(stdout, len(fs.Args()), "args")
    default:
        return fmt.Errorf("unknown command %q", args[0])
    }
    return nil
}

func main() {
    for _, args := range [][]string{
        {"greet"},
        {"greet", "-name", "ada", "-shout"},
        {"count", "a", "b", "c"},
        {"deploy"},
        {"greet", "-nmae", "typo"},
    } {
        var out, errOut bytes.Buffer
        err := run(args, &out, &errOut)
        fmt.Printf("%-30q out=%q err=%v\n", strings.Join(args, " "), out.String(), err)
    }
}`,
            output: r`"greet"                        out="hello, gopher\n" err=<nil>
"greet -name ada -shout"       out="HELLO, ADA\n" err=<nil>
"count a b c"                  out="3 args\n" err=<nil>
"deploy"                       out="" err=unknown command "deploy"
"greet -nmae typo"             out="" err=flag provided but not defined: -nmae`,
            experiments: [
              { label: 'Forget to dereference a flag', find: '        msg := "hello, " + *name', replace: '        msg := "hello, " + name', explain: 'fs.String returns *string: “mismatched types untyped string and *string”. Dereference with *name.' },
            ],
          },
        ],
        remember: [
          'flag returns pointers; Parse before use.',
          'FlagSet per subcommand.',
          'func run(args, stdout, stderr) error for testability.',
          'stdout for data, stderr for messages, non-zero exit on error.',
        ],
        mistake: {
          bad: r`package main

import (
    "flag"
    "fmt"
)

func main() {
    port := flag.Int("port", 8080, "listen port")
    flag.Parse()
    fmt.Println("listening on", port+1)
}`,
          why: 'port is *int: “mismatched types *int and untyped int”. Use *port.',
          fix: r`package main

import (
    "flag"
    "fmt"
)

func main() {
    port := flag.Int("port", 8080, "listen port")
    flag.Parse()
    fmt.Println("listening on", *port)
}`,
        },
        quiz: { q: 'Why might you avoid calling os.Exit deep inside a program?', options: ['It is slow', 'Deferred functions don’t run', 'It panics', 'It’s deprecated'], answer: 1, why: 'os.Exit terminates immediately; return errors up to main instead.' },
      },
      {
        id: 'config',
        title: 'Configuration: flags, env vars and files',
        tag: '12-factor config, os.Getenv, LookupEnv, defaults, validation, precedence, secrets',
        official: 'https://12factor.net/config',
        intro: 'Services read configuration from the environment (12-factor), with flags for local overrides and optional files. Load it once at startup into a typed struct, validate it, fail fast with a clear message — and never log secrets.',
        points: [
          '`os.LookupEnv` distinguishes unset from empty; `os.Getenv` doesn’t.',
          'Precedence: defaults < config file < env vars < flags.',
          'Parse into typed fields (time.Duration, int, bool) once; pass the struct down — no os.Getenv scattered around.',
          'Validate everything and report all problems together (errors.Join).',
          'Secrets come from env or a secret manager; redact them in String()/LogValue().',
          'Libraries: envconfig, koanf, viper — or 40 lines of your own.',
        ],
        examples: [
          {
            title: 'Typed config from a fake environment',
            note: 'getenv is injected so the example (and tests) don’t depend on the real environment.',
            code: r`package main

import (
    "errors"
    "fmt"
    "log/slog"
    "os"
    "strconv"
    "time"
)

type Config struct {
    Port        int
    DBURL       string
    Timeout     time.Duration
    Debug       bool
    APIKey      string
}

func (c Config) LogValue() slog.Value {
    return slog.GroupValue(
        slog.Int("port", c.Port),
        slog.Duration("timeout", c.Timeout),
        slog.Bool("debug", c.Debug),
        slog.String("api_key", "[redacted]"),
    )
}

func Load(getenv func(string) (string, bool)) (Config, error) {
    c := Config{Port: 8080, Timeout: 5 * time.Second}
    var errs []error
    if v, ok := getenv("PORT"); ok {
        p, err := strconv.Atoi(v)
        if err != nil || p <= 0 || p > 65535 {
            errs = append(errs, fmt.Errorf("PORT: invalid value %q", v))
        }
        c.Port = p
    }
    if v, ok := getenv("TIMEOUT"); ok {
        d, err := time.ParseDuration(v)
        if err != nil {
            errs = append(errs, fmt.Errorf("TIMEOUT: %w", err))
        }
        c.Timeout = d
    }
    c.DBURL, _ = getenv("DATABASE_URL")
    if c.DBURL == "" {
        errs = append(errs, errors.New("DATABASE_URL is required"))
    }
    v, _ := getenv("DEBUG")
    c.Debug, _ = strconv.ParseBool(v)
    c.APIKey, _ = getenv("API_KEY")
    return c, errors.Join(errs...)
}

func fakeEnv(m map[string]string) func(string) (string, bool) {
    return func(k string) (string, bool) { v, ok := m[k]; return v, ok }
}

func main() {
    c, err := Load(fakeEnv(map[string]string{
        "DATABASE_URL": "postgres://db/shop", "TIMEOUT": "2s", "DEBUG": "true", "API_KEY": "sk-123",
    }))
    fmt.Println(err)
    logger := slog.New(slog.NewTextHandler(os.Stdout, &slog.HandlerOptions{
        ReplaceAttr: func(g []string, a slog.Attr) slog.Attr {
            if a.Key == slog.TimeKey { return slog.Attr{} }
            return a
        },
    }))
    logger.Info("config loaded", "config", c)

    _, err = Load(fakeEnv(map[string]string{"PORT": "99999", "TIMEOUT": "soon"}))
    fmt.Println(err)
}`,
            output: r`<nil>
level=INFO msg="config loaded" config.port=8080 config.timeout=2s config.debug=true config.api_key=[redacted]
PORT: invalid value "99999"
TIMEOUT: time: invalid duration "soon"
DATABASE_URL is required`,
            experiments: [
              { label: 'Log the struct without LogValue', find: 'func (c Config) LogValue() slog.Value {', replace: 'func (c Config) logValue() slog.Value {', explain: 'Without the LogValuer method slog prints the raw struct — including APIKey:sk-123. Redact secrets at the type level.' },
            ],
          },
        ],
        remember: [
          'Load once into a typed struct.',
          'LookupEnv for unset vs empty.',
          'Validate and report all errors.',
          'Redact secrets with LogValue/String.',
        ],
        mistake: {
          bad: r`package main

import (
    "fmt"
    "os"
)

func main() {
    port := os.Getenv("PORT")
    if port == nil {
        port = "8080"
    }
    fmt.Println(port)
}`,
          why: 'Getenv returns a string; a string can’t be nil. Compare with "" or use os.LookupEnv.',
          fix: r`package main

import (
    "fmt"
    "os"
)

func main() {
    port, ok := os.LookupEnv("PORT_FOR_GOSKETCH_DEMO")
    if !ok {
        port = "8080"
    }
    fmt.Println(port)
}`,
        },
        quiz: { q: 'Typical precedence for config sources?', options: ['flags < env < defaults', 'defaults < file < env < flags', 'env < flags < file', 'random'], answer: 1, why: 'More specific, later sources override general ones.' },
      },
      {
        id: 'containers',
        title: 'Docker, containers and deployment',
        tag: 'multi-stage builds, distroless/scratch, CGO_ENABLED=0, ko, GOMAXPROCS & GOMEMLIMIT in containers, health checks',
        official: 'https://docs.docker.com/language/golang/',
        intro: 'A Go service ships as a tiny container: build in a golang image, copy the static binary into distroless or scratch. Images of 10–20 MB start in milliseconds. Go 1.25 also reads cgroup CPU limits for GOMAXPROCS, and GOMEMLIMIT keeps the heap inside the memory limit.',
        points: [
          'Multi-stage Dockerfile: cache `go mod download`, build with `CGO_ENABLED=0 -trimpath -ldflags="-s -w"`.',
          'Final stage `gcr.io/distroless/static:nonroot` (CA certs, tzdata, non-root user) or `scratch`.',
          '`ko build ./cmd/api` builds and pushes images without a Dockerfile.',
          'Set GOMEMLIMIT to ~90% of the container memory limit (or derive it automatically).',
          'Expose /healthz and /readyz; handle SIGTERM with graceful shutdown.',
          'Embed tzdata (`import _ "time/tzdata"`) if the base image lacks zoneinfo.',
        ],
        deep: [
          {
            h: 'A production Dockerfile',
            text: ['Build cache mounts make rebuilds fast; the final image only contains the binary.'],
            code: r`# syntax=docker/dockerfile:1
FROM golang:1.27 AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN --mount=type=cache,target=/go/pkg/mod go mod download
COPY . .
RUN --mount=type=cache,target=/go/pkg/mod --mount=type=cache,target=/root/.cache/go-build \
    CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/api ./cmd/api

FROM gcr.io/distroless/static:nonroot
COPY --from=build /out/api /api
ENV GOMEMLIMIT=450MiB
EXPOSE 8080
USER nonroot:nonroot
ENTRYPOINT ["/api"]`,
            lang: 'dockerfile',
          },
        ],
        examples: [
          {
            title: 'Liveness and readiness endpoints',
            note: 'Readiness flips to 503 when shutdown begins, so the load balancer stops sending traffic before the server closes.',
            code: r`package main

import (
    "fmt"
    "net/http"
    "net/http/httptest"
    "sync/atomic"
)

type Health struct{ ready atomic.Bool }

func (h *Health) Routes(mux *http.ServeMux) {
    mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, r *http.Request) {
        fmt.Fprint(w, "ok") // process is alive
    })
    mux.HandleFunc("GET /readyz", func(w http.ResponseWriter, r *http.Request) {
        if !h.ready.Load() {
            http.Error(w, "not ready", http.StatusServiceUnavailable)
            return
        }
        fmt.Fprint(w, "ready")
    })
}

func probe(mux *http.ServeMux, path string) string {
    rec := httptest.NewRecorder()
    mux.ServeHTTP(rec, httptest.NewRequest("GET", path, nil))
    return fmt.Sprint(rec.Code)
}

func main() {
    h := &Health{}
    mux := http.NewServeMux()
    h.Routes(mux)

    fmt.Println("starting:  live", probe(mux, "/healthz"), "ready", probe(mux, "/readyz"))
    h.ready.Store(true) // after DB connected, caches warmed
    fmt.Println("serving:   live", probe(mux, "/healthz"), "ready", probe(mux, "/readyz"))
    h.ready.Store(false) // SIGTERM received: drain first
    fmt.Println("draining:  live", probe(mux, "/healthz"), "ready", probe(mux, "/readyz"))
}`,
            output: r`starting:  live 200 ready 503
serving:   live 200 ready 200
draining:  live 200 ready 503`,
            experiments: [],
          },
        ],
        remember: [
          'Multi-stage build → distroless/scratch.',
          'CGO_ENABLED=0 static binary.',
          'GOMEMLIMIT ≈ 90% of the limit.',
          'Readiness drains before shutdown.',
        ],
        mistake: {
          bad: r`package main

import (
    "fmt"
    "sync/atomic"
)

func main() {
    var ready atomic.Bool
    ready = true
    fmt.Println(ready.Load())
}`,
          why: 'atomic.Bool is a struct; you can’t assign true to it. Use ready.Store(true).',
          fix: r`package main

import (
    "fmt"
    "sync/atomic"
)

func main() {
    var ready atomic.Bool
    ready.Store(true)
    fmt.Println(ready.Load())
}`,
        },
        quiz: { q: 'Why use CGO_ENABLED=0 for container images?', options: ['Faster CPU', 'Static binary that runs on scratch/distroless without libc', 'Smaller source', 'Required by Docker'], answer: 1, why: 'Without cgo the binary has no dynamic libc dependency.' },
      },
      {
        id: 'grpc',
        title: 'Microservices: gRPC and RPC',
        tag: 'protobuf, protoc-gen-go, unary and streaming RPCs, interceptors, deadlines, net/rpc, Connect',
        official: 'https://grpc.io/docs/languages/go/quickstart/',
        intro: 'Services talk over HTTP/JSON or gRPC. gRPC uses Protocol Buffers for a typed contract, generates Go client and server code, runs over HTTP/2 with streaming, and propagates deadlines. The standard library’s net/rpc shows the same idea in miniature, and we can run it right here.',
        points: [
          'Define services in .proto; generate with `protoc --go_out=. --go-grpc_out=.` (or buf generate).',
          'Server: implement the generated interface; register with grpc.NewServer(). Client: grpc.NewClient(target, creds).',
          'Every call takes a ctx — deadlines and cancellation cross service boundaries.',
          'Interceptors are gRPC middleware: auth, logging, metrics, retries (otelgrpc for tracing).',
          'Errors use status codes: `status.Error(codes.NotFound, "…")`.',
          'Connect (connectrpc.com) serves gRPC, gRPC-Web and plain HTTP/JSON from the same handlers.',
        ],
        deep: [
          {
            h: 'A .proto contract and server',
            text: ['The generated code gives you an interface to implement; this is the shape of a typical service.'],
            code: r`// inventory.proto
syntax = "proto3";
package inventory.v1;
option go_package = "example.com/shop/gen/inventory/v1;inventoryv1";

service Inventory {
  rpc GetStock(GetStockRequest) returns (GetStockResponse);
  rpc Watch(WatchRequest) returns (stream StockEvent);
}
message GetStockRequest  { string sku = 1; }
message GetStockResponse { string sku = 1; int32 quantity = 2; }`,
            lang: 'protobuf',
          },
          {
            h: 'Implementing it in Go',
            text: ['Embedding Unimplemented… keeps the server forward compatible.'],
            code: r`type server struct {
    inventoryv1.UnimplementedInventoryServer
    stock map[string]int32
}

func (s *server) GetStock(ctx context.Context, req *inventoryv1.GetStockRequest) (*inventoryv1.GetStockResponse, error) {
    q, ok := s.stock[req.GetSku()]
    if !ok {
        return nil, status.Errorf(codes.NotFound, "sku %q not found", req.GetSku())
    }
    return &inventoryv1.GetStockResponse{Sku: req.GetSku(), Quantity: q}, nil
}`,
            run: false,
          },
        ],
        examples: [
          {
            title: 'RPC with the standard library (JSON-RPC over an in-memory pipe)',
            note: 'net/rpc exposes methods of the form func (t *T) Method(args A, reply *R) error. gRPC follows the same request/response idea with protobuf and HTTP/2.',
            code: r`package main

import (
    "errors"
    "fmt"
    "net"
    "net/rpc"
    "net/rpc/jsonrpc"
)

type StockArgs struct{ SKU string }
type StockReply struct {
    SKU      string
    Quantity int
}

type Inventory struct{ stock map[string]int }

func (inv *Inventory) GetStock(args StockArgs, reply *StockReply) error {
    q, ok := inv.stock[args.SKU]
    if !ok {
        return errors.New("not found: " + args.SKU)
    }
    *reply = StockReply{args.SKU, q}
    return nil
}

func main() {
    srv := rpc.NewServer()
    srv.Register(&Inventory{stock: map[string]int{"gopher-plush": 12}})

    clientConn, serverConn := net.Pipe()
    go srv.ServeCodec(jsonrpc.NewServerCodec(serverConn))
    client := jsonrpc.NewClient(clientConn)
    defer client.Close()

    var reply StockReply
    err := client.Call("Inventory.GetStock", StockArgs{"gopher-plush"}, &reply)
    fmt.Printf("%+v %v\n", reply, err)

    err = client.Call("Inventory.GetStock", StockArgs{"unicorn"}, &reply)
    fmt.Println("error:", err)

    err = client.Call("Inventory.Delete", StockArgs{"x"}, &reply)
    fmt.Println("error:", err)
}`,
            output: r`{SKU:gopher-plush Quantity:12} <nil>
error: not found: unicorn
error: rpc: can't find method Inventory.Delete`,
            experiments: [
              { label: 'Pass the reply by value', find: 'StockArgs{"gopher-plush"}, &reply)', replace: 'StockArgs{"gopher-plush"}, reply)', explain: 'The client must decode into a pointer: the call fails with “reading body json: Unmarshal(non-pointer main.StockReply)”, the codec gives up, and every later call reports “connection is shut down”.' },
            ],
          },
        ],
        remember: [
          '.proto is the contract; generate code.',
          'ctx deadlines cross services.',
          'Interceptors = gRPC middleware.',
          'Status codes for errors.',
        ],
        mistake: {
          bad: r`package main

import (
    "fmt"
    "net/rpc"
)

type Calc struct{}

func (c *Calc) Add(args [2]int) int { return args[0] + args[1] }

func main() {
    err := rpc.NewServer().Register(&Calc{})
    fmt.Println(err)
}`,
          why: 'net/rpc methods must look like Method(args T, reply *R) error. Calc has no suitable methods, so Register returns an error (“type Calc has no exported methods of suitable type”).',
          fix: r`package main

import (
    "fmt"
    "net/rpc"
)

type Calc struct{}

func (c *Calc) Add(args [2]int, reply *int) error {
    *reply = args[0] + args[1]
    return nil
}

func main() {
    err := rpc.NewServer().Register(&Calc{})
    fmt.Println(err)
}`,
        },
        quiz: { q: 'What carries deadlines across gRPC calls?', options: ['HTTP headers you set manually', 'The ctx passed to each call', 'Environment variables', 'Nothing'], answer: 1, why: 'gRPC propagates the context deadline to the server as grpc-timeout.' },
      },
      {
        id: 'kubernetes',
        title: 'Go and Kubernetes',
        tag: 'client-go, informers, controllers and reconcile loops, operators, controller-runtime, leader election',
        official: 'https://kubernetes.io/docs/concepts/architecture/controller/',
        intro: 'Kubernetes is written in Go, and so are most tools around it. Its core pattern is the controller: watch the desired state, compare with the actual state, and act to converge — a reconcile loop. controller-runtime and kubebuilder make writing your own operators straightforward.',
        points: [
          'client-go talks to the API server; informers cache resources locally and deliver add/update/delete events.',
          'Workqueues deduplicate and rate-limit keys to reconcile.',
          'Reconcile must be idempotent: given a key, read current state, make it match the spec, return.',
          'Return requeue-after or an error to retry with backoff; never assume events arrive in order or exactly once.',
          'Leader election ensures one active controller replica.',
          'kubebuilder scaffolds CRDs, controllers and webhooks on top of controller-runtime.',
        ],
        deep: [
          {
            h: 'A controller-runtime reconciler',
            text: ['The shape of every operator: fetch, compare, act, requeue.'],
            code: r`func (r *SiteReconciler) Reconcile(ctx context.Context, req ctrl.Request) (ctrl.Result, error) {
    var site webv1.Site
    if err := r.Get(ctx, req.NamespacedName, &site); err != nil {
        return ctrl.Result{}, client.IgnoreNotFound(err)
    }
    var dep appsv1.Deployment
    err := r.Get(ctx, req.NamespacedName, &dep)
    if apierrors.IsNotFound(err) {
        return ctrl.Result{}, r.Create(ctx, desiredDeployment(&site))
    }
    if *dep.Spec.Replicas != site.Spec.Replicas {
        dep.Spec.Replicas = &site.Spec.Replicas
        return ctrl.Result{}, r.Update(ctx, &dep)
    }
    return ctrl.Result{RequeueAfter: 5 * time.Minute}, nil
}`,
            run: false,
          },
        ],
        examples: [
          {
            title: 'A reconcile loop in miniature',
            note: 'Desired replicas vs actual pods. Each reconcile step moves the world one action closer; running it again when converged does nothing (idempotent).',
            code: r`package main

import (
    "fmt"
    "slices"
)

type Spec struct{ Replicas int }

type Cluster struct{ pods []string }

func reconcile(spec Spec, c *Cluster, next *int) []string {
    var actions []string
    for len(c.pods) < spec.Replicas {
        *next++
        name := fmt.Sprintf("web-%d", *next)
        c.pods = append(c.pods, name)
        actions = append(actions, "create "+name)
    }
    for len(c.pods) > spec.Replicas {
        victim := c.pods[len(c.pods)-1]
        c.pods = slices.Delete(c.pods, len(c.pods)-1, len(c.pods))
        actions = append(actions, "delete "+victim)
    }
    if len(actions) == 0 {
        actions = append(actions, "in sync")
    }
    return actions
}

func main() {
    c := &Cluster{}
    next := 0
    for _, desired := range []int{3, 3, 1, 2} {
        fmt.Println("desired", desired, "->", reconcile(Spec{desired}, c, &next), c.pods)
    }
    c.pods = c.pods[:1] // a pod crashed
    fmt.Println("after crash ->", reconcile(Spec{2}, c, &next), c.pods)
}`,
            output: r`desired 3 -> [create web-1 create web-2 create web-3] [web-1 web-2 web-3]
desired 3 -> [in sync] [web-1 web-2 web-3]
desired 1 -> [delete web-3 delete web-2] [web-1]
desired 2 -> [create web-4] [web-1 web-4]
after crash -> [create web-5] [web-1 web-5]`,
            experiments: [],
          },
        ],
        remember: [
          'Controllers converge actual → desired.',
          'Reconcile is idempotent and level-based.',
          'Informers cache; workqueues dedupe.',
          'controller-runtime / kubebuilder for operators.',
        ],
        mistake: {
          bad: r`package main

import "fmt"

type Result struct{ Requeue bool }

func reconcile(key string) (Result, error) {
    if key == "" {
        return Result{}, fmt.Errorf("empty key")
    }
    return Result{}
}

func main() {
    fmt.Println(reconcile("default/web"))
}`,
          why: 'reconcile declares two results, but the last return gives one: “not enough return values”.',
          fix: r`package main

import "fmt"

type Result struct{ Requeue bool }

func reconcile(key string) (Result, error) {
    if key == "" {
        return Result{}, fmt.Errorf("empty key")
    }
    return Result{}, nil
}

func main() {
    fmt.Println(reconcile("default/web"))
}`,
        },
        quiz: { q: 'Why must a reconcile function be idempotent?', options: ['For speed', 'Events can repeat or be missed; it may run many times for the same state', 'Kubernetes requires pure functions', 'It needn’t be'], answer: 1, why: 'Level-based reconciliation re-runs freely; idempotence makes that safe.' },
      },
      {
        id: 'plugins',
        title: 'Extensibility: registries, plugins and WebAssembly',
        tag: 'init() registration, database/sql-style drivers, plugin package limits, hashicorp/go-plugin, Wasm',
        official: 'https://pkg.go.dev/plugin',
        intro: 'Go programs are usually extended at compile time: packages register implementations in init(), like database/sql drivers and image decoders. Runtime plugins exist (the plugin package) but are fragile; process-based plugins over RPC and WebAssembly modules are the robust alternatives.',
        points: [
          'Registry pattern: a map of name → constructor, filled by `Register` calls from init() in each implementation package; enabled by a blank import `_ "…/s3"`.',
          'Make Register panic on duplicates — it catches wiring bugs at start-up.',
          'The plugin package loads .so files, but only on Linux/macOS/FreeBSD, needs cgo, and the plugin must be built with the exact same toolchain and dependency versions.',
          'hashicorp/go-plugin runs plugins as subprocesses talking gRPC — used by Terraform, Vault, Packer.',
          'WebAssembly: GOOS=wasip1 GOARCH=wasm builds Wasm modules; Go 1.24 added //go:wasmexport. Hosts like wazero run them sandboxed.',
          'Prefer compile-time registration unless third parties must ship extensions separately.',
        ],
        examples: [
          {
            title: 'An init()-based storage registry',
            note: 'In a real project each backend lives in its own package and registers itself in init(); main just imports what it needs.',
            code: r`package main

import (
    "fmt"
    "slices"
    "sort"
    "strings"
)

type Storage interface {
    Put(key, val string)
    Get(key string) (string, bool)
}

type Factory func(dsn string) (Storage, error)

var registry = map[string]Factory{}

func Register(name string, f Factory) {
    if _, dup := registry[name]; dup {
        panic("storage: Register called twice for " + name)
    }
    registry[name] = f
}

func Open(dsn string) (Storage, error) {
    scheme, rest, _ := strings.Cut(dsn, "://")
    f, ok := registry[scheme]
    if !ok {
        names := make([]string, 0, len(registry))
        for n := range registry {
            names = append(names, n)
        }
        sort.Strings(names)
        return nil, fmt.Errorf("unknown storage %q (have %v)", scheme, names)
    }
    return f(rest)
}

// ---- package mem ----
type mem struct{ m map[string]string }

func (s *mem) Put(k, v string)              { s.m[k] = v }
func (s *mem) Get(k string) (string, bool)  { v, ok := s.m[k]; return v, ok }

func init() {
    Register("mem", func(string) (Storage, error) { return &mem{m: map[string]string{}}, nil })
}

// ---- package logged (decorates another backend) ----
type logged struct{ Storage; log *[]string }

func (l logged) Put(k, v string) { *l.log = append(*l.log, "put "+k); l.Storage.Put(k, v) }

func init() {
    Register("logged", func(dsn string) (Storage, error) {
        inner, err := Open(dsn)
        if err != nil {
            return nil, err
        }
        return logged{inner, new([]string)}, nil
    })
}

func main() {
    s, _ := Open("mem://")
    s.Put("lang", "go")
    v, ok := s.Get("lang")
    fmt.Println(v, ok)

    l, _ := Open("logged://mem://")
    l.Put("a", "1")
    l.Put("b", "2")
    fmt.Println(*l.(logged).log)

    _, err := Open("s3://bucket")
    fmt.Println(err)
    fmt.Println(slices.Sorted(func(yield func(string) bool) {
        for k := range registry {
            if !yield(k) {
                return
            }
        }
    }))
}`,
            output: r`go true
[put a put b]
unknown storage "s3" (have [logged mem])
[logged mem]`,
            experiments: [
              { label: 'Register the same name twice', find: '    Register("logged", func(dsn string) (Storage, error) {', replace: '    Register("mem", nil)\n    Register("logged", func(dsn string) (Storage, error) {', explain: 'The duplicate panics during init — before main runs: “panic: storage: Register called twice for mem”. Fail fast on wiring mistakes.' },
            ],
          },
        ],
        remember: [
          'Compile-time registration via init() + blank imports.',
          'Panic on duplicate registration.',
          'plugin package is fragile; prefer go-plugin or Wasm.',
          'GOOS=wasip1 for Wasm modules.',
        ],
        mistake: {
          bad: r`package main

import "fmt"

var registry = map[string]func() string{}

func init() {
    registry["hello"] = func() string { return "hi" }
}

func main() {
    init()
    fmt.Println(registry["hello"]())
}`,
          why: 'init functions run automatically and can’t be called: “undefined: init”.',
          fix: r`package main

import "fmt"

var registry = map[string]func() string{}

func init() {
    registry["hello"] = func() string { return "hi" }
}

func main() {
    fmt.Println(registry["hello"]())
}`,
        },
        quiz: { q: 'How does database/sql learn about the Postgres driver?', options: ['Config file', 'The driver package calls sql.Register in init(), triggered by a blank import', 'Reflection over all packages', 'Environment variable'], answer: 1, why: 'import _ "github.com/jackc/pgx/v5/stdlib" runs its init, which registers the driver.' },
      },
    ],
  },
];
