// Exact odds for choosing the best of several prompts by their test score.
// Every prompt answers the same number of questions. A question is either settled, so that all
// prompts get it right or all get it wrong, or contested, so that each prompt answers it
// correctly with its own fixed probability, independently of the others.
export const base = 0.7
export const gain = 0.1
export const options = {prompts: [1, 2, 5, 10, 20, 50], questions: [50, 100, 200, 400], contested: [1, 0.4]}

// Chance of each possible number of correct answers.
export function spread(n, p) {
  let row = [1]
  for (let i = 0; i < n; i++) {
    const next = new Array(row.length + 1).fill(0)
    row.forEach((x, j) => { next[j] += x * (1 - p); next[j + 1] += x * p })
    row = next
  }
  return row
}
export function running(row) {
  let sum = 0
  return row.map(x => sum += x)
}

// Average score of the winner among `prompts` equally good prompts, as a share of all questions.
export function winningScore({prompts, questions, contested = 1}) {
  if (prompts === 1) return base
  const open = Math.round(questions * contested)
  const below = running(spread(open, base))
  let best = 0
  for (let m = 0; m < open; m++) best += 1 - below[m] ** prompts
  return (questions - open) / questions * base + best / questions
}

// Chance that the one better prompt wins when ties are broken at random.
export function findsBetter({prompts, questions, contested = 1}) {
  if (prompts === 1) return 1
  const open = Math.round(questions * contested), rivals = prompts - 1
  const rest = spread(open, base), better = spread(open, base + gain / contested)
  const upTo = running(rest)
  let odds = 0
  for (let m = 0; m <= open; m++) {
    const lower = m ? upTo[m - 1] : 0
    // j rivals tie at m and share the win with the better prompt.
    let wins = 0, ways = 1
    for (let j = 0; j <= rivals; j++) {
      wins += ways * rest[m] ** j * lower ** (rivals - j) / (j + 1)
      ways = ways * (rivals - j) / (j + 1)
    }
    odds += better[m] * wins
  }
  return odds
}

// Equally good prompts again, but one answered only `few` questions while the others answered `many`.
// Returns the chance that the briefly tested prompt has the highest percentage, ties broken at random.
export function briefTestWins({prompts, few, many, rate = base}) {
  const short = spread(few, rate), long = spread(many, rate), upTo = running(long)
  let odds = 0
  for (let m = 0; m <= few; m++) {
    const level = m * many / few, whole = Number.isInteger(level)
    const same = whole ? long[level] : 0
    const lower = (whole ? level ? upTo[level - 1] : 0 : upTo[Math.floor(level)])
    let wins = 0, ways = 1
    for (let j = 0; j < prompts; j++) {
      wins += ways * same ** j * lower ** (prompts - 1 - j) / (j + 1)
      ways = ways * (prompts - 1 - j) / (j + 1)
    }
    odds += short[m] * wins
  }
  return odds
}

export function assess(choice) {
  const half = {...choice, questions: choice.questions / 2}
  return {...choice, reported: winningScore(choice), fresh: base, findsWithAll: findsBetter(choice), findsWithHalf: findsBetter(half)}
}
export const grid = () => options.contested.flatMap(contested => options.questions.flatMap(questions =>
  options.prompts.map(prompts => assess({prompts, questions, contested}))))
export const percent = (x, digits = 1) => (100 * x).toFixed(digits) + '%'
export const sentence = ({prompts, reported}) => prompts === 1
  ? 'With a single prompt there is nothing to select, so its average score is honest.'
  : `All ${prompts} prompts are equally good. Picking the highest score adds ${(100 * (reported - base)).toFixed(1)} points that fresh questions will not repeat.`

const demo = typeof document === 'undefined' ? null : document.getElementById('best-of-demo')
if (demo) {
  const read = id => Number(demo.querySelector('#' + id).value)
  const say = (name, value) => { demo.querySelector('[' + name + ']').textContent = value }
  const render = () => {
    const row = assess({prompts: read('best-prompts'), questions: read('best-questions'), contested: read('best-contested')})
    say('data-reported', percent(row.reported))
    say('data-fresh', percent(row.fresh))
    say('data-finding', sentence(row))
    say('data-all', percent(row.findsWithAll, 0))
    say('data-half', percent(row.findsWithHalf, 0))
  }
  demo.addEventListener('change', render)
  render()
  // The page ships these disabled, so an early change is never silently lost.
  for (const control of demo.querySelectorAll('select')) control.disabled = false
}
