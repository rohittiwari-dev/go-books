// Skill builder and career/reference lessons.
const r = String.raw;

export const partsSkill = [
  {
    part: 'Skill builder',
    lessons: [
      {
        id: 'idioms',
        title: 'Go idioms and proverbs',
        tag: 'early returns, comma-ok, accept interfaces, errors are values, clear is better than clever',
        official: 'https://go-proverbs.github.io/',
        intro: 'Idiomatic Go reads the same no matter who wrote it. The Go Proverbs (Rob Pike, 2015) capture the philosophy; a handful of everyday patterns put it into practice. Learn to recognise them and your code will look like the standard library.',
        points: [
          '“Clear is better than clever.” “A little copying is better than a little dependency.”',
          '“Don’t communicate by sharing memory, share memory by communicating.”',
          '“The bigger the interface, the weaker the abstraction.” “Make the zero value useful.”',
          '“Errors are values.” “Don’t just check errors, handle them gracefully.”',
          'Happy path down the left edge: handle errors and return early; avoid else after return.',
          'Short names in small scopes (i, r, w), descriptive names at package level; MixedCaps, never snake_case.',
        ],
        examples: [
          {
            title: 'Unidiomatic vs idiomatic, side by side',
            note: 'Both functions do the same thing. The second returns early, uses comma-ok and keeps the happy path unindented.',
            code: r`package main

import (
    "errors"
    "fmt"
    "strings"
)

var users = map[string]string{"ada": "admin", "bob": "viewer"}

// Nested and noisy.
func describeV1(name string) (string, error) {
    var result string
    var err error
    if name != "" {
        role := users[name]
        if role != "" {
            if role == "admin" {
                result = strings.ToUpper(name) + " (admin)"
            } else {
                result = name + " (" + role + ")"
            }
        } else {
            err = errors.New("unknown user")
        }
    } else {
        err = errors.New("empty name")
    }
    return result, err
}

// Early returns, comma-ok, happy path on the left.
func describe(name string) (string, error) {
    if name == "" {
        return "", errors.New("empty name")
    }
    role, ok := users[name]
    if !ok {
        return "", fmt.Errorf("unknown user %q", name)
    }
    if role == "admin" {
        return strings.ToUpper(name) + " (admin)", nil
    }
    return name + " (" + role + ")", nil
}

func main() {
    for _, n := range []string{"ada", "bob", "eve", ""} {
        a, errA := describeV1(n)
        b, errB := describe(n)
        fmt.Printf("%-4q v1=%q,%v  v2=%q,%v\n", n, a, errA, b, errB)
    }
}`,
            output: r`"ada" v1="ADA (admin)",<nil>  v2="ADA (admin)",<nil>
"bob" v1="bob (viewer)",<nil>  v2="bob (viewer)",<nil>
"eve" v1="",unknown user  v2="",unknown user "eve"
""   v1="",empty name  v2="",empty name`,
            experiments: [],
          },
        ],
        remember: [
          'Return early; keep the happy path left.',
          'comma-ok for maps, assertions, channels.',
          'Small interfaces, useful zero values.',
          'Clear over clever.',
        ],
        mistake: {
          bad: r`package main

import "fmt"

func sign(n int) string {
    if n < 0 {
        return "negative"
    } else if n > 0 {
        return "positive"
    } else {
        return "zero"
    }
    return "unreachable"
}

func main() {
    fmt.Println(sign(-2), sign(0))
}`,
          why: 'Code after a full if/else chain that returns on every branch can never run. go vet: “unreachable code”. Idiomatic Go drops the else after return entirely.',
          fix: r`package main

import "fmt"

func sign(n int) string {
    if n < 0 {
        return "negative"
    }
    if n > 0 {
        return "positive"
    }
    return "zero"
}

func main() {
    fmt.Println(sign(-2), sign(0))
}`,
        },
        quiz: { q: 'Which proverb argues against a giant interface with 15 methods?', options: ['Errors are values', 'The bigger the interface, the weaker the abstraction', 'Cgo is not Go', 'Gofmt’s style is no one’s favourite'], answer: 1, why: 'Small interfaces have many implementations and compose well.' },
      },
      {
        id: 'drills',
        title: 'Daily drills: ten small katas',
        tag: 'strings, maps, slices, sorting, generics, closures, runes, recursion — short reps',
        official: 'https://go.dev/tour/',
        intro: 'Fluency comes from repetition. These katas take a few minutes each. Read each solution, then change it with the experiments, or close the page and rewrite it from memory in the playground.',
        points: [
          'Do 2–3 per day; time yourself; rewrite without looking.',
          'Each one exercises a core skill: runes, maps, sort, closures, generics, recursion.',
          'After it works, ask: can it allocate less? Is there a std function for this?',
          'Write a table test for at least one kata per day.',
          'Then try them with iterators (iter.Seq) where it fits.',
          'Revisit the ones you got wrong in the daily review.',
        ],
        examples: [
          {
            title: 'Ten katas in one program',
            note: 'Each function is a classic interview-style exercise in idiomatic Go.',
            code: r`package main

import (
    "fmt"
    "slices"
    "strings"
    "unicode"
)

func isPalindrome(s string) bool {
    var rs []rune
    for _, r := range strings.ToLower(s) {
        if unicode.IsLetter(r) || unicode.IsDigit(r) {
            rs = append(rs, r)
        }
    }
    for i, j := 0, len(rs)-1; i < j; i, j = i+1, j-1 {
        if rs[i] != rs[j] {
            return false
        }
    }
    return true
}

func wordFreqTop(text string, n int) []string {
    count := map[string]int{}
    for _, w := range strings.Fields(strings.ToLower(text)) {
        count[strings.Trim(w, ".,!?")]++
    }
    words := make([]string, 0, len(count))
    for w := range count {
        words = append(words, w)
    }
    slices.SortFunc(words, func(a, b string) int {
        if count[a] != count[b] {
            return count[b] - count[a]
        }
        return strings.Compare(a, b)
    })
    return words[:min(n, len(words))]
}

func anagrams(a, b string) bool {
    ra, rb := []rune(a), []rune(b)
    slices.Sort(ra)
    slices.Sort(rb)
    return string(ra) == string(rb)
}

func chunk[T any](s []T, size int) [][]T {
    var out [][]T
    for size < len(s) {
        s, out = s[size:], append(out, s[:size:size])
    }
    return append(out, s)
}

func counter() func() int {
    n := 0
    return func() int { n++; return n }
}

func flatten(xs []any) []int {
    var out []int
    for _, x := range xs {
        switch v := x.(type) {
        case int:
            out = append(out, v)
        case []any:
            out = append(out, flatten(v)...)
        }
    }
    return out
}

func fizzbuzz(n int) string {
    switch {
    case n%15 == 0:
        return "FizzBuzz"
    case n%3 == 0:
        return "Fizz"
    case n%5 == 0:
        return "Buzz"
    }
    return fmt.Sprint(n)
}

func dedupe[T comparable](s []T) []T {
    seen := map[T]bool{}
    var out []T
    for _, v := range s {
        if !seen[v] {
            seen[v] = true
            out = append(out, v)
        }
    }
    return out
}

func rotate(s []int, k int) []int {
    k %= len(s)
    return append(slices.Clone(s[len(s)-k:]), s[:len(s)-k]...)
}

func caesar(s string, shift rune) string {
    return strings.Map(func(r rune) rune {
        if r >= 'a' && r <= 'z' {
            return 'a' + (r-'a'+shift+26)%26
        }
        return r
    }, s)
}

func main() {
    fmt.Println("1", isPalindrome("A man, a plan, a canal: Panama"), isPalindrome("gopher"))
    fmt.Println("2", wordFreqTop("Go is fun. Go is fast! Fun, fun, fun.", 2))
    fmt.Println("3", anagrams("listen", "silent"), anagrams("go", "og!"))
    fmt.Println("4", chunk([]int{1, 2, 3, 4, 5}, 2))
    next := counter()
    next()
    next()
    fmt.Println("5", next())
    fmt.Println("6", flatten([]any{1, []any{2, []any{3, 4}}, 5}))
    var fb []string
    for i := 1; i <= 15; i++ {
        fb = append(fb, fizzbuzz(i))
    }
    fmt.Println("7", strings.Join(fb[9:], " "))
    fmt.Println("8", dedupe([]string{"go", "rust", "go", "zig", "rust"}))
    fmt.Println("9", rotate([]int{1, 2, 3, 4, 5}, 2))
    fmt.Println("10", caesar("hello gopher", 3), caesar(caesar("hello gopher", 3), -3))
}`,
            output: r`1 true false
2 [fun go]
3 true false
4 [[1 2] [3 4] [5]]
5 3
6 [1 2 3 4 5]
7 Buzz 11 Fizz 13 14 FizzBuzz
8 [go rust zig]
9 [4 5 1 2 3]
10 khoor jrskhu hello gopher`,
            experiments: [
              { label: 'Drop the capacity limit in chunk', find: 'append(out, s[:size:size])', replace: 'append(out, s[:size])', explain: 'Output is unchanged here — but now appending to a chunk would overwrite the next chunk’s elements, since they share the array. The three-index slice protects callers.' },
            ],
          },
        ],
        remember: [
          'Short daily reps build fluency.',
          'Reach for slices/strings/maps helpers.',
          'Generics for container katas.',
          'Rewrite from memory.',
        ],
        mistake: {
          bad: r`package main

import "fmt"

func counter() func() int {
    n := 0
    return func() int { n++ }
}

func main() {
    c := counter()
    fmt.Println(c())
}`,
          why: 'The closure declares an int result but never returns one: “missing return”.',
          fix: r`package main

import "fmt"

func counter() func() int {
    n := 0
    return func() int { n++; return n }
}

func main() {
    c := counter()
    fmt.Println(c())
}`,
        },
        quiz: { q: 'In counter(), where does n live after counter returns?', options: ['It is destroyed', 'On the heap, captured by the closure', 'In a global', 'In a register'], answer: 1, why: 'Captured variables escape to the heap and live as long as the closure.' },
      },
      {
        id: 'challenges',
        title: 'Challenges: spot the bug',
        tag: 'loop variable capture (pre-1.22), slice aliasing, nil maps, defer in loops, shadowed err, closure timing',
        official: 'https://100go.co/',
        intro: 'Real Go bugs are rarely compile errors. They hide in shadowed variables, shared slices, deferred calls in loops and goroutines that outlive their data. Each function below has a subtle bug and a fixed twin; predict the output before you run it.',
        points: [
          'Shadowing: `x, err := …` inside a block creates a new err; the outer one stays nil.',
          'defer in a loop runs at function end — files stay open until then.',
          'Slices returned from functions may alias caller data.',
          'Maps of structs: modify a copy, forget to store back.',
          'time.Duration arithmetic with untyped constants is fine; with variables it needs conversion.',
          'Source: “100 Go Mistakes and How to Avoid Them” (Teiva Harsanyi) — a great next read.',
        ],
        examples: [
          {
            title: 'Four bugs, four fixes',
            note: 'Predict each “buggy” line before running. Then compare with the fixed version.',
            code: r`package main

import (
    "errors"
    "fmt"
)

func lookup(ok bool) (int, error) {
    if !ok {
        return 0, errors.New("not found")
    }
    return 42, nil
}

// Bug 1: shadowed err.
func shadowBuggy() error {
    var err error
    if true {
        _, err := lookup(false)
        _ = err
    }
    return err
}

func shadowFixed() error {
    var err error
    if true {
        _, err = lookup(false)
    }
    return err
}

// Bug 2: deferred calls pile up in a loop.
func deferBuggy() (log []string) {
    for i := range 3 {
        defer func() { log = append(log, fmt.Sprint("close ", i)) }()
        log = append(log, fmt.Sprint("open ", i))
    }
    return log
}

func deferFixed() (log []string) {
    for i := range 3 {
        func() {
            defer func() { log = append(log, fmt.Sprint("close ", i)) }()
            log = append(log, fmt.Sprint("open ", i))
        }()
    }
    return log
}

// Bug 3: returning a subslice aliases the input.
func firstTwoBuggy(s []int) []int { return s[:2] }
func firstTwoFixed(s []int) []int { return append([]int(nil), s[:2]...) }

// Bug 4: append through a shared backing array.
func withExtraBuggy(base []int) ([]int, []int) {
    return append(base, 100), append(base, 200)
}

func withExtraFixed(base []int) ([]int, []int) {
    b := base[:len(base):len(base)]
    return append(b, 100), append(b, 200)
}

func main() {
    fmt.Println("1 buggy:", shadowBuggy(), "| fixed:", shadowFixed())
    fmt.Println("2 buggy:", deferBuggy())
    fmt.Println("2 fixed:", deferFixed())

    data := []int{1, 2, 3}
    a := firstTwoBuggy(data)
    a[0] = 99
    data2 := []int{1, 2, 3}
    b := firstTwoFixed(data2)
    b[0] = 99
    fmt.Println("3 buggy:", data, "| fixed:", data2)

    base := make([]int, 2, 10)
    x, y := withExtraBuggy(base)
    p, q := withExtraFixed(base)
    fmt.Println("4 buggy:", x, y, "| fixed:", p, q)
}`,
            output: r`1 buggy: <nil> | fixed: not found
2 buggy: [open 0 open 1 open 2 close 2 close 1 close 0]
2 fixed: [open 0 close 0 open 1 close 1 open 2 close 2]
3 buggy: [99 2 3] | fixed: [1 2 3]
4 buggy: [0 0 200] [0 0 200] | fixed: [0 0 100] [0 0 200]`,
            experiments: [],
          },
        ],
        remember: [
          ':= in a block shadows outer variables.',
          'defer in loops: wrap the body in a func.',
          'Copy subslices you hand out.',
          'Cap slices before appending to shared bases.',
        ],
        mistake: {
          bad: r`package main

import (
    "fmt"
    "strconv"
)

func parse(s string) (n int, err error) {
    if s != "" {
        n, err := strconv.Atoi(s)
        if err != nil {
            return
        }
        n++
    }
    return
}

func main() {
    fmt.Println(parse("x"))
}`,
          why: 'Inside the if, n and err are new variables that shadow the named results, so a bare return would silently send back the outer zeros, so the compiler rejects it: “result parameter n not in scope at return”.',
          fix: r`package main

import (
    "fmt"
    "strconv"
)

func parse(s string) (n int, err error) {
    if s != "" {
        n, err = strconv.Atoi(s)
        if err != nil {
            return
        }
        n++
    }
    return
}

func main() {
    fmt.Println(parse("x"))
}`,
        },
        quiz: { q: '`var err error; if cond { _, err := f() }; return err` — what is returned?', options: ['f’s error', 'Always nil', 'A compile error', 'A panic'], answer: 1, why: 'The := inside the block declares a new err; the outer err is never assigned.' },
      },
    ],
  },
  {
    part: 'Career & reference',
    lessons: [
      {
        id: 'interview',
        title: 'Go interview questions',
        tag: 'goroutines vs threads, channels, interfaces, nil, slices, GC, generics, concurrency coding tasks',
        official: 'https://go.dev/doc/faq',
        intro: 'Go interviews mix concept questions (how do slices work? when is an interface nil?) with live coding — usually concurrency. Here are the questions that come up again and again, with short answers, and a classic coding task: print numbers alternately from two goroutines.',
        points: [
          'Goroutine vs thread: goroutines are runtime-scheduled, start at ~2 KB stacks, multiplexed onto threads (GMP).',
          'Buffered vs unbuffered channels; what happens on closed channels; who closes.',
          'Why can a nil *T inside an error be non-nil? (type, value) pair.',
          'Slice internals: len vs cap, append reallocation, aliasing.',
          'Value vs pointer receivers and method sets; embedding vs inheritance.',
          'How does the GC work (concurrent mark-sweep); GOGC/GOMEMLIMIT; escape analysis.',
        ],
        deep: [
          {
            h: 'Quick answers',
            text: ['Practise saying these in a sentence or two.'],
            table: {
              head: ['Question', 'Short answer'],
              rows: [
                ['Is map iteration ordered?', 'No — randomised on purpose; sort keys.'],
                ['Are maps safe for concurrent use?', 'No; use a mutex or sync.Map. Concurrent writes crash.'],
                ['What does defer evaluate immediately?', 'The function value and its arguments.'],
                ['Difference between new and make?', 'new(T) → *T zeroed; make initialises slices, maps, channels.'],
                ['How to stop a goroutine?', 'Cooperatively: ctx.Done() or a closed channel; there is no kill.'],
                ['What is a data race?', 'Concurrent access, at least one write, no synchronisation; find with -race.'],
                ['When use generics?', 'Same algorithm across types (containers, helpers); otherwise interfaces.'],
                ['What is context for?', 'Cancellation, deadlines and request-scoped values across APIs.'],
              ],
            },
          },
        ],
        examples: [
          {
            title: 'Classic task: alternate printing from two goroutines',
            note: 'Two goroutines pass a token back and forth on unbuffered channels, so odd and even numbers print strictly in turn.',
            code: r`package main

import (
    "fmt"
    "sync"
)

func main() {
    odd, even := make(chan bool), make(chan bool)
    var wg sync.WaitGroup
    const max = 10

    wg.Go(func() {
        for i := 1; i <= max; i += 2 {
            <-odd
            fmt.Println("odd ", i)
            even <- true
        }
    })
    wg.Go(func() {
        for i := 2; i <= max; i += 2 {
            <-even
            fmt.Println("even", i)
            if i < max {
                odd <- true
            }
        }
    })
    odd <- true // start the ping-pong
    wg.Wait()
}`,
            output: r`odd  1
even 2
odd  3
even 4
odd  5
even 6
odd  7
even 8
odd  9
even 10`,
            experiments: [
              { label: 'Drop the final guard', find: '            if i < max {\n                odd <- true\n            }', replace: '            odd <- true', explain: 'After printing 10, the even goroutine sends to odd, but the odd goroutine has already finished: “fatal error: all goroutines are asleep - deadlock!”. Think about the last hand-off.' },
            ],
          },
        ],
        remember: [
          'Explain GMP, slices, nil interfaces crisply.',
          'Know channel close/receive semantics cold.',
          'Practise ping-pong, worker pool, rate limiter tasks.',
          'Mention -race and pprof.',
        ],
        mistake: {
          bad: r`package main

import "fmt"

func main() {
    m := make(map[string]int)
    p := new(map[string]int)
    m["a"] = 1
    p["b"] = 2
    fmt.Println(m, *p)
}`,
          why: 'new(map[string]int) returns a *map, which can’t be indexed directly: “invalid operation: cannot index p”. (And *p would be a nil map anyway.) Use make for maps.',
          fix: r`package main

import "fmt"

func main() {
    m := make(map[string]int)
    p := &map[string]int{}
    m["a"] = 1
    (*p)["b"] = 2
    fmt.Println(m, *p)
}`,
        },
        quiz: { q: 'new vs make: which initialises a usable channel?', options: ['new(chan int)', 'make(chan int)', 'Both', 'Neither'], answer: 1, why: 'make initialises slices, maps and channels; new only allocates a zeroed value (a nil chan here).' },
      },
      {
        id: 'error-index',
        title: 'Error message index',
        tag: 'common compiler, vet and runtime messages decoded, with the usual fix',
        official: 'https://go.dev/ref/spec',
        intro: 'Go’s messages are short and precise once you know the vocabulary. This index lists the ones learners hit most — from the compiler, go vet, and the runtime — with what they mean and the usual fix. The fix-the-error game draws its puzzles from exactly these.',
        points: [
          'Compiler errors start with ./prog.go:LINE:COL — fix the first one first; later ones often cascade.',
          'go vet messages (prog.go:L:C) flag code that compiles but is almost certainly wrong.',
          'Runtime panics print the message, then a goroutine stack trace; read from the top for your code.',
          '“fatal error: all goroutines are asleep - deadlock!” means every goroutine is blocked.',
          'Exit status 2 = panic; status 1 = os.Exit(1) or log.Fatal.',
          'Search the exact message: most have a well-known cause.',
        ],
        deep: [
          {
            h: 'Compiler',
            text: ['Messages from go build.'],
            table: {
              head: ['Message', 'Meaning / fix'],
              rows: [
                ['declared and not used: x', 'Remove x or use it; use _ to discard.'],
                ['"os" imported and not used', 'Remove the import (goimports does it).'],
                ['assignment mismatch: 1 variable but f returns 2 values', 'Receive both: v, err := f().'],
                ['cannot use x (variable of type int) as string value', 'Convert explicitly: strconv.Itoa(x).'],
                ['X does not implement Y (method M has pointer receiver)', 'Use &X{} or a value receiver.'],
                ['missing return', 'Every path of a function with results must return.'],
                ['invalid operation: mismatched types int and time.Duration', 'time.Duration(n) * time.Second.'],
                ['cannot assign to struct field m[k].f in map', 'Copy out, modify, store back; or store pointers.'],
                ['non-boolean condition in if statement', 'Compare explicitly: if err != nil.'],
                ['too few values in struct literal', 'Use named fields: T{A: 1}.'],
              ],
            },
          },
          {
            h: 'go vet',
            text: ['Compiles, but probably a bug.'],
            table: {
              head: ['Message', 'Meaning / fix'],
              rows: [
                ['fmt.Printf format %d has arg x of wrong type string', 'Match verbs to argument types.'],
                ['call of f copies lock value: sync.Mutex', 'Pass a pointer; never copy locks/WaitGroups.'],
                ['the cancel function … should be called, not discarded', 'ctx, cancel := …; defer cancel().'],
                ['using resp before checking for errors', 'Check err, then defer resp.Body.Close().'],
                ['struct field tag `json:x` not compatible with reflect.StructTag.Get', 'Quote tag values: `json:"x"`.'],
                ['second argument to errors.As must be a non-nil pointer…', 'Pass &target where target is the error type.'],
                ['unreachable code', 'Remove code after return/panic.'],
              ],
            },
          },
          {
            h: 'Runtime',
            text: ['Panics and fatal errors.'],
            table: {
              head: ['Message', 'Meaning / fix'],
              rows: [
                ['index out of range [5] with length 3', 'Check len before indexing.'],
                ['invalid memory address or nil pointer dereference', 'A nil pointer/interface was used; initialise or check.'],
                ['assignment to entry in nil map', 'make the map first.'],
                ['all goroutines are asleep - deadlock!', 'Every goroutine blocked: missing receiver, close or Unlock.'],
                ['send on closed channel / close of closed channel', 'Only the single owner closes, once.'],
                ['concurrent map writes', 'Protect the map with a mutex.'],
                ['interface conversion: interface {} is string, not int', 'Use v, ok := x.(int).'],
              ],
            },
          },
        ],
        examples: [
          {
            title: 'Reading a panic',
            note: 'The first line is the cause; the frames below show where. We recover so the page shows it cleanly.',
            code: r`package main

import (
    "fmt"
    "runtime/debug"
    "strings"
)

func get(s []int, i int) int { return s[i] }

func main() {
    defer func() {
        if r := recover(); r != nil {
            fmt.Println("panic:", r)
            stack := string(debug.Stack())
            fmt.Println("stack mentions main.get:", strings.Contains(stack, "main.get"))
        }
    }()
    fmt.Println(get([]int{1, 2, 3}, 5))
}`,
            output: r`panic: runtime error: index out of range [5] with length 3
stack mentions main.get: true`,
            experiments: [],
          },
        ],
        remember: [
          'Fix the first compiler error first.',
          'vet catches “compiles but wrong”.',
          'Panic line = cause; stack = location.',
          'Deadlock = everyone blocked.',
        ],
        mistake: {
          bad: r`package main

import "fmt"

func main() {
    x := 5
    var y string = x
    fmt.Println(y)
}`,
          why: '“cannot use x (variable of type int) as string value in variable declaration”. Go never converts implicitly; use strconv.Itoa(x) or fmt.Sprint(x).',
          fix: r`package main

import (
    "fmt"
    "strconv"
)

func main() {
    x := 5
    var y string = strconv.Itoa(x)
    fmt.Println(y)
}`,
        },
        quiz: { q: 'A program exits with status 2 and a goroutine trace. What happened?', options: ['os.Exit(2)', 'An unrecovered panic', 'A compile error', 'A vet warning'], answer: 1, why: 'Unrecovered panics print a trace and exit with status 2.' },
      },
      {
        id: 'bookshelf',
        title: 'The Go bookshelf and next steps',
        tag: 'books, official docs, talks, blogs, open-source code to read, a learning path',
        official: 'https://go.dev/learn/',
        intro: 'Gosketch’s colours come from Go’s brand, and its spirit from the books that taught a generation of gophers. Here is a reading list by level, plus the official resources and open-source code worth studying.',
        points: [
          'Start: A Tour of Go, Go by Example, “Learning Go” (Jon Bodner, 2nd ed.).',
          'Foundations: “The Go Programming Language” (Donovan & Kernighan) — the blue book.',
          'Concurrency: “Concurrency in Go” (Katherine Cox-Buday).',
          'Craft: “100 Go Mistakes and How to Avoid Them” (Teiva Harsanyi), Effective Go, Go Code Review Comments.',
          'Web: “Let’s Go” and “Let’s Go Further” (Alex Edwards).',
          'Performance: “Efficient Go” (Bartłomiej Płotka); the Go GC guide; Dave Cheney’s high-performance Go workshop.',
        ],
        deep: [
          {
            h: 'Reading list by level',
            text: ['Pick one per level; build a project after each.'],
            table: {
              head: ['Level', 'Read', 'Then build'],
              rows: [
                ['Beginner', 'A Tour of Go · Go by Example · Learning Go', 'Log analyser, todo CLI'],
                ['Intermediate', 'The Go Programming Language · Let’s Go', 'URL shortener, chat server'],
                ['Concurrency', 'Concurrency in Go · Go blog: pipelines, context', 'Crawler, job queue'],
                ['Advanced', '100 Go Mistakes · Efficient Go · Go memory model', 'KV store, interpreter'],
                ['Internals', 'runtime/HACKING.md · GC guide · cmd/compile README', 'Profile and PGO a real service'],
              ],
            },
          },
          {
            h: 'Code worth reading',
            text: ['The standard library itself (net/http, strings, sync, context) is the best Go code you can read. Beyond it: Caddy (web server), Hugo (static sites), CockroachDB (database), Kubernetes and client-go, Prometheus, etcd, NATS, Tailscale, and the Go tools (gopls, staticcheck).'],
          },
          {
            h: 'Official resources',
            text: ['go.dev/doc (docs and tutorials), go.dev/ref/spec (language spec — readable!), go.dev/blog (design posts and release notes), pkg.go.dev (package docs), go.dev/play (the Playground this site runs on), and the release notes for each version (go.dev/doc/go1.27).'],
          },
        ],
        examples: [
          {
            title: 'Your personal learning plan',
            note: 'A tiny planner: tracks are scheduled week by week until the plan is done.',
            code: r`package main

import (
    "fmt"
    "strings"
)

type Step struct {
    Read, Build string
    Weeks       int
}

func main() {
    plan := []Step{
        {"Learning Go", "todo CLI", 3},
        {"The Go Programming Language", "URL shortener", 4},
        {"Concurrency in Go", "web crawler", 3},
        {"100 Go Mistakes", "job queue", 3},
        {"Efficient Go", "profile + PGO a service", 2},
    }
    week := 1
    for i, s := range plan {
        end := week + s.Weeks - 1
        fmt.Printf("%d. weeks %2d-%2d  read %-28s build %s\n", i+1, week, end, s.Read, s.Build)
        week = end + 1
    }
    fmt.Println(strings.Repeat("-", 20))
    fmt.Println("total:", week-1, "weeks to a confident gopher")
}`,
            output: r`1. weeks  1- 3  read Learning Go                  build todo CLI
2. weeks  4- 7  read The Go Programming Language  build URL shortener
3. weeks  8-10  read Concurrency in Go            build web crawler
4. weeks 11-13  read 100 Go Mistakes              build job queue
5. weeks 14-15  read Efficient Go                 build profile + PGO a service
--------------------
total: 15 weeks to a confident gopher`,
            experiments: [],
          },
        ],
        remember: [
          'Read one book per level, then build.',
          'The stdlib is the best code to study.',
          'The spec is short and readable.',
          'Follow the Go blog and release notes.',
        ],
        mistake: {
          bad: r`package main

import "fmt"

type Book struct {
    Title  string
    Author string
}

func main() {
    shelf := []Book{
        {"The Go Programming Language", "Donovan & Kernighan"},
        {"Learning Go", "Jon Bodner"}
    }
    fmt.Println(len(shelf))
}`,
          why: 'Multi-line composite literals need a trailing comma before the closing brace: “syntax error: unexpected newline in composite literal; possibly missing comma or }”.',
          fix: r`package main

import "fmt"

type Book struct {
    Title  string
    Author string
}

func main() {
    shelf := []Book{
        {"The Go Programming Language", "Donovan & Kernighan"},
        {"Learning Go", "Jon Bodner"},
    }
    fmt.Println(len(shelf))
}`,
        },
        quiz: { q: 'Which book is often called “the blue book” of Go?', options: ['Learning Go', 'The Go Programming Language (Donovan & Kernighan)', 'Concurrency in Go', 'Efficient Go'], answer: 1, why: 'Its blue cover and K&R-style authorship earned the nickname.' },
      },
    ],
  },
];
