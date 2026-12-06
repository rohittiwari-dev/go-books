// Errors: values, wrapping, defer, panic/recover.
const r = String.raw;

export const partsErrors = [
  {
    part: 'Errors & defer',
    lessons: [
      {
        id: 'errors',
        title: 'Errors are values',
        tag: 'error interface, errors.New, fmt.Errorf, if err != nil, sentinel and custom errors',
        official: 'https://go.dev/blog/errors-are-values',
        intro: 'Go has no exceptions for ordinary failures. A function that can fail returns an error as its last result, and the caller checks it right away. It is verbose, but every failure path is visible in the code.',
        points: [
          '`error` is an interface with one method: `Error() string`. nil means success.',
          'Create errors with `errors.New("msg")` or `fmt.Errorf("format %d", x)`.',
          'Check immediately: `v, err := f(); if err != nil { return …, err }`. Handle an error once: log it or return it, not both.',
          'Sentinel errors are package-level values: `var ErrNotFound = errors.New("not found")`, compared with errors.Is.',
          'Custom error types carry data: `type ParseError struct { Line int }` with an Error method.',
          'Error strings are lower-case with no trailing punctuation, because they get wrapped into longer messages.',
        ],
        examples: [
          {
            title: 'Returning and checking errors',
            note: 'parseAge returns a sentinel or a custom error type; the caller decides what to do.',
            code: r`package main

import (
    "errors"
    "fmt"
    "strconv"
)

var ErrEmpty = errors.New("empty input")

type RangeError struct {
    Value    int
    Min, Max int
}

func (e *RangeError) Error() string {
    return fmt.Sprintf("%d out of range [%d, %d]", e.Value, e.Min, e.Max)
}

func parseAge(s string) (int, error) {
    if s == "" {
        return 0, ErrEmpty
    }
    n, err := strconv.Atoi(s)
    if err != nil {
        return 0, fmt.Errorf("parse age %q: %w", s, err)
    }
    if n < 0 || n > 150 {
        return 0, &RangeError{n, 0, 150}
    }
    return n, nil
}

func main() {
    for _, in := range []string{"36", "", "abc", "200"} {
        age, err := parseAge(in)
        if err != nil {
            fmt.Println("error:", err)
            continue
        }
        fmt.Println("age:", age)
    }
}`,
            output: r`age: 36
error: empty input
error: parse age "abc": strconv.Atoi: parsing "abc": invalid syntax
error: 200 out of range [0, 150]`,
            experiments: [
              { label: 'Ignore the error result', find: '        age, err := parseAge(in)\n        if err != nil {\n            fmt.Println("error:", err)\n            continue\n        }', replace: '        age := parseAge(in)', explain: '“assignment mismatch: 1 variable but parseAge returns 2 values”. Go makes you acknowledge the error, even if only with _.' },
              { label: 'Declare err but never use it', find: '        if err != nil {\n            fmt.Println("error:", err)\n            continue\n        }', replace: '', explain: '“declared and not used: err”. Unused variables are compile errors, which catches many forgotten checks.' },
            ],
          },
        ],
        remember: [
          'Errors are returned, last, and checked immediately.',
          'nil error means success.',
          'Sentinels for known conditions; custom types for data.',
          'Lower-case messages, no punctuation.',
        ],
        mistake: {
          bad: r`package main

import (
    "fmt"
    "os"
)

func main() {
    f := os.Open("/does/not/exist")
    fmt.Println(f)
}`,
          why: 'os.Open returns (*os.File, error). You must receive and check both.',
          fix: r`package main

import (
    "fmt"
    "os"
)

func main() {
    f, err := os.Open("/does/not/exist")
    if err != nil {
        fmt.Println("open failed:", err)
        return
    }
    defer f.Close()
}`,
        },
        quiz: { q: 'What does a nil error mean?', options: ['An unknown failure', 'Success', 'A panic happened', 'The function hasn’t run'], answer: 1, why: 'By convention a nil error means the call succeeded and the other results are valid.' },
      },
      {
        id: 'wrapping',
        title: 'Wrapping: %w, errors.Is, errors.As, errors.Join',
        tag: 'error chains, adding context, inspecting causes, multiple errors',
        official: 'https://go.dev/blog/go1.13-errors',
        intro: 'As an error travels up the stack, each layer adds context with fmt.Errorf and %w. The original error stays inside the chain, so callers can still ask “is this ErrNotFound?” with errors.Is, or pull out a typed error with errors.As.',
        points: [
          '`fmt.Errorf("load config: %w", err)` wraps err. `%v` would only copy its text and break the chain.',
          '`errors.Is(err, ErrNotFound)` walks the chain comparing values. Don’t use `==` on wrapped errors.',
          '`var pe *PathError; errors.As(err, &pe)` finds the first error of that type and fills pe.',
          '`errors.Join(e1, e2)` (or several %w in one Errorf) makes an error that wraps many; Is/As search all of them.',
          '`errors.Unwrap` peels one layer; custom types can implement `Unwrap() error` or `Is(target error) bool`.',
          'Go 1.26 adds generic `errors.AsType[*PathError](err)`, returning the typed error and an ok flag.',
        ],
        examples: [
          {
            title: 'Context on the way up, checks at the top',
            note: 'The message grows at each layer while errors.Is and errors.As still find the original values.',
            code: r`package main

import (
    "errors"
    "fmt"
    "io/fs"
    "os"
)

var ErrNotFound = errors.New("not found")

func findUser(id int) error {
    return fmt.Errorf("user %d: %w", id, ErrNotFound)
}

func handler(id int) error {
    if err := findUser(id); err != nil {
        return fmt.Errorf("GET /users/%d: %w", id, err)
    }
    return nil
}

func main() {
    err := handler(7)
    fmt.Println(err)
    fmt.Println(errors.Is(err, ErrNotFound), err == ErrNotFound)

    _, err = os.Open("/nope/config.yaml")
    err = fmt.Errorf("load config: %w", err)
    var pe *fs.PathError
    if errors.As(err, &pe) {
        fmt.Println("op:", pe.Op, "path:", pe.Path)
    }
    fmt.Println(errors.Is(err, fs.ErrNotExist))

    joined := errors.Join(errors.New("name required"), ErrNotFound)
    fmt.Println(joined)
    fmt.Println(errors.Is(joined, ErrNotFound))
}`,
            output: r`GET /users/7: user 7: not found
true false
op: open path: /nope/config.yaml
true
name required
not found
true`,
            experiments: [
              { label: 'Wrap with %v instead of %w', find: '    return fmt.Errorf("user %d: %w", id, ErrNotFound)', replace: '    return fmt.Errorf("user %d: %v", id, ErrNotFound)', explain: 'The text is identical, but %v only formats the error: the chain is broken and errors.Is now returns false.' },
              { label: 'Pass a non-pointer to errors.As', find: 'errors.As(err, &pe)', replace: 'errors.As(err, pe)', explain: 'go vet catches it: “second argument to errors.As must be a non-nil pointer to either a type that implements error, or to any interface type”.' },
            ],
          },
        ],
        remember: [
          'Wrap with %w to keep the chain.',
          'errors.Is for values, errors.As for types.',
          'errors.Join for multiple failures.',
          'Never compare wrapped errors with ==.',
        ],
        mistake: {
          bad: r`package main

import (
    "errors"
    "fmt"
)

type CodeError struct{ Code int }

func (e *CodeError) Error() string { return fmt.Sprint("code ", e.Code) }

func main() {
    err := fmt.Errorf("call: %w", &CodeError{404})
    var ce CodeError
    if errors.As(err, &ce) {
        fmt.Println(ce.Code)
    }
}`,
          why: 'Error is defined on *CodeError, so the target must be a *CodeError variable. go vet: “second argument to errors.As must be a non-nil pointer to either a type that implements error…”.',
          fix: r`package main

import (
    "errors"
    "fmt"
)

type CodeError struct{ Code int }

func (e *CodeError) Error() string { return fmt.Sprint("code ", e.Code) }

func main() {
    err := fmt.Errorf("call: %w", &CodeError{404})
    var ce *CodeError
    if errors.As(err, &ce) {
        fmt.Println(ce.Code)
    }
}`,
        },
        quiz: { q: 'Which verb in fmt.Errorf keeps the original error inspectable by errors.Is?', options: ['%v', '%s', '%w', '%e'], answer: 2, why: '%w wraps; the others only format text.' },
      },
      {
        id: 'defer',
        title: 'defer',
        tag: 'cleanup, LIFO order, argument evaluation, defer in loops, named results',
        official: 'https://go.dev/blog/defer-panic-and-recover',
        intro: '`defer f()` schedules f to run when the surrounding function returns — normally or by panic. Put cleanup right next to acquisition: open, then defer close. Lock, then defer unlock.',
        points: [
          'Deferred calls run in LIFO order (last deferred runs first).',
          'Arguments are evaluated when the defer statement runs, not when the call happens.',
          'Deferred closures can read and modify named results — useful to annotate errors.',
          'defer runs at function exit, not block exit: deferring in a long loop piles up calls. Move the body into a function.',
          'For files you write, check the Close error: it may report a failed flush.',
          'defer is cheap since Go 1.14 (open-coded defers); use it freely.',
        ],
        examples: [
          {
            title: 'Order, evaluation time and named results',
            note: 'The deferred Println captures i’s value at defer time; the closure sees the final value.',
            code: r`package main

import (
    "errors"
    "fmt"
)

func order() {
    for i := range 3 {
        defer fmt.Println("deferred", i)
    }
    fmt.Println("body done")
}

func evaluation() {
    x := 1
    defer fmt.Println("arg captured:", x)
    defer func() { fmt.Println("closure sees:", x) }()
    x = 2
}

func save(name string) (err error) {
    defer func() {
        if err != nil {
            err = fmt.Errorf("save %s: %w", name, err)
        }
    }()
    return errors.New("disk full")
}

func main() {
    order()
    evaluation()
    fmt.Println(save("report.txt"))
}`,
            output: r`body done
deferred 2
deferred 1
deferred 0
closure sees: 2
arg captured: 1
save report.txt: disk full`,
            experiments: [
              { label: 'Defer without calling', find: '    defer func() { fmt.Println("closure sees:", x) }()', replace: '    defer func() { fmt.Println("closure sees:", x) }', explain: 'defer needs a function call: “expression in defer must be function call”.' },
              { label: 'Use an unnamed result', find: 'func save(name string) (err error) {', replace: 'func save(name string) error {\n    var err error', explain: 'The deferred closure now modifies a local variable after the return value was already set, so the context is lost: it prints just “disk full”.' },
            ],
          },
        ],
        remember: [
          'defer right after acquiring a resource.',
          'LIFO order.',
          'Args evaluated at defer time.',
          'Named results let defers annotate errors.',
        ],
        mistake: {
          bad: r`package main

import (
    "fmt"
    "sync"
)

var mu sync.Mutex

func main() {
    mu.Lock()
    defer mu.Unlock
    fmt.Println("locked")
}`,
          why: 'defer needs a call: defer mu.Unlock(). Without the parentheses it’s just a method value.',
          fix: r`package main

import (
    "fmt"
    "sync"
)

var mu sync.Mutex

func main() {
    mu.Lock()
    defer mu.Unlock()
    fmt.Println("locked")
}`,
        },
        quiz: { q: 'In what order do three deferred calls run?', options: ['Order written', 'Reverse order (LIFO)', 'Random', 'All at once'], answer: 1, why: 'Defers are pushed on a stack and run last-in, first-out.' },
      },
      {
        id: 'panic-recover',
        title: 'panic and recover',
        tag: 'when to panic, runtime panics, recover in deferred funcs, goroutine panics',
        official: 'https://go.dev/ref/spec#Handling_panics',
        intro: 'panic is for bugs and impossible states, not for expected failures. It unwinds the stack running deferred calls; a deferred function can stop it with recover. Servers use this to keep one bad request from killing the process.',
        points: [
          'Runtime panics: index out of range, nil map write, nil pointer dereference, failed type assertion, closed-channel send.',
          '`panic(v)` with any value; conventionally an error or string. Use for programmer errors and Must* helpers (regexp.MustCompile).',
          '`recover()` only works inside a deferred function, and only in the panicking goroutine.',
          'An unrecovered panic in any goroutine crashes the whole program — recover inside each goroutine you start if needed.',
          'Convert panics to errors at API boundaries with a deferred recover plus a named error result.',
          'Exit code 2 and a stack trace are what you see when a Go program panics.',
        ],
        examples: [
          {
            title: 'Turning a panic into an error',
            note: 'safeDivide recovers the runtime panic and returns it as an error. The caller keeps running.',
            code: r`package main

import "fmt"

func safeDivide(a, b int) (q int, err error) {
    defer func() {
        if r := recover(); r != nil {
            err = fmt.Errorf("recovered: %v", r)
        }
    }()
    return a / b, nil
}

func mustPositive(n int) int {
    if n <= 0 {
        panic(fmt.Sprintf("mustPositive: got %d", n))
    }
    return n
}

func main() {
    fmt.Println(safeDivide(10, 2))
    fmt.Println(safeDivide(1, 0))

    func() {
        defer func() { fmt.Println("caught:", recover()) }()
        mustPositive(-3)
    }()

    fmt.Println("still running")
}`,
            output: r`5 <nil>
0 recovered: runtime error: integer divide by zero
caught: mustPositive: got -3
still running`,
            experiments: [
              { label: 'Call recover outside a defer', find: '    defer func() {\n        if r := recover(); r != nil {\n            err = fmt.Errorf("recovered: %v", r)\n        }\n    }()', replace: '    if r := recover(); r != nil {\n        err = fmt.Errorf("recovered: %v", r)\n    }', explain: 'recover returns nil when called normally, so nothing stops the panic: “panic: runtime error: integer divide by zero”, exit 2.' },
            ],
          },
        ],
        remember: [
          'panic for bugs, errors for expected failure.',
          'recover only works in a deferred function.',
          'Each goroutine must recover its own panics.',
          'Convert panics to errors at boundaries.',
        ],
        mistake: {
          bad: r`package main

import "fmt"

func main() {
    var counts map[string]int
    counts["go"]++
    fmt.Println(counts)
}`,
          why: 'A nil map can be read but not written: “assignment to entry in nil map”. Make it first.',
          fix: r`package main

import "fmt"

func main() {
    counts := map[string]int{}
    counts["go"]++
    fmt.Println(counts)
}`,
        },
        quiz: { q: 'Where must recover be called to stop a panic?', options: ['Anywhere in main', 'In a deferred function in the panicking goroutine', 'In any goroutine', 'In an init function'], answer: 1, why: 'recover only has effect when called directly by a deferred function during panicking.' },
      },
    ],
  },
];
