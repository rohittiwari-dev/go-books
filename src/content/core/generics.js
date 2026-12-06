// Generics and iterators.
const r = String.raw;

export const partsGenerics = [
  {
    part: 'Generics & iterators',
    lessons: [
      {
        id: 'generics',
        title: 'Generic functions',
        tag: 'type parameters, any, comparable, type inference, when not to use generics',
        official: 'https://go.dev/doc/tutorial/generics',
        intro: 'Since Go 1.18, functions can take type parameters in square brackets. Write Map, Filter or Max once and use it with any type that fits the constraint. The compiler usually infers the type arguments for you.',
        points: [
          '`func Map[T, U any](s []T, f func(T) U) []U` — T and U are type parameters; `any` is the loosest constraint.',
          '`comparable` allows == and !=; needed for map keys and equality checks.',
          'Type arguments are usually inferred: `Map(nums, strconv.Itoa)`. Give them explicitly when inference can’t: `Zero[int]()`.',
          'The standard `slices`, `maps` and `cmp` packages are generic — check them before writing your own.',
          'Use generics for containers and algorithms that are identical across types. If the behaviour differs per type, use an interface.',
          'Go 1.27 lets methods declare their own type parameters (`func (s Stack[T]) Map[U any](…)`), but a generic method never satisfies an interface method.',
        ],
        examples: [
          {
            title: 'Map, Filter, Reduce and a generic Max',
            note: 'cmp.Ordered covers every type that supports < : integers, floats and strings.',
            code: r`package main

import (
    "cmp"
    "fmt"
    "strconv"
)

func Map[T, U any](s []T, f func(T) U) []U {
    out := make([]U, 0, len(s))
    for _, v := range s {
        out = append(out, f(v))
    }
    return out
}

func Filter[T any](s []T, keep func(T) bool) []T {
    var out []T
    for _, v := range s {
        if keep(v) {
            out = append(out, v)
        }
    }
    return out
}

func Reduce[T, A any](s []T, init A, f func(A, T) A) A {
    acc := init
    for _, v := range s {
        acc = f(acc, v)
    }
    return acc
}

func Max[T cmp.Ordered](a, b T) T {
    if a > b {
        return a
    }
    return b
}

func Index[T comparable](s []T, want T) int {
    for i, v := range s {
        if v == want {
            return i
        }
    }
    return -1
}

func main() {
    nums := []int{1, 2, 3, 4, 5, 6}
    evens := Filter(nums, func(n int) bool { return n%2 == 0 })
    fmt.Println(evens, Map(evens, strconv.Itoa))
    fmt.Println(Reduce(nums, 0, func(a, n int) int { return a + n }))
    fmt.Println(Max(3, 7), Max("go", "rust"), Max(2.5, 1.5))
    fmt.Println(Index([]string{"a", "b"}, "b"))
}`,
            output: r`[2 4 6] [2 4 6]
21
7 rust 2.5
1`,
            experiments: [
              { label: 'Loosen Max’s constraint to any', find: 'func Max[T cmp.Ordered](a, b T) T {', replace: 'func Max[T any](a, b T) T {', explain: '“invalid operation: a > b (type parameter T cannot use operator >)” (plus “cmp imported and not used”). The constraint is what allows the operator.' },
              { label: 'Mix types in one call', find: 'Max(3, 7)', replace: 'Max(3, "7")', explain: 'Both arguments share T, so 3 and "7" can’t both fit: “mismatched types untyped int and untyped string”.' },
            ],
          },
        ],
        remember: [
          'func F[T constraint](...)',
          'any, comparable, cmp.Ordered are the common constraints.',
          'Type arguments are usually inferred.',
          'Check slices/maps/cmp before writing helpers.',
        ],
        mistake: {
          bad: r`package main

import "fmt"

func Contains[T any](s []T, v T) bool {
    for _, x := range s {
        if x == v {
            return true
        }
    }
    return false
}

func main() {
    fmt.Println(Contains([]int{1, 2}, 2))
}`,
          why: '== needs the comparable constraint; any doesn’t promise equality.',
          fix: r`package main

import "fmt"

func Contains[T comparable](s []T, v T) bool {
    for _, x := range s {
        if x == v {
            return true
        }
    }
    return false
}

func main() {
    fmt.Println(Contains([]int{1, 2}, 2))
}`,
        },
        quiz: { q: 'Which constraint lets you use < on a type parameter?', options: ['any', 'comparable', 'cmp.Ordered', 'fmt.Stringer'], answer: 2, why: 'comparable only allows == and !=. cmp.Ordered lists the ordered types.' },
      },
      {
        id: 'constraints',
        title: 'Constraints and type sets',
        tag: 'interface constraints, ~underlying types, unions, methods in constraints',
        official: 'https://go.dev/ref/spec#Type_constraints',
        intro: 'A constraint is an interface that describes a set of types. It can list types with | (a union), include all types with a given underlying type with ~, and require methods. Together that lets you write a Sum that works for your own `type Cents int64`.',
        points: [
          '`type Number interface { ~int | ~int64 | ~float64 }` — a union of types.',
          '`~int` means “int and any type whose underlying type is int”, like `type Cents int`.',
          'Constraints can require methods: `interface { ~int; String() string }`.',
          'Union constraints can only be used as constraints, not as ordinary variable types.',
          'Operators allowed inside a generic function are those supported by every type in the set.',
          '`golang.org/x/exp/constraints` was the old home; today use `cmp.Ordered` or write your own small constraint.',
        ],
        examples: [
          {
            title: 'Sum that works for named types',
            note: 'Without ~, Cents (underlying int64) would not satisfy Number.',
            code: r`package main

import "fmt"

type Number interface {
    ~int | ~int64 | ~float64
}

func Sum[T Number](xs ...T) T {
    var total T
    for _, x := range xs {
        total += x
    }
    return total
}

type Cents int64

func (c Cents) String() string { return fmt.Sprintf("$%d.%02d", c/100, c%100) }

type Labeled interface {
    ~int64
    String() string
}

func Report[T Labeled](xs ...T) string {
    var total T
    for _, x := range xs {
        total += x
    }
    return "total " + total.String()
}

func main() {
    fmt.Println(Sum(1, 2, 3))
    fmt.Println(Sum(1.5, 2.25))
    fmt.Println(Sum[Cents](199, 250))
    fmt.Println(Report(Cents(199), Cents(1)))
}`,
            output: r`6
3.75
$4.49
total $2.00`,
            experiments: [
              { label: 'Drop the ~', find: '    ~int | ~int64 | ~float64', replace: '    int | int64 | float64', explain: '“Cents does not satisfy Number (possibly missing ~ for int64 in Number)”. Without ~ only the exact types are allowed.' },
              { label: 'Use the constraint as a variable type', find: '    fmt.Println(Sum(1, 2, 3))', replace: '    var n Number = 3\n    fmt.Println(Sum(1, 2, 3), n)', explain: '“cannot use type Number outside a type constraint: interface contains type constraints”.' },
            ],
          },
        ],
        remember: [
          'A constraint is an interface describing a type set.',
          '~T includes named types with underlying T.',
          'Unions only work as constraints.',
          'Allowed operators = those every type in the set supports.',
        ],
        mistake: {
          bad: r`package main

import "fmt"

type Celsius float64

func Avg[T int | float64](xs []T) T {
    var s T
    for _, x := range xs {
        s += x
    }
    return s / T(len(xs))
}

func main() {
    fmt.Println(Avg([]Celsius{20, 22}))
}`,
          why: 'Celsius is a new named type, not float64. Allow it with ~float64.',
          fix: r`package main

import "fmt"

type Celsius float64

func Avg[T ~int | ~float64](xs []T) T {
    var s T
    for _, x := range xs {
        s += x
    }
    return s / T(len(xs))
}

func main() {
    fmt.Println(Avg([]Celsius{20, 22}))
}`,
        },
        quiz: { q: 'What does ~string match?', options: ['Only string', 'string and any type whose underlying type is string', 'Pointers to strings', 'Anything printable'], answer: 1, why: 'The tilde means “underlying type”.' },
      },
      {
        id: 'generic-types',
        title: 'Generic types',
        tag: 'Stack[T], generic structs, methods on generic types, zero values, type aliases',
        official: 'https://go.dev/blog/intro-generics',
        intro: 'Types can take type parameters too. A Stack[T] or a Cache[K, V] is written once and stays fully type-safe. Methods use the type’s parameters but can’t add new ones.',
        points: [
          '`type Stack[T any] struct { items []T }` and methods `func (s *Stack[T]) Push(v T)`.',
          'Instantiate with `Stack[int]{}` or `var s Stack[string]`.',
          'The zero value of T: `var zero T` — return it with a false ok, like map lookups do.',
          'Methods can use the type’s parameters, and since Go 1.27 can also declare their own: `func (s *Stack[T]) Map[U any](f func(T) U) []U`.',
          'Generic type aliases are allowed since Go 1.24: `type Set[T comparable] = map[T]struct{}`.',
          'Generic code is compiled with GC shape stenciling: one copy per memory shape, with a dictionary for type info.',
        ],
        examples: [
          {
            title: 'A Stack and an ordered Set',
            note: 'Pop returns (T, bool) so an empty stack is not confused with a stored zero value.',
            code: r`package main

import (
    "cmp"
    "fmt"
    "slices"
)

type Stack[T any] struct{ items []T }

func (s *Stack[T]) Push(v T) { s.items = append(s.items, v) }

func (s *Stack[T]) Pop() (T, bool) {
    var zero T
    if len(s.items) == 0 {
        return zero, false
    }
    v := s.items[len(s.items)-1]
    s.items = s.items[:len(s.items)-1]
    return v, true
}

type Set[T cmp.Ordered] struct{ m map[T]struct{} }

func NewSet[T cmp.Ordered](vs ...T) *Set[T] {
    s := &Set[T]{m: map[T]struct{}{}}
    for _, v := range vs {
        s.m[v] = struct{}{}
    }
    return s
}

func (s *Set[T]) Sorted() []T {
    out := make([]T, 0, len(s.m))
    for v := range s.m {
        out = append(out, v)
    }
    slices.Sort(out)
    return out
}

type Pair[K comparable, V any] struct {
    Key K
    Val V
}

func main() {
    var s Stack[string]
    s.Push("a")
    s.Push("b")
    v, ok := s.Pop()
    fmt.Println(v, ok)
    s.Pop()
    v, ok = s.Pop()
    fmt.Printf("%q %v\n", v, ok)

    fmt.Println(NewSet(3, 1, 3, 2).Sorted())
    fmt.Printf("%+v\n", Pair[string, int]{"go", 2009})
}`,
            output: r`b true
"" false
[1 2 3]
{Key:go Val:2009}`,
            experiments: [
              { label: 'Make Pop return a non-T value', find: '        return zero, false', replace: '        return nil, false', explain: 'nil isn’t a valid value for every T (think int): “cannot use nil as T value in return statement”. That is why you return var zero T.' },
              { label: 'Use Stack without a type argument', find: '    var s Stack[string]', replace: '    var s Stack', explain: '“cannot use generic type Stack[T any] without instantiation”.' },
            ],
          },
        ],
        remember: [
          'type Name[T constraint] struct{...}',
          'Generic methods (Go 1.27+) don’t satisfy interfaces.',
          'var zero T for “nothing”.',
          'Return (T, bool) for maybe-values.',
        ],
        mistake: {
          bad: r`package main

import "fmt"

type Box[T any] struct{ v T }

func (b Box[T]) Get() T { return b.v }

func main() {
    b := Box{v: 3}
    fmt.Println(b.Get())
}`,
          why: 'Type arguments aren’t inferred from composite literals of generic types: write Box[int]{v: 3}.',
          fix: r`package main

import "fmt"

type Box[T any] struct{ v T }

func (b Box[T]) Get() T { return b.v }

func main() {
    b := Box[int]{v: 3}
    fmt.Println(b.Get())
}`,
        },
        quiz: { q: 'Since Go 1.27 a method can declare its own type parameters. What can such a generic method NOT do?', options: ['Use the receiver’s type parameters', 'Be called with inferred type arguments', 'Satisfy an interface method', 'Return a slice'], answer: 2, why: 'Interface methods have no type parameters, so a generic method never matches one.' },
      },
      {
        id: 'iterators',
        title: 'Iterators: range over functions',
        tag: 'iter.Seq, iter.Seq2, yield, early break, slices.Collect, maps.Keys, iter.Pull',
        official: 'https://go.dev/blog/range-functions',
        intro: 'Since Go 1.23 you can range over a function. An iterator is a func that takes a `yield` callback and calls it for each value, stopping if yield returns false. The standard library now returns iterators from maps.Keys, slices.Values, strings.SplitSeq and more.',
        points: [
          '`iter.Seq[V]` is `func(yield func(V) bool)`; `iter.Seq2[K, V]` yields pairs.',
          '`for v := range seq` calls seq with a yield that runs your loop body. break makes yield return false.',
          'An iterator must stop calling yield after it returns false — otherwise the runtime panics.',
          'Iterators are lazy: compose Filter/Map/Take without building intermediate slices.',
          'Helpers: `slices.Collect`, `slices.Sorted`, `slices.Values`, `slices.All`, `maps.Keys`, `maps.All`, `strings.SplitSeq`, `strings.Lines`.',
          '`iter.Pull(seq)` turns a push iterator into next()/stop() functions for zipping two sequences.',
        ],
        examples: [
          {
            title: 'Lazy, infinite and composable',
            note: 'Fib never ends, but Take stops it after 10 values; nothing is computed beyond that.',
            code: r`package main

import (
    "fmt"
    "iter"
    "maps"
    "slices"
    "strings"
)

func Fib() iter.Seq[int] {
    return func(yield func(int) bool) {
        a, b := 0, 1
        for {
            if !yield(a) {
                return
            }
            a, b = b, a+b
        }
    }
}

func Filter[V any](seq iter.Seq[V], keep func(V) bool) iter.Seq[V] {
    return func(yield func(V) bool) {
        for v := range seq {
            if keep(v) && !yield(v) {
                return
            }
        }
    }
}

func Take[V any](seq iter.Seq[V], n int) iter.Seq[V] {
    return func(yield func(V) bool) {
        if n <= 0 {
            return
        }
        i := 0
        for v := range seq {
            if !yield(v) {
                return
            }
            i++
            if i == n {
                return
            }
        }
    }
}

func main() {
    for v := range Take(Fib(), 10) {
        fmt.Print(v, " ")
    }
    fmt.Println()

    even := Filter(Fib(), func(n int) bool { return n%2 == 0 })
    fmt.Println(slices.Collect(Take(even, 5)))

    ages := map[string]int{"go": 17, "rust": 11, "c": 54}
    fmt.Println(slices.Sorted(maps.Keys(ages)))

    for i, part := range slices.All(slices.Collect(strings.SplitSeq("a,b,c", ","))) {
        fmt.Print(i, "=", part, " ")
    }
    fmt.Println()

    next, stop := iter.Pull(Fib())
    defer stop()
    for range 3 {
        v, ok := next()
        fmt.Print(v, ok, " ")
    }
    fmt.Println()
}`,
            output: r`0 1 1 2 3 5 8 13 21 34 
[0 2 8 34 144]
[c go rust]
0=a 1=b 2=c 
0 true 1 true 1 true `,
            experiments: [
              { label: 'Ignore yield’s result', find: '            if !yield(a) {\n                return\n            }', replace: '            yield(a)', explain: 'After the loop breaks, Fib keeps calling yield: “panic: runtime error: range function continued iteration after function for loop body returned false”.' },
              { label: 'Iterate with two variables over a Seq', find: '    for v := range Take(Fib(), 10) {', replace: '    for i, v := range Take(Fib(), 10) {', explain: 'An iter.Seq yields one value: “range over Take(Fib(), 10) (value of type iter.Seq[int]) permits only one iteration variable”.' },
            ],
          },
        ],
        remember: [
          'Iterator = func(yield func(V) bool).',
          'Stop when yield returns false.',
          'Lazy pipelines without intermediate slices.',
          'slices.Collect / maps.Keys / iter.Pull.',
        ],
        mistake: {
          bad: r`package main

import (
    "fmt"
    "maps"
)

func main() {
    m := map[string]int{"a": 1}
    keys := maps.Keys(m)
    fmt.Println(len(keys))
}`,
          why: 'maps.Keys returns an iterator (iter.Seq), not a slice. Collect it first with slices.Collect or slices.Sorted.',
          fix: r`package main

import (
    "fmt"
    "maps"
    "slices"
)

func main() {
    m := map[string]int{"a": 1}
    keys := slices.Collect(maps.Keys(m))
    fmt.Println(len(keys))
}`,
        },
        quiz: { q: 'What should an iterator do when yield returns false?', options: ['Keep going', 'Return immediately', 'Panic', 'Restart'], answer: 1, why: 'false means the loop body broke out; continuing to call yield panics.' },
      },
    ],
  },
];
