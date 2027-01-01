const assert = (condition, message) => {
  if (!condition) throw new Error(message);
};

const capacity = 4;
const cache = new Map();
const disposed = [];

function visit(shape) {
  if (cache.has(shape)) {
    const assembly = cache.get(shape);
    cache.delete(shape);
    cache.set(shape, assembly);
    return { type: 'hit', shape, assembly };
  }

  const assembly = { shape };
  cache.set(shape, assembly);

  if (cache.size > capacity) {
    const [oldestShape, oldestAssembly] = cache.entries().next().value;
    cache.delete(oldestShape);
    disposed.push(oldestAssembly.shape);
    return { type: 'miss-evict', shape, assembly, evicted: oldestShape };
  }

  return { type: 'miss', shape, assembly };
}

const a = 'closed|240x320x240|wall18|vent-none';
const b = 'closed|241x320x240|wall18|vent-none';
const c = 'closed|242x320x240|wall18|vent-none';
const d = 'closed|243x320x240|wall18|vent-none';
const e = 'closed|244x320x240|wall18|vent-none';
const ventChanged = 'closed|240x320x240|wall18|vent-120x30';

visit(a);
visit(b);
visit(c);
visit(d);
const reused = visit(a);
const evicted = visit(e);
const changedVent = visit(ventChanged);

assert(reused.type === 'hit', 'returning to the same complete shape should reuse it');
assert(evicted.type === 'miss-evict' && evicted.evicted === b,
  'the least recently used inactive shape should be evicted');
assert(changedVent.type === 'miss',
  'a changed vent dimension must not reuse the old assembly');
assert(disposed.includes(b), 'eviction must dispose the removed assembly');
assert(cache.size === capacity, 'the cache must remain bounded');
assert(!cache.has(b), 'the evicted shape must not remain reachable');

console.log('same shape: hit');
console.log(`capacity: ${capacity}, cache size: ${cache.size}`);
console.log(`evicted and disposed: ${disposed.join(', ')}`);
console.log('vent change: miss');
console.log('negative control: remove vent dimensions from the key and the last assertion fails');
