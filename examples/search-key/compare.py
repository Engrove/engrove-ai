"""Ask every installed language for the same keys. Count where languages disagree with each other,
and where one language gives two equivalent spellings different keys.

Run from the repository root: python3 examples/search-key/compare.py
Go and Rust fetch one normalisation package each. Missing languages are skipped and listed.
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path
from unicodedata import category, normalize

here = Path(__file__).resolve().parent
run = here / "runtimes"
recipes = ("lowercase only", "normalise, lowercase", "lowercase, normalise", "key")
data = json.loads((here / "characters.json").read_text())
characters = [chr(c) for a, b in data["ranges"] for c in range(a, b + 1)]
cased = [c for c in characters if c.lower() != c or c.upper() != c]
joining = sorted({m for c in characters for m in normalize("NFD", c)[1:] if category(m)[0] == "M"})
pairs = [c + m for c in cased for m in joining]
words = ["ΟΔΟΣ", "ΟΔΟΣ Α", "ΣΟΦΟΣ", "ΑΣ.", "ΣΑΣ", "İSTANBUL", "H\u0331", "\u1e96", "ÅSA", "A\u030aSA"]
# Every character that can be split, alone and between a Greek letter and a capital sigma.
splittable = [c for c in characters if normalize("NFD", c) != c]
spellings = [(a + c + b, a + normalize("NFD", c) + b) for a, b in (("", ""), ("Α", "Σ")) for c in splittable]
# More than 30 marks in a row. Go's package inserts a separator there by design.
long_run = ("a" + "\u0301" * 30 + "\u0323", "a\u0323" + "\u0301" * 30)
inputs = characters + pairs + words + [s for pair in spellings + [long_run] for s in pair]
sheet = "\n".join(" ".join(f"{ord(c):x}" for c in s) for s in inputs) + "\n"

commands = {
    "JavaScript": ["node", run / "key.mjs"], "Python": [sys.executable, run / "key.py"],
    "Ruby": ["ruby", run / "key.rb"], "Perl": ["perl", run / "key.pl"], "PHP": ["php", run / "key.php"],
    "Java": ["java", run / "Key.java"], "Go": ["go", "run", "-C", run / "go", "."],
    "Rust": ["cargo", "run", "-q", "--release", "--manifest-path", run / "rust" / "Cargo.toml"],
}
answers = {}
with tempfile.TemporaryDirectory() as build:
    for name, command in commands.items():
        if not shutil.which(command[0]):
            print(f"{name}: not installed, skipped")
            continue
        done = subprocess.run(command, input=sheet, capture_output=True, text=True, check=True,
                              env={**os.environ, "CARGO_TARGET_DIR": build})
        rows = [line.split("|") for line in done.stdout.splitlines()]
        assert len(rows) == len(inputs) and all(len(r) == len(recipes) for r in rows), name
        answers[name] = rows
        print(done.stderr.strip().splitlines()[-1])


def show(codes):
    return "".join(chr(int(x, 16)) for x in codes.split())


print(f"\n{len(characters)} characters, {len(pairs)} letter-mark pairs, {len(words)} words, "
      f"{len(spellings)} equivalent spellings, {len(answers)} languages")
# The central count of run.mjs once more, in Python: keys that change when the recipe runs on its own output.
unstable = [s for s in pairs if (k := normalize("NFC", s).lower()) != normalize("NFC", k).lower()]
print(f"normalise, lowercase: {len(unstable)} pairs drift in Python")
ends = [0, len(characters), len(characters) + len(pairs), len(characters) + len(pairs) + len(words)]
parts = dict(zip(("characters", "pairs", "words"), (range(a, b) for a, b in zip(ends, ends[1:]))))
for i, recipe in enumerate(recipes):
    differ = {part: [n for n in where if len({rows[n][i] for rows in answers.values()}) > 1] for part, where in parts.items()}
    print(f"\n{recipe}\n  languages disagree on " + ", ".join(f"{len(v)} {k}" for k, v in differ.items()))
    for n in differ["characters"][:3] + differ["words"]:
        groups = {}
        for name, rows in answers.items():
            groups.setdefault(show(rows[n][i]), []).append(name)
        print("   ", inputs[n], "→", "; ".join(f"{k}: {', '.join(v)}" for k, v in groups.items()))
    for name, rows in answers.items():
        start = ends[-1]
        split = [n for n in range(len(spellings)) if rows[start + 2 * n][i] != rows[start + 2 * n + 1][i]]
        last = rows[-2][i] != rows[-1][i]
        if split or last:
            example = ", such as " + " ".join(f"U+{ord(c):04X}" for c in spellings[split[0]][0]) if split else ""
            print(f"  {name} splits {len(split)} equivalent spellings{example}" + (" and a run of 31 marks" if last else ""))
