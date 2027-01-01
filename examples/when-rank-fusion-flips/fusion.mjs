// Zero-dependency rank and score fusion helpers for hybrid retrieval experiments.
// All functions treat input objects and arrays as read-only and reject duplicate
// document IDs within a single ranked list.

export const DEFAULT_EPS = 1e-12

const compareDocId = (a, b) => (a < b ? -1 : a > b ? 1 : 0)

function assertFiniteNumber(value, label) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new TypeError(`${label} must be a finite number, got ${String(value)}`)
  }
}

function validateUniqueList(list, listIndex) {
  if (!Array.isArray(list)) {
    throw new TypeError(`List ${listIndex} must be an array`)
  }
  const seen = new Set()
  for (let i = 0; i < list.length; i++) {
    const id = String(list[i])
    if (seen.has(id)) {
      throw new Error(`Duplicate document id "${id}" in list ${listIndex} at rank ${i + 1}`)
    }
    seen.add(id)
  }
}

function buildUniverseFromLists(lists) {
  const ids = new Set()
  for (let i = 0; i < lists.length; i++) {
    validateUniqueList(lists[i], i)
    for (const rawId of lists[i]) ids.add(String(rawId))
  }
  return [...ids].sort(compareDocId)
}

function toEntries(scoreMap, label) {
  if (!scoreMap || typeof scoreMap !== 'object' || Array.isArray(scoreMap)) {
    throw new TypeError(`${label} must be a plain object mapping docId -> finite score`)
  }
  const entries = Object.entries(scoreMap)
  for (const [id, score] of entries) {
    assertFiniteNumber(score, `${label}["${id}"]`)
  }
  return entries
}

function buildUniverseFromScoreMaps(scoreMaps) {
  if (!Array.isArray(scoreMaps) || scoreMaps.length === 0) {
    throw new TypeError('scoreMaps must be a non-empty array')
  }
  const ids = new Set()
  for (let i = 0; i < scoreMaps.length; i++) {
    const entries = toEntries(scoreMaps[i], `scoreMaps[${i}]`)
    for (const [id] of entries) ids.add(id)
  }
  return [...ids].sort(compareDocId)
}

/**
 * Compute Reciprocal Rank Fusion (RRF) scores across ranked lists.
 * Formula for each present document at 1-based rank r: 1 / (k + r).
 *
 * Options:
 * - k: non-negative smoothing constant (default 60)
 * - absentMode: 'zero' (absent doc gets 0) or 'padded' (absent doc gets 1 / (k + cutoff + 1))
 * - cutoff: integer M >= max list length when absentMode === 'padded' (defaults to max list length)
 */
export function rrfScores(lists, { k = 60, absentMode = 'zero', cutoff } = {}) {
  if (!Array.isArray(lists) || lists.length === 0) {
    throw new TypeError('lists must be a non-empty array')
  }
  assertFiniteNumber(k, 'k')
  if (k < 0) {
    throw new RangeError(`k must be >= 0, got ${k}`)
  }
  if (absentMode !== 'zero' && absentMode !== 'padded') {
    throw new RangeError(`absentMode must be 'zero' or 'padded', got ${String(absentMode)}`)
  }

  const universe = buildUniverseFromLists(lists)
  const maxLen = Math.max(...lists.map(list => list.length))
  let resolvedCutoff = maxLen
  if (cutoff !== undefined) {
    if (!Number.isInteger(cutoff) || cutoff < maxLen) {
      throw new RangeError(`cutoff must be an integer >= max list length (${maxLen}), got ${String(cutoff)}`)
    }
    resolvedCutoff = cutoff
  }

  const absentScore = absentMode === 'padded' ? 1 / (k + resolvedCutoff + 1) : 0
  const rankMaps = lists.map(list => {
    const map = new Map()
    for (let i = 0; i < list.length; i++) {
      map.set(String(list[i]), i + 1)
    }
    return map
  })

  const scores = {}
  for (const id of universe) {
    let total = 0
    for (const rankMap of rankMaps) {
      const rank = rankMap.get(id)
      total += rank === undefined ? absentScore : 1 / (k + rank)
    }
    scores[id] = total
  }
  return scores
}

/**
 * Exact rational RRF computation using BigInt (for integer k >= 0).
 * Eliminates floating-point ambiguity when checking ties or near-ties.
 */
export function rrfExactRationals(lists, { k = 60, absentMode = 'zero', cutoff } = {}) {
  if (!Array.isArray(lists) || lists.length === 0) {
    throw new TypeError('lists must be a non-empty array')
  }
  if (!Number.isInteger(k) || k < 0) {
    throw new RangeError(`Exact rational RRF requires an integer k >= 0, got ${String(k)}`)
  }
  if (absentMode !== 'zero' && absentMode !== 'padded') {
    throw new RangeError(`absentMode must be 'zero' or 'padded', got ${String(absentMode)}`)
  }

  const universe = buildUniverseFromLists(lists)
  const maxLen = Math.max(...lists.map(list => list.length))
  let resolvedCutoff = maxLen
  if (cutoff !== undefined) {
    if (!Number.isInteger(cutoff) || cutoff < maxLen) {
      throw new RangeError(`cutoff must be an integer >= max list length (${maxLen}), got ${String(cutoff)}`)
    }
    resolvedCutoff = cutoff
  }

  const kBig = BigInt(k)
  const absentDenom = absentMode === 'padded' ? kBig + BigInt(resolvedCutoff) + 1n : null
  const rankMaps = lists.map(list => {
    const map = new Map()
    for (let i = 0; i < list.length; i++) {
      map.set(String(list[i]), BigInt(i + 1))
    }
    return map
  })

  const gcd = (a, b) => {
    let x = a < 0n ? -a : a
    let y = b < 0n ? -b : b
    while (y !== 0n) {
      const t = x % y
      x = y
      y = t
    }
    return x
  }

  const scores = {}
  for (const id of universe) {
    let num = 0n
    let den = 1n
    for (const rankMap of rankMaps) {
      const rank = rankMap.get(id)
      const termDen = rank === undefined ? absentDenom : kBig + rank
      if (termDen === null) continue
      const nextNum = num * termDen + den
      const nextDen = den * termDen
      const d = gcd(nextNum, nextDen)
      num = nextNum / d
      den = nextDen / d
    }
    scores[id] = { num, den }
  }
  return scores
}

/**
 * Min-Max normalize each retriever's present scores to [0, 1], then sum.
 * When all present scores in a retriever are equal (max === min), every
 * present document receives 0 so a constant retriever adds no spread.
 * Absent documents receive absentValue (default 0).
 */
export function minMaxSum(scoreMaps, { absentValue = 0 } = {}) {
  assertFiniteNumber(absentValue, 'absentValue')
  const universe = buildUniverseFromScoreMaps(scoreMaps)
  const normalized = scoreMaps.map((scoreMap, idx) => {
    const entries = toEntries(scoreMap, `scoreMaps[${idx}]`)
    const values = entries.map(([, v]) => v)
    const min = values.length > 0 ? Math.min(...values) : 0
    const max = values.length > 0 ? Math.max(...values) : 0
    const span = max - min
    const map = new Map()
    for (const [id, value] of entries) {
      map.set(id, span === 0 ? 0 : (value - min) / span)
    }
    return map
  })

  const scores = {}
  for (const id of universe) {
    let total = 0
    for (const normMap of normalized) {
      total += normMap.has(id) ? normMap.get(id) : absentValue
    }
    scores[id] = total
  }
  return scores
}

/**
 * Z-score standardize each retriever's present scores using population standard
 * deviation sqrt(sum((x - mean)^2) / n), then sum.
 * When std === 0 (single document or all equal scores), every present document
 * receives 0 to avoid division by zero.
 * Absent documents receive absentValue (default 0).
 */
export function zScoreSum(scoreMaps, { absentValue = 0 } = {}) {
  assertFiniteNumber(absentValue, 'absentValue')
  const universe = buildUniverseFromScoreMaps(scoreMaps)
  const standardized = scoreMaps.map((scoreMap, idx) => {
    const entries = toEntries(scoreMap, `scoreMaps[${idx}]`)
    const n = entries.length
    const mean = n > 0 ? entries.reduce((sum, [, v]) => sum + v, 0) / n : 0
    const variance = n > 0 ? entries.reduce((sum, [, v]) => sum + (v - mean) ** 2, 0) / n : 0
    const std = Math.sqrt(variance)
    const map = new Map()
    for (const [id, value] of entries) {
      map.set(id, std === 0 ? 0 : (value - mean) / std)
    }
    return map
  })

  const scores = {}
  for (const id of universe) {
    let total = 0
    for (const zMap of standardized) {
      total += zMap.has(id) ? zMap.get(id) : absentValue
    }
    scores[id] = total
  }
  return scores
}

/**
 * Sum raw scores across retrievers.
 * Absent documents receive absentValue (default 0).
 */
export function rawScoreSum(scoreMaps, { absentValue = 0 } = {}) {
  assertFiniteNumber(absentValue, 'absentValue')
  const universe = buildUniverseFromScoreMaps(scoreMaps)
  const scores = {}
  for (const id of universe) {
    let total = 0
    for (const scoreMap of scoreMaps) {
      total += Object.hasOwn(scoreMap, id) ? scoreMap[id] : absentValue
    }
    scores[id] = total
  }
  return scores
}

/**
 * Rank documents deterministically from a score map while explicitly detecting ties.
 *
 * Tie-breaking order:
 * 1. Descending score (values within eps are treated as exact ties)
 * 2. Optional tieOrder array index (ascending)
 * 3. Lexicographical UTF-16 code-unit order of document id
 */
export function rankWithTies(scoreMap, { tieOrder, eps = DEFAULT_EPS } = {}) {
  const entries = toEntries(scoreMap, 'scoreMap')
  assertFiniteNumber(eps, 'eps')
  if (eps < 0) {
    throw new RangeError(`eps must be >= 0, got ${eps}`)
  }

  const orderIndex = new Map()
  if (tieOrder !== undefined) {
    if (!Array.isArray(tieOrder)) {
      throw new TypeError('tieOrder must be an array of document ids')
    }
    for (let i = 0; i < tieOrder.length; i++) {
      orderIndex.set(String(tieOrder[i]), i)
    }
  }

  const tieCompare = (a, b) => {
    const ia = orderIndex.has(a) ? orderIndex.get(a) : Number.POSITIVE_INFINITY
    const ib = orderIndex.has(b) ? orderIndex.get(b) : Number.POSITIVE_INFINITY
    if (ia !== ib) return ia - ib
    return compareDocId(a, b)
  }

  const sorted = [...entries].sort(([idA, scoreA], [idB, scoreB]) => {
    const diff = scoreB - scoreA
    if (Math.abs(diff) > eps) return diff
    return tieCompare(idA, idB)
  })

  const tieGroups = []
  for (const [id, score] of sorted) {
    const last = tieGroups[tieGroups.length - 1]
    if (last && Math.abs(score - last.score) <= eps) {
      last.ids.push(id)
    } else {
      tieGroups.push({ score, ids: [id] })
    }
  }

  const topIds = tieGroups.length > 0 ? [...tieGroups[0].ids] : []
  const isTopTie = topIds.length > 1
  const ordered = sorted.map(([id]) => id)
  return {
    ordered,
    topIds,
    isTopTie,
    winner: isTopTie ? null : (topIds[0] ?? null),
    tieBrokenWinner: ordered[0] ?? null,
    tieGroups,
    scores: Object.fromEntries(sorted),
  }
}

/**
 * Rank documents using exact BigInt rationals ({ num, den }).
 * Guarantees zero floating-point rounding artifacts in tie detection.
 */
export function rankExactRationals(rationalMap, { tieOrder } = {}) {
  const orderIndex = new Map()
  if (tieOrder !== undefined) {
    if (!Array.isArray(tieOrder)) {
      throw new TypeError('tieOrder must be an array of document ids')
    }
    for (let i = 0; i < tieOrder.length; i++) {
      orderIndex.set(String(tieOrder[i]), i)
    }
  }

  const tieCompare = (a, b) => {
    const ia = orderIndex.has(a) ? orderIndex.get(a) : Number.POSITIVE_INFINITY
    const ib = orderIndex.has(b) ? orderIndex.get(b) : Number.POSITIVE_INFINITY
    if (ia !== ib) return ia - ib
    return compareDocId(a, b)
  }

  const entries = Object.entries(rationalMap)
  const cmpRat = (a, b) => {
    const lhs = a.num * b.den
    const rhs = b.num * a.den
    return lhs > rhs ? 1 : lhs < rhs ? -1 : 0
  }

  const sorted = [...entries].sort(([idA, ratA], [idB, ratB]) => {
    const c = cmpRat(ratB, ratA)
    if (c !== 0) return c
    return tieCompare(idA, idB)
  })

  const tieGroups = []
  for (const [id, rat] of sorted) {
    const last = tieGroups[tieGroups.length - 1]
    if (last && cmpRat(rat, last.rat) === 0) {
      last.ids.push(id)
    } else {
      tieGroups.push({ rat, ids: [id] })
    }
  }

  const topIds = tieGroups.length > 0 ? [...tieGroups[0].ids] : []
  const isTopTie = topIds.length > 1
  const ordered = sorted.map(([id]) => id)
  return {
    ordered,
    topIds,
    isTopTie,
    winner: isTopTie ? null : (topIds[0] ?? null),
    tieBrokenWinner: ordered[0] ?? null,
    tieGroups: tieGroups.map(g => ({
      score: Number(g.rat.num) / Number(g.rat.den),
      exact: `${g.rat.num}/${g.rat.den}`,
      ids: g.ids,
    })),
  }
}

/**
 * Classify how the top-1 outcome changed from ranking A to ranking B,
 * keeping exact ties strictly separate from strict unique-winner flips.
 */
export function compareTopOutcomes(rankA, rankB) {
  if (!rankA.isTopTie && !rankB.isTopTie) {
    return rankA.winner === rankB.winner ? 'same-winner' : 'strict-flip'
  }
  if (!rankA.isTopTie && rankB.isTopTie) return 'winner-to-tie'
  if (rankA.isTopTie && !rankB.isTopTie) return 'tie-to-winner'
  const setA = [...rankA.topIds].sort(compareDocId).join(',')
  const setB = [...rankB.topIds].sort(compareDocId).join(',')
  return setA === setB ? 'same-tie' : 'different-tie'
}

export function ordersEqual(orderA, orderB) {
  if (orderA.length !== orderB.length) return false
  for (let i = 0; i < orderA.length; i++) {
    if (orderA[i] !== orderB[i]) return false
  }
  return true
}

/**
 * Generate all permutations of an array in deterministic lexicographical order.
 */
export function permutations(items) {
  if (items.length <= 1) return [[...items]]
  const result = []
  for (let i = 0; i < items.length; i++) {
    const head = items[i]
    const rest = [...items.slice(0, i), ...items.slice(i + 1)]
    for (const tail of permutations(rest)) {
      result.push([head, ...tail])
    }
  }
  return result
}

export function formatScore(value, digits = 6) {
  return value.toFixed(digits)
}
