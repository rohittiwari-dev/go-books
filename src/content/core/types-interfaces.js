// Types & interfaces: implicit interfaces, assertions/switches, standard interfaces, nil interface gotcha.
const r = String.raw;

export const partsTypes = [
  {
    part: 'Types & interfaces',
    lessons: [
      {
        id: 'interfaces',
        title: 'Interfaces: implicit and small',
        tag: 'method sets, implicit satisfaction, any, accept interfaces return structs',
        official: 'https://go.dev/tour/methods/9',
        intro: 'An interface lists methods. Any type that has those methods satisfies it — automatically, with no `implements` keyword. That makes Go interfaces small, defined by the consumer, and easy to fake in tests.',
        points: [
          'Satisfaction is implicit: if a type has the methods, it fits. The type’s author doesn’t need to know the interface exists.',
          'Keep interfaces small (io.Reader has one method). “The bigger the interface, the weaker the abstraction.”',
          'Define interfaces where they are used (consumer side), not next to the implementation.',
          '`any` is an alias for `interface{}`: every type satisfies it, but you lose static types — use sparingly.',
          'An interface value holds (dynamic type, dynamic value). Calling a method dispatches on the dynamic type.',
          'Compile-time check: `var _ Shape = (*Square)(nil)` fails to build if *Square stops satisfying Shape.',
        ],
        deep: [
          {
            h: 'Accept interfaces, return structs',
            text: [
              'Functions should take the narrowest interface they need (an io.Writer rather than an *os.File), so callers can pass files, buffers, network connections or test fakes.',
              'Return concrete types so callers get every method and you can add methods later without breaking anyone.',
            ],
          },
        ],
        examples: [
          {
            title: 'Shapes without inheritance',
            note: 'Neither Rect nor Circle mentions Shape. They satisfy it because they have Area and Name.',
            code: r`package main

import (
    "fmt"
    "math"
)

type Shape interface {
    Area() float64
    Name() string
}

type Rect struct{ W, H float64 }
type Circle struct{ R float64 }

func (r Rect) Area() float64   { return r.W * r.H }
func (r Rect) Name() string    { return "rect" }
func (c Circle) Area() float64 { return math.Pi * c.R * c.R }
func (c Circle) Name() string  { return "circle" }

var _ Shape = Rect{} // compile-time check

func total(shapes []Shape) float64 {
    sum := 0.0
    for _, s := range shapes {
        fmt.Printf("%-6s %.2f\n", s.Name(), s.Area())
        sum += s.Area()
    }
    return sum
}

func main() {
    fmt.Printf("total  %.2f\n", total([]Shape{Rect{3, 4}, Circle{1}}))
}`,
            output: r`rect   12.00
circle 3.14
total  15.14`,
            experiments: [
              { label: 'Remove a method from Circle', find: 'func (c Circle) Name() string  { return "circle" }', replace: '', explain: '“Circle does not implement Shape (missing method Name)”. The check happens where Circle is used as a Shape.' },
              { label: 'Call a method the interface lacks', find: '        sum += s.Area()', replace: '        sum += s.Area()\n        fmt.Println(s.W)', explain: 'Through a Shape you only see Shape’s methods: “s.W undefined (type Shape has no field or method W)”. Use a type assertion to get the concrete type.' },
            ],
          },
        ],
        remember: [
          'Interfaces are satisfied implicitly.',
          'Small, consumer-defined interfaces.',
          'Accept interfaces, return structs.',
          'var _ I = T{} for a compile-time check.',
        ],
        mistake: {
          bad: r`package main

import "fmt"

type Speaker interface{ Speak() string }

type Dog struct{}

func (d *Dog) Speak() string { return "woof" }

func main() {
    var s Speaker = Dog{}
    fmt.Println(s.Speak())
}`,
          why: 'Speak has a pointer receiver, so only *Dog satisfies Speaker. Use &Dog{} (or a value receiver).',
          fix: r`package main

import "fmt"

type Speaker interface{ Speak() string }

type Dog struct{}

func (d *Dog) Speak() string { return "woof" }

func main() {
    var s Speaker = &Dog{}
    fmt.Println(s.Speak())
}`,
        },
        quiz: { q: 'How does a type declare that it implements an interface?', options: ['implements keyword', 'By embedding the interface', 'It doesn’t: having the methods is enough', 'With a struct tag'], answer: 2, why: 'Go interfaces are satisfied implicitly (structural typing).' },
      },
      {
        id: 'type-switch',
        title: 'Type assertions and type switches',
        tag: 'x.(T), comma-ok, switch v := x.(type), checking for optional behaviour',
        official: 'https://go.dev/tour/methods/16',
        intro: 'When you hold an interface value and need the concrete type (or a richer interface), use a type assertion. A type switch handles several types at once. A common idiom is checking whether a value supports an optional method.',
        points: [
          '`v := x.(T)` panics if x doesn’t hold a T. `v, ok := x.(T)` never panics.',
          'T can be an interface: `if s, ok := x.(fmt.Stringer); ok` checks for optional behaviour.',
          '`switch v := x.(type) { case int: … case string: … }` — inside each case, v has that case’s type.',
          'A case listing several types (`case int, int64:`) leaves v with the interface type.',
          '`case nil:` matches a nil interface value.',
          'Prefer methods/interfaces over big type switches; switches are best at boundaries (decoding, formatting).',
        ],
        examples: [
          {
            title: 'Describe anything',
            note: 'Temp implements fmt.Stringer, so the Stringer case catches it before the default.',
            code: r`package main

import "fmt"

type Temp float64

func (t Temp) String() string { return fmt.Sprintf("%.1f°C", float64(t)) }

func describe(x any) string {
    switch v := x.(type) {
    case nil:
        return "nil"
    case int:
        return fmt.Sprintf("int %d (doubled %d)", v, v*2)
    case string:
        return fmt.Sprintf("string %q of len %d", v, len(v))
    case []int:
        return fmt.Sprintf("slice with %d ints", len(v))
    case fmt.Stringer:
        return "stringer " + v.String()
    default:
        return fmt.Sprintf("other %T", v)
    }
}

func main() {
    for _, x := range []any{42, "go", []int{1, 2}, Temp(21.5), 3.14, nil} {
        fmt.Println(describe(x))
    }

    var x any = "hello"
    if n, ok := x.(int); !ok {
        fmt.Println("not an int; n =", n)
    }
    s := x.(string)
    fmt.Println(s)
}`,
            output: r`int 42 (doubled 84)
string "go" of len 2
slice with 2 ints
stringer 21.5°C
other float64
nil
not an int; n = 0
hello`,
            experiments: [
              { label: 'Assert the wrong type without ok', find: '    s := x.(string)', replace: '    s := fmt.Sprint(x.(int))', explain: 'A single-value assertion that fails panics: “interface conversion: interface {} is string, not int”.' },
              { label: 'Use .(type) outside a switch', find: '    s := x.(string)', replace: '    s := x.(type)', explain: '“invalid syntax tree: use of .(type) outside type switch” — .(type) only exists inside a switch.' },
            ],
          },
        ],
        remember: [
          'x.(T) panics on failure; use v, ok := x.(T).',
          'Assert to an interface to test optional behaviour.',
          'switch v := x.(type) gives v the case’s type.',
          'Prefer interfaces over long type switches.',
        ],
        mistake: {
          bad: r`package main

import "fmt"

func main() {
    var x any = 10
    n := x + 5
    fmt.Println(n)
}`,
          why: 'x is an `any`, not an int; you can’t do arithmetic on it. Assert first: x.(int) + 5.',
          fix: r`package main

import "fmt"

func main() {
    var x any = 10
    n := x.(int) + 5
    fmt.Println(n)
}`,
        },
        quiz: { q: 'What happens when `v, ok := x.(int)` fails?', options: ['Panic', 'ok is false and v is 0', 'Build error', 'v is nil'], answer: 1, why: 'The two-value form never panics; v gets the zero value of int.' },
      },
      {
        id: 'std-interfaces',
        title: 'The interfaces everyone implements',
        tag: 'fmt.Stringer, error, io.Reader, io.Writer, sort.Interface, http.Handler',
        official: 'https://pkg.go.dev/io',
        intro: 'A handful of tiny standard interfaces glue the whole ecosystem together. Implement Write and your type works with fmt.Fprintf, io.Copy, gzip, hashing and HTTP. Implement Read and you can be decoded, scanned and streamed.',
        points: [
          '`fmt.Stringer`: `String() string` — controls how %v and Println print your type.',
          '`error`: `Error() string` — any type can be an error.',
          '`io.Reader`: `Read(p []byte) (n int, err error)` — fill p, return io.EOF at the end.',
          '`io.Writer`: `Write(p []byte) (n int, err error)` — files, buffers, sockets, hashes, http.ResponseWriter.',
          '`sort.Interface` (Len, Less, Swap) — today usually replaced by `slices.SortFunc`.',
          'Composition: io.ReadWriter, io.ReadCloser, io.TeeReader, io.MultiWriter, io.LimitReader build pipelines from small pieces.',
        ],
        examples: [
          {
            title: 'A custom Reader and Writer in a pipeline',
            note: 'upper is an io.Writer that upper-cases; countingReader wraps any Reader. io.Copy connects them without knowing what they are.',
            code: r`package main

import (
    "bytes"
    "fmt"
    "io"
    "os"
    "strings"
)

type upper struct{ w io.Writer }

func (u upper) Write(p []byte) (int, error) {
    return u.w.Write(bytes.ToUpper(p))
}

type countingReader struct {
    r io.Reader
    n int
}

func (c *countingReader) Read(p []byte) (int, error) {
    n, err := c.r.Read(p)
    c.n += n
    return n, err
}

type Version struct{ Major, Minor int }

func (v Version) String() string { return fmt.Sprintf("v%d.%d", v.Major, v.Minor) }

func main() {
    src := &countingReader{r: strings.NewReader("gophers write small interfaces\n")}
    if _, err := io.Copy(upper{os.Stdout}, src); err != nil {
        fmt.Println(err)
    }
    fmt.Println("read", src.n, "bytes")

    var buf bytes.Buffer
    w := io.MultiWriter(&buf, upper{&buf})
    fmt.Fprint(w, "go ")
    fmt.Println(buf.String())

    fmt.Println(Version{1, 27})
}`,
            output: r`GOPHERS WRITE SMALL INTERFACES
read 31 bytes
go GO 
v1.27`,
            experiments: [
              { label: 'Give String a pointer receiver', find: 'func (v Version) String() string', replace: 'func (v *Version) String() string', explain: 'Now only *Version is a Stringer. Println gets a Version value, so it prints the raw struct {1 27} instead of v1.27.' },
              { label: 'Return the wrong signature from Write', find: 'func (u upper) Write(p []byte) (int, error) {\n    return u.w.Write(bytes.ToUpper(p))\n}', replace: 'func (u upper) Write(p []byte) error {\n    _, err := u.w.Write(bytes.ToUpper(p))\n    return err\n}', explain: 'Signatures must match exactly. upper no longer satisfies io.Writer: “wrong type for method Write”.' },
            ],
          },
        ],
        remember: [
          'Stringer, error, Reader, Writer: learn their exact signatures.',
          'Implement Write/Read once and the whole stdlib works with your type.',
          'Compose with io.Copy, MultiWriter, TeeReader, LimitReader.',
          'Method signatures must match exactly.',
        ],
        mistake: {
          bad: r`package main

import (
    "fmt"
    "io"
    "strings"
)

func main() {
    var r io.Reader = strings.NewReader("hi")
    data := make([]byte, 8)
    n := r.Read(data)
    fmt.Println(string(data[:n]))
}`,
          why: 'Read returns two values (n, err). You must receive both (or use _).',
          fix: r`package main

import (
    "fmt"
    "io"
    "strings"
)

func main() {
    var r io.Reader = strings.NewReader("hi")
    data := make([]byte, 8)
    n, err := r.Read(data)
    fmt.Println(string(data[:n]), err)
}`,
        },
        quiz: { q: 'Which single method makes a type an io.Writer?', options: ['Write(p []byte) (int, error)', 'Write(s string) error', 'WriteString(s string)', 'Flush() error'], answer: 0, why: 'io.Writer is exactly Write(p []byte) (n int, err error).' },
      },
      {
        id: 'nil-interface',
        title: 'The nil interface trap',
        tag: 'typed nil vs nil interface, returning error interfaces, comparing interfaces',
        official: 'https://go.dev/doc/faq#nil_error',
        intro: 'An interface value is nil only if both its type and value are nil. Put a nil *MyError into an error and the interface is no longer nil — the most famous Go gotcha. The rule: return a literal nil for “no error”.',
        points: [
          'An interface is a pair (type, value). `var e error` is (nil, nil) and equals nil.',
          'Assigning a nil pointer gives (*MyError, nil): the interface is NOT nil.',
          'So never return a typed nil pointer through an `error` result; return `nil` directly.',
          'Methods can be called on a nil pointer receiver if they handle it — sometimes useful (nil-safe trees, loggers).',
          'Comparing interfaces with == compares type and value; it panics if the dynamic type isn’t comparable (e.g. a slice).',
          'Printing with %#v or %T helps see what’s really inside.',
        ],
        examples: [
          {
            title: 'A nil pointer inside an error',
            note: 'validate returns its *ValidationError variable even when there is no problem. The caller sees a non-nil error.',
            code: r`package main

import "fmt"

type ValidationError struct{ Field string }

func (e *ValidationError) Error() string {
    if e == nil {
        return "<nil ValidationError>"
    }
    return "invalid " + e.Field
}

func validateBad(name string) error {
    var err *ValidationError
    if name == "" {
        err = &ValidationError{"name"}
    }
    return err // typed nil when name is fine!
}

func validate(name string) error {
    if name == "" {
        return &ValidationError{"name"}
    }
    return nil
}

func main() {
    err := validateBad("ada")
    fmt.Println(err == nil, err)
    fmt.Printf("%T\n", err)

    err = validate("ada")
    fmt.Println(err == nil)

    var a, b any = []int{1}, []int{1}
    defer func() { fmt.Println("recovered:", recover()) }()
    fmt.Println(a == b)
}`,
            output: r`false <nil ValidationError>
*main.ValidationError
true
recovered: runtime error: comparing uncomparable type []int`,
            experiments: [
              { label: 'Remove the nil check in Error', find: '    if e == nil {\n        return "<nil ValidationError>"\n    }\n', replace: '', explain: 'Surprise: it still prints <nil>. fmt notices the nil pointer inside the interface and prints <nil> without calling Error — but err == nil is still false. Code that calls err.Error() directly would now panic.' },
            ],
          },
        ],
        remember: [
          'Interface == nil only when type AND value are nil.',
          'Return a literal nil for “no error”.',
          'Nil pointer receivers can be valid if methods check for nil.',
          'Interface == panics on non-comparable dynamic types.',
        ],
        mistake: {
          bad: r`package main

import (
    "errors"
    "fmt"
)

func check(n int) error {
    if n < 0 {
        return errors.New("negative")
    }
    return nil
}

func main() {
    if err := check(-1); err {
        fmt.Println("failed")
    }
}`,
          why: 'An error isn’t a bool. Compare it: if err != nil.',
          fix: r`package main

import (
    "errors"
    "fmt"
)

func check(n int) error {
    if n < 0 {
        return errors.New("negative")
    }
    return nil
}

func main() {
    if err := check(-1); err != nil {
        fmt.Println("failed:", err)
    }
}`,
        },
        quiz: { q: 'var p *MyErr = nil; var err error = p. Is err == nil?', options: ['true', 'false', 'It panics', 'Build error'], answer: 1, why: 'err holds the type *MyErr with a nil value, so the interface itself isn’t nil.' },
      },
    ],
  },
];
