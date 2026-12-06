// Starting points for the free playground (#scratch).
export const STARTERS = [
  { title: 'Hello', code: `package main

import "fmt"

func main() {
	gophers := []string{"Gordon", "Gigi", "Gus"}
	for i, name := range gophers {
		fmt.Printf("%d. %s says hi\\n", i+1, name)
	}
}` },
  { title: 'Structs & methods', code: `package main

import "fmt"

type Rect struct{ W, H float64 }

func (r Rect) Area() float64 { return r.W * r.H }

func (r *Rect) Scale(k float64) { r.W *= k; r.H *= k }

func main() {
	r := Rect{W: 3, H: 4}
	r.Scale(2)
	fmt.Printf("%+v area=%.1f\\n", r, r.Area())
}` },
  { title: 'Goroutines', code: `package main

import (
	"fmt"
	"sync"
)

func main() {
	results := make([]int, 5)
	var wg sync.WaitGroup
	for i := range 5 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			results[i] = i * i // each goroutine writes its own slot
		}()
	}
	wg.Wait()
	fmt.Println(results)
}` },
  { title: 'Channels', code: `package main

import "fmt"

func gen(n int) <-chan int {
	ch := make(chan int)
	go func() {
		defer close(ch)
		for i := 1; i <= n; i++ {
			ch <- i
		}
	}()
	return ch
}

func main() {
	sum := 0
	for v := range gen(10) {
		sum += v
	}
	fmt.Println("sum:", sum)
}` },
  { title: 'Errors', code: `package main

import (
	"errors"
	"fmt"
	"strconv"
)

var ErrNegative = errors.New("negative number")

func parse(s string) (int, error) {
	n, err := strconv.Atoi(s)
	if err != nil {
		return 0, fmt.Errorf("parse %q: %w", s, err)
	}
	if n < 0 {
		return 0, ErrNegative
	}
	return n, nil
}

func main() {
	for _, s := range []string{"42", "-1", "x"} {
		n, err := parse(s)
		fmt.Println(n, err, errors.Is(err, ErrNegative))
	}
}` },
  { title: 'Generics', code: `package main

import "fmt"

func Map[T, U any](xs []T, f func(T) U) []U {
	out := make([]U, 0, len(xs))
	for _, x := range xs {
		out = append(out, f(x))
	}
	return out
}

func main() {
	words := []string{"go", "is", "fun"}
	fmt.Println(Map(words, func(s string) int { return len(s) }))
}` },
];
