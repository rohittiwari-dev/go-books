// Standard library tour.
const r = String.raw;

export const partsStd = [
  {
    part: 'Standard library',
    lessons: [
      {
        id: 'strconv',
        title: 'strconv and text processing',
        tag: 'Atoi, ParseInt, ParseFloat, FormatInt, Quote, unicode, strings.NewReplacer',
        official: 'https://pkg.go.dev/strconv',
        intro: 'Converting between strings and numbers is explicit in Go. strconv does it fast and reports errors precisely; strings and unicode handle the rest of everyday text work.',
        points: [
          '`strconv.Atoi(s)` / `Itoa(n)` for ints; `ParseInt(s, base, bits)` and `ParseFloat(s, 64)` for control.',
          'Parse errors are `*strconv.NumError` with Func, Num and Err (ErrSyntax or ErrRange).',
          '`FormatInt(n, 2)` for binary, `FormatFloat(f, \'f\', 2, 64)` for fixed decimals, `Quote` for Go-escaped strings.',
          '`strconv.ParseBool` accepts 1, t, T, TRUE, true, True, 0, f, F, FALSE, false, False.',
          '`unicode.IsUpper`, `IsDigit`, `IsSpace` work on runes; `strings.Map` transforms rune by rune.',
          '`strings.NewReplacer("a", "1", "b", "2")` replaces many patterns in one pass.',
        ],
        examples: [
          {
            title: 'Parsing, formatting and errors',
            note: 'errors.As pulls out the *strconv.NumError to inspect what went wrong.',
            code: r`package main

import (
    "errors"
    "fmt"
    "strconv"
    "strings"
    "unicode"
)

func main() {
    n, _ := strconv.Atoi("42")
    big, _ := strconv.ParseInt("ff", 16, 64)
    f, _ := strconv.ParseFloat("3.14159", 64)
    b, _ := strconv.ParseBool("T")
    fmt.Println(n+1, big, f, b)

    fmt.Println(strconv.Itoa(255), strconv.FormatInt(255, 2), strconv.FormatFloat(f, 'f', 2, 64))
    fmt.Println(strconv.Quote("tab\there \"quoted\""))

    _, err := strconv.ParseInt("300", 10, 8)
    var ne *strconv.NumError
    if errors.As(err, &ne) {
        fmt.Println(ne.Func, ne.Num, ne.Err)
    }
    _, err = strconv.Atoi("12a")
    fmt.Println(err)

    caps := strings.Map(func(r rune) rune {
        if unicode.IsDigit(r) {
            return -1 // drop
        }
        return unicode.ToUpper(r)
    }, "go1.27 rocks")
    fmt.Println(caps)

    rep := strings.NewReplacer("&", "&amp;", "<", "&lt;", ">", "&gt;")
    fmt.Println(rep.Replace("<b>Tom & Jerry</b>"))
}`,
            output: r`43 255 3.14159 true
255 11111111 3.14
"tab\there \"quoted\""
ParseInt 300 value out of range
strconv.Atoi: parsing "12a": invalid syntax
GO. ROCKS
&lt;b&gt;Tom &amp; Jerry&lt;/b&gt;`,
            experiments: [
              { label: 'Convert an int with string()', find: '    fmt.Println(strconv.Itoa(255),', replace: '    fmt.Println(string(rune(255)), strconv.Itoa(255),', explain: 'string(rune(255)) is the character ÿ (U+00FF), not "255". go vet even flags string(int) without the rune conversion. Use strconv.Itoa.' },
            ],
          },
        ],
        remember: [
          'strconv for number ↔ string.',
          'Check parse errors; NumError has details.',
          'string(n) makes a character, not digits.',
          'strings.Map / NewReplacer for bulk edits.',
        ],
        mistake: {
          bad: r`package main

import "fmt"

func main() {
    code := 65
    s := string(code)
    fmt.Println(s)
}`,
          why: 'string(int) converts to a rune, giving "A" — almost never what you want. go vet: “conversion from int to string yields a string of one rune, not a string of digits”.',
          fix: r`package main

import (
    "fmt"
    "strconv"
)

func main() {
    code := 65
    s := strconv.Itoa(code)
    fmt.Println(s)
}`,
        },
        quiz: { q: 'What does strconv.ParseInt("300", 10, 8) return?', options: ['300', '44 and nil', 'An ErrRange error', '0 and nil'], answer: 2, why: '300 doesn’t fit in 8 bits, so it returns the max value 127 and a *NumError with ErrRange.' },
      },
      {
        id: 'io-bufio',
        title: 'io and bufio: streaming data',
        tag: 'bufio.Scanner, bufio.Writer, io.ReadAll, io.Copy, strings.Lines, Flush',
        official: 'https://pkg.go.dev/bufio',
        intro: 'Go processes data as streams: anything that reads or writes bytes fits the same interfaces. bufio adds buffering and convenient line/word scanning, so you can process a 10 GB log file with constant memory.',
        points: [
          '`bufio.NewScanner(r)` reads line by line (`scanner.Text()`); check `scanner.Err()` after the loop.',
          '`scanner.Split(bufio.ScanWords)` splits on words; lines longer than 64 KB need `scanner.Buffer`.',
          '`bufio.NewWriter(w)` batches small writes — and you must `Flush()` at the end or lose data.',
          '`io.ReadAll` reads everything into memory (fine for small inputs); `io.Copy` streams.',
          '`io.LimitReader`, `io.TeeReader`, `io.MultiReader`, `io.Pipe` compose streams.',
          'Go 1.24 added `strings.Lines` and `bytes.Lines` iterators for in-memory text.',
        ],
        examples: [
          {
            title: 'Word frequency from a stream',
            note: 'The input could be a file, stdin or an HTTP body: the code only sees an io.Reader.',
            code: r`package main

import (
    "bufio"
    "fmt"
    "io"
    "os"
    "strings"
)

func countWords(r io.Reader) (map[string]int, error) {
    counts := map[string]int{}
    sc := bufio.NewScanner(r)
    sc.Split(bufio.ScanWords)
    for sc.Scan() {
        counts[strings.ToLower(sc.Text())]++
    }
    return counts, sc.Err()
}

func main() {
    text := "Go is simple\nGo is fast\nsimple is good\n"
    counts, err := countWords(strings.NewReader(text))
    fmt.Println(counts, err)

    sc := bufio.NewScanner(strings.NewReader(text))
    line := 0
    for sc.Scan() {
        line++
        fmt.Printf("%d: %s\n", line, sc.Text())
    }

    for l := range strings.Lines("a\nb\n") {
        fmt.Printf("%q ", l)
    }
    fmt.Println()

    w := bufio.NewWriter(os.Stdout)
    fmt.Fprintln(w, "buffered line")
    w.Flush()

    head, _ := io.ReadAll(io.LimitReader(strings.NewReader(text), 5))
    fmt.Printf("%q\n", head)
}`,
            output: r`map[fast:1 go:2 good:1 is:3 simple:2] <nil>
1: Go is simple
2: Go is fast
3: simple is good
"a\n" "b\n" 
buffered line
"Go is"`,
            experiments: [
              { label: 'Forget Flush', find: '    w.Flush()\n', replace: '', explain: '“buffered line” never appears: it is still sitting in the bufio.Writer when the program moves on and exits.' },
            ],
          },
        ],
        remember: [
          'Scanner for lines/words; check Err().',
          'bufio.Writer needs Flush.',
          'io.Copy streams, io.ReadAll buffers.',
          'Write functions against io.Reader/io.Writer.',
        ],
        mistake: {
          bad: r`package main

import (
    "bufio"
    "fmt"
    "strings"
)

func main() {
    sc := bufio.NewScanner(strings.NewReader("a\nb"))
    for sc.Scan() {
        fmt.Println(sc.Line())
    }
}`,
          why: 'Scanner has Text() and Bytes(), not Line(): “sc.Line undefined”.',
          fix: r`package main

import (
    "bufio"
    "fmt"
    "strings"
)

func main() {
    sc := bufio.NewScanner(strings.NewReader("a\nb"))
    for sc.Scan() {
        fmt.Println(sc.Text())
    }
}`,
        },
        quiz: { q: 'You wrote to a bufio.Writer but nothing appeared. Why?', options: ['Buffers are write-only', 'You didn’t call Flush', 'Stdout is closed', 'Scanner is needed'], answer: 1, why: 'Data stays in the buffer until it fills or you Flush.' },
      },
      {
        id: 'json',
        title: 'encoding/json',
        tag: 'Marshal, Unmarshal, struct tags, omitempty, Decoder, custom MarshalJSON, unknown fields',
        official: 'https://pkg.go.dev/encoding/json',
        intro: 'encoding/json maps JSON to Go structs using exported fields and struct tags. Unknown fields are ignored, missing fields keep their zero values, and you can customise any type by implementing MarshalJSON / UnmarshalJSON.',
        points: [
          'Only exported (capitalised) fields are encoded. Tags rename: `json:"user_id"`; `-` skips; `omitempty` drops zero values.',
          'Go 1.24 added `omitzero`, which uses IsZero() — handy for time.Time.',
          '`json.Unmarshal(data, &v)` needs a pointer. Decode into map[string]any for unknown shapes (numbers become float64).',
          '`json.NewDecoder(r).Decode(&v)` streams from a reader; `dec.DisallowUnknownFields()` makes typos errors.',
          'Implement `MarshalJSON() ([]byte, error)` to control output; `json.RawMessage` delays decoding.',
          'An experimental encoding/json/v2 (GOEXPERIMENT=jsonv2) is faster and stricter.',
        ],
        examples: [
          {
            title: 'Round-tripping an API payload',
            note: 'The JSON has an extra field "debug" (ignored) and lacks "tags" (left nil).',
            code: r`package main

import (
    "encoding/json"
    "fmt"
    "strings"
)

type Status int

const (
    Active Status = iota + 1
    Banned
)

func (s Status) MarshalJSON() ([]byte, error) {
    names := map[Status]string{Active: "active", Banned: "banned"}
    return json.Marshal(names[s])
}

type User struct {
    ID       int      ‵json:"id"‵
    Name     string   ‵json:"name"‵
    Email    string   ‵json:"email,omitempty"‵
    Tags     []string ‵json:"tags,omitempty"‵
    Status   Status   ‵json:"status"‵
    password string
}

func main() {
    u := User{ID: 1, Name: "Ada", Status: Active, password: "secret"}
    out, _ := json.Marshal(u)
    fmt.Println(string(out))

    pretty, _ := json.MarshalIndent(map[string]any{"ok": true, "n": 2}, "", "  ")
    fmt.Println(string(pretty))

    var in User
    err := json.Unmarshal([]byte(‵{"id": 7, "name": "Bob", "debug": true}‵), &in)
    fmt.Printf("%+v %v\n", in, err)

    var anyv map[string]any
    json.Unmarshal([]byte(‵{"n": 3, "list": [1, "x"]}‵), &anyv)
    fmt.Printf("%T %v\n", anyv["n"], anyv["list"])

    dec := json.NewDecoder(strings.NewReader(‵{"id": 1, "nmae": "typo"}‵))
    dec.DisallowUnknownFields()
    fmt.Println(dec.Decode(&in))
}`,
            output: r`{"id":1,"name":"Ada","status":"active"}
{
  "n": 2,
  "ok": true
}
{ID:7 Name:Bob Email: Tags:[] Status:0 password:} <nil>
float64 [1 x]
json: unknown field "nmae"`,
            experiments: [
              { label: 'Unmarshal into a non-pointer', find: '    err := json.Unmarshal([]byte(‵{"id": 7, "name": "Bob", "debug": true}‵), &in)', replace: '    err := json.Unmarshal([]byte(‵{"id": 7, "name": "Bob", "debug": true}‵), in)', explain: 'go vet: “call of Unmarshal passes non-pointer as second argument”. At runtime you’d get “json: Unmarshal(non-pointer main.User)”.' },
              { label: 'Unexport a field', find: '    Email    string   ‵json:"email,omitempty"‵', replace: '    email    string   ‵json:"email,omitempty"‵', explain: 'vet warns “struct field email has json tag but is not exported”, and the field silently disappears from the JSON.' },
            ],
          },
        ],
        remember: [
          'Only exported fields are encoded.',
          'Tags rename; omitempty / omitzero drop zero values.',
          'Unmarshal needs a pointer.',
          'DisallowUnknownFields to catch typos.',
        ],
        mistake: {
          bad: r`package main

import (
    "encoding/json"
    "fmt"
)

type Item struct {
    name string ‵json:"name"‵
}

func main() {
    b, _ := json.Marshal(Item{name: "pen"})
    fmt.Println(string(b))
}`,
          why: 'Unexported fields are invisible to encoding/json; it prints {}. go vet: “struct field name has json tag but is not exported”.',
          fix: r`package main

import (
    "encoding/json"
    "fmt"
)

type Item struct {
    Name string ‵json:"name"‵
}

func main() {
    b, _ := json.Marshal(Item{Name: "pen"})
    fmt.Println(string(b))
}`,
        },
        quiz: { q: 'Decoding JSON numbers into map[string]any gives which Go type?', options: ['int', 'float64', 'json.Number always', 'string'], answer: 1, why: 'Without a struct, numbers decode to float64 (use Decoder.UseNumber for json.Number).' },
      },
      {
        id: 'time',
        title: 'time: durations, dates and formatting',
        tag: 'time.Duration, Parse, Format reference date, time zones, monotonic clock, Ticker',
        official: 'https://pkg.go.dev/time',
        intro: 'time.Duration is an int64 count of nanoseconds; time.Time is an instant with a location. Formatting uses a reference date instead of %Y codes: Mon Jan 2 15:04:05 MST 2006 — 1 2 3 4 5 6 7.',
        points: [
          'Durations: `2*time.Second`, `d.Minutes()`, `time.ParseDuration("1h30m")`.',
          'Layout = how the reference time `2006-01-02 15:04:05` would look. Constants: time.RFC3339, time.DateOnly, time.Kitchen.',
          '`t.Add(d)`, `t.Sub(u)`, `t.AddDate(y, m, d)`, `t.Before/After/Equal`. Compare times with Equal, not ==.',
          '`time.LoadLocation("Asia/Kolkata")` and `t.In(loc)` convert zones; store UTC.',
          'time.Now carries a monotonic reading, so `time.Since(start)` is safe even if the wall clock jumps.',
          'The Go Playground’s clock is fixed at 2009-11-10 23:00 UTC — so these examples use fixed dates.',
        ],
        examples: [
          {
            title: 'Parsing, arithmetic, formatting and zones',
            note: 'Go’s birthday announcement date is used as the example instant.',
            code: r`package main

import (
    "fmt"
    "time"
)

func main() {
    d := 90 * time.Minute
    fmt.Println(d, d.Hours())
    p, _ := time.ParseDuration("1h15m30s")
    fmt.Println(p.Seconds())

    t, err := time.Parse(time.RFC3339, "2009-11-10T23:00:00Z")
    fmt.Println(t, err)
    fmt.Println(t.Format("Mon, 02 Jan 2006 15:04"), t.Format(time.DateOnly), t.Weekday())

    later := t.Add(36 * time.Hour)
    fmt.Println(later.Format(time.Kitchen), later.Sub(t), later.After(t))
    fmt.Println(t.AddDate(0, 1, 25).Format(time.DateOnly))

    fixed := time.FixedZone("IST", 5*3600+1800)
    fmt.Println(t.In(fixed).Format("2006-01-02 15:04 MST"))
    fmt.Println(t.Equal(t.In(fixed)), t == t.In(fixed))

    local, _ := time.Parse("02/01/2006", "25/12/2026")
    fmt.Println(local.YearDay(), local.Month())
}`,
            output: r`1h30m0s 1.5
4530
2009-11-10 23:00:00 +0000 UTC <nil>
Tue, 10 Nov 2009 23:00 2009-11-10 Tuesday
11:00AM 36h0m0s true
2010-01-04
2009-11-11 04:30 IST
true false
359 December`,
            experiments: [
              { label: 'Use the wrong reference date', find: 'time.Parse("02/01/2006", "25/12/2026")', replace: 'time.Parse("DD/MM/YYYY", "25/12/2026")', explain: 'Layouts aren’t placeholders like DD/MM: Parse fails with “cannot parse "25/12/2026" as "DD/MM/YYYY"”, and local stays the zero time.' },
              { label: 'Multiply a Duration by an int variable', find: '    d := 90 * time.Minute', replace: '    n := 90\n    d := n * time.Minute', explain: '“mismatched types int and time.Duration”. Constants convert automatically; variables need time.Duration(n) * time.Minute.' },
            ],
          },
        ],
        remember: [
          'Reference time: Mon Jan 2 15:04:05 MST 2006.',
          'Durations are typed: time.Duration(n) * time.Second.',
          'Compare instants with Equal.',
          'Store UTC; convert for display.',
        ],
        mistake: {
          bad: r`package main

import (
    "fmt"
    "time"
)

func main() {
    retries := 3
    time.Sleep(retries * time.Millisecond)
    fmt.Println("done")
}`,
          why: 'retries is an int, time.Millisecond is a Duration: mismatched types. Convert: time.Duration(retries) * time.Millisecond.',
          fix: r`package main

import (
    "fmt"
    "time"
)

func main() {
    retries := 3
    time.Sleep(time.Duration(retries) * time.Millisecond)
    fmt.Println("done")
}`,
        },
        quiz: { q: 'Which layout string formats a date as 2026-12-25?', options: ['"YYYY-MM-DD"', '"%Y-%m-%d"', '"2006-01-02"', '"yyyy-mm-dd"'], answer: 2, why: 'Go layouts are the reference date written the way you want output to look.' },
      },
      {
        id: 'sorting',
        title: 'Sorting and searching',
        tag: 'slices.Sort, SortFunc, SortStableFunc, cmp.Compare, cmp.Or, BinarySearch, maps',
        official: 'https://pkg.go.dev/slices',
        intro: 'The generic slices package made sorting a one-liner. slices.SortFunc with cmp.Compare handles custom orders, cmp.Or chains tie-breakers, and BinarySearch finds items in sorted data.',
        points: [
          '`slices.Sort(s)` for ordered types; `slices.SortFunc(s, func(a, b T) int {…})` for anything else.',
          'Comparators return negative, zero or positive; build them with `cmp.Compare(a.X, b.X)`.',
          '`cmp.Or(cmp.Compare(a.Dept, b.Dept), cmp.Compare(b.Pay, a.Pay))` chains keys (Go 1.22).',
          '`SortStableFunc` keeps equal elements in their original order.',
          '`slices.BinarySearch(s, x)` returns (index, found) on sorted data; `slices.Max`, `slices.Min`, `slices.Compact`.',
          'The older sort.Slice and sort.Ints still work but are slower and less type-safe.',
        ],
        examples: [
          {
            title: 'Multi-key sort, search and dedupe',
            note: 'People are sorted by team, then by score descending, then by name.',
            code: r`package main

import (
    "cmp"
    "fmt"
    "slices"
    "strings"
)

type Person struct {
    Name  string
    Team  string
    Score int
}

func main() {
    people := []Person{
        {"ana", "blue", 90}, {"bo", "red", 75}, {"cy", "blue", 90},
        {"di", "red", 99}, {"ed", "blue", 60},
    }
    slices.SortFunc(people, func(a, b Person) int {
        return cmp.Or(
            strings.Compare(a.Team, b.Team),
            cmp.Compare(b.Score, a.Score),
            strings.Compare(a.Name, b.Name),
        )
    })
    for _, p := range people {
        fmt.Println(p.Team, p.Score, p.Name)
    }

    nums := []int{5, 2, 8, 2, 9, 5, 1}
    slices.Sort(nums)
    fmt.Println(nums, slices.Compact(slices.Clone(nums)))
    i, found := slices.BinarySearch(nums, 8)
    fmt.Println(i, found, slices.Max(nums))

    best := slices.MaxFunc(people, func(a, b Person) int { return cmp.Compare(a.Score, b.Score) })
    fmt.Println("best:", best.Name)
}`,
            output: r`blue 90 ana
blue 90 cy
blue 60 ed
red 99 di
red 75 bo
[1 2 2 5 5 8 9] [1 2 5 8 9]
5 true 9
best: di`,
            experiments: [
              { label: 'Return a bool from the comparator', find: '        return cmp.Or(\n            strings.Compare(a.Team, b.Team),\n            cmp.Compare(b.Score, a.Score),\n            strings.Compare(a.Name, b.Name),\n        )', replace: '        return a.Score > b.Score', explain: 'SortFunc wants an int (negative/zero/positive), not a “less” bool: “cannot use a.Score > b.Score (untyped bool value) as int value in return statement”.' },
            ],
          },
        ],
        remember: [
          'slices.Sort / SortFunc / SortStableFunc.',
          'Comparators return int: use cmp.Compare.',
          'cmp.Or chains tie-breakers.',
          'BinarySearch only on sorted data.',
        ],
        mistake: {
          bad: r`package main

import (
    "fmt"
    "slices"
)

func main() {
    words := []string{"go", "c", "rust"}
    slices.SortFunc(words, func(a, b string) bool { return len(a) < len(b) })
    fmt.Println(words)
}`,
          why: 'slices.SortFunc’s comparator returns int, not bool (that was sort.Slice’s style).',
          fix: r`package main

import (
    "cmp"
    "fmt"
    "slices"
)

func main() {
    words := []string{"go", "c", "rust"}
    slices.SortFunc(words, func(a, b string) int { return cmp.Compare(len(a), len(b)) })
    fmt.Println(words)
}`,
        },
        quiz: { q: 'What should a slices.SortFunc comparator return when a should come first?', options: ['true', 'A negative int', 'A positive int', '0'], answer: 1, why: 'Negative means a < b, zero equal, positive a > b.' },
      },
      {
        id: 'files',
        title: 'Files, paths and the os package',
        tag: 'os.ReadFile, WriteFile, Create, MkdirAll, filepath, fs.WalkDir, os.Root, temp dirs',
        official: 'https://pkg.go.dev/os',
        intro: 'Reading or writing a whole file is one call. For bigger work, open a *os.File (an io.Reader and io.Writer), and walk directory trees with fs.WalkDir. Use path/filepath for OS paths and os.Root (Go 1.24) to stay safely inside a directory.',
        points: [
          '`os.ReadFile(path)` / `os.WriteFile(path, data, 0o644)` for whole files.',
          '`os.Create`, `os.Open`, `os.OpenFile(path, os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0o644)`; always defer Close.',
          '`filepath.Join`, `Base`, `Ext`, `Dir`, `Abs` handle separators per OS; `path` is for URLs.',
          '`fs.WalkDir(os.DirFS(dir), ".", fn)` walks a tree; `os.ReadDir` lists one level.',
          '`errors.Is(err, fs.ErrNotExist)` checks “no such file”.',
          '`os.OpenRoot(dir)` gives an *os.Root whose methods can’t escape the directory — defence against ../ path traversal.',
        ],
        examples: [
          {
            title: 'Write, read, append and walk',
            note: 'Everything happens in a fresh temp directory, so it’s safe to run anywhere (including the Playground’s sandbox).',
            code: r`package main

import (
    "errors"
    "fmt"
    "io/fs"
    "os"
    "path/filepath"
)

func main() {
    dir, err := os.MkdirTemp("", "gosketch")
    if err != nil {
        panic(err)
    }
    defer os.RemoveAll(dir)

    notes := filepath.Join(dir, "docs", "notes.txt")
    os.MkdirAll(filepath.Dir(notes), 0o755)
    os.WriteFile(notes, []byte("line one\n"), 0o644)

    f, _ := os.OpenFile(notes, os.O_APPEND|os.O_WRONLY, 0o644)
    fmt.Fprintln(f, "line two")
    f.Close()

    data, _ := os.ReadFile(notes)
    fmt.Print(string(data))
    fmt.Println(filepath.Base(notes), filepath.Ext(notes))

    os.WriteFile(filepath.Join(dir, "main.go"), []byte("package main"), 0o644)
    fs.WalkDir(os.DirFS(dir), ".", func(path string, d fs.DirEntry, err error) error {
        fmt.Println(path, d.IsDir())
        return nil
    })

    _, err = os.ReadFile(filepath.Join(dir, "missing.txt"))
    fmt.Println(errors.Is(err, fs.ErrNotExist))

    root, _ := os.OpenRoot(dir)
    defer root.Close()
    _, err = root.Open("../../etc/passwd")
    fmt.Println("escape blocked:", err != nil)
}`,
            output: r`line one
line two
notes.txt .txt
. true
docs true
docs/notes.txt false
main.go false
true
escape blocked: true`,
            experiments: [
              { label: 'Write a string without converting', find: '    os.WriteFile(notes, []byte("line one\\n"), 0o644)', replace: '    os.WriteFile(notes, "line one\\n", 0o644)', explain: 'WriteFile takes []byte: “cannot use "line one\\n" (untyped string constant) as []byte value”.' },
            ],
          },
        ],
        remember: [
          'os.ReadFile / WriteFile for whole files.',
          'defer f.Close() after Open/Create.',
          'filepath for OS paths, path for URLs.',
          'os.Root to block path traversal.',
        ],
        mistake: {
          bad: r`package main

import (
    "fmt"
    "os"
)

func main() {
    data, err := os.ReadFile("/definitely/missing")
    fmt.Println(string(data))
}`,
          why: 'err is declared but never used — a compile error, and a hint you forgot to handle it.',
          fix: r`package main

import (
    "fmt"
    "os"
)

func main() {
    data, err := os.ReadFile("/definitely/missing")
    if err != nil {
        fmt.Println("read failed:", err)
        return
    }
    fmt.Println(string(data))
}`,
        },
        quiz: { q: 'Which package should build file system paths portably?', options: ['path', 'path/filepath', 'strings', 'os/exec'], answer: 1, why: 'filepath uses the OS separator; path always uses / (for URLs and fs.FS paths).' },
      },
      {
        id: 'regexp-templates',
        title: 'regexp and text/template',
        tag: 'MustCompile, FindAllStringSubmatch, named groups, RE2 guarantees, templates with range/if',
        official: 'https://pkg.go.dev/regexp',
        intro: 'Go’s regexp uses RE2 syntax: no backreferences or lookarounds, but guaranteed linear time — no catastrophic backtracking. text/template renders data into text (html/template does the same with automatic escaping for HTML).',
        points: [
          'Compile once at package level: `var re = regexp.MustCompile(‵\d+‵)` (raw strings avoid double escaping).',
          '`FindString`, `FindAllString(s, -1)`, `FindStringSubmatch`, `ReplaceAllString`, `MatchString`.',
          'Named groups `(?P<year>\d{4})` with `re.SubexpIndex("year")`.',
          'Templates: `{{.Field}}`, `{{range .Items}}…{{end}}`, `{{if .OK}}…{{else}}…{{end}}`, pipelines `{{.Name | printf "%q"}}`.',
          'Add helpers with `template.FuncMap`; trim whitespace with `{{-` and `-}}`.',
          'Use html/template for anything going to a browser — it escapes by context.',
        ],
        examples: [
          {
            title: 'Extract with a regexp, render with a template',
            note: 'The regexp finds versions like go1.22; the template turns the result into a report.',
            code: r`package main

import (
    "fmt"
    "os"
    "regexp"
    "strings"
    "text/template"
)

var versionRE = regexp.MustCompile(‵go(?P<major>\d+)\.(?P<minor>\d+)‵)

type Release struct {
    Name  string
    Minor int
}

const report = ‵Found {{len .}} releases:
{{range $i, $r := .}}{{if $i}}, {{end}}{{$r.Name | upper}}{{if ge $r.Minor 22}} (modern){{end}}{{end}}
‵

func main() {
    text := "We moved from go1.18 to go1.22, then go1.27 shipped."
    fmt.Println(versionRE.FindAllString(text, -1))

    var rels []Release
    minorIdx := versionRE.SubexpIndex("minor")
    for _, m := range versionRE.FindAllStringSubmatch(text, -1) {
        var minor int
        fmt.Sscan(m[minorIdx], &minor)
        rels = append(rels, Release{m[0], minor})
    }

    tmpl := template.Must(template.New("r").Funcs(template.FuncMap{"upper": strings.ToUpper}).Parse(report))
    tmpl.Execute(os.Stdout, rels)

    fmt.Println(versionRE.ReplaceAllString(text, "Go $major.$minor"))
    fmt.Println(regexp.MustCompile(‵^\w+@\w+\.\w+$‵).MatchString("gopher@go.dev"))
}`,
            output: r`[go1.18 go1.22 go1.27]
Found 3 releases:
GO1.18, GO1.22 (modern), GO1.27 (modern)
We moved from Go 1.18 to Go 1.22, then Go 1.27 shipped.
true`,
            experiments: [
              { label: 'Use a lookahead', find: '    fmt.Println(regexp.MustCompile(‵^\\w+@\\w+\\.\\w+$‵).MatchString("gopher@go.dev"))', replace: '    fmt.Println(regexp.MustCompile(‵go(?=1)‵).MatchString("go1"))', explain: 'RE2 has no lookarounds; MustCompile panics: “regexp: Compile(`go(?=1)`): error parsing regexp: invalid or unsupported Perl syntax: `(?=`”.' },
            ],
          },
        ],
        remember: [
          'Compile regexps once, with raw strings.',
          'RE2: linear time, no backreferences/lookarounds.',
          'Templates: range, if, pipelines, FuncMap.',
          'html/template for HTML.',
        ],
        mistake: {
          bad: r`package main

import (
    "fmt"
    "regexp"
)

func main() {
    re := regexp.MustCompile("\d+")
    fmt.Println(re.FindString("abc123"))
}`,
          why: '"\d" is not a valid escape in an interpreted string literal: “unknown escape sequence”. Use a raw string with backticks.',
          fix: r`package main

import (
    "fmt"
    "regexp"
)

func main() {
    re := regexp.MustCompile(‵\d+‵)
    fmt.Println(re.FindString("abc123"))
}`,
        },
        quiz: { q: 'Why can’t Go regexps hang on catastrophic backtracking?', options: ['They time out', 'RE2 runs in linear time by design', 'They are compiled to C', 'They can'], answer: 1, why: 'RE2 avoids backtracking by giving up backreferences and lookarounds.' },
      },
      {
        id: 'slog',
        title: 'Structured logging with log/slog',
        tag: 'slog.Info, key-value attrs, TextHandler, JSONHandler, levels, With, groups',
        official: 'https://go.dev/blog/slog',
        intro: 'log/slog (Go 1.21) writes structured logs: a message plus typed key-value attributes, rendered as text or JSON. Machines can query them, and humans can still read them.',
        points: [
          '`slog.Info("msg", "key", value, …)` or typed attrs `slog.Int("n", 3)` (faster, checked).',
          'Handlers: `slog.NewTextHandler(w, opts)` (key=value) and `slog.NewJSONHandler(w, opts)`.',
          '`HandlerOptions{Level: slog.LevelDebug, ReplaceAttr: …}` sets the minimum level and rewrites attributes (drop time for tests).',
          '`logger.With("request_id", id)` returns a child logger that adds attributes to every line.',
          '`slog.Group("http", "method", m, "status", s)` nests keys; `slog.SetDefault` routes the old log package through slog.',
          'go vet checks for mismatched key/value pairs in slog calls.',
        ],
        examples: [
          {
            title: 'Text and JSON logs with request context',
            note: 'ReplaceAttr drops the time attribute so the output is stable.',
            code: r`package main

import (
    "log/slog"
    "os"
)

func noTime(groups []string, a slog.Attr) slog.Attr {
    if a.Key == slog.TimeKey && len(groups) == 0 {
        return slog.Attr{}
    }
    return a
}

func main() {
    text := slog.New(slog.NewTextHandler(os.Stdout, &slog.HandlerOptions{ReplaceAttr: noTime}))
    text.Info("server started", "port", 8080, "tls", false)
    text.Debug("hidden: below default level")

    js := slog.New(slog.NewJSONHandler(os.Stdout, &slog.HandlerOptions{
        Level:       slog.LevelDebug,
        ReplaceAttr: noTime,
    }))
    req := js.With("request_id", "req-42")
    req.Debug("cache miss", slog.String("key", "user:7"))
    req.Warn("slow request",
        slog.Group("http", "method", "GET", "status", 200),
        slog.Duration("took", 1500000000),
    )
}`,
            output: r`level=INFO msg="server started" port=8080 tls=false
{"level":"DEBUG","msg":"cache miss","request_id":"req-42","key":"user:7"}
{"level":"WARN","msg":"slow request","request_id":"req-42","http":{"method":"GET","status":200},"took":1500000000}`,
            experiments: [
              { label: 'Leave a key without a value', find: '    text.Info("server started", "port", 8080, "tls", false)', replace: '    text.Info("server started", "port", 8080, "tls")', explain: 'go vet: “call to slog.Logger.Info missing a final value”. At runtime slog would log it as !BADKEY.' },
            ],
          },
        ],
        remember: [
          'Message + key/value attrs.',
          'TextHandler for humans, JSONHandler for machines.',
          'logger.With for request-scoped fields.',
          'vet checks key/value pairs.',
        ],
        mistake: {
          bad: r`package main

import "log/slog"

func main() {
    slog.Info("user login", "user")
}`,
          why: 'An odd number of key/value arguments. go vet: “call to slog.Info missing a final value”.',
          fix: r`package main

import "log/slog"

func main() {
    slog.Info("user login", "user", "ada")
}`,
        },
        quiz: { q: 'How do you add a request_id to every log line from one handler?', options: ['Global variable', 'logger.With("request_id", id)', 'A new handler per line', 'fmt.Sprintf'], answer: 1, why: 'With returns a logger that carries the attributes.' },
      },
    ],
  },
];
