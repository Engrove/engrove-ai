// Which order of steps gives one key per word? Checks every character known to Unicode 15.0,
// then letters with combining marks. Add --all for every mark, about 7 million pairs per recipe.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { key } from './key.mjs'

const { ranges, count } = JSON.parse(readFileSync(new URL('./characters.json', import.meta.url), 'utf8'))
const characters = ranges.flatMap(([from, to]) => Array.from({ length: to - from + 1 }, (_, i) => String.fromCodePoint(from + i)))
assert.equal(characters.length, count)

const NFC = s => s.normalize('NFC'), NFD = s => s.normalize('NFD'), lower = s => s.toLowerCase()
export const recipes = {
  'lowercase only': lower,
  'normalise, lowercase': s => lower(NFC(s)),
  'lowercase, normalise': s => NFC(lower(s)),
  'key.mjs': key
}
// A word has one key if its composed and decomposed spellings agree and a second pass changes nothing.
const splits = (f, s) => f(NFD(s)) !== f(s) || f(NFC(s)) !== f(s)
const drifts = (f, s) => f(f(s)) !== f(s)
const tally = (f, list) => {
  let split = 0, drift = 0
  for (const s of list) { if (splits(f, s)) split++; if (drifts(f, s)) drift++ }
  return [split, drift]
}

const cased = characters.filter(c => lower(c) !== c || c.toUpperCase() !== c)
const marks = characters.filter(c => /\p{M}/u.test(c) && NFD(c) === c)
// Only these marks occur in the decomposition of some character, so only these can join a letter.
const joining = new Set(characters.flatMap(c => [...NFD(c)].slice(1)).filter(c => /\p{M}/u.test(c)))
const all = process.argv.includes('--all')
const tested = all ? marks : [...joining]
function* pairs() { for (const letter of cased) for (const mark of tested) yield letter + mark }

const results = {}
for (const [name, f] of Object.entries(recipes)) {
  const [s1, d1] = tally(f, characters), [s2, d2] = tally(f, pairs())
  results[name] = { characters: { split: s1, drift: d1 }, pairs: { split: s2, drift: d2 } }
}

// Why the last two recipes are safe for longer text in JavaScript. Every canonically equivalent spelling can be
// reached by two moves: splitting one character, and swapping two neighbouring marks of different classes.
// A recipe that ends in NFC is safe if lowercasing survives both moves.
const same = (a, b) => NFD(a) === NFD(b)
const contexts = [['', ''], ['Α', 'Σ'], ['', 'Σ'], ['ΑΣ', ''], ['ΑΣ', 'Α']]
for (const c of characters) {
  const parts = NFD(c)
  // Move 1, also beside a capital sigma, whose lowercase form depends on its neighbours.
  if (parts !== c) for (const [before, after] of contexts) assert(same(lower(before + c + after), lower(before + parts + after)), c)
  assert.equal(lower(lower(c)), lower(c))
}
// Move 2. Marks that can change places must come out of lowercasing unchanged. Swapping them must not
// change what a capital sigma before them becomes. That rule skips most marks and stops at a few.
// The neighbours are two that it skips and one where it stops.
const swaps = (a, b) => NFD(a + b) !== NFD(a) + NFD(b) || NFD(b + a) !== NFD(b) + NFD(a)
const movable = characters.filter(c => NFD(c) === c && (swaps(c, '\u0334') || swaps(c, '\u0345')))
const sigma = between => [...lower('ΑΣ' + between + 'Α')][1]
for (const mark of movable) {
  assert.equal(lower(mark), mark)
  for (const other of ['\u0334', '\u0345', '\u1715']) assert.equal(sigma(mark + other), sigma(other + mark))
}

for (const recipe of ['lowercase, normalise', 'key.mjs']) {
  assert.deepEqual(results[recipe], { characters: { split: 0, drift: 0 }, pairs: { split: 0, drift: 0 } }, recipe)
}
assert.deepEqual(results['normalise, lowercase'].characters, { split: 0, drift: 0 })
// The pair behind the finding. Capital H with a line below has no single code point. The small letter has one.
const capital = 'H\u0331', small = '\u1E96'
assert.equal(NFD(small), lower(capital))
assert.notEqual(recipes['normalise, lowercase'](capital), recipes['normalise, lowercase'](small))
assert.equal(key(capital), key(small))
// Counterexample to the short recipe: with full case folding, one mark turns into a letter and the order matters again.
const fold = s => s.toUpperCase().toLowerCase()
assert.notEqual(NFC(fold('α\u0345\u0301')), NFC(fold(NFD('α\u0345\u0301'))))
// The key ignores capitals for most letters, not for all.
const stillApart = characters.filter(c => key(c.toUpperCase()) !== key(c)).length
if (process.versions.unicode.startsWith('17.')) {
  assert.deepEqual([characters.length, cased.length, marks.length, joining.size], [149251, 2931, 2399, 85])
  assert.equal(results['lowercase only'].characters.split, 13230)
  assert.equal(results['normalise, lowercase'].pairs.drift, all ? 433 : 77)
  assert.equal(stillApart, 100)
  // Most of the pairs that drift begin with İ. In the rest, the small letter and the mark share a code point that the capital lacks.
  const f = recipes['normalise, lowercase'], drifting = [...pairs()].filter(s => drifts(f, s))
  assert.equal(drifting.filter(s => !s.startsWith('İ')).length, 41)
  assert.equal(characters.filter(c => splits(lower, c) && /\p{Script=Hangul}/u.test(c)).length, 11172)
}
console.log(`Search keys, Unicode ${process.versions.unicode}: ${characters.length} characters, ${cased.length * tested.length} pairs (${all ? 'every mark' : 'joining marks'})`)
if (all) console.log(JSON.stringify({ results, movableMarks: movable.length, stillApart }, null, 1))
