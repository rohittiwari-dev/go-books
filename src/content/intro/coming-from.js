// Coming from…: Python, JavaScript/TypeScript, Java/C#, Rust, C/C++.
const r = String.raw;

export const partsFrom = [
  {
    part: 'Coming from…',
    lessons: [
      {
        id: 'from-python',
        title: 'Coming from Python',
        tag: 'static types, slices vs lists, maps vs dicts, errors vs exceptions, goroutines vs asyncio',
        official: 'https://go.dev/doc/effective_go',
        intro: 'Python developers usually find Go pleasant: little syntax, a great standard library and fast programs. The big shifts are static types, explicit error returns instead of exceptions, and real parallelism with goroutines instead of the GIL and asyncio.',
        points: [
          'list → slice (`[]int`), dict → map (`map[string]int`), set → `map[T]struct{}`, tuple → struct or multiple return values.',
          'Exceptions → `error` values: `v, err := f(); if err != nil { return err }`. `panic` exists but is for bugs, not control flow.',
          'Classes → structs plus methods; inheritance → embedding and small interfaces; duck typing → interfaces satisfied implicitly (checked at compile time).',
          'List comprehensions → plain `for` loops (or `slices` helpers). Go prefers obvious loops.',
          'asyncio/threads → goroutines and channels, with no GIL: CPU-bound work really runs in parallel.',
          'pip/venv → go.mod; no virtualenv needed, and the result is one binary.',
        ],
        deep: [
          {
            h: 'Phrasebook',
            table: {
              head: ['Python', 'Go'],
              rows: [
                ['xs = [1, 2, 3]; xs.append(4)', 'xs := []int{1, 2, 3}; xs = append(xs, 4)'],
                ['d = {"a": 1}; d.get("b", 0)', 'd := map[string]int{"a": 1}; v, ok := d["b"]'],
                ['for i, x in enumerate(xs):', 'for i, x := range xs {'],
                ['[x * 2 for x in xs if x > 1]', 'a for loop with if and append'],
                ['try: ... except ValueError as e:', 'if err != nil { ... } / errors.As(err, &target)'],
                ['with open(p) as f:', 'f, err := os.Open(p); defer f.Close()'],
                ['f"{name} is {age}"', 'fmt.Sprintf("%s is %d", name, age)'],
                ['async def / await', 'go f() / channels / sync.WaitGroup'],
              ],
            },
          },
        ],
        examples: [
          {
            title: 'A Python script, translated',
            note: 'Word frequencies: a dict becomes a map, sorted() with a key becomes slices.SortFunc, and the error from strconv is handled explicitly.',
            code: r`package main

import (
    "cmp"
    "fmt"
    "slices"
    "strconv"
    "strings"
)

func main() {
    text := "the quick brown fox jumps over the lazy dog the end"
    freq := map[string]int{}
    for _, w := range strings.Fields(text) {
        freq[w]++
    }
    type kv struct {
        Word  string
        Count int
    }
    var pairs []kv
    for w, c := range freq {
        pairs = append(pairs, kv{w, c})
    }
    slices.SortFunc(pairs, func(a, b kv) int {
        return cmp.Or(cmp.Compare(b.Count, a.Count), cmp.Compare(a.Word, b.Word))
    })
    fmt.Println(pairs[:3])

    if n, err := strconv.Atoi("12x"); err != nil {
        fmt.Println("not a number:", err)
    } else {
        fmt.Println(n)
    }
}`,
            output: r`[{the 3} {brown 1} {dog 1}]
not a number: strconv.Atoi: parsing "12x": invalid syntax`,
            experiments: [
              { label: 'Use a Python-style ternary', find: '    fmt.Println(pairs[:3])', replace: '    top := pairs[0].Word if len(pairs) > 0 else ""\n    fmt.Println(pairs[:3], top)', explain: 'Go has no conditional expression. Write an if statement; it is one of Go’s deliberate omissions.' },
              { label: 'Ignore the error result', find: '    if n, err := strconv.Atoi("12x"); err != nil {', replace: '    n := strconv.Atoi("12x")\n    if err := error(nil); err != nil {', explain: 'Atoi returns (int, error); you can’t take just one. Go makes the error impossible to forget by accident.' },
            ],
          },
        ],
        remember: [
          'list → slice, dict → map, set → map[T]struct{}.',
          'Exceptions → returned errors; panic only for bugs.',
          'No comprehensions or ternaries: write the loop or the if.',
          'Goroutines run in parallel — no GIL.',
        ],
        mistake: {
          bad: r`package main

import "fmt"

func main() {
    names := []string{"ada", "bob"}
    names.append("cy")
    fmt.Println(len(names))
}`,
          why: 'Slices have no methods. append is a built-in that returns the new slice: names = append(names, "cy").',
          fix: r`package main

import "fmt"

func main() {
    names := []string{"ada", "bob"}
    names = append(names, "cy")
    fmt.Println(len(names))
}`,
        },
        quiz: { q: 'What replaces a Python set of strings in Go?', options: ['[]string', 'set[string]', 'map[string]struct{} (or map[string]bool)', 'There is no way'], answer: 2, why: 'Maps with empty-struct values are the idiomatic set; struct{} takes no space.' },
      },
      {
        id: 'from-js',
        title: 'Coming from JavaScript / TypeScript',
        tag: 'no undefined, real threads, structural typing, promises vs goroutines, JSON tags',
        official: 'https://go.dev/doc/effective_go',
        intro: 'TypeScript developers will recognise structural typing — Go interfaces work the same way. The changes are elsewhere: there is no event loop to keep unblocked, blocking calls are fine (they block one goroutine), JSON needs struct tags, and there is no undefined, only zero values and nil.',
        points: [
          'Promises and async/await → goroutines and channels. Blocking a goroutine is normal; the runtime parks it and runs others.',
          'TS interfaces are structural, and so are Go’s — but Go checks method sets, not object shapes with fields.',
          '`undefined`/`null` → zero values and `nil`. A missing map key returns the zero value; use `v, ok := m[k]` to tell.',
          'JSON objects → structs with tags: `Name string ‵json:"name"‵` (shown here with backticks). Or `map[string]any` for unknown shapes.',
          'npm → Go modules; there is no `node_modules` folder in your project, and the result is a single binary.',
          'Closures and first-class functions work as you expect, but `this` doesn’t exist: methods have an explicit receiver.',
        ],
        deep: [
          {
            h: 'Phrasebook',
            table: {
              head: ['JavaScript / TypeScript', 'Go'],
              rows: [
                ['const xs = [1, 2]; xs.push(3)', 'xs := []int{1, 2}; xs = append(xs, 3)'],
                ['xs.map(f).filter(g)', 'a for loop (or slices / iter helpers)'],
                ['await Promise.all([a(), b()])', 'errgroup.Group or a WaitGroup with goroutines'],
                ['JSON.parse(s)', 'json.Unmarshal([]byte(s), &v)'],
                ['obj?.a?.b ?? "x"', 'explicit nil checks'],
                ['try/catch', 'if err != nil'],
                ['interface User { name: string }', 'type User struct { Name string }'],
              ],
            },
          },
        ],
        examples: [
          {
            title: 'Promise.all, the Go way',
            note: 'Three “requests” run concurrently. Each goroutine writes to its own slot, so no lock is needed, and WaitGroup.Wait plays the role of await Promise.all.',
            code: r`package main

import (
    "fmt"
    "strings"
    "sync"
    "time"
)

func fetch(url string) string {
    time.Sleep(10 * time.Millisecond) // pretend to do I/O
    return strings.ToUpper(url)
}

func main() {
    urls := []string{"a.dev", "b.dev", "c.dev"}
    results := make([]string, len(urls))
    var wg sync.WaitGroup
    for i, u := range urls {
        wg.Add(1)
        go func() {
            defer wg.Done()
            results[i] = fetch(u)
        }()
    }
    wg.Wait()
    fmt.Println(strings.Join(results, ", "))

    ages := map[string]int{"ada": 36}
    v, ok := ages["bob"]
    fmt.Println(v, ok)
}`,
            output: r`A.DEV, B.DEV, C.DEV
0 false`,
            experiments: [
              { label: 'Forget wg.Wait()', find: '    wg.Wait()\n', replace: '', explain: 'main reads results before the goroutines have finished, so the output is usually empty strings. There is no implicit await: you wait explicitly.' },
              { label: 'Use undefined', find: '    fmt.Println(v, ok)', replace: '    fmt.Println(v == undefined, ok)', explain: 'Go has no undefined. A missing key gives the zero value (0) and ok == false.' },
            ],
          },
        ],
        remember: [
          'Blocking is fine: goroutines park, the runtime runs others.',
          'Zero values and nil, never undefined.',
          'JSON maps onto structs with tags.',
          'Promise.all → WaitGroup or errgroup.',
        ],
        mistake: {
          bad: r`package main

import "fmt"

type User struct {
    Name string
}

func main() {
    u := User{Name: "ada"}
    fmt.Println(u.name)
}`,
          why: 'Field names are case-sensitive and the field is Name. JS-style lower-case access fails: “u.name undefined (but does have field Name)”.',
          fix: r`package main

import "fmt"

type User struct {
    Name string
}

func main() {
    u := User{Name: "ada"}
    fmt.Println(u.Name)
}`,
        },
        quiz: { q: 'What does reading a missing key from map[string]int return?', options: ['undefined', 'nil', '0 (the zero value), and ok == false with the two-value form', 'A panic'], answer: 2, why: 'Maps return the zero value for missing keys; v, ok := m[k] tells you whether it was there.' },
      },
      {
        id: 'from-java',
        title: 'Coming from Java / C#',
        tag: 'no classes or inheritance, composition, implicit interfaces, no exceptions, no annotations',
        official: 'https://go.dev/doc/faq#inheritance',
        intro: 'Java and C# developers bring good instincts about types and large codebases. What changes is the shape of the code: no classes, no inheritance hierarchies, no annotations or dependency-injection frameworks, and interfaces defined by the consumer rather than the implementer.',
        points: [
          'Classes → structs + methods. Inheritance → embedding (composition) and interfaces.',
          'Interfaces are implicit and usually tiny; define them where they are used ("accept interfaces, return structs").',
          'Constructors → plain functions `NewServer(cfg Config) *Server`. Zero values often make them unnecessary.',
          'Exceptions → error values; checked exceptions → explicit `error` returns. `panic` is for programmer bugs.',
          'Annotations and reflection-heavy DI frameworks → explicit wiring in main (or code generation like Wire).',
          'Threads and executors → goroutines; `synchronized` → `sync.Mutex`; `CompletableFuture` → channels or errgroup.',
        ],
        deep: [
          {
            h: 'Phrasebook',
            table: {
              head: ['Java / C#', 'Go'],
              rows: [
                ['class Dog extends Animal', 'type Dog struct { Animal } (embedding)'],
                ['class X implements Runnable', 'just add the method; no declaration'],
                ['public / private', 'Capitalised / lower-case names'],
                ['throw new IOException(...)', 'return fmt.Errorf("read config: %w", err)'],
                ['List<String>', '[]string'],
                ['Map<String, Integer>', 'map[string]int'],
                ['Optional<T>', '(T, bool) or a pointer'],
                ['ExecutorService', 'goroutines + WaitGroup / worker pool'],
              ],
            },
          },
        ],
        examples: [
          {
            title: 'Composition instead of inheritance',
            note: 'Service embeds Logger, so Log is “promoted” onto Service. That’s delegation, not inheritance: there is no virtual dispatch through the embedded type.',
            code: r`package main

import "fmt"

type Logger struct{ Prefix string }

func (l Logger) Log(msg string) { fmt.Println(l.Prefix + msg) }

type Store interface {
    Get(id int) (string, bool)
}

type MemStore map[int]string

func (m MemStore) Get(id int) (string, bool) { v, ok := m[id]; return v, ok }

type Service struct {
    Logger       // embedded: Service gets Log()
    store  Store // depends on an interface, not a concrete type
}

func NewService(s Store) *Service {
    return &Service{Logger: Logger{Prefix: "[svc] "}, store: s}
}

func (s *Service) Name(id int) string {
    if v, ok := s.store.Get(id); ok {
        return v
    }
    s.Log(fmt.Sprintf("id %d not found", id))
    return "unknown"
}

func main() {
    svc := NewService(MemStore{1: "ada"})
    fmt.Println(svc.Name(1))
    fmt.Println(svc.Name(2))
}`,
            output: r`ada
[svc] id 2 not found
unknown`,
            experiments: [
              { label: 'Try the extends keyword', find: 'type Service struct {\n    Logger       // embedded: Service gets Log()', replace: 'type Service struct extends Logger {', explain: 'There is no extends in Go. Embed the type as an anonymous field instead.' },
              { label: 'Throw an exception', find: '    s.Log(fmt.Sprintf("id %d not found", id))', replace: '    throw fmt.Errorf("id %d not found", id)', explain: 'Go has no throw. Return an error value, or panic for true programming errors.' },
            ],
          },
        ],
        remember: [
          'Structs + methods + embedding replace classes and inheritance.',
          'Interfaces are implicit and defined by the consumer.',
          'NewX functions instead of constructors.',
          'Errors are returned, not thrown.',
        ],
        mistake: {
          bad: r`package main

import "fmt"

type Animal struct{ Name string }

func (a Animal) Speak() string { return a.Name + " makes a sound" }

type Dog struct{ Animal }

func main() {
    var a Animal = Dog{Animal{"Rex"}}
    fmt.Println(a.Speak())
}`,
          why: 'Embedding is not subtyping: a Dog is not an Animal, so it can’t be assigned to an Animal variable. Use an interface for polymorphism.',
          fix: r`package main

import "fmt"

type Speaker interface{ Speak() string }

type Animal struct{ Name string }

func (a Animal) Speak() string { return a.Name + " makes a sound" }

type Dog struct{ Animal }

func main() {
    var s Speaker = Dog{Animal{"Rex"}}
    fmt.Println(s.Speak())
}`,
        },
        quiz: { q: 'Where should a Go interface usually be defined?', options: ['Next to the implementation, like Java', 'In the package that uses it (the consumer)', 'In a shared interfaces package', 'In main only'], answer: 1, why: 'Implicit satisfaction lets consumers declare exactly the small interface they need.' },
      },
      {
        id: 'from-rust',
        title: 'Coming from Rust',
        tag: 'GC instead of ownership, error values instead of Result, interfaces vs traits, no enums',
        official: 'https://go.dev/doc/faq',
        intro: 'Rust developers find Go strikingly small. There is no borrow checker — the garbage collector owns memory — no sum types or exhaustive match, and generics are simpler. In return you get very fast compiles, an easy learning curve for teammates and a great concurrency story with goroutines.',
        points: [
          'Ownership and lifetimes → GC. You can share pointers freely; data races are your job (use `-race`, mutexes, channels).',
          '`Result<T, E>` and `?` → `(T, error)` and `if err != nil { return err }`. No `?` operator.',
          'Traits → interfaces (dynamic dispatch) and type-parameter constraints (static). No trait impls for foreign types; wrap in a new type.',
          '`enum` with data → interfaces with a sealed set of types, or a struct with a kind field; `match` → type switch (not exhaustive).',
          '`Option<T>` → pointer, zero value, or `(T, bool)`.',
          'async/await + tokio → goroutines: no colouring of functions, no executor to choose.',
        ],
        deep: [
          {
            h: 'Phrasebook',
            table: {
              head: ['Rust', 'Go'],
              rows: [
                ['let v: Vec<i32> = vec![1, 2]', 'v := []int32{1, 2}'],
                ['HashMap<String, i32>', 'map[string]int32'],
                ['fn f() -> Result<T, E> { x? }', 'func f() (T, error) { if err != nil { return zero, err } }'],
                ['impl Display for X', 'func (x X) String() string'],
                ['Box<dyn Trait>', 'an interface value'],
                ['Arc<Mutex<T>>', 'a struct with a sync.Mutex, shared by pointer'],
                ['tokio::spawn(async {...})', 'go func() {...}()'],
                ['match shape { ... }', 'switch s := shape.(type) { ... }'],
              ],
            },
          },
        ],
        examples: [
          {
            title: 'A Rust-style enum as a sealed interface',
            note: 'The unexported method isShape seals the interface: only types in this package can implement it. The type switch is Go’s closest thing to match — but the compiler won’t tell you if you forget a case.',
            code: r`package main

import (
    "fmt"
    "math"
)

type Shape interface{ isShape() }

type Circle struct{ R float64 }
type Rect struct{ W, H float64 }

func (Circle) isShape() {}
func (Rect) isShape()   {}

func area(s Shape) (float64, error) {
    switch v := s.(type) {
    case Circle:
        return math.Pi * v.R * v.R, nil
    case Rect:
        return v.W * v.H, nil
    default:
        return 0, fmt.Errorf("unknown shape %T", s)
    }
}

func main() {
    for _, s := range []Shape{Circle{1}, Rect{2, 3}} {
        a, err := area(s)
        if err != nil {
            fmt.Println("error:", err)
            continue
        }
        fmt.Printf("%T: %.2f\n", s, a)
    }
}`,
            output: r`main.Circle: 3.14
main.Rect: 6.00`,
            experiments: [
              { label: 'Use a ? operator', find: '        a, err := area(s)\n        if err != nil {\n            fmt.Println("error:", err)\n            continue\n        }', replace: '        a := area(s)?', explain: 'Go has no ? operator. Errors are checked explicitly with if err != nil.' },
              { label: 'Use a Rust match', find: '    switch v := s.(type) {', replace: '    match s {', explain: 'There is no match keyword; a type switch is the tool. Note that it is not exhaustive: keep a default case.' },
            ],
          },
        ],
        remember: [
          'GC instead of ownership; races are caught by -race, not the compiler.',
          '(T, error) + if err != nil instead of Result and ?.',
          'Sealed interface + type switch ≈ enum + match (not exhaustive).',
          'Goroutines instead of async/await: no function colouring.',
        ],
        mistake: {
          bad: r`package main

import "fmt"

func main() {
    v := []int{1, 2, 3}
    let total = 0
    for _, x := range v {
        total += x
    }
    fmt.Println(total)
}`,
          why: 'There is no let. Declare with := (or var total int).',
          fix: r`package main

import "fmt"

func main() {
    v := []int{1, 2, 3}
    total := 0
    for _, x := range v {
        total += x
    }
    fmt.Println(total)
}`,
        },
        quiz: { q: 'What does Go use instead of Rust’s ownership system to free memory?', options: ['Reference counting only', 'A concurrent garbage collector', 'Manual free()', 'Lifetimes'], answer: 1, why: 'Go’s tracing GC runs concurrently with your program; escape analysis keeps many values on the stack.' },
      },
      {
        id: 'from-c',
        title: 'Coming from C / C++',
        tag: 'pointers without arithmetic, GC, slices instead of arrays+length, defer instead of RAII',
        official: 'https://go.dev/doc/faq',
        intro: 'Go was created by people who wrote a lot of C, and it shows: pointers, structs, a small syntax and a focus on systems work. But Go removes pointer arithmetic, header files, the preprocessor, manual memory management and undefined behaviour from out-of-bounds access.',
        points: [
          'Pointers exist (`&x`, `*p`) but there is no pointer arithmetic outside the `unsafe` package. Returning a pointer to a local is fine: escape analysis moves it to the heap.',
          'Arrays + length parameters → slices, which carry their length and capacity and are bounds-checked.',
          'malloc/free and RAII → garbage collection plus `defer` for releasing files, locks and connections.',
          'Headers and the preprocessor → packages and build tags; no macros. Generics instead of templates (simpler, no metaprogramming).',
          'Strings are immutable byte sequences (usually UTF-8), not NUL-terminated char arrays.',
          'cgo calls C when you must, at a cost: slower calls and harder cross-compiling.',
        ],
        deep: [
          {
            h: 'Phrasebook',
            table: {
              head: ['C / C++', 'Go'],
              rows: [
                ['int *p = malloc(sizeof *p)', 'p := new(int) or &T{} — GC frees it'],
                ['p[i] past the end: undefined behaviour', 's[i] past len: panic with a clear message'],
                ['RAII destructor / free()', 'defer f.Close()'],
                ['std::vector<int>', '[]int'],
                ['std::unordered_map', 'map[K]V'],
                ['#ifdef __linux__', '//go:build linux (or file_linux.go)'],
                ['std::thread + std::mutex', 'go f() + sync.Mutex'],
                ['template<typename T>', 'func F[T any](...)'],
              ],
            },
          },
        ],
        examples: [
          {
            title: 'Pointers, escape to the heap and defer',
            note: 'newCounter returns the address of a local variable — safe in Go. defer runs in last-in, first-out order when the function returns.',
            code: r`package main

import "fmt"

type Counter struct{ N int }

func newCounter() *Counter {
    c := Counter{N: 10} // escapes to the heap; no dangling pointer
    return &c
}

func bump(c *Counter) { c.N++ }

func main() {
    c := newCounter()
    bump(c)
    bump(c)
    fmt.Println(c.N)

    buf := []byte("hello")
    view := buf[1:3]
    view[0] = 'E'
    fmt.Println(string(buf), len(view), cap(view))

    for i := range 3 {
        defer fmt.Println("deferred", i)
    }
    fmt.Println("returning")
}`,
            output: r`12
hEllo 2 4
returning
deferred 2
deferred 1
deferred 0`,
            experiments: [
              { label: 'Do pointer arithmetic', find: '    bump(c)\n    bump(c)', replace: '    c = c + 1\n    bump(c)', explain: 'Go has no pointer arithmetic: “mismatched types *Counter and untyped int”. unsafe.Add exists, but it is for low-level code only.' },
              { label: 'Read past the end', find: '    view[0] = \'E\'', replace: '    view[0] = \'E\'\n    fmt.Println(view[5])', explain: 'Instead of undefined behaviour you get a runtime panic: “index out of range [5] with length 2”.' },
            ],
          },
        ],
        remember: [
          'Pointers yes, pointer arithmetic no (outside unsafe).',
          'Returning &local is safe: escape analysis.',
          'Slices carry len and cap and are bounds-checked.',
          'defer replaces most RAII and goto-cleanup patterns.',
        ],
        mistake: {
          bad: r`package main

import "fmt"

func main() {
    x := 5
    p := &x
    fmt.Println(p->x)
}`,
          why: 'There is no -> operator. Dereference with *p, and for struct pointers Go dereferences automatically: p.Field.',
          fix: r`package main

import "fmt"

func main() {
    x := 5
    p := &x
    fmt.Println(*p)
}`,
        },
        quiz: { q: 'Is it safe to return a pointer to a local variable in Go?', options: ['No, it dangles', 'Yes: the compiler moves it to the heap if it escapes', 'Only with new()', 'Only for structs'], answer: 1, why: 'Escape analysis decides where a value lives; you never get a dangling pointer.' },
      },
    ],
  },
];
