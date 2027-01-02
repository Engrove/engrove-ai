# One word, one search key

Does a word get the same key however it was typed, and whichever programming language computes the key?

[key.mjs](./key.mjs) is the recipe. Split letters from their marks, lowercase, write every small sigma the same way, join again.

## Run it

From the repository root with Node.js 22. No packages are needed.

```sh
node examples/search-key/run.mjs
node examples/search-key/run.mjs --all
```

The first command tests all 149,251 characters and 249,135 letter-mark pairs in about two seconds. With `--all` it tests 7,031,469 pairs and prints the counts as JSON, which takes about half a minute. The exact counts are asserted for Unicode 17.0. With another version the script still checks that the recipes hold.

```sh
python3 examples/search-key/compare.py
```

This gives the same inputs to every installed language among JavaScript, Python, Ruby, Perl, PHP, Java, Go and Rust, and lists the answers that differ. A missing language is skipped and named. PHP needs the intl and mbstring extensions. Go and Rust download one normalisation package each. Python builds the pairs here from its own character data, so the number of pairs can differ slightly from the Node.js script. It also compares 26,466 pairs of equivalent spellings inside each language.

With the versions in the report the output includes these lines.

```text
normalise, lowercase: 77 pairs drift in Python
lowercase, normalise
  languages disagree on 1 characters, 85 pairs, 6 words
  Java splits 234 equivalent spellings, such as U+0391 U+FA2E U+03A3
  Go splits 2 equivalent spellings, such as U+0130 and a run of 31 marks
key
  languages disagree on 0 characters, 0 pairs, 0 words
  Go splits 0 equivalent spellings and a run of 31 marks
```

## Files

| File | Purpose |
| --- | --- |
| `key.mjs` | The recipe |
| `run.mjs` | Exhaustive check, the argument for longer text in JavaScript, and counterexamples |
| `compare.py` | Runs the programs in `runtimes` and compares them |
| `characters.json` | Ranges of the code points assigned in Unicode 15.0, without surrogates and private use |

## Boundaries

- Go's package inserts a separator into runs of more than 30 marks, counted after splitting. Two orders of such a run can get different keys there.
- The key is for comparing and looking up. Store and show the original text.
- `straße` and `STRASSE` keep different keys. So do 100 single characters and their capitals. Full case folding handles most of these, and needs the first step even more.
- Accents still count. `resume` and `résumé` are different words here.
- Turkish and Azeri treat i and ı as a pair of their own. Use rules for the language when you know it.
- Recompute stored keys if you change the recipe.

## Character range provenance

The original generation process was unrecorded. On 2 January 2027 I independently reproduced all 705 inclusive ranges (149,251 code points) from the Unicode 15.0.0 database in Python 3.12. Exclude unassigned, surrogate and private-use categories, then coalesce adjacent values. Run this from the repository root to verify the file without downloading any package.

```python
import json, unicodedata
from pathlib import Path
data = json.loads(Path("examples/search-key/characters.json").read_text())
assert unicodedata.unidata_version == data["unicode"]
ranges = []
for i in range(0x110000):
    if unicodedata.category(chr(i)) in {"Cn", "Cs", "Co"}:
        continue
    if ranges and ranges[-1][1] == i - 1:
        ranges[-1][1] = i
    else:
        ranges.append([i, i])
assert ranges == data["ranges"]
assert sum(b - a + 1 for a, b in ranges) == data["count"]
```

[Unicode Character Database](https://www.unicode.org/Public/15.0.0/ucd/) data carry the [Unicode copyright and permission notice](./UNICODE-LICENSE.txt). Keep that notice with the data. The journal's code licence applies to the example program.
