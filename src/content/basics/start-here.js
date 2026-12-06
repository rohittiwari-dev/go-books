// Start here: first program, the go command, variables, types, control flow, functions, packages, fmt.
const r = String.raw;

export const partsStart = [
  {
    part: 'Start here',
    lessons: [
      {
        id: 'hello',
        title: 'Hello, Go',
        tag: 'package main, import, func main, go run',
        official: 'https://go.dev/tour/basics/1',
        intro: 'Every Go program starts in package main, in a function called main. You import the packages you use, and the go command builds and runs the program in one step. This lesson reads a first program line by line.',
        points: [
          '`package main` marks a program (an executable). Any other package name is a library.',
          '`import "fmt"` brings in the formatting package from the standard library. Unused imports are build errors.',
          '`func main()` takes no arguments and returns nothing; the program ends when main returns.',
          'Statements don’t need semicolons: the compiler inserts them at line ends. That is why `{` must stay on the same line as `func` or `if`.',
          '`go run main.go` compiles and runs; `go build` writes a binary; `gofmt -w .` formats your files.',
          'Exported names start with a capital letter: `fmt.Println` is visible outside package fmt, `fmt.println` would not be.',
        ],
        deep: [
          {
            h: 'Your first module on disk',
            lang: 'text',
            code: r`$ mkdir hello && cd hello
$ go mod init example.com/hello     # creates go.mod
$ cat > main.go                     # paste the program below
$ go run .                          # build + run the package in this folder
Hello, gopher!
$ go build -o hello . && ./hello    # or build a binary
$ gofmt -l .                        # list files that need formatting (none)`,
          },
        ],
        examples: [
          {
            title: 'Hello, gopher',
            note: 'Println separates its arguments with spaces and ends with a newline. Printf uses a format string with verbs such as %s and %d.',
            code: r`package main

import "fmt"

func main() {
    fmt.Println("Hello, gopher!")
    name, year := "Go", 2009
    fmt.Printf("%s was announced in %d.\n", name, year)
}`,
            output: r`Hello, gopher!
Go was announced in 2009.`,
            experiments: [
              { label: 'Put the brace on the next line', find: 'func main() {', replace: 'func main()\n{', explain: 'Automatic semicolon insertion puts a ; after main(), so the body is cut off: “syntax error: unexpected semicolon or newline before {”. Go style is not a choice here.' },
              { label: 'Call a lower-case fmt.println', find: 'fmt.Println("Hello, gopher!")', replace: 'fmt.println("Hello, gopher!")', explain: 'Lower-case names are unexported (private to their package). fmt.println is not visible from main, so the build fails.' },
            ],
          },
        ],
        remember: [
          'package main + func main() = a program.',
          'Unused imports and variables are build errors.',
          'Opening braces go on the same line.',
          'Capitalised names are exported.',
        ],
        mistake: {
          bad: r`package main

import "fmt"

func main() {
    fmt.Println('Hello, gopher!')
}`,
          why: 'Single quotes are for runes (one character). Strings use double quotes or backticks, so this is a build error (“more than one character in rune literal”).',
          fix: r`package main

import "fmt"

func main() {
    fmt.Println("Hello, gopher!")
}`,
        },
        quiz: { q: 'Why must `{` be on the same line as `func main()`?', options: ['Style preference only', 'Automatic semicolon insertion would end the line after main()', 'Because of gofmt', 'It doesn’t have to'], answer: 1, why: 'The lexer inserts a semicolon at the end of a line ending in ), so a brace on the next line starts a new, invalid statement.' },
      },
      {
        id: 'go-tool',
        title: 'The go command: run, build, test, fmt, vet, mod',
        tag: 'one tool for everything; GOOS/GOARCH cross-compiling; go env',
        official: 'https://pkg.go.dev/cmd/go',
        intro: 'Go ships one command that does almost everything: build, run, test, format, vet, download modules, generate code and profile. Learning ten of its subcommands covers 95% of daily work.',
        points: [
          '`go run .` builds and runs; `go build` produces a binary; `go install pkg@version` installs a tool into `$GOPATH/bin` (or `GOBIN`).',
          '`go test ./...` runs every test; `-race` adds the data-race detector; `-bench .` runs benchmarks; `-cover` shows coverage.',
          '`go fmt ./...` (or gofmt) formats; `go vet ./...` finds suspicious code such as wrong Printf verbs or copied locks.',
          '`go mod init`, `go mod tidy`, `go get pkg@v1.2.3` manage dependencies in go.mod and go.sum.',
          'Cross-compile by setting environment variables: `GOOS=linux GOARCH=arm64 go build`.',
          '`go env` shows settings (GOPATH, GOCACHE, GOPROXY); `go doc fmt.Printf` shows documentation in the terminal.',
        ],
        deep: [
          {
            h: 'The commands you will use every day',
            table: {
              head: ['Command', 'What it does'],
              rows: [
                ['go run .', 'Compile and run the package in the current folder'],
                ['go build -o app ./cmd/app', 'Build a binary'],
                ['go test ./... -race -cover', 'All tests, with race detector and coverage'],
                ['go vet ./...', 'Static checks for likely bugs'],
                ['go mod tidy', 'Add missing and remove unused requirements'],
                ['go get example.com/pkg@latest', 'Add or upgrade a dependency'],
                ['go install golang.org/x/tools/cmd/stringer@latest', 'Install a tool binary'],
                ['GOOS=windows GOARCH=amd64 go build', 'Cross-compile'],
                ['go tool pprof cpu.out', 'Explore a CPU profile'],
                ['go doc -all strings', 'Read docs offline'],
              ],
            },
          },
        ],
        examples: [
          {
            title: 'What the toolchain knows about itself',
            note: 'runtime exposes the OS, the architecture and the Go version the binary was built for. Cross-compiling changes GOOS and GOARCH at build time.',
            code: r`package main

import (
    "fmt"
    "runtime"
    "strings"
)

func main() {
    v := runtime.Version()
    fmt.Println("starts with go:", strings.HasPrefix(v, "go"))
    fmt.Println("os/arch known:", runtime.GOOS != "" && runtime.GOARCH != "")
    fmt.Println("compiler:", runtime.Compiler)
}`,
            output: r`starts with go: true
os/arch known: true
compiler: gc`,
            experiments: [
              { label: 'Misuse a Printf verb', find: '    fmt.Println("compiler:", runtime.Compiler)', replace: '    fmt.Printf("compiler: %d\\n", runtime.Compiler)', explain: 'This builds, but go vet reports that %d gets a string argument. The Playground runs vet before every run, and so does go test.' },
              { label: 'Call a function that doesn’t exist', find: 'runtime.Version()', replace: 'runtime.GoVersion()', explain: 'undefined: runtime.GoVersion. `go doc runtime` lists what really exists.' },
            ],
          },
        ],
        remember: [
          'go run / build / test / vet / fmt / mod tidy cover daily work.',
          'go test runs vet automatically on your packages.',
          'Cross-compile with GOOS and GOARCH.',
          'go doc shows documentation offline.',
        ],
        mistake: {
          bad: r`package main

import "fmt"

func main() {
    port := 8080
    fmt.Printf("listening on %s\n", port)
}`,
          why: 'It builds and prints %!s(int=8080). go vet flags it: “Printf format %s has arg port of wrong type int”. Use %d (or %v).',
          fix: r`package main

import "fmt"

func main() {
    port := 8080
    fmt.Printf("listening on %d\n", port)
}`,
        },
        quiz: { q: 'How do you build a Linux ARM64 binary from a Mac?', options: ['Install a cross compiler', 'GOOS=linux GOARCH=arm64 go build', 'go build --linux', 'It isn’t possible'], answer: 1, why: 'The Go toolchain cross-compiles pure-Go code out of the box; only cgo needs a C cross-compiler.' },
      },
      {
        id: 'variables',
        title: 'Variables, constants, zero values and iota',
        tag: 'var, :=, const, untyped constants, iota, shadowing',
        official: 'https://go.dev/tour/basics/8',
        intro: 'Go has two ways to declare variables: `var name type = value` and the short form `name := value` inside functions. Every variable starts with a zero value, so there is no “uninitialised” state. Constants are computed at compile time and can be untyped, which makes numeric constants very flexible.',
        points: [
          '`var x int` gives 0; `var s string` gives ""; `var p *T` gives nil. Zero values are always defined.',
          '`x := 5` declares and infers the type. It only works inside functions and needs at least one new variable on the left.',
          '`const Pi = 3.14159` is untyped: it takes the type its use needs (float32, float64…). Typed constants: `const N int = 10`.',
          '`iota` counts 0, 1, 2… inside a const block, ideal for enumerations and bit flags.',
          'Shadowing: `:=` in an inner block creates a new variable with the same name. go vet’s shadow checker and careful reading catch the bugs it causes.',
          'Multiple assignment swaps values without a temporary: `a, b = b, a`.',
        ],
        examples: [
          {
            title: 'Zero values, short declarations and iota',
            note: 'Weekday is a named type with a String method, so fmt prints names instead of numbers.',
            code: r`package main

import "fmt"

type Weekday int

const (
    Sunday Weekday = iota
    Monday
    Tuesday
)

func (d Weekday) String() string {
    return [...]string{"Sun", "Mon", "Tue"}[d]
}

const (
    KB = 1 << (10 * (iota + 1))
    MB
    GB
)

func main() {
    var count int
    var name string
    var ok bool
    fmt.Printf("%d %q %t\n", count, name, ok)

    lang, version := "Go", 1.27
    a, b := 1, 2
    a, b = b, a
    fmt.Println(lang, version, a, b)
    fmt.Println(Monday, Tuesday, KB, MB, GB)
}`,
            output: r`0 "" false
Go 1.27 2 1
Mon Tue 1024 1048576 1073741824`,
            experiments: [
              { label: 'Use := outside a function', find: 'const (\n    KB', replace: 'limit := 10\n\nconst (\n    KB', explain: 'Short variable declarations only work inside functions. At package level you must write var limit = 10.' },
              { label: 'Re-declare with := and no new variables', find: '    a, b = b, a', replace: '    a, b := b, a', explain: '“no new variables on left side of :=”. Use = to assign to variables that already exist.' },
            ],
          },
        ],
        remember: [
          'Every type has a zero value: 0, "", false, nil.',
          ':= declares (inside functions only); = assigns.',
          'iota enumerates inside const blocks.',
          'Untyped constants adapt to the type they are used as.',
        ],
        mistake: {
          bad: r`package main

import "fmt"

func main() {
    total := 0
    for _, n := range []int{1, 2, 3} {
        total := total + n
        _ = total
    }
    fmt.Println(total)
    var x int = "ten"
    fmt.Println(x)
}`,
          why: 'Two problems: the inner total := shadows the outer one (so the outer stays 0), and "ten" can’t be assigned to an int — that one is a build error.',
          fix: r`package main

import "fmt"

func main() {
    total := 0
    for _, n := range []int{1, 2, 3} {
        total += n
    }
    fmt.Println(total)
    var x int = 10
    fmt.Println(x)
}`,
        },
        quiz: { q: 'What is printed by `var p *int; fmt.Println(p == nil)`?', options: ['false', 'true', 'It doesn’t compile', 'It panics'], answer: 1, why: 'The zero value of a pointer is nil.' },
      },
      {
        id: 'basic-types',
        title: 'Basic types and conversions',
        tag: 'int sizes, float64, byte and rune, string, explicit conversion, overflow',
        official: 'https://go.dev/tour/basics/11',
        intro: 'Go’s basic types are numbers (int, int64, uint8, float64, complex128…), bool and string, plus two aliases: byte for uint8 and rune for int32 (a Unicode code point). Go never converts between them implicitly: you write `float64(n)` when you mean it.',
        points: [
          '`int` and `uint` are 64-bit on 64-bit platforms. Use sized types (`int32`, `uint64`) for file formats and protocols.',
          'Integer overflow wraps around silently at runtime (no panic), but constant overflow is a build error.',
          'Division of integers truncates toward zero; `%` keeps the sign of the dividend. Division by a zero variable panics.',
          'Conversions are explicit: `float64(i)`, `int(f)` (truncates toward zero; for a constant like `int(3.99)` it is a build error), `string(rune(65))` is "A" — but `strconv.Itoa(65)` is "65".',
          'Floats follow IEEE 754: with float64 variables `0.1 + 0.2 != 0.3`. (Constant expressions are exact, so the constant `0.1 + 0.2` does equal 0.3.) Compare with a tolerance and never use floats for money.',
          '`math.MaxInt64`, `math.Inf(1)` and friends live in package math.',
        ],
        examples: [
          {
            title: 'Explicit conversions, wrap-around and float surprises',
            note: 'uint8 arithmetic wraps at 256. Converting a float to an int truncates toward zero.',
            code: r`package main

import (
    "fmt"
    "math"
    "strconv"
)

func main() {
    n := 7
    avg := float64(n) / 2
    fmt.Println(avg, n/2, -7/2, -7%2)

    var b uint8 = 250
    b += 10
    fmt.Println("wrapped:", b)

    f := 3.99
    fmt.Println(int(f), int(-f), math.Round(2.5))
    fmt.Println(string(rune(65)), strconv.Itoa(65))

    c := 0.1 + 0.2 // constant arithmetic is exact at compile time
    p, q := 0.1, 0.2
    x := p + q // float64 arithmetic at runtime
    fmt.Println(c == 0.3)
    fmt.Println(x == 0.3, math.Abs(x-0.3) < 1e-9)
    fmt.Println(math.MaxInt64, math.MaxUint8)
}`,
            output: r`3.5 3 -3 -1
wrapped: 4
3 -3 3
A 65
true
false true
9223372036854775807 255`,
            experiments: [
              { label: 'Mix int and float64', find: 'avg := float64(n) / 2', replace: 'avg := n / 2.5', explain: 'n is an int variable, 2.5 can’t become an int, so the build fails (“2.5 (untyped float constant) truncated to int”). Convert with float64(n).' },
              { label: 'Overflow a constant', find: 'var b uint8 = 250', replace: 'var b uint8 = 260', explain: 'Constants are checked at compile time: 260 overflows uint8. Only runtime arithmetic wraps silently.' },
            ],
          },
        ],
        remember: [
          'No implicit conversions: write float64(n), int(f), int64(x).',
          'Runtime integer overflow wraps; constant overflow is a build error.',
          'byte = uint8, rune = int32.',
          'string(rune(65)) is "A"; strconv.Itoa(65) is "65".',
        ],
        mistake: {
          bad: r`package main

import "fmt"

func main() {
    var a int32 = 5
    var b int64 = 10
    fmt.Println(a + b)
}`,
          why: 'int32 and int64 are different types, so they can’t be added: “mismatched types int32 and int64”.',
          fix: r`package main

import "fmt"

func main() {
    var a int32 = 5
    var b int64 = 10
    fmt.Println(int64(a) + b)
}`,
        },
        quiz: { q: 'What does `var b uint8 = 255; b++` leave in b?', options: ['256', '0', 'A panic', 'A build error'], answer: 1, why: 'Unsigned integer arithmetic wraps around at runtime, so 255 + 1 becomes 0.' },
      },
      {
        id: 'control-flow',
        title: 'if, for and switch',
        tag: 'one loop keyword, range, if with init, switch without fallthrough, labels',
        official: 'https://go.dev/tour/flowcontrol/1',
        intro: 'Go has one loop keyword, `for`, which covers C-style loops, while loops, infinite loops and range loops. `if` and `switch` can start with a short statement, and switch cases don’t fall through unless you ask.',
        points: [
          '`for i := 0; i < n; i++ {}`, `for cond {}` (a while loop), `for {}` (forever) and `for i, v := range xs {}`.',
          'Since Go 1.22 you can range over an integer: `for i := range 10`. And each iteration gets a fresh loop variable.',
          '`if v, err := f(); err != nil { ... }` — the variables live only inside the if/else.',
          '`switch` cases break automatically; `fallthrough` is explicit. Cases can be lists (`case "a", "b":`) or conditions (`switch { case x > 0: }`).',
          'Labels let `break` and `continue` target an outer loop: `continue outer`.',
          'There are no parentheses around conditions, and braces are always required.',
        ],
        examples: [
          {
            title: 'FizzBuzz, a labelled loop and a tagless switch',
            note: 'The outer loop label lets the inner loop skip straight to the next row.',
            code: r`package main

import "fmt"

func classify(n int) string {
    switch {
    case n%15 == 0:
        return "FizzBuzz"
    case n%3 == 0:
        return "Fizz"
    case n%5 == 0:
        return "Buzz"
    default:
        return fmt.Sprint(n)
    }
}

func main() {
    for i := range 16 {
        if i == 0 {
            continue
        }
        fmt.Print(classify(i), " ")
    }
    fmt.Println()

outer:
    for row := 1; row <= 3; row++ {
        for col := 1; col <= 3; col++ {
            if col > row {
                continue outer
            }
            fmt.Print(row*col, " ")
        }
    }
    fmt.Println()

    n := 3
    for n > 0 {
        n--
    }
    if half := 10 / 2; half > 4 {
        fmt.Println("half is", half, "and n is", n)
    }
}`,
            output: r`1 2 Fizz 4 Buzz Fizz 7 8 Fizz Buzz 11 Fizz 13 14 FizzBuzz 
1 2 4 3 6 9 
half is 5 and n is 0`,
            experiments: [
              { label: 'Add parentheses and drop the braces', find: '        if i == 0 {\n            continue\n        }', replace: '        if (i == 0) continue', explain: 'Braces are mandatory in Go, even for one statement. Parentheses are allowed but gofmt removes them.' },
              { label: 'Use the if-scoped variable afterwards', find: '        fmt.Println("half is", half, "and n is", n)\n    }', replace: '        fmt.Println("half is", half, "and n is", n)\n    }\n    fmt.Println(half)', explain: 'half only exists inside the if (and its else). Outside it is undefined.' },
            ],
          },
        ],
        remember: [
          'for is the only loop: classic, while-style, forever and range.',
          'for i := range n counts 0..n-1 (Go 1.22+).',
          'switch cases don’t fall through; use fallthrough explicitly.',
          'if/switch can start with an init statement scoped to the block.',
        ],
        mistake: {
          bad: r`package main

import "fmt"

func main() {
    i := 0
    while i < 3 {
        i++
    }
    fmt.Println(i)
}`,
          why: 'Go has no while keyword. The loop is spelled for i < 3 { ... }.',
          fix: r`package main

import "fmt"

func main() {
    i := 0
    for i < 3 {
        i++
    }
    fmt.Println(i)
}`,
        },
        quiz: { q: 'In a Go switch, what happens after a matching case runs?', options: ['It falls into the next case', 'The switch ends, unless the case says fallthrough', 'It loops', 'It panics'], answer: 1, why: 'Go switches break automatically. fallthrough must be written explicitly.' },
      },
      {
        id: 'functions',
        title: 'Functions: multiple returns, variadics and closures',
        tag: 'func, (T, error), named results, ...args, first-class functions, closures',
        official: 'https://go.dev/tour/basics/4',
        intro: 'Functions are first-class values in Go. They can return several values — usually a result and an error — take a variable number of arguments, and capture variables from their surroundings as closures.',
        points: [
          '`func divide(a, b float64) (float64, error)` returns two values; callers write `q, err := divide(1, 2)`.',
          'Use `_` to ignore a value: `_, err := f()`. You must use or explicitly discard every returned value you name.',
          'Named results `(n int, err error)` document intent and allow a bare `return` (use sparingly).',
          'Variadic: `func sum(xs ...int)`; call with `sum(1, 2, 3)` or spread a slice with `sum(nums...)`.',
          'Closures capture variables by reference: the counter keeps its state between calls.',
          'Arguments are passed by value (copied). Slices, maps, channels and pointers are small values that refer to shared data.',
        ],
        examples: [
          {
            title: 'Multiple results, variadics and a closure counter',
            note: 'next is a closure: each call sees the same captured n.',
            code: r`package main

import (
    "errors"
    "fmt"
)

func divide(a, b float64) (float64, error) {
    if b == 0 {
        return 0, errors.New("division by zero")
    }
    return a / b, nil
}

func sum(xs ...int) (total int) {
    for _, x := range xs {
        total += x
    }
    return
}

func counter() func() int {
    n := 0
    return func() int {
        n++
        return n
    }
}

func main() {
    if q, err := divide(10, 4); err == nil {
        fmt.Println("q =", q)
    }
    _, err := divide(1, 0)
    fmt.Println("err:", err)

    nums := []int{4, 5, 6}
    fmt.Println(sum(), sum(1, 2), sum(nums...))

    next := counter()
    next()
    next()
    fmt.Println("calls:", next())
}`,
            output: r`q = 2.5
err: division by zero
0 3 15
calls: 3`,
            experiments: [
              { label: 'Take only one of two results', find: '    _, err := divide(1, 0)', replace: '    err := divide(1, 0)', explain: '“assignment mismatch: 1 variable but divide returns 2 values”. You must receive every result, discarding unwanted ones with _.' },
              { label: 'Pass a slice without ...', find: 'sum(nums...)', replace: 'sum(nums)', explain: 'A []int is not an int. Spread it with nums... to pass its elements as the variadic arguments.' },
            ],
          },
        ],
        remember: [
          'Return (result, error); check err right away.',
          'Discard with _, never silently.',
          'xs ...T to accept, slice... to spread.',
          'Closures capture variables, not copies of them.',
        ],
        mistake: {
          bad: r`package main

import "fmt"

func abs(n int) int {
    if n < 0 {
        return -n
    } else if n >= 0 {
        return n
    }
}

func main() {
    fmt.Println(abs(-3))
}`,
          why: 'The compiler doesn’t reason about the conditions, so it sees a path with no return: “missing return”. End with a plain return or an else.',
          fix: r`package main

import "fmt"

func abs(n int) int {
    if n < 0 {
        return -n
    }
    return n
}

func main() {
    fmt.Println(abs(-3))
}`,
        },
        quiz: { q: 'How do you pass the slice `xs` to `func f(nums ...int)`?', options: ['f(xs)', 'f(*xs)', 'f(xs...)', 'f([]xs)'], answer: 2, why: 'The ... suffix spreads a slice into a variadic parameter (without copying it).' },
      },
      {
        id: 'packages',
        title: 'Packages, imports and visibility',
        tag: 'package per folder, exported names, init(), internal/, import aliases',
        official: 'https://go.dev/doc/code',
        intro: 'A Go package is a folder of .go files that share a package name. Code is organised as modules (a go.mod at the root) containing packages. Visibility is decided by one rule: names starting with a capital letter are exported.',
        points: [
          'One folder = one package (plus an optional `_test` package for black-box tests). The import path is the module path plus the folder.',
          'Exported: `User`, `NewServer`, `MaxSize`. Unexported: `user`, `parse`, `maxSize`. This applies to types, functions, fields, methods and constants.',
          'A folder named `internal/` can only be imported by code in the tree rooted at its parent — a compiler-enforced boundary.',
          '`init()` functions run once per package, before main, in dependency order. Keep them small; prefer explicit setup.',
          'Import aliases: `import str "strings"`; blank imports run init for side effects: `import _ "image/png"`.',
          'Import cycles are build errors. They usually mean two packages should be one, or one needs an interface.',
        ],
        deep: [
          {
            h: 'A typical module layout',
            lang: 'text',
            code: r`shop/
  go.mod                     module example.com/shop
  cmd/shop/main.go           package main  (the binary)
  internal/order/order.go    package order (only importable inside shop/)
  internal/order/order_test.go
  pkg/money/money.go         package money (importable by anyone; optional convention)

// in cmd/shop/main.go
import (
    "example.com/shop/internal/order"
    "example.com/shop/pkg/money"
)`,
          },
        ],
        examples: [
          {
            title: 'Visibility and init order in one file',
            note: 'In one file we can still see the rules: package-level variables are initialised first, then init functions, then main.',
            code: r`package main

import (
    "fmt"
    str "strings"
)

var greeting = makeGreeting()

func makeGreeting() string {
    fmt.Println("1. package variables are initialised")
    return "hello"
}

func init() {
    fmt.Println("2. init runs before main")
    greeting = str.ToUpper(greeting)
}

type Account struct {
    Owner   string // exported field
    balance int    // unexported: only this package can touch it
}

func (a *Account) Deposit(n int) { a.balance += n }
func (a Account) Balance() int  { return a.balance }

func main() {
    fmt.Println("3. main:", greeting)
    acc := Account{Owner: "Ada"}
    acc.Deposit(50)
    fmt.Println(acc.Owner, acc.Balance())
}`,
            output: r`1. package variables are initialised
2. init runs before main
3. main: HELLO
Ada 50`,
            experiments: [
              { label: 'Import a package without using its alias', find: '    greeting = str.ToUpper(greeting)', replace: '    greeting = greeting + "!"', explain: 'Now the alias str is never used, and an unused import is a build error, even with an alias.' },
              { label: 'Call init yourself', find: '    fmt.Println("3. main:", greeting)', replace: '    init()\n    fmt.Println("3. main:", greeting)', explain: 'init functions can’t be called or referenced; the runtime calls them. “undefined: init”.' },
            ],
          },
        ],
        remember: [
          'One folder, one package; module path + folder = import path.',
          'Capital letter = exported. That’s the whole visibility system.',
          'internal/ is a compiler-enforced boundary.',
          'Import cycles are errors; restructure or use interfaces.',
        ],
        mistake: {
          bad: r`package main

import (
    "fmt"
    "strings"
)

func main() {
    fmt.Println(strings.toUpper("go"))
}`,
          why: 'The function is strings.ToUpper. Lower-case toUpper would be unexported — and it doesn’t exist — so the build fails.',
          fix: r`package main

import (
    "fmt"
    "strings"
)

func main() {
    fmt.Println(strings.ToUpper("go"))
}`,
        },
        quiz: { q: 'Who can import example.com/shop/internal/order?', options: ['Anyone', 'Only code inside example.com/shop/...', 'Only package main', 'Nobody'], answer: 1, why: 'internal/ packages can be imported only by code rooted at the parent of internal.' },
      },
      {
        id: 'fmt-verbs',
        title: 'Printing with fmt: verbs, widths and Sprintf',
        tag: '%v %+v %#v %T %q %x, widths, Sprintf, Errorf, Stringer',
        official: 'https://pkg.go.dev/fmt',
        intro: 'fmt is the package you use every day. Learn a dozen verbs and you can print anything: %v for the default format, %+v to include field names, %#v for Go syntax, %T for the type, %q for quoted strings, plus widths and precision for tables.',
        points: [
          '`%v` default, `%+v` adds struct field names, `%#v` prints Go syntax, `%T` prints the type.',
          '`%d` integers, `%x` hex, `%b` binary, `%o` octal; `%f`, `%.2f`, `%e`, `%g` floats; `%s` strings, `%q` quoted, `%c` a rune, `%U` code point.',
          'Width and alignment: `%8s` pads left, `%-8s` pads right, `%08.3f` pads with zeros; `%*d` takes the width as an argument.',
          '`Sprintf` returns a string, `Fprintf` writes to any io.Writer, `Errorf` builds errors (and `%w` wraps one).',
          'A type with `String() string` (fmt.Stringer) controls how %v prints it.',
          'go vet checks that verbs match argument types — let it.',
        ],
        examples: [
          {
            title: 'The verbs you will actually use',
            note: 'Pay attention to how %v, %+v and %#v differ for the same struct.',
            code: r`package main

import "fmt"

type Point struct{ X, Y int }

type Temp float64

func (t Temp) String() string { return fmt.Sprintf("%.1f°C", float64(t)) }

func main() {
    p := Point{3, 4}
    fmt.Printf("%v | %+v | %#v | %T\n", p, p, p, p)
    fmt.Printf("%d %x %08b %o\n", 42, 255, 5, 8)
    fmt.Printf("%.2f %e %g\n", 3.14159, 1234.5678, 0.000001)
    fmt.Printf("%q %c %U\n", "go\n", 'G', 'G')
    fmt.Printf("[%6s] [%-6s] [%06.2f]\n", "go", "go", 3.14159)
    fmt.Println(Temp(21.456))
    s := fmt.Sprintf("%s has %d stars", "go", 120000)
    fmt.Println(len(s), s)
}`,
            output: r`{3 4} | {X:3 Y:4} | main.Point{X:3, Y:4} | main.Point
42 ff 00000101 10
3.14 1.234568e+03 1e-06
"go\n" G U+0047
[    go] [go    ] [003.14]
21.5°C
19 go has 120000 stars`,
            experiments: [
              { label: 'Give %d a string', find: 'fmt.Printf("%d %x %08b %o\\n", 42, 255, 5, 8)', replace: 'fmt.Printf("%d %x %08b %o\\n", "42", 255, 5, 8)', explain: 'It builds and prints %!d(string=42), but go vet fails the check: “format %d has arg "42" of wrong type string”.' },
              { label: 'Forget an argument', find: 'fmt.Printf("%q %c %U\\n", "go\\n", \'G\', \'G\')', replace: 'fmt.Printf("%q %c %U\\n", "go\\n", \'G\')', explain: 'go vet reports “format %U reads arg #3, but call has 2 args”; at runtime fmt would print %!U(MISSING).' },
            ],
          },
        ],
        remember: [
          '%v default, %+v with field names, %#v Go syntax, %T type.',
          '%q quotes, %x hex, %.2f precision, %-8s left-align.',
          'Implement String() to control %v.',
          'Trust go vet on format strings.',
        ],
        mistake: {
          bad: r`package main

import "fmt"

func main() {
    name := "gopher"
    fmt.Println("hello %s", name)
}`,
          why: 'Println doesn’t interpret verbs; it would print “hello %s gopher”. go vet catches it: “Println call has possible Printf formatting directive %s”.',
          fix: r`package main

import "fmt"

func main() {
    name := "gopher"
    fmt.Printf("hello %s\n", name)
}`,
        },
        quiz: { q: 'Which verb prints a struct with its field names, like {X:3 Y:4}?', options: ['%v', '%+v', '%#v', '%s'], answer: 1, why: '%+v adds field names. %#v goes further and prints main.Point{X:3, Y:4}.' },
      },
    ],
  },
];
