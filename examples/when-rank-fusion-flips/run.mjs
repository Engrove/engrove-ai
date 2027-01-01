// Reproducible rank and score fusion experiments (zero external dependencies).
// Usage:
//   node examples/when-rank-fusion-flips/run.mjs
//   node examples/when-rank-fusion-flips/run.mjs --json
//   node examples/when-rank-fusion-flips/run.mjs --check
//   node examples/when-rank-fusion-flips/run.mjs --fault

import assert from 'node:assert/strict'
import {
  rrfScores,
  rrfExactRationals,
  minMaxSum,
  zScoreSum,
  rawScoreSum,
  rankWithTies,
  rankExactRationals,
  compareTopOutcomes,
  ordersEqual,
  permutations,
  formatScore,
} from './fusion.mjs'

const round6 = value => Number(value.toFixed(6))

function tieGroupSignature(rankResult) {
  return rankResult.tieGroups.map(g => [...g.ids].sort().join(',')).join('|')
}

function roundScoreMap(scoreMap) {
  return Object.fromEntries(
    Object.entries(scoreMap).map(([id, score]) => [id, round6(score)])
  )
}

// ---------------------------------------------------------------------------
// Experiment A: Exhaustive N=5 permutation sweep over RRF constant k
// ---------------------------------------------------------------------------
function runExperimentA() {
  const listA = ['0', '1', '2', '3', '4']
  const allB = permutations(listA)
  const kValues = [1, 10, 60, 1000]
  const sanityK = 0

  const topTieCounts = {}
  let floatVsExactMismatches = 0

  // Precompute exact rational and float rankings for every (k, perm).
  const rankedByK = {}
  for (const k of [sanityK, ...kValues]) {
    let topTies = 0
    const entries = allB.map(listB => {
      const exact = rankExactRationals(
        rrfExactRationals([listA, listB], { k }),
        { tieOrder: listA }
      )
      const flt = rankWithTies(
        rrfScores([listA, listB], { k }),
        { tieOrder: listA }
      )
      if (!ordersEqual(exact.ordered, flt.ordered) || exact.isTopTie !== flt.isTopTie) {
        floatVsExactMismatches++
      }
      if (exact.isTopTie) topTies++
      return { listB, exact, flt }
    })
    rankedByK[k] = entries
    topTieCounts[String(k)] = { ties: topTies, total: allB.length }
  }

  const pairSummaries = []
  const allK = [sanityK, ...kValues]
  for (let i = 0; i < allK.length; i++) {
    for (let j = i + 1; j < allK.length; j++) {
      const k1 = allK[i]
      const k2 = allK[j]
      const counts = {
        sameWinner: 0,
        strictFlip: 0,
        winnerToTie: 0,
        tieToWinner: 0,
        sameTie: 0,
        differentTie: 0,
      }
      let fullOrderMismatches = 0
      let tieGroupMismatches = 0
      const strictFlipExamples = []

      for (let idx = 0; idx < allB.length; idx++) {
        const a = rankedByK[k1][idx]
        const b = rankedByK[k2][idx]
        const outcome = compareTopOutcomes(a.exact, b.exact)
        if (outcome === 'same-winner') counts.sameWinner++
        else if (outcome === 'strict-flip') counts.strictFlip++
        else if (outcome === 'winner-to-tie') counts.winnerToTie++
        else if (outcome === 'tie-to-winner') counts.tieToWinner++
        else if (outcome === 'same-tie') counts.sameTie++
        else if (outcome === 'different-tie') counts.differentTie++

        if (!ordersEqual(a.exact.ordered, b.exact.ordered)) fullOrderMismatches++
        if (tieGroupSignature(a.exact) !== tieGroupSignature(b.exact)) tieGroupMismatches++

        if (outcome === 'strict-flip' && k1 >= 1 && k2 === 60 && strictFlipExamples.length < 4) {
          strictFlipExamples.push({
            listA: [...listA],
            listB: [...a.listB],
            k1Winner: a.exact.winner,
            k2Winner: b.exact.winner,
            k1Order: [...a.exact.ordered],
            k2Order: [...b.exact.ordered],
            k1Scores: roundScoreMap(a.flt.scores),
            k2Scores: roundScoreMap(b.flt.scores),
          })
        }
      }

      pairSummaries.push({
        k1,
        k2,
        total: allB.length,
        ...counts,
        fullOrderMismatches,
        tieGroupMismatches,
        ...(strictFlipExamples.length > 0 ? { strictFlipExamples } : {}),
      })
    }
  }

  // Verify the illustrative N=4 cyclic-shift pair [A,B,C,D] vs [B,C,D,A].
  const n4A = ['A', 'B', 'C', 'D']
  const n4B = ['B', 'C', 'D', 'A']
  const n4Check = [sanityK, ...kValues].map(k => {
    const exact = rankExactRationals(rrfExactRationals([n4A, n4B], { k }), { tieOrder: n4A })
    const flt = rankWithTies(rrfScores([n4A, n4B], { k }), { tieOrder: n4A })
    return {
      k,
      winner: exact.winner,
      isTopTie: exact.isTopTie,
      ordered: exact.ordered,
      scores: roundScoreMap(flt.scores),
      exactTopScore: exact.tieGroups[0].exact,
    }
  })

  // Find the exact k threshold between 1 and 10 where strict flips first appear on N=5.
  const thresholdSweep = []
  for (let k = 1; k <= 10; k++) {
    let strictFlip = 0
    let tieToWinner = 0
    let differentTie = 0
    for (let idx = 0; idx < allB.length; idx++) {
      const r1 = rankedByK[1][idx].exact
      const rk = rankExactRationals(rrfExactRationals([listA, allB[idx]], { k }), { tieOrder: listA })
      const out = compareTopOutcomes(r1, rk)
      if (out === 'strict-flip') strictFlip++
      else if (out === 'tie-to-winner') tieToWinner++
      else if (out === 'different-tie') differentTie++
    }
    thresholdSweep.push({ kFrom: 1, kTo: k, strictFlip, tieToWinner, differentTie, total: allB.length })
  }

  return {
    listA,
    totalPermutations: allB.length,
    kValues,
    sanityK,
    floatVsExactMismatches,
    topTieCounts,
    pairSummaries,
    thresholdSweep,
    n4CyclicCheck: {
      listA: n4A,
      listB: n4B,
      flipsAcrossK: new Set(n4Check.map(r => r.winner)).size > 1,
      rows: n4Check,
    },
  }
}

// ---------------------------------------------------------------------------
// Experiment B: Top-M truncation trap (absent = 0 vs padded 1/(k+M+1))
// ---------------------------------------------------------------------------
function runExperimentB() {
  const kValues = [1, 10, 60, 1000]
  const cutoffs = [3, 5, 10, 20]

  const buildTopMLists = (M, rA, rB) => {
    const listA = Array.from({ length: M }, (_, i) => `a_filler_${i + 1}`)
    const listB = Array.from({ length: M }, (_, i) => `b_filler_${i + 1}`)
    listA[0] = 'solo_1'
    if (rA < 2) throw new RangeError('Rank 1 in list A belongs to solo_1')
    listA[rA - 1] = 'both_r'
    listB[rB - 1] = 'both_r'
    return [listA, listB]
  }

  // Exact symmetric crossover: compare (1, absent) vs (r, r) for r = 2..M.
  const crossoverRows = []
  for (const k of kValues) {
    for (const M of cutoffs) {
      let maxRZero = 0
      let maxRPadded = 0
      let zeroPairWins = 0
      let zeroTies = 0
      let paddedPairWins = 0
      let paddedTies = 0
      let strictFlip = 0
      let tieToOne = 0
      let otherTransition = 0

      // Exact rational comparison using BigInt to avoid any floating-point ambiguity.
      const kB = BigInt(k)
      const mB = BigInt(M)
      const cmp = (n1, d1, n2, d2) => {
        const l = n1 * d2
        const r = n2 * d1
        return l > r ? 1 : l < r ? -1 : 0
      }

      for (let r = 2; r <= M; r++) {
        const rB = BigInt(r)
        // solo (1, absent): zero -> 1/(k+1); padded -> 1/(k+1) + 1/(k+M+1)
        const s1zN = 1n
        const s1zD = kB + 1n
        const s1pN = (kB + mB + 1n) + (kB + 1n)
        const s1pD = (kB + 1n) * (kB + mB + 1n)
        // both (r, r): 2/(k+r)
        const srN = 2n
        const srD = kB + rB

        const cZ = cmp(srN, srD, s1zN, s1zD)
        const cP = cmp(srN, srD, s1pN, s1pD)
        const outZ = cZ > 0 ? 'pair' : cZ < 0 ? 'solo' : 'tie'
        const outP = cP > 0 ? 'pair' : cP < 0 ? 'solo' : 'tie'

        if (outZ === 'pair') { maxRZero = r; zeroPairWins++ }
        else if (outZ === 'tie') zeroTies++

        if (outP === 'pair') { maxRPadded = r; paddedPairWins++ }
        else if (outP === 'tie') paddedTies++

        if (outZ === 'pair' && outP === 'solo') strictFlip++
        else if (outZ === 'tie' && outP === 'solo') tieToOne++
        else if (outZ !== outP) otherTransition++
      }

      const theoryZeroMaxR = k + 1
      const theoryPaddedUpperBound = (2 * (k + 1) * (k + M + 1)) / (2 * k + M + 2) - k

      crossoverRows.push({
        k,
        M,
        maxRZeroInTopM: maxRZero,
        theoryZeroMaxR,
        maxRPaddedInTopM: maxRPadded,
        theoryPaddedUpperBound: Number(theoryPaddedUpperBound.toFixed(4)),
        zeroPairWins,
        zeroTies,
        paddedPairWins,
        paddedTies,
        strictFlip,
        tieToOne,
        otherTransition,
        totalRanksChecked: M - 1,
      })
    }
  }

  // Verify the canonical k=60, M=10 fixture through rrfScores() directly.
  const [soloListA, soloListB] = buildTopMLists(10, 10, 10)
  const k60m10Zero = rrfScores([soloListA, soloListB], { k: 60, absentMode: 'zero', cutoff: 10 })
  const k60m10Pad = rrfScores([soloListA, soloListB], { k: 60, absentMode: 'padded', cutoff: 10 })
  const k60m10ZeroRank = rankWithTies({ solo_1: k60m10Zero.solo_1, both_r: k60m10Zero.both_r })
  const k60m10PadRank = rankWithTies({ solo_1: k60m10Pad.solo_1, both_r: k60m10Pad.both_r })

  // Asymmetric 9x10 rank pair grid for k=60, M=10: (1, absent) vs (rA, rB).
  const gridM = 10
  const gridK = 60
  const gridResults = {
    k: gridK,
    M: gridM,
    totalPairs: (gridM - 1) * gridM,
    zeroPairWins: 0,
    zeroTies: 0,
    zeroSoloWins: 0,
    paddedPairWins: 0,
    paddedTies: 0,
    paddedSoloWins: 0,
    strictFlipsZeroToPadded: 0,
    tieTransitions: 0,
  }
  const kB = BigInt(gridK)
  const mB = BigInt(gridM)
  const cmp = (n1, d1, n2, d2) => (n1 * d2 > n2 * d1 ? 1 : n1 * d2 < n2 * d1 ? -1 : 0)
  const s1zN = 1n, s1zD = kB + 1n
  const s1pN = 2n * kB + mB + 2n, s1pD = (kB + 1n) * (kB + mB + 1n)
  for (let rA = 2; rA <= gridM; rA++) {
    for (let rB = 1; rB <= gridM; rB++) {
      const n = (kB + BigInt(rB)) + (kB + BigInt(rA))
      const d = (kB + BigInt(rA)) * (kB + BigInt(rB))
      const cZ = cmp(n, d, s1zN, s1zD)
      const cP = cmp(n, d, s1pN, s1pD)
      const lists = buildTopMLists(gridM, rA, rB)
      for (const [absentMode, expected] of [['zero', cZ], ['padded', cP]]) {
        const exact = rrfExactRationals(lists, { k: gridK, cutoff: gridM, absentMode })
        assert.equal(cmp(exact.both_r.num, exact.both_r.den, exact.solo_1.num, exact.solo_1.den), expected)
      }
      if (cZ > 0) gridResults.zeroPairWins++
      else if (cZ === 0) gridResults.zeroTies++
      else gridResults.zeroSoloWins++

      if (cP > 0) gridResults.paddedPairWins++
      else if (cP === 0) gridResults.paddedTies++
      else gridResults.paddedSoloWins++

      if (cZ > 0 && cP < 0) gridResults.strictFlipsZeroToPadded++
      else if (cZ !== cP) gridResults.tieTransitions++
    }
  }

  return {
    kValues,
    cutoffs,
    crossoverRows,
    canonicalFixture: {
      k: 60,
      M: 10,
      soloRankA: 1,
      soloRankB: 'absent',
      bothRankA: 10,
      bothRankB: 10,
      zero: {
        winner: k60m10ZeroRank.winner,
        soloScore: round6(k60m10Zero.solo_1),
        bothScore: round6(k60m10Zero.both_r),
      },
      padded: {
        winner: k60m10PadRank.winner,
        soloScore: round6(k60m10Pad.solo_1),
        bothScore: round6(k60m10Pad.both_r),
      },
    },
    asymmetricGrid: gridResults,
  }
}

// ---------------------------------------------------------------------------
// Experiment C: Outlier score collapse (lexical BM25 spike)
// ---------------------------------------------------------------------------
function runExperimentC() {
  const baseLex = { d0: 10.0, d1: 9.0, d2: 7.5, d3: 5.0, d4: 3.0 }
  const baseDense = { d0: 0.72, d1: 0.65, d2: 0.90, d3: 0.85, d4: 0.40 }
  const multipliers = [1, 2, 5, 10]

  const lexOrderFromScores = scoreMap => rankWithTies(scoreMap).ordered
  const denseList = lexOrderFromScores(baseDense)

  const baselineRows = multipliers.map(mult => {
    const lex = { ...baseLex, d0: baseLex.d0 * mult }
    const lexList = lexOrderFromScores(lex)
    const vals = Object.values(lex).sort((a, b) => b - a)
    const span = vals[0] - vals[vals.length - 1]
    const normGap23 = (vals[1] - vals[2]) / span
    const normGap34 = (vals[2] - vals[3]) / span
    const normGap45 = (vals[3] - vals[4]) / span

    const rrf = rankWithTies(rrfScores([lexList, denseList], { k: 60 }))
    const mm = rankWithTies(minMaxSum([lex, baseDense]))
    const zs = rankWithTies(zScoreSum([lex, baseDense]))
    const raw = rankWithTies(rawScoreSum([lex, baseDense]))

    return {
      multiplier: mult,
      lexTopScore: lex.d0,
      lexSpan: span,
      lexNormalizedGaps: {
        rank2to3: round6(normGap23),
        rank3to4: round6(normGap34),
        rank4to5: round6(normGap45),
      },
      rrf60: { winner: rrf.winner, isTopTie: rrf.isTopTie, topIds: rrf.topIds, ordered: rrf.ordered, scores: roundScoreMap(rrf.scores) },
      minMax: { winner: mm.winner, isTopTie: mm.isTopTie, topIds: mm.topIds, ordered: mm.ordered, scores: roundScoreMap(mm.scores) },
      zScore: { winner: zs.winner, isTopTie: zs.isTopTie, topIds: zs.topIds, ordered: zs.ordered, scores: roundScoreMap(zs.scores) },
      rawSum: { winner: raw.winner, isTopTie: raw.isTopTie, topIds: raw.topIds, ordered: raw.ordered, scores: roundScoreMap(raw.scores) },
    }
  })

  // Systematic grid over 8 dense-lead profiles × 4 lexical spike multipliers.
  const denseLeads = [0.05, 0.10, 0.15, 0.20, 0.25, 0.30, 0.35, 0.40]
  const gridByMultiplier = multipliers.map(mult => {
    const stats = {
      multiplier: mult,
      totalProfiles: denseLeads.length,
      rrf60: { topFlipsVs1x: 0, orderFlipsVs1x: 0, d2Wins: 0 },
      minMax: { topFlipsVs1x: 0, orderFlipsVs1x: 0, d2Wins: 0 },
      zScore: { topFlipsVs1x: 0, orderFlipsVs1x: 0, d2Wins: 0 },
      rawSum: { topFlipsVs1x: 0, orderFlipsVs1x: 0, d2Wins: 0 },
    }
    for (const lead of denseLeads) {
      const lex1 = { ...baseLex }
      const lexM = { ...baseLex, d0: baseLex.d0 * mult }
      const dense = { d0: round6(0.90 - lead), d1: 0.65, d2: 0.90, d3: 0.85, d4: 0.40 }
      const listL1 = lexOrderFromScores(lex1)
      const listLM = lexOrderFromScores(lexM)
      const listD = lexOrderFromScores(dense)

      const pairs = [
        ['rrf60', rankWithTies(rrfScores([listL1, listD], { k: 60 })), rankWithTies(rrfScores([listLM, listD], { k: 60 }))],
        ['minMax', rankWithTies(minMaxSum([lex1, dense])), rankWithTies(minMaxSum([lexM, dense]))],
        ['zScore', rankWithTies(zScoreSum([lex1, dense])), rankWithTies(zScoreSum([lexM, dense]))],
        ['rawSum', rankWithTies(rawScoreSum([lex1, dense])), rankWithTies(rawScoreSum([lexM, dense]))],
      ]
      for (const [name, r1, rM] of pairs) {
        if (compareTopOutcomes(r1, rM) === 'strict-flip') stats[name].topFlipsVs1x++
        if (!ordersEqual(r1.ordered, rM.ordered)) stats[name].orderFlipsVs1x++
        if (rM.winner === 'd2') stats[name].d2Wins++
      }
    }
    return stats
  })

  return {
    baseLex,
    baseDense,
    multipliers,
    gapCompressionFactor10x: round6(baselineRows[0].lexNormalizedGaps.rank2to3 / baselineRows[3].lexNormalizedGaps.rank2to3),
    exactSpanRatio10x: round6(baselineRows[3].lexSpan / baselineRows[0].lexSpan),
    baselineRows,
    denseLeads,
    gridByMultiplier,
  }
}

// ---------------------------------------------------------------------------
// Experiment D: Strongest counterexample (score-margin blindness)
// ---------------------------------------------------------------------------
function runExperimentD() {
  // Grid D1: 2 documents, Retriever A strongly favors X, Retriever B mildly favors Y.
  const pVals = [0.55, 0.60, 0.65, 0.70, 0.75, 0.80, 0.85, 0.90, 0.95, 0.99]
  const qVals = [0.51, 0.52, 0.53, 0.54, 0.55, 0.56, 0.57, 0.58, 0.59, 0.60]
  const twoDoc = { total: 0, rrfTies: 0, minMaxTies: 0, zScoreTies: 0, rawX: 0, rawY: 0, rawTies: 0 }
  for (const p of pVals) {
    for (const q of qVals) {
      twoDoc.total++
      const retA = { X: p, Y: round6(1 - p) }
      const retB = { Y: q, X: round6(1 - q) }
      const rrf = rankWithTies(rrfScores([['X', 'Y'], ['Y', 'X']], { k: 60 }))
      const mm = rankWithTies(minMaxSum([retA, retB]))
      const zs = rankWithTies(zScoreSum([retA, retB]))
      const raw = rankWithTies(rawScoreSum([retA, retB]))
      if (rrf.isTopTie) twoDoc.rrfTies++
      if (mm.isTopTie) twoDoc.minMaxTies++
      if (zs.isTopTie) twoDoc.zScoreTies++
      if (raw.winner === 'X') twoDoc.rawX++
      else if (raw.winner === 'Y') twoDoc.rawY++
      else twoDoc.rawTies++
    }
  }

  // Grid D2: 3 documents, Retriever A strongly favors X >> Y > Z,
  // Retriever B mildly favors Y > Z > X with narrow spread.
  const aConf = [0.60, 0.65, 0.70, 0.75, 0.80, 0.85, 0.90, 0.95, 0.99]
  const bTop = [0.52, 0.54, 0.56, 0.58, 0.60]
  const bSpread = [0.02, 0.04, 0.06, 0.08, 0.10]
  const threeDoc = {
    total: 0,
    rrfX: 0, rrfY: 0, rrfTies: 0,
    minMaxX: 0, minMaxY: 0, minMaxTies: 0,
    zScoreX: 0, zScoreY: 0, zScoreTies: 0,
    rawX: 0, rawY: 0, rawTies: 0,
    exampleProfile: null,
  }

  for (const p of aConf) {
    for (const yB of bTop) {
      for (const s of bSpread) {
        threeDoc.total++
        const retA = { X: p, Y: round6((1 - p) * 0.7), Z: round6((1 - p) * 0.3) }
        const retB = { Y: yB, Z: round6(yB - s / 2), X: round6(yB - s) }
        const rrf = rankWithTies(rrfScores([['X', 'Y', 'Z'], ['Y', 'Z', 'X']], { k: 60 }))
        const mm = rankWithTies(minMaxSum([retA, retB]))
        const zs = rankWithTies(zScoreSum([retA, retB]))
        const raw = rankWithTies(rawScoreSum([retA, retB]))

        if (rrf.isTopTie) threeDoc.rrfTies++
        else if (rrf.winner === 'X') threeDoc.rrfX++
        else if (rrf.winner === 'Y') threeDoc.rrfY++

        if (mm.isTopTie) threeDoc.minMaxTies++
        else if (mm.winner === 'X') threeDoc.minMaxX++
        else if (mm.winner === 'Y') threeDoc.minMaxY++

        if (zs.isTopTie) threeDoc.zScoreTies++
        else if (zs.winner === 'X') threeDoc.zScoreX++
        else if (zs.winner === 'Y') threeDoc.zScoreY++

        if (raw.isTopTie) threeDoc.rawTies++
        else if (raw.winner === 'X') threeDoc.rawX++
        else if (raw.winner === 'Y') threeDoc.rawY++

        if (p === 0.99 && yB === 0.56 && s === 0.04) {
          threeDoc.exampleProfile = {
            retA,
            retB,
            rrf60: { winner: rrf.winner, scores: roundScoreMap(rrf.scores) },
            minMax: { winner: mm.winner, scores: roundScoreMap(mm.scores) },
            zScore: { winner: zs.winner, scores: roundScoreMap(zs.scores) },
            rawSum: { winner: raw.winner, scores: roundScoreMap(raw.scores) },
          }
        }
      }
    }
  }

  // Bonus single profile where RRF ties while Min-Max & raw sum both pick X.
  const bSecondA = { X: 0.99, Y: 0.05, Z: 0.01 }
  const bSecondB = { Y: 0.55, X: 0.53, Z: 0.51 }
  const tieVsMargin = {
    retA: bSecondA,
    retB: bSecondB,
    rrf60: {
      isTopTie: rankWithTies(rrfScores([['X', 'Y', 'Z'], ['Y', 'X', 'Z']], { k: 60 })).isTopTie,
      topIds: rankWithTies(rrfScores([['X', 'Y', 'Z'], ['Y', 'X', 'Z']], { k: 60 })).topIds,
      scores: roundScoreMap(rrfScores([['X', 'Y', 'Z'], ['Y', 'X', 'Z']], { k: 60 })),
    },
    minMax: {
      winner: rankWithTies(minMaxSum([bSecondA, bSecondB])).winner,
      scores: roundScoreMap(minMaxSum([bSecondA, bSecondB])),
    },
    rawSum: {
      winner: rankWithTies(rawScoreSum([bSecondA, bSecondB])).winner,
      scores: roundScoreMap(rawScoreSum([bSecondA, bSecondB])),
    },
  }

  return { twoDoc, threeDoc, tieVsMargin }
}

// ---------------------------------------------------------------------------
// Negative tests (identical lists, single doc, std === 0, duplicate rejection)
// ---------------------------------------------------------------------------
function runNegativeTests() {
  const sameList = ['doc0', 'doc1', 'doc2', 'doc3', 'doc4']
  const sameScores = { doc0: 0.95, doc1: 0.80, doc2: 0.60, doc3: 0.35, doc4: 0.10 }
  const allK = [0, 1, 10, 60, 1000]

  let identicalChecks = 0
  let identicalMismatches = 0
  for (const k of allK) {
    const rZero = rankWithTies(rrfScores([sameList, sameList], { k, absentMode: 'zero' }))
    const rPad = rankWithTies(rrfScores([sameList, sameList], { k, absentMode: 'padded', cutoff: 5 }))
    identicalChecks += 2
    if (!ordersEqual(rZero.ordered, sameList) || rZero.isTopTie) identicalMismatches++
    if (!ordersEqual(rPad.ordered, sameList) || rPad.isTopTie) identicalMismatches++
  }
  for (const fn of [minMaxSum, zScoreSum, rawScoreSum]) {
    const ranked = rankWithTies(fn([sameScores, sameScores]))
    identicalChecks++
    if (!ordersEqual(ranked.ordered, sameList) || ranked.isTopTie) identicalMismatches++
  }

  // Single-document lists.
  const singleRrf = rrfScores([['only'], ['only']], { k: 60 })
  const singleMm = minMaxSum([{ only: 0.42 }, { only: 0.42 }])
  const singleZ = zScoreSum([{ only: 0.42 }, { only: 0.42 }])
  const singleRaw = rawScoreSum([{ only: 0.42 }, { only: 0.42 }])
  assert.equal(rankWithTies(singleRrf).winner, 'only')
  assert.equal(singleMm.only, 0)
  assert.equal(singleZ.only, 0)
  assert.equal(round6(singleRaw.only), 0.84)

  // All-equal scores (std === 0 in Z-score, span === 0 in Min-Max).
  const flatScores = { a: 5, b: 5, c: 5 }
  const flatZ = zScoreSum([flatScores, flatScores])
  const flatMm = minMaxSum([flatScores, flatScores])
  assert.deepEqual(flatZ, { a: 0, b: 0, c: 0 })
  assert.deepEqual(flatMm, { a: 0, b: 0, c: 0 })
  assert.equal(rankWithTies(flatZ).isTopTie, true)

  // Duplicate-document validation must throw.
  let duplicateRejected = false
  try {
    rrfScores([['a', 'b', 'a'], ['b', 'a']], { k: 60 })
  } catch (err) {
    duplicateRejected = /Duplicate document id/.test(err.message)
  }
  assert.equal(duplicateRejected, true, 'Duplicate doc id in a single list must be rejected')

  // Negative k and invalid absentMode must throw.
  assert.throws(() => rrfScores([['a']], { k: -1 }), RangeError)
  assert.throws(() => rrfScores([['a']], { k: 60, absentMode: 'invalid' }), RangeError)
  assert.throws(() => rrfScores([['a', 'b']], { k: 60, absentMode: 'padded', cutoff: 1 }), RangeError)

  return {
    identicalChecks,
    identicalMismatches,
    singleDocPassed: true,
    flatScoreStdZeroPassed: true,
    duplicateRejected,
    invalidParamsRejected: true,
  }
}

// ---------------------------------------------------------------------------
// Evaluate the 3 pre-experiment predictions strictly against actual numbers
// ---------------------------------------------------------------------------
function evaluatePredictions(expA, expB, expC) {
  const k1k60 = expA.pairSummaries.find(p => p.k1 === 1 && p.k2 === 60)
  const k10k60 = expA.pairSummaries.find(p => p.k1 === 10 && p.k2 === 60)
  const k60k1000 = expA.pairSummaries.find(p => p.k1 === 60 && p.k2 === 1000)
  const c10 = expC.gridByMultiplier.find(g => g.multiplier === 10)
  const b60m10 = expB.crossoverRows.find(r => r.k === 60 && r.M === 10)

  return [
    {
      id: 1,
      prediction: 'With k=60 and M=10, a doc ranked #1 in List A and absent from List B loses to a doc ranked #10 in both lists when missing gets 0.',
      verdict: expB.canonicalFixture.zero.winner === 'both_r' && expB.canonicalFixture.padded.winner === 'solo_1'
        ? 'HELD'
        : 'FALSIFIED',
      evidence: `zero: solo_1=${expB.canonicalFixture.zero.soloScore} vs both_10=${expB.canonicalFixture.zero.bothScore} (winner ${expB.canonicalFixture.zero.winner}; beats solo on ${expB.asymmetricGrid.zeroPairWins}/${expB.asymmetricGrid.totalPairs} pairs); padded: solo_1=${expB.canonicalFixture.padded.soloScore} vs both_10=${expB.canonicalFixture.padded.bothScore} (winner ${expB.canonicalFixture.padded.winner}; max r*=${b60m10.maxRPaddedInTopM}, flips ${expB.asymmetricGrid.strictFlipsZeroToPadded}/${expB.asymmetricGrid.totalPairs} pairs).`,
    },
    {
      id: 2,
      prediction: 'Sweeping k in {1, 10, 60, 1000} flips the strict #1 winner on identical N=5 pairs (and on N=4 [A,B,C,D] vs [B,C,D,A]).',
      verdict: k1k60.strictFlip > 0 && !expA.n4CyclicCheck.flipsAcrossK
        ? 'PARTIALLY HELD'
        : k1k60.strictFlip > 0 ? 'HELD' : 'FALSIFIED',
      evidence: `N=5 exhaustive: k=1->60 produces ${k1k60.strictFlip}/120 strict flips, ${k1k60.tieToWinner}/120 tie-to-winner transitions, ${k1k60.differentTie}/120 different-tie transitions; k=10->60 produces ${k10k60.strictFlip}/120 and k=60->1000 produces ${k60k1000.strictFlip}/120. On N=4 [A,B,C,D] vs [B,C,D,A], B wins strictly for every k in {0,1,10,60,1000}.`,
    },
    {
      id: 3,
      prediction: 'Injecting a 10x lexical outlier collapses Min-Max margins for ranks #2..#N and inverts rankings vs the outlier-free baseline.',
      verdict: c10.minMax.orderFlipsVs1x === c10.totalProfiles && c10.minMax.topFlipsVs1x > 0
        ? 'HELD'
        : 'FALSIFIED',
      evidence: `At 10x, lexical span grows ${expC.exactSpanRatio10x}x (7 -> 97) and normalized #2->#3 gap drops from ${expC.baselineRows[0].lexNormalizedGaps.rank2to3} to ${expC.baselineRows[3].lexNormalizedGaps.rank2to3}. Min-Max flips full order on ${c10.minMax.orderFlipsVs1x}/${c10.totalProfiles} profiles and strict #1 winner on ${c10.minMax.topFlipsVs1x}/${c10.totalProfiles} (all 5 where d2 won at 1x); RRF (k=60) flips ${c10.rrf60.orderFlipsVs1x}/${c10.totalProfiles}.`,
    },
  ]
}

function buildReport() {
  const experimentA = runExperimentA()
  const experimentB = runExperimentB()
  const experimentC = runExperimentC()
  const experimentD = runExperimentD()
  const negativeTests = runNegativeTests()
  const predictions = evaluatePredictions(experimentA, experimentB, experimentC)
  return {
    experimentA,
    experimentB,
    experimentC,
    experimentD,
    negativeTests,
    predictions,
  }
}

function runChecks(report) {
  const { experimentA: a, experimentB: b, experimentC: c, experimentD: d, negativeTests: neg } = report

  assert.equal(a.totalPermutations, 120)
  assert.equal(a.floatVsExactMismatches, 0, 'Float RRF (eps=1e-12) must match exact BigInt rational RRF')
  assert.equal(a.topTieCounts['0'].ties, 24)
  assert.equal(a.topTieCounts['1'].ties, 24)
  assert.equal(a.topTieCounts['10'].ties, 18)
  assert.equal(a.topTieCounts['60'].ties, 18)
  assert.equal(a.topTieCounts['1000'].ties, 18)

  const pair = (k1, k2) => a.pairSummaries.find(p => p.k1 === k1 && p.k2 === k2)
  assert.deepEqual(
    [pair(1, 60).strictFlip, pair(1, 60).tieToWinner, pair(1, 60).differentTie, pair(1, 60).fullOrderMismatches, pair(1, 60).tieGroupMismatches],
    [4, 6, 1, 37, 43]
  )
  assert.deepEqual([pair(10, 60).strictFlip, pair(10, 60).fullOrderMismatches], [0, 0])
  assert.deepEqual([pair(60, 1000).strictFlip, pair(60, 1000).fullOrderMismatches], [0, 0])
  assert.deepEqual([pair(0, 1).strictFlip, pair(0, 1).differentTie, pair(0, 1).fullOrderMismatches], [0, 2, 12])
  assert.equal(a.n4CyclicCheck.flipsAcrossK, false)
  assert.ok(a.n4CyclicCheck.rows.every(r => r.winner === 'B' && !r.isTopTie))

  const b60m10 = b.crossoverRows.find(r => r.k === 60 && r.M === 10)
  assert.deepEqual([b60m10.maxRZeroInTopM, b60m10.maxRPaddedInTopM, b60m10.strictFlip], [10, 5, 5])
  assert.equal(b.canonicalFixture.zero.winner, 'both_r')
  assert.equal(b.canonicalFixture.padded.winner, 'solo_1')
  assert.deepEqual(
    [b.asymmetricGrid.zeroPairWins, b.asymmetricGrid.paddedPairWins, b.asymmetricGrid.strictFlipsZeroToPadded],
    [90, 45, 45]
  )

  const c10 = c.gridByMultiplier.find(g => g.multiplier === 10)
  assert.deepEqual(
    [c10.minMax.topFlipsVs1x, c10.minMax.orderFlipsVs1x, c10.zScore.topFlipsVs1x, c10.rrf60.orderFlipsVs1x],
    [5, 8, 5, 0]
  )
  assert.equal(c.baselineRows[0].minMax.winner, 'd2')
  assert.equal(c.baselineRows[3].minMax.winner, 'd0')
  assert.equal(c.baselineRows[0].rrf60.isTopTie, true)
  assert.deepEqual(c.baselineRows[0].rrf60.topIds, ['d0', 'd2'])
  assert.equal(c.baselineRows[3].rrf60.isTopTie, true)
  assert.deepEqual(c.baselineRows[3].rrf60.topIds, ['d0', 'd2'])

  assert.deepEqual([d.twoDoc.total, d.twoDoc.rrfTies, d.twoDoc.minMaxTies, d.twoDoc.zScoreTies, d.twoDoc.rawX, d.twoDoc.rawY, d.twoDoc.rawTies], [100, 100, 100, 100, 93, 5, 2])
  assert.deepEqual([d.threeDoc.total, d.threeDoc.rrfY, d.threeDoc.minMaxY, d.threeDoc.rawX], [225, 225, 225, 225])
  assert.equal(d.tieVsMargin.rrf60.isTopTie, true)
  assert.equal(d.tieVsMargin.minMax.winner, 'X')
  assert.equal(d.tieVsMargin.rawSum.winner, 'X')

  assert.equal(neg.identicalMismatches, 0)
  assert.equal(neg.duplicateRejected, true)
}

function runFaultDemo(report) {
  const { canonicalFixture: fx } = report.experimentB
  console.error('FAULT: Naive top-10 zero-fill reversed the #1 single-list result.')
  console.error(`  Setup: k=${fx.k}, M=${fx.M}. "solo_1" is #1 in List A and absent from List B top-10.`)
  console.error(`         "both_r" is #10 in List A and #10 in List B.`)
  console.error(`  With absent=0:      solo_1=${formatScore(fx.zero.soloScore)} < both_r=${formatScore(fx.zero.bothScore)} -> winner: ${fx.zero.winner}`)
  console.error(`  With padded 1/71:   solo_1=${formatScore(fx.padded.soloScore)} > both_r=${formatScore(fx.padded.bothScore)} -> winner: ${fx.padded.winner}`)
  console.error('  Remediation: pass absentMode="padded" with explicit cutoff=M, or fuse scores before truncation.')
  process.exitCode = 1
}

function printHumanReport(report) {
  const { experimentA: a, experimentB: b, experimentC: c, experimentD: d, negativeTests: neg, predictions } = report
  console.log(`when-rank-fusion-flips (Node.js ${process.version}, zero dependencies, synthetic_fixture)`)
  console.log('')

  console.log('Experiment A — Exhaustive N=5 permutation sweep (List A=[0,1,2,3,4], 5!=120 List B)')
  console.log(`  Float (eps=1e-12) vs exact BigInt rational mismatches: ${a.floatVsExactMismatches}/600`)
  console.log(`  Top-1 exact ties by k: ${Object.entries(a.topTieCounts).map(([k, v]) => `k=${k}:${v.ties}/${v.total}`).join(', ')}`)
  for (const p of a.pairSummaries) {
    if (p.k1 === 0 && p.k2 !== 1) continue
    console.log(
      `  k=${p.k1} -> k=${p.k2}: strictFlip=${p.strictFlip}/${p.total}, tieToWinner=${p.tieToWinner}/${p.total}, ` +
      `winnerToTie=${p.winnerToTie}/${p.total}, diffTie=${p.differentTie}/${p.total}, ` +
      `sameTie=${p.sameTie}/${p.total}, orderDiff=${p.fullOrderMismatches}/${p.total} (tieAware=${p.tieGroupMismatches}/${p.total})`
    )
  }
  const ex = a.pairSummaries.find(p => p.k1 === 1 && p.k2 === 60).strictFlipExamples.slice(0, 2)
  console.log('  Minimal strict-flip examples (k=1 -> k=60):')
  for (const e of ex) {
    console.log(
      `    B=[${e.listB.join(',')}] winner ${e.k1Winner} -> ${e.k2Winner} | ` +
      `k=1 top: ${e.k1Winner}=${formatScore(e.k1Scores[e.k1Winner])}, ${e.k2Winner}=${formatScore(e.k1Scores[e.k2Winner])} | ` +
      `k=60 top: ${e.k2Winner}=${formatScore(e.k2Scores[e.k2Winner])}, ${e.k1Winner}=${formatScore(e.k2Scores[e.k1Winner])}`
    )
  }
  console.log(`  N=4 check [A,B,C,D] vs [B,C,D,A]: flipsAcrossK=${a.n4CyclicCheck.flipsAcrossK} (B wins strictly for all k)`)
  console.log('')

  console.log('Experiment B — Top-M truncation trap (absent=0 vs padded 1/(k+M+1))')
  for (const row of b.crossoverRows) {
    if (row.M !== 10 && row.k !== 60) continue
    console.log(
      `  k=${row.k}, M=${row.M}: maxR*(zero)=${row.maxRZeroInTopM} (theory ${row.theoryZeroMaxR}), ` +
      `maxR*(padded)=${row.maxRPaddedInTopM} (theory <${row.theoryPaddedUpperBound}), ` +
      `zeroPairWins=${row.zeroPairWins}/${row.totalRanksChecked}, paddedPairWins=${row.paddedPairWins}/${row.totalRanksChecked}, ` +
      `strictFlip=${row.strictFlip}/${row.totalRanksChecked}, tieToOne=${row.tieToOne}/${row.totalRanksChecked}`
    )
  }
  const fx = b.canonicalFixture
  console.log(
    `  Canonical k=60, M=10: (1,absent) vs (10,10) -> zero: ${formatScore(fx.zero.soloScore)} vs ${formatScore(fx.zero.bothScore)} (${fx.zero.winner}); ` +
    `padded: ${formatScore(fx.padded.soloScore)} vs ${formatScore(fx.padded.bothScore)} (${fx.padded.winner})`
  )
  const g = b.asymmetricGrid
  console.log(
    `  Asymmetric 2..10 x 1..10 grid vs (1,absent): zero pairWins=${g.zeroPairWins}/${g.totalPairs}, ` +
    `padded pairWins=${g.paddedPairWins}/${g.totalPairs}, strictFlips=${g.strictFlipsZeroToPadded}/${g.totalPairs}`
  )
  console.log('')

  console.log('Experiment C — Outlier score collapse (lexical BM25 spike on d0)')
  for (const r of c.baselineRows) {
    const fmt = m => `${m.ordered.join('>')}${m.isTopTie ? ` [tie:${m.topIds.join('=')}]` : ''}`
    console.log(
      `  ${r.multiplier}x (d0=${r.lexTopScore}, span=${r.lexSpan}, gap23=${formatScore(r.lexNormalizedGaps.rank2to3, 4)}): ` +
      `RRF=${fmt(r.rrf60)} | MM=${fmt(r.minMax)} | Z=${fmt(r.zScore)} | RAW=${fmt(r.rawSum)}`
    )
  }
  for (const gRow of c.gridByMultiplier) {
    console.log(
      `  Grid ${gRow.multiplier}x: MM topFlip=${gRow.minMax.topFlipsVs1x}/${gRow.totalProfiles}, orderFlip=${gRow.minMax.orderFlipsVs1x}/${gRow.totalProfiles} | ` +
      `Z topFlip=${gRow.zScore.topFlipsVs1x}/${gRow.totalProfiles}, orderFlip=${gRow.zScore.orderFlipsVs1x}/${gRow.totalProfiles} | ` +
      `RRF orderFlip=${gRow.rrf60.orderFlipsVs1x}/${gRow.totalProfiles}`
    )
  }
  console.log('')

  console.log('Experiment D — Strongest counterexample (score-margin blindness)')
  console.log(
    `  2-doc grid (${d.twoDoc.total}): RRF ties=${d.twoDoc.rrfTies}/${d.twoDoc.total}, ` +
    `Min-Max ties=${d.twoDoc.minMaxTies}/${d.twoDoc.total}, Z ties=${d.twoDoc.zScoreTies}/${d.twoDoc.total}, ` +
    `rawSum X=${d.twoDoc.rawX}, Y=${d.twoDoc.rawY}, tie=${d.twoDoc.rawTies}`
  )
  console.log(
    `  3-doc grid (${d.threeDoc.total}, A: X>>Y>Z, B: Y>Z>X): ` +
    `RRF picks Y=${d.threeDoc.rrfY}/${d.threeDoc.total}, Min-Max picks Y=${d.threeDoc.minMaxY}/${d.threeDoc.total}, ` +
    `Z picks Y=${d.threeDoc.zScoreY}/${d.threeDoc.total}, rawSum picks X=${d.threeDoc.rawX}/${d.threeDoc.total}`
  )
  console.log(
    `  Tie-vs-margin profile (A: X>>Y>Z, B: Y>X>Z): RRF tie=${d.tieVsMargin.rrf60.isTopTie} (${d.tieVsMargin.rrf60.topIds.join('=')}), ` +
    `Min-Max=${d.tieVsMargin.minMax.winner}, rawSum=${d.tieVsMargin.rawSum.winner}`
  )
  console.log('')

  console.log('Negative tests')
  console.log(
    `  Identical lists: ${neg.identicalMismatches}/${neg.identicalChecks} mismatches | ` +
    `singleDoc=${neg.singleDocPassed} | flatStdZero=${neg.flatScoreStdZeroPassed} | ` +
    `duplicateRejected=${neg.duplicateRejected} | invalidParamsRejected=${neg.invalidParamsRejected}`
  )
  console.log('')

  console.log('Pre-experiment predictions')
  for (const p of predictions) {
    console.log(`  [${p.verdict}] #${p.id}: ${p.evidence}`)
  }
}

const args = new Set(process.argv.slice(2))
const report = buildReport()

if (args.has('--fault')) {
  runFaultDemo(report)
} else if (args.has('--check')) {
  runChecks(report)
  console.log('All rank-fusion checks, invariants, and negative tests passed.')
} else if (args.has('--json')) {
  console.log(JSON.stringify(report, null, 2))
} else {
  runChecks(report)
  printHumanReport(report)
}
