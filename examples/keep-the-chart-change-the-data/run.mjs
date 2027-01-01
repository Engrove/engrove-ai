const assert = (condition, message) => {
  if (!condition) throw new Error(message);
};

function update(view, next) {
  const candidate = { ...view, ...next };
  const sameShape = view.metric === candidate.metric
    && view.hz.length === candidate.hz.length
    && view.seriesCount === candidate.seriesCount;
  if (sameShape) return { ...candidate, updates: view.updates + 1 };
  return { ...candidate, rebuilds: view.rebuilds + 1 };
}

const initial = {
  metric: 'response',
  hz: [40, 50, 80],
  seriesCount: 1,
  updates: 0,
  rebuilds: 1,
};
const edited = update(initial, {
  hz: initial.hz,
  values: [-2.1, -1.4, -3.2],
});
assert(edited.updates === 1 && edited.rebuilds === 1,
  'same metric and shape should update the existing chart');

const changedMetric = update(edited, {
  metric: 'port-speed',
  hz: edited.hz,
  seriesCount: 1,
});
assert(changedMetric.rebuilds === 2,
  'metric-specific axes require a chart rebuild');

const brokenKey = edited.metric === 'response'
  && edited.hz.length === changedMetric.hz.length
  && edited.seriesCount === changedMetric.seriesCount;
assert(brokenKey,
  'negative control: shape alone would incorrectly reuse the response chart');

console.log('same-shape edit: update=1 rebuild=1');
console.log('metric change: update=1 rebuild=2');
console.log('negative control: shape-only key is unsafe');
