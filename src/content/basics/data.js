// Core data: arrays & slices, slice internals, maps, strings & runes, structs, pointers, methods, embedding.
const r = String.raw;

export const partsData = [
  {
    part: 'Core data',
    lessons: [
      {
        id: 'slices',
        title: 'Arrays and slices',
        tag: '[N]T vs []T, append, len and cap, slicing, make, copy',
        official: 'https://go.dev/tour/moretypes/7',
        diagram: 'slice',
        intro: 'Arrays have a fixed size that is part of their type: [3]int and [4]int are different types. You will mostly use slices instead: a small header (pointer, length, capacity) that views part of an array and can grow with append.',
        points: [
          '`[3]int{1, 2, 3}` is an array value; assigning it copies all elements. `[]int{1, 2, 3}` is a slice.',
          '`s[lo:hi]` makes a new slice header over the same array: no copying. Changes through one slice are visible through the other.',
          '`append(s, v)` returns a slice. If there is spare capacity it reuses the array; otherwise it allocates a bigger one and copies.',
          '`make([]int, len, cap)` preallocates; `copy(dst, src)` copies min(len(dst), len(src)) elements.',
          'A nil slice (`var s []int`) has len 0 and works with append, range and len. `s == nil` is the only comparison slices allow.',
          '`slices` package (Go 1.21+): `slices.Contains`, `slices.Index`, `slices.Sort`, `slices.Reverse`, `slices.Equal`…',
        ],
        examples: [
          {
            title: 'Sharing, growing and copying',
            note: 'Watch cap: when append exceeds it, the slice moves to a new array and stops sharing with the original.',
            code: r`package main

import (
    "fmt"
    "slices"
)

func main() {
    arr := [5]int{10, 20, 30, 40, 50}
    s := arr[1:3]
    fmt.Println(s, len(s), cap(s))

    s[0] = 99 // writes into arr
    fmt.Println(arr)

    s = append(s, 7) // fits in capacity: overwrites arr[3]
    fmt.Println(arr, s)

    s = append(s, 8, 9) // exceeds capacity: new array
    s[0] = -1
    fmt.Println(arr, s)

    dst := make([]int, 2)
    n := copy(dst, []int{1, 2, 3})
    fmt.Println(n, dst)

    var empty []int
    empty = append(empty, 1)
    fmt.Println(empty, slices.Contains(empty, 1), slices.Index(arr[:], 40))
}`,
            output: r`[20 30] 2 4
[10 99 30 40 50]
[10 99 30 7 50] [99 30 7]
[10 99 30 7 50] [-1 30 7 8 9]
2 [1 2]
[1] true -1`,
            experiments: [
              { label: 'Ignore append’s result', find: '    empty = append(empty, 1)', replace: '    append(empty, 1)', explain: '“append(empty, 1) (value of type []int) is not used”. append may return a new slice, so you must keep its result.' },
              { label: 'Compare two slices with ==', find: '    fmt.Println(n, dst)', replace: '    fmt.Println(n, dst == []int{1, 2})', explain: 'Slices can only be compared with nil. Use slices.Equal for element-wise comparison.' },
            ],
          },
        ],
        remember: [
          'A slice is (ptr, len, cap) over an array.',
          'Slicing shares memory; append may or may not.',
          'Always write s = append(s, ...).',
          'Use make with a capacity when you know the size.',
        ],
        mistake: {
          bad: r`package main

import "fmt"

func main() {
    a := [3]int{1, 2, 3}
    var b [4]int = a
    fmt.Println(b)
}`,
          why: 'The length is part of an array’s type: [3]int and [4]int are different types.',
          fix: r`package main

import "fmt"

func main() {
    a := [3]int{1, 2, 3}
    b := a[:]
    fmt.Println(b)
}`,
        },
        quiz: { q: 's := make([]int, 2, 10); t := append(s, 5). Do s and t share an array?', options: ['No, append always copies', 'Yes: there was spare capacity', 'Only if t is a pointer', 'It panics'], answer: 1, why: 'cap(s) is 10, so append writes into the same backing array and returns a header with len 3.' },
      },
      {
        id: 'slices-deep',
        title: 'Slice gotchas: aliasing, growth and the full slice expression',
        tag: 'append aliasing bugs, s[lo:hi:max], growth factor, memory leaks via subslices',
        official: 'https://go.dev/blog/slices-intro',
        intro: 'Slices are simple until two of them share an array and one appends. This lesson covers the bugs you will meet in real code — and the tools to avoid them: the three-index slice, slices.Clone, and copying out small parts of big arrays.',
        points: [
          'Two slices sharing an array can overwrite each other’s elements through append.',
          '`s[lo:hi:max]` caps the capacity, so the next append must allocate and can’t clobber the original.',
          '`slices.Clone(s)` (or `append([]T(nil), s...)`) gives an independent copy.',
          'A small subslice keeps the whole big array alive (GC can’t free it). Copy out what you keep.',
          'Growth roughly doubles for small slices and grows by about 1.25× for large ones; never depend on exact capacities.',
          'Deleting: `slices.Delete(s, i, j)` (it zeroes the tail since Go 1.22), or `s = append(s[:i], s[i+1:]...)`.',
        ],
        examples: [
          {
            title: 'An aliasing bug and two fixes',
            note: 'withSuffix appends to its argument. Without a capacity limit, both results share one array, and the second call overwrites the first.',
            code: r`package main

import (
    "fmt"
    "slices"
)

func withSuffix(base []string, s string) []string {
    return append(base, s)
}

func main() {
    base := make([]string, 2, 4)
    base[0], base[1] = "a", "b"

    x := withSuffix(base, "x")
    y := withSuffix(base, "y")
    fmt.Println("shared:", x, y)

    limited := base[:2:2] // len 2, cap 2
    x = withSuffix(limited, "x")
    y = withSuffix(limited, "y")
    fmt.Println("capped:", x, y)

    c := slices.Clone(base)
    c[0] = "changed"
    fmt.Println("clone:", base[0], c[0])

    nums := []int{1, 2, 3, 4, 5}
    nums = slices.Delete(nums, 1, 3)
    fmt.Println("deleted:", nums)
}`,
            output: r`shared: [a b y] [a b y]
capped: [a b x] [a b y]
clone: a changed
deleted: [1 4 5]`,
            experiments: [
              { label: 'Make max smaller than high', find: 'limited := base[:2:2]', replace: 'limited := base[:2:1]', explain: 'In s[lo:hi:max], max must be ≥ hi. With constants the compiler catches it: “invalid slice indices”.' },
              { label: 'Slice past the capacity', find: '    c := slices.Clone(base)', replace: '    _ = base[:5]\n    c := slices.Clone(base)', explain: 'You may re-slice up to cap, not beyond. cap(base) is 4, so base[:5] panics: “slice bounds out of range [:5] with capacity 4”.' },
            ],
          },
        ],
        remember: [
          'Shared backing arrays + append = surprise overwrites.',
          's[lo:hi:max] limits capacity to force a copy on append.',
          'slices.Clone for an independent copy.',
          'Copy small pieces out of huge arrays you don’t need.',
        ],
        mistake: {
          bad: r`package main

import "fmt"

func main() {
    s := []int{1, 2, 3}
    s.Clone()
    fmt.Println(s)
}`,
          why: 'Slices have no methods; cloning is the function slices.Clone(s) from package slices.',
          fix: r`package main

import (
    "fmt"
    "slices"
)

func main() {
    s := []int{1, 2, 3}
    c := slices.Clone(s)
    fmt.Println(s, c)
}`,
        },
        quiz: { q: 'What does the third index in s[0:2:2] do?', options: ['Sets a step', 'Limits the capacity of the result to 2', 'Copies the data', 'Nothing'], answer: 1, why: 'The full slice expression sets cap = max - lo, so the next append must allocate a new array.' },
      },
      {
        id: 'maps',
        title: 'Maps',
        tag: 'map[K]V, comma-ok, delete, random iteration order, sets, maps package',
        official: 'https://go.dev/blog/maps',
        intro: 'Maps are Go’s built-in hash tables. Keys can be any comparable type (numbers, strings, structs of comparable fields, arrays, pointers). Iteration order is deliberately randomised, and maps are not safe for concurrent writes.',
        points: [
          'Create with a literal `map[string]int{"a": 1}` or `make(map[string]int, hint)`. A nil map reads fine but panics on write.',
          '`v, ok := m[k]` tells a missing key from a zero value. `delete(m, k)` is a no-op for missing keys.',
          'Iteration order is random on purpose. Sort the keys (`slices.Sorted(maps.Keys(m))`) when order matters.',
          'Sets: `map[string]struct{}`; `m[k] = struct{}{}` and `_, ok := m[k]`.',
          'Values are not addressable: `m[k].Field = 1` doesn’t compile for struct values — store pointers or reassign the whole value.',
          'Concurrent writes crash the program (“concurrent map writes”). Use a mutex or sync.Map.',
        ],
        examples: [
          {
            title: 'Counting, comma-ok, sets and sorted keys',
            note: 'maps.Keys returns an iterator; slices.Sorted collects and sorts it.',
            code: r`package main

import (
    "fmt"
    "maps"
    "slices"
    "strings"
)

type Stats struct{ Hits, Misses int }

func main() {
    words := strings.Fields("go is fun and go is fast")
    count := make(map[string]int)
    for _, w := range words {
        count[w]++
    }
    for _, k := range slices.Sorted(maps.Keys(count)) {
        fmt.Print(k, "=", count[k], " ")
    }
    fmt.Println()

    if n, ok := count["rust"]; !ok {
        fmt.Println("rust not found, n =", n)
    }
    delete(count, "and")
    fmt.Println(len(count))

    seen := map[string]struct{}{}
    for _, w := range words {
        seen[w] = struct{}{}
    }
    _, hasGo := seen["go"]
    fmt.Println(len(seen), hasGo)

    stats := map[string]Stats{"api": {}}
    s := stats["api"]
    s.Hits++
    stats["api"] = s
    fmt.Printf("%+v\n", stats["api"])
}`,
            output: r`and=1 fast=1 fun=1 go=2 is=2 
rust not found, n = 0
4
5 true
{Hits:1 Misses:0}`,
            experiments: [
              { label: 'Modify a struct field inside a map', find: '    s := stats["api"]\n    s.Hits++\n    stats["api"] = s', replace: '    stats["api"].Hits++', explain: '“cannot assign to struct field stats["api"].Hits in map”. Map values aren’t addressable because the map may move them when it grows.' },
              { label: 'Use a slice as a key', find: 'seen := map[string]struct{}{}', replace: 'seen := map[[]string]struct{}{}', explain: 'Keys must be comparable, and slices aren’t: “invalid map key type []string”. Use a string or an array instead.' },
            ],
          },
        ],
        remember: [
          'v, ok := m[k] distinguishes missing from zero.',
          'Iteration order is random: sort keys for stable output.',
          'Nil maps panic on write; make them first.',
          'Maps need a lock for concurrent writes.',
        ],
        mistake: {
          bad: r`package main

import "fmt"

type Point struct{ X, Y int }

func main() {
    grid := map[string]Point{"a": {1, 2}}
    grid["a"].X = 10
    fmt.Println(grid)
}`,
          why: 'Struct values inside a map can’t be modified in place. Copy out, change, store back — or use map[string]*Point.',
          fix: r`package main

import "fmt"

type Point struct{ X, Y int }

func main() {
    grid := map[string]Point{"a": {1, 2}}
    p := grid["a"]
    p.X = 10
    grid["a"] = p
    fmt.Println(grid)
}`,
        },
        quiz: { q: 'Why does Go randomise map iteration order?', options: ['For speed', 'So programs don’t accidentally depend on an order that isn’t guaranteed', 'For security of keys', 'It doesn’t'], answer: 1, why: 'Randomisation exposes order dependence early. fmt.Println(m) sorts keys for printing, but range does not.' },
      },
      {
        id: 'strings',
        title: 'Strings, bytes and runes',
        tag: 'immutable UTF-8 bytes, len vs RuneCountInString, range decodes runes, strings.Builder',
        official: 'https://go.dev/blog/strings',
        intro: 'A Go string is an immutable sequence of bytes, by convention UTF-8. Indexing gives bytes; ranging gives runes (Unicode code points). Once you know that, “why is len("héllo") 6?” stops being surprising.',
        points: [
          '`len(s)` is the number of bytes. `utf8.RuneCountInString(s)` counts code points.',
          '`s[i]` is a byte; `for i, r := range s` decodes UTF-8 and gives the byte offset and the rune.',
          'Strings are immutable: convert to `[]byte` or `[]rune` to edit, then back. Each conversion copies.',
          'Build strings with `strings.Builder` (or `bytes.Buffer`) instead of `+=` in loops.',
          '`strings` has Split, Fields, Contains, HasPrefix, TrimSpace, ReplaceAll, Cut, EqualFold…; `strconv` converts to and from numbers.',
          'Raw strings use backticks and keep backslashes and newlines as written — great for regexps and templates.',
        ],
        examples: [
          {
            title: 'Bytes vs runes',
            note: '“é” is two bytes in UTF-8, and the emoji is four.',
            code: r`package main

import (
    "fmt"
    "strings"
    "unicode/utf8"
)

func reverse(s string) string {
    r := []rune(s)
    for i, j := 0, len(r)-1; i < j; i, j = i+1, j-1 {
        r[i], r[j] = r[j], r[i]
    }
    return string(r)
}

func main() {
    s := "héllo, 🌍"
    fmt.Println(len(s), utf8.RuneCountInString(s))
    fmt.Println(s[1], string(s[0]))
    for i, r := range "hé🌍" {
        fmt.Printf("%d:%c(%U) ", i, r, r)
    }
    fmt.Println()
    fmt.Println(reverse(s))

    var sb strings.Builder
    for i := range 3 {
        fmt.Fprintf(&sb, "[%d]", i)
    }
    fmt.Println(sb.String())

    key, val, ok := strings.Cut("lang=go", "=")
    fmt.Println(key, val, ok, strings.EqualFold("Go", "GO"))
    fmt.Println(‵C:\no\escapes‵)
}`,
            output: r`12 8
195 h
0:h(U+0068) 1:é(U+00E9) 3:🌍(U+1F30D) 
🌍 ,olléh
[0][1][2]
lang go true true
C:\no\escapes`,
            experiments: [
              { label: 'Assign to a byte of a string', find: '    fmt.Println(s[1], string(s[0]))', replace: '    s[0] = \'H\'\n    fmt.Println(s[1], string(s[0]))', explain: 'Strings are immutable: “cannot assign to s[0] (neither addressable nor a map index expression)”. Convert to []byte, edit, convert back.' },
              { label: 'Add a string and a rune', find: '    fmt.Println(reverse(s))', replace: '    fmt.Println(reverse(s) + \'!\')', explain: 'A rune is an int32, not a string. Write "!" or string(\'!\').' },
            ],
          },
        ],
        remember: [
          'len(s) counts bytes; range decodes runes.',
          'Strings are immutable; []byte / []rune conversions copy.',
          'strings.Builder for building strings in loops.',
          'Backticks for raw strings.',
        ],
        mistake: {
          bad: r`package main

import "fmt"

func main() {
    n := 42
    s := "answer: " + n
    fmt.Println(s)
}`,
          why: 'Go won’t convert an int to a string implicitly. Use strconv.Itoa(n) or fmt.Sprintf.',
          fix: r`package main

import (
    "fmt"
    "strconv"
)

func main() {
    n := 42
    s := "answer: " + strconv.Itoa(n)
    fmt.Println(s)
}`,
        },
        quiz: { q: 'What is len("héllo")?', options: ['5', '6', '10', 'It depends on the OS'], answer: 1, why: 'é is two bytes in UTF-8, and len counts bytes.' },
      },
      {
        id: 'structs',
        title: 'Structs',
        tag: 'struct literals, field tags, comparison, anonymous structs, empty struct',
        official: 'https://go.dev/tour/moretypes/2',
        intro: 'Structs group fields into a type. They are values: assigning or passing one copies it. Structs whose fields are all comparable can be compared with == and used as map keys.',
        points: [
          'Literals: `Point{X: 1, Y: 2}` (named, preferred) or `Point{1, 2}` (positional, every field). Missing named fields get zero values.',
          'Assignment copies the whole struct. Use a pointer (`*Point`) to share or to avoid copying large structs.',
          'Comparable structs support `==` and can be map keys.',
          'Field tags are metadata read by reflection: `json:"name,omitempty"` tells encoding/json what to do.',
          'Anonymous structs are handy for one-off data: test tables, JSON payloads.',
          '`struct{}` has zero size: useful for sets and signal channels.',
        ],
        examples: [
          {
            title: 'Values, copies, comparison and tags',
            note: 'encoding/json reads the struct tags: field names in the JSON come from the tags, and omitempty drops the zero-valued Email.',
            code: r`package main

import (
    "encoding/json"
    "fmt"
)

type Point struct{ X, Y int }

type User struct {
    Name  string ‵json:"name"‵
    Email string ‵json:"email,omitempty"‵
    Age   int    ‵json:"age"‵
}

func main() {
    a := Point{X: 1, Y: 2}
    b := a // copy
    b.X = 100
    fmt.Println(a, b, a == Point{1, 2})

    visits := map[Point]int{{0, 0}: 3}
    visits[Point{0, 0}]++
    fmt.Println(visits)

    data, _ := json.Marshal(User{Name: "Ada", Age: 36})
    fmt.Println(string(data))

    tests := []struct {
        in   string
        want int
    }{{"a", 1}, {"abc", 3}}
    for _, tc := range tests {
        fmt.Println(tc.in, len(tc.in) == tc.want)
    }
}`,
            output: r`{1 2} {100 2} true
map[{0 0}:4]
{"name":"Ada","age":36}
a true
abc true`,
            experiments: [
              { label: 'Compare structs containing a slice', find: 'type Point struct{ X, Y int }', replace: 'type Point struct {\n    X, Y int\n    Tags []string\n}', explain: 'A slice field makes Point non-comparable, so a == b and map[Point]int both stop compiling.' },
              { label: 'Mistype a field name in a literal', find: 'User{Name: "Ada", Age: 36}', replace: 'User{Name: "Ada", age: 36}', explain: '“unknown field age in struct literal” — field names are case-sensitive.' },
            ],
          },
        ],
        remember: [
          'Structs are values: assignment copies.',
          'Prefer named-field literals.',
          'Comparable structs work with == and as map keys.',
          'Tags drive encoding/json, database mappers and validators.',
        ],
        mistake: {
          bad: r`package main

import "fmt"

type Config struct {
    Host string
    Port int
}

func main() {
    c := Config{"localhost"}
    fmt.Println(c)
}`,
          why: 'Positional literals must give every field: “too few values in struct literal”. Use named fields to rely on zero values.',
          fix: r`package main

import "fmt"

type Config struct {
    Host string
    Port int
}

func main() {
    c := Config{Host: "localhost"}
    fmt.Println(c)
}`,
        },
        quiz: { q: 'What does `b := a` do when a is a struct?', options: ['b points to a', 'Copies all fields into b', 'Moves a into b', 'Shares only slices'], answer: 1, why: 'Structs are values. (Fields that are slices or maps still refer to the same underlying data.)' },
      },
      {
        id: 'pointers',
        title: 'Pointers',
        tag: '&, *, new, nil, auto-dereference, when to use pointers',
        official: 'https://go.dev/tour/moretypes/1',
        intro: 'A pointer holds the address of a value. Go pointers are safe: no arithmetic, garbage collected, and automatically dereferenced for field access. Use them to share a value, to let a function modify its argument, or to avoid copying big structs.',
        points: [
          '`&x` takes an address; `*p` reads or writes through it; `new(T)` allocates a zeroed T and returns *T.',
          'Struct pointers dereference automatically: `p.X` means `(*p).X`.',
          'A nil pointer dereference panics: “invalid memory address or nil pointer dereference”.',
          'Use pointers to mutate arguments, for large structs, and for optional values; prefer values for small, immutable data.',
          'Go 1.26 lets `new` take an expression: `new(42)` returns a *int pointing at 42 — handy for optional fields.',
          'Slices, maps, channels and functions already behave like references; you rarely need pointers to them.',
        ],
        examples: [
          {
            title: 'Mutating through pointers',
            note: 'resetValue gets a copy; resetPtr gets the address and changes the caller’s variable.',
            code: r`package main

import "fmt"

type Player struct {
    Name  string
    Score int
}

func resetValue(p Player) { p.Score = 0 }
func resetPtr(p *Player)  { p.Score = 0 }

func optional(n int) *int { return &n }

func main() {
    p := Player{"ada", 10}
    resetValue(p)
    fmt.Println(p.Score)
    resetPtr(&p)
    fmt.Println(p.Score)

    q := &Player{Name: "bob"}
    q.Score += 5 // same as (*q).Score
    fmt.Println(*q)

    n := new(int)
    *n = 7
    var limit *int
    fmt.Println(*n, limit == nil, *optional(3))
}`,
            output: r`10
0
{bob 5}
7 true 3`,
            experiments: [
              { label: 'Dereference a nil pointer', find: '    fmt.Println(*n, limit == nil, *optional(3))', replace: '    fmt.Println(*n, *limit)', explain: 'limit is nil; reading *limit panics with “invalid memory address or nil pointer dereference”.' },
              { label: 'Pass a value where a pointer is needed', find: '    resetPtr(&p)', replace: '    resetPtr(p)', explain: '“cannot use p (variable of struct type Player) as *Player value in argument to resetPtr”. Take the address with &p.' },
            ],
          },
        ],
        remember: [
          '&x address, *p value, new(T) zeroed pointer.',
          'p.Field auto-dereferences.',
          'Nil dereference panics.',
          'Pointers to share/mutate; values for small immutable data.',
        ],
        mistake: {
          bad: r`package main

import "fmt"

func double(n *int) { *n *= 2 }

func main() {
    x := 21
    double(x)
    fmt.Println(x)
}`,
          why: 'double wants a *int, but x is an int. Pass its address: double(&x).',
          fix: r`package main

import "fmt"

func double(n *int) { *n *= 2 }

func main() {
    x := 21
    double(&x)
    fmt.Println(x)
}`,
        },
        quiz: { q: 'p is *Point. What does p.X mean?', options: ['A build error', '(*p).X', 'The address of X', 'A copy of p'], answer: 1, why: 'Go automatically dereferences struct pointers for field access and method calls.' },
      },
      {
        id: 'methods',
        title: 'Methods: value and pointer receivers',
        tag: 'func (t T) vs func (t *T), method sets, defined types, method values',
        official: 'https://go.dev/tour/methods/1',
        intro: 'Methods are functions with a receiver. A value receiver gets a copy; a pointer receiver can modify the original. Which one you choose also decides which types satisfy an interface — the method set rule.',
        points: [
          'Value receiver `func (c Circle) Area()` — works on a copy. Pointer receiver `func (c *Counter) Inc()` — can mutate.',
          'Use pointer receivers when the method mutates, when the struct is large, or when it contains a mutex. Be consistent within a type.',
          'Go takes the address automatically for addressable values: `c.Inc()` works on a variable c of type Counter.',
          'Method sets: *T has methods of both T and *T; T has only value-receiver methods. So only *Counter implements an interface needing Inc.',
          'You can define methods on any named type in your package, e.g. `type Celsius float64`.',
          'Method values: `f := c.Inc` binds the receiver; method expressions: `(*Counter).Inc` takes it as the first argument.',
        ],
        examples: [
          {
            title: 'Receivers and the method-set rule',
            note: 'Counter’s Inc has a pointer receiver, so *Counter — not Counter — implements Incrementer.',
            code: r`package main

import "fmt"

type Celsius float64

func (c Celsius) Fahrenheit() float64 { return float64(c)*9/5 + 32 }

type Counter struct{ n int }

func (c *Counter) Inc()     { c.n++ }
func (c Counter) Value() int { return c.n }

type Incrementer interface{ Inc() }

func bump(i Incrementer, times int) {
    for range times {
        i.Inc()
    }
}

func main() {
    fmt.Println(Celsius(100).Fahrenheit())

    var c Counter
    c.Inc() // Go writes (&c).Inc()
    bump(&c, 3)
    fmt.Println(c.Value())

    inc := c.Inc // method value bound to &c
    inc()
    fmt.Println(c.Value())
}`,
            output: r`212
4
5`,
            experiments: [
              { label: 'Pass a Counter value as Incrementer', find: '    bump(&c, 3)', replace: '    bump(c, 3)', explain: '“Counter does not implement Incrementer (method Inc has pointer receiver)”. Only *Counter has Inc in its method set.' },
              { label: 'Define a method on a built-in type', find: 'func (c Celsius) Fahrenheit() float64 { return float64(c)*9/5 + 32 }', replace: 'func (c Celsius) Fahrenheit() float64 { return float64(c)*9/5 + 32 }\n\nfunc (f float64) Half() float64 { return f / 2 }', explain: 'Methods can only be declared on types defined in your package: “cannot define new methods on non-local type float64”.' },
            ],
          },
        ],
        remember: [
          'Pointer receivers to mutate or avoid copies; be consistent.',
          'c.Inc() auto-takes &c for addressable values.',
          'Method set of T excludes pointer-receiver methods.',
          'Methods only on types you define.',
        ],
        mistake: {
          bad: r`package main

import "fmt"

type Stack struct{ items []int }

func (s Stack) Push(v int) { s.items = append(s.items, v) }

func main() {
    var s Stack
    s.Push(1)
    s.Push(2)
    fmt.Println(len(s.items), s.items[0])
}`,
          why: 'Push has a value receiver, so it appends to a copy and the caller’s stack stays empty; s.items[0] then panics. Use a pointer receiver.',
          fix: r`package main

import "fmt"

type Stack struct{ items []int }

func (s *Stack) Push(v int) { s.items = append(s.items, v) }

func main() {
    var s Stack
    s.Push(1)
    s.Push(2)
    fmt.Println(len(s.items), s.items[0])
}`,
        },
        quiz: { q: 'Inc has a pointer receiver. Which type implements `interface{ Inc() }`?', options: ['Counter', '*Counter', 'Both', 'Neither'], answer: 1, why: 'The method set of a value type doesn’t include pointer-receiver methods.' },
      },
      {
        id: 'embedding',
        title: 'Embedding and composition',
        tag: 'promoted fields and methods, shadowing, embedding interfaces, not inheritance',
        official: 'https://go.dev/doc/effective_go#embedding',
        intro: 'Go has no inheritance. Instead you embed one type in another, and the inner type’s fields and methods are promoted to the outer type. It is composition with less typing — and the outer type can override (shadow) a promoted method.',
        points: [
          'Embed by naming a type without a field name: `type Admin struct { User; Level int }`.',
          'Promoted: `admin.Name` and `admin.Greet()` reach into the embedded User. You can still write `admin.User.Greet()`.',
          'Shadowing: if Admin defines Greet too, admin.Greet() calls Admin’s; there is no virtual dispatch back from User’s methods.',
          'Embedding a type also promotes its methods into the outer method set, so Admin may satisfy interfaces through User.',
          'Interfaces can embed interfaces: `type ReadWriter interface { Reader; Writer }`.',
          'Embedding sync.Mutex exposes Lock/Unlock as part of your API; usually prefer a named field `mu sync.Mutex`.',
        ],
        examples: [
          {
            title: 'Promotion and shadowing',
            note: 'Describe is defined on User and calls u.Greet(). Even when called on an Admin, it uses User’s Greet: there is no override from inside.',
            code: r`package main

import "fmt"

type User struct{ Name string }

func (u User) Greet() string    { return "hi, I'm " + u.Name }
func (u User) Describe() string { return "user says: " + u.Greet() }

type Admin struct {
    User
    Level int
}

func (a Admin) Greet() string { return "hello, admin " + a.Name }

type Greeter interface{ Greet() string }

func main() {
    a := Admin{User: User{Name: "ada"}, Level: 9}
    fmt.Println(a.Name, a.Level)
    fmt.Println(a.Greet())
    fmt.Println(a.User.Greet())
    fmt.Println(a.Describe())

    var g Greeter = a
    fmt.Println(g.Greet())
}`,
            output: r`ada 9
hello, admin ada
hi, I'm ada
user says: hi, I'm ada
hello, admin ada`,
            experiments: [
              { label: 'Embed two types with the same field', find: 'type Admin struct {\n    User\n    Level int\n}', replace: 'type Team struct{ Name string }\n\ntype Admin struct {\n    User\n    Team\n    Level int\n}', explain: 'Now a.Name is ambiguous between User.Name and Team.Name: “ambiguous selector a.Name”. Qualify it: a.User.Name.' },
              { label: 'Treat Admin as a User', find: '    var g Greeter = a', replace: '    var u User = a\n    var g Greeter = u', explain: 'Embedding isn’t subtyping: an Admin is not a User. Use a.User, or program against an interface.' },
            ],
          },
        ],
        remember: [
          'Embedding promotes fields and methods.',
          'Outer methods shadow inner ones; no virtual dispatch.',
          'Embedded methods count toward interface satisfaction.',
          'Prefer a named mutex field over embedding sync.Mutex.',
        ],
        mistake: {
          bad: r`package main

import "fmt"

type Base struct{ ID int }
type Meta struct{ ID string }

type Item struct {
    Base
    Meta
    Name string
}

func main() {
    var it Item
    fmt.Println(it.ID)
}`,
          why: 'Both embedded types have an ID field at the same depth, so it.ID is ambiguous: “ambiguous selector it.ID”. Say which one you mean.',
          fix: r`package main

import "fmt"

type Base struct{ ID int }
type Meta struct{ ID string }

type Item struct {
    Base
    Meta
    Name string
}

func main() {
    it := Item{Base: Base{ID: 7}, Meta: Meta{ID: "pen-7"}}
    fmt.Println(it.Base.ID, it.Meta.ID)
}`,
        },
        quiz: { q: 'User.Describe calls u.Greet(). Admin embeds User and defines its own Greet. What does admin.Describe() use?', options: ['Admin.Greet', 'User.Greet', 'Both', 'It doesn’t compile'], answer: 1, why: 'Promoted methods run with the embedded value as receiver. Embedding is delegation, not inheritance.' },
      },
    ],
  },
];
