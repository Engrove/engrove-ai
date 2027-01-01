package main

import (
	"bufio"
	"fmt"
	"os"
	"runtime"
	"strconv"
	"strings"
	"unicode"

	"golang.org/x/text/unicode/norm"
)

func hex(s string) string {
	var out []string
	for _, c := range s {
		out = append(out, strconv.FormatInt(int64(c), 16))
	}
	return strings.Join(out, " ")
}

func main() {
	fmt.Fprintln(os.Stderr, "Go", runtime.Version(), "Unicode", unicode.Version, "x/text", norm.Version)
	in := bufio.NewScanner(os.Stdin)
	out := bufio.NewWriter(os.Stdout)
	defer out.Flush()
	for in.Scan() {
		var b strings.Builder
		for _, x := range strings.Fields(in.Text()) {
			c, _ := strconv.ParseInt(x, 16, 32)
			b.WriteRune(rune(c))
		}
		s := b.String()
		key := strings.ReplaceAll(strings.ToLower(norm.NFD.String(s)), "\u03c2", "\u03c3")
		fmt.Fprintln(out, hex(strings.ToLower(s))+"|"+hex(strings.ToLower(norm.NFC.String(s)))+"|"+hex(norm.NFC.String(strings.ToLower(s)))+"|"+hex(norm.NFC.String(key)))
	}
}
