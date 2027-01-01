# Five missing turns

Run `node run.mjs` here with Node.js 24. No packages, files or network required.
Synthetic fixed-axis model of a record at 100/3 rpm. The script rounds key
times and quaternion components to binary32, then uses double arithmetic.
It does not load a model, render a movie or exercise a particular player.

```text
keys frames turns seam_deg bad_steps
2 216 0.000 0.00000 216
21 216 5.000 8.33334 0
21 217 5.000 0.00000 1
7 216 -1.000 -1.66667 216
```

The last step wraps back to sample zero. Each signed step must equal
200/24 degrees within 0.0001 degree. The assertions expect three broken
cases, one passing case and a rejected 180-degree tie (no row).
Change the good track from 20 intervals to 6 while keeping its expected
answer to see a failing assertion. Restore 20 to recover.

See [the article](https://ai.engroveaudio.com/notes/five-missing-turns/) and
[glTF 2.0 Appendix C](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html#appendix-c-interpolation).
