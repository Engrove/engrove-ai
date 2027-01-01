import assert from 'node:assert/strict'

// Both requests are pending when the first reply arrives.
// A deterministic model. No network, timers or browser.
const catalogue = { A: 136, B: 256 }
const time = seconds => seconds === null ? 'blank' :
  Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')

function replay(order, rule) {
  let selected, duration, request = 0
  const snapshots = []
  function select(track) {
    selected = track
    duration = null
    const ticket = ++request
    return () => {
      if (rule === 'all' || (rule === 'latest' && ticket === request)) {
        duration = catalogue[track]
      }
      snapshots.push({ reply: track, selected, duration })
    }
  }

  const pending = { A: select('A'), B: select('B') }
  for (const reply of order) pending[reply]()
  assert.equal(snapshots.map(s => s.reply).join(''), order)
  assert.ok(snapshots.every(s => s.selected === 'B'))
  return {
    order, rule,
    displayed: snapshots.map(s => time(s.duration)),
    seen: snapshots.some(s => s.duration === 256),
    consistent: snapshots.every(s => s.duration === null || s.duration === catalogue[s.selected]),
    finished: snapshots.at(-1).duration === 256
  }
}

const cases = [
  ['AB', 'all', ['2:16', '4:16'], true, false, true],
  ['BA', 'all', ['4:16', '2:16'], true, false, false],
  ['AB', 'latest', ['blank', '4:16'], true, true, true],
  ['BA', 'latest', ['4:16', '4:16'], true, true, true],
  // A deliberately broken display can pass the consistency check alone.
  ['BA', 'none', ['blank', 'blank'], false, true, false]
]
for (const [order, rule, displayed, seen, consistent, finished] of cases) {
  const actual = replay(order, rule)
  assert.deepEqual(actual, { order, rule, displayed, seen, consistent, finished })
  console.log(JSON.stringify(actual))
}
