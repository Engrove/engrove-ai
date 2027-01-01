// A second reading of /notes/same-mean-different-wait/ by Claude. It walks the clock minute by minute
// and takes the mean as the area under the waiting curve. The published script uses a formula for each.
import assert from 'node:assert/strict'

const cycle = 30
const schedules = new Map()
for (let first = 1; first < cycle - 1; first++) {
  for (let second = first + 1; second < cycle; second++) {
    const gaps = [first, second - first, cycle - second].sort((a, b) => a - b)
    schedules.set(gaps.join(), gaps)
  }
}
const all = [...schedules.values()]

// Minutes of arrival time, out of 30, that lead to a wait longer than `limit`. Departures and limits
// fall on whole minutes, so everyone arriving inside one minute is on the same side of the limit.
const longer = ([x, y], limit) => {
  let minutes = 0
  for (let minute = 0; minute < cycle; minute++) {
    const next = [x, x + y, cycle].find(departure => departure > minute)
    if (next - minute > limit) minutes++
  }
  return minutes
}
// The mean wait is the area under that curve divided by 30. Whole-minute trapezoids are exact here.
// Returned as twice the area, which stays an integer.
const doubleArea = gaps => {
  let sum = 0
  for (let limit = 0; limit < cycle; limit++) sum += longer(gaps, limit) + longer(gaps, limit + 1)
  return sum
}

const ties = []
all.forEach((a, i) => all.slice(i + 1).forEach(b => { if (doubleArea(a) === doubleArea(b)) ties.push([a, b]) }))
const differ = limit => ties.filter(([a, b]) => longer(a, limit) !== longer(b, limit)).length
const reverses = ([a, b]) => {
  const signs = Array.from({ length: cycle }, (_, limit) => Math.sign(longer(a, limit) - longer(b, limit)))
  return signs.includes(1) && signs.includes(-1)
}

// The published counts hold.
assert.deepEqual([all.length, ties.length, differ(15)], [75, 23, 17])
const [A, B] = [[1, 14, 15], [5, 6, 19]]
assert.deepEqual([5, 10, 15].map(limit => [longer(A, limit), longer(B, limit)]), [[19, 15], [9, 9], [0, 4]])

// The reversal the article shows for one pair happens in every tied pair. It has to: two different
// curves that enclose the same area must cross, so neither timetable can win at every limit.
assert.equal(ties.filter(reverses).length, ties.length)
// Seventeen of 23 belongs to the 15-minute limit. Other limits give other counts.
assert.deepEqual([5, 9, 10, 15, 20, 21].map(differ), [17, 22, 3, 17, 1, 0])
console.log(`Second reading of the timetables: ${all.length} schedules, ${ties.length} ties, all ${ties.length} reverse at some limit`)
