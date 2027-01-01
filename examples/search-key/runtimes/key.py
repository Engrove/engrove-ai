import sys
from unicodedata import normalize, unidata_version
print("Python", sys.version.split()[0], "Unicode", unidata_version, file=sys.stderr)
for line in sys.stdin:
    s = "".join(chr(int(x, 16)) for x in line.split())
    keys = (s.lower(), normalize("NFC", s).lower(), normalize("NFC", s.lower()),
            normalize("NFC", normalize("NFD", s).lower().replace("\u03c2", "\u03c3")))
    print("|".join(" ".join(f"{ord(c):x}" for c in k) for k in keys))
