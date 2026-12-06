// Guided tracks: ordered lesson paths for a goal, each ending in a summary page.
// Every id must be a lesson id from content/index.js (checked by scripts/check-content.mjs).
export const TRACKS = [
  {
    id: 'web',
    title: 'Web backend & APIs',
    emoji: '🌐',
    blurb: 'From hello world to a production JSON API on net/http: routing, middleware, validation, databases, tests and graceful shutdown.',
    lessons: ['hello', 'go-tool', 'variables', 'functions', 'packages', 'slices', 'maps', 'structs', 'methods', 'interfaces', 'errors', 'wrapping', 'defer', 'json', 'goroutines', 'context', 'http-server', 'middleware', 'json-api', 'http-client', 'html-template', 'database-sql', 'db-patterns', 'testing', 'slog', 'graceful-shutdown', 'proj-shortener'],
    summary: {
      learned: ['Route requests with Go 1.22 method and wildcard patterns', 'Decode, validate and encode JSON with clear status codes', 'Stack middleware for logging, recovery and auth', 'Keep data access behind small interfaces and translate errors', 'Use context for timeouts and cancellation end to end', 'Test handlers with httptest and run servers with timeouts and graceful shutdown'],
      next: ['Build the URL shortener with Postgres (pgx + sqlc)', 'Read “Let’s Go” and “Let’s Go Further” by Alex Edwards', 'Add OpenTelemetry tracing and Prometheus metrics'],
    },
  },
  {
    id: 'cloud',
    title: 'Cloud, DevOps & CLI tools',
    emoji: '☁️',
    blurb: 'Single-binary tools and cloud-native services: flags, config, cross-compiling, containers, Kubernetes controllers.',
    lessons: ['hello', 'go-tool', 'when-go', 'packages', 'files', 'io-bufio', 'errors', 'json', 'cli-tools', 'config', 'modules', 'builds', 'embed-ldflags', 'generate-vet', 'testing', 'containers', 'graceful-shutdown', 'observability', 'kubernetes', 'plugins', 'proj-cli', 'proj-logs'],
    summary: {
      learned: ['Write testable CLIs with flag and subcommands', 'Load typed, validated configuration from env and flags', 'Cross-compile static binaries and stamp versions', 'Package services in tiny distroless containers', 'Expose health checks and shut down cleanly in Kubernetes', 'Understand controllers and reconcile loops'],
      next: ['Rebuild a tool you use daily with cobra and release it with GoReleaser', 'Write a small Kubernetes operator with kubebuilder', 'Read the source of a CLI you love (gh, kubectl, hugo)'],
    },
  },
  {
    id: 'concurrency',
    title: 'Concurrency',
    emoji: '🧵',
    blurb: 'Goroutines, channels, select, mutexes, context and the patterns built on them — then the memory model and scheduler underneath.',
    lessons: ['functions', 'go-philosophy', 'goroutines', 'channels', 'select', 'sync', 'context', 'pipelines', 'worker-pool', 'errgroup', 'atomic', 'sync-advanced', 'races-leaks', 'concurrency-design', 'memory-model', 'channel-internals', 'gmp', 'proj-crawler', 'proj-jobqueue', 'build-pubsub'],
    summary: {
      learned: ['Start goroutines and always know how they end', 'Use channels for hand-offs and pipelines, mutexes for shared state', 'Bound concurrency with pools and semaphores', 'Propagate cancellation with context and errgroup', 'Find races, deadlocks and leaks', 'Explain happens-before and the GMP scheduler'],
      next: ['Read “Concurrency in Go” by Katherine Cox-Buday', 'Test timing code deterministically with testing/synctest', 'Trace a concurrent program with go tool trace'],
    },
  },
  {
    id: 'systems',
    title: 'Systems & networking',
    emoji: '🔌',
    blurb: 'TCP servers, binary protocols, files, memory layout, unsafe and cgo, and how the runtime really works.',
    lessons: ['basic-types', 'pointers', 'slices-deep', 'strings', 'io-bufio', 'files', 'encodings', 'tcp', 'http-client', 'goroutines', 'channels', 'escape-analysis', 'gc-tuning', 'interface-internals', 'map-slice-internals', 'unsafe-cgo', 'reflection', 'compiler', 'build-kv', 'proj-chat'],
    summary: {
      learned: ['Write TCP servers with framing and deadlines', 'Encode binary protocols with encoding/binary and checksums', 'Reason about stack vs heap and struct layout', 'Tune the GC with GOGC and GOMEMLIMIT', 'Use unsafe and cgo only when justified', 'Read compiler output: inlining, escape analysis, bounds checks'],
      next: ['Implement a Redis-protocol (RESP) server', 'Read runtime/HACKING.md and the GC guide', 'Profile and remove allocations from a hot path'],
    },
  },
  {
    id: 'microservices',
    title: 'Microservices & gRPC',
    emoji: '🛰️',
    blurb: 'Service design, RPC contracts, resilience patterns, observability and deployment for distributed Go systems.',
    lessons: ['interfaces', 'wrapping', 'context', 'json-api', 'http-client', 'middleware', 'grpc', 'resilience', 'caching', 'errgroup', 'project-layout', 'functional-options', 'test-doubles', 'config', 'slog', 'observability', 'containers', 'kubernetes', 'graceful-shutdown', 'proj-jobqueue'],
    summary: {
      learned: ['Define service contracts with protobuf and gRPC', 'Propagate deadlines and errors across services', 'Add retries, rate limits and circuit breakers', 'Cache with TTLs and coalesce requests', 'Structure services so they’re testable with fakes', 'Ship observable, gracefully-stopping services'],
      next: ['Build two services that talk gRPC with Connect', 'Add OpenTelemetry traces across both', 'Read “Building Microservices” (Sam Newman) with Go examples in mind'],
    },
  },
  {
    id: 'data',
    title: 'Data & databases',
    emoji: '🗄️',
    blurb: 'Parsing, encoding and storing data: JSON, CSV, binary, database/sql, repositories, caching and a storage engine from scratch.',
    lessons: ['slices', 'maps', 'structs', 'strings', 'strconv', 'json', 'encodings', 'io-bufio', 'files', 'sorting', 'database-sql', 'db-patterns', 'caching', 'generics', 'iterators', 'build-lru', 'build-kv', 'proj-logs'],
    summary: {
      learned: ['Move data through JSON, CSV, XML, binary and gob', 'Use database/sql correctly: pools, placeholders, Scan, ErrNoRows', 'Wrap data access in repositories with transactions', 'Cache safely with TTLs, LRU and singleflight', 'Build a write-ahead-log key-value store'],
      next: ['Try pgx and sqlc against a real Postgres', 'Add an LSM-style SSTable to the KV store', 'Explore DuckDB or SQLite from Go'],
    },
  },
  {
    id: 'perf',
    title: 'Performance',
    emoji: '🏎️',
    blurb: 'Measure first: benchmarks, pprof, the tracer, allocations, the GC, and compiler optimisations including PGO.',
    lessons: ['slices-deep', 'strings', 'bench-fuzz', 'pprof', 'exec-trace', 'perf-patterns', 'escape-analysis', 'gc-tuning', 'interface-internals', 'map-slice-internals', 'sync-advanced', 'atomic', 'compiler', 'observability'],
    summary: {
      learned: ['Write trustworthy benchmarks with b.Loop and benchstat', 'Read CPU and heap profiles', 'Use the execution tracer for latency problems', 'Cut allocations with preallocation and buffer reuse', 'Tune GOGC/GOMEMLIMIT', 'Use PGO and bounds-check hints'],
      next: ['Read “Efficient Go” by Bartłomiej Płotka', 'Set up continuous profiling and feed it to PGO', 'Optimise one real endpoint end to end and write up the numbers'],
    },
  },
  {
    id: 'interview',
    title: 'Interview prep',
    emoji: '🎯',
    blurb: 'The concepts interviewers probe and the coding tasks they ask, with the traps that catch people out.',
    lessons: ['basic-types', 'slices', 'slices-deep', 'maps', 'strings', 'methods', 'interfaces', 'nil-interface', 'errors', 'defer', 'panic-recover', 'generics', 'goroutines', 'channels', 'select', 'sync', 'context', 'worker-pool', 'memory-model', 'gmp', 'gc-tuning', 'drills', 'challenges', 'interview', 'error-index'],
    summary: {
      learned: ['Explain slices, maps, interfaces and nil precisely', 'Answer goroutine/channel semantics questions confidently', 'Solve classic concurrency tasks (ping-pong, pools, rate limiting)', 'Spot shadowing, aliasing and defer traps', 'Talk about the scheduler and GC at the right depth'],
      next: ['Do two drills a day and time yourself', 'Read “100 Go Mistakes and How to Avoid Them”', 'Build one project end to end to discuss in depth'],
    },
  },
];
