import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {isDeepStrictEqual} from 'node:util'
import {evaluate, parsePlan} from './engine.mjs'

const guide = 'examples/lea/guide.md'
const test = 'guide-sections-v1'
const fullId = value => typeof value === 'string' && /^(?:[a-f\d]{40}|[a-f\d]{64})$/i.test(value)

function decode(bytes) {
  const text = new TextDecoder('utf-8', {fatal: true, ignoreBOM: true}).decode(bytes)
  if (text.startsWith('\uFEFF')) throw new Error('Expected UTF-8 without a BOM')
  return text
}

// Read local objects only. Never check out a tree or run a command from a commit.
function git(...args) {
  return execFileSync('git', ['--no-replace-objects', ...args], {
    env: {...process.env, GIT_NO_LAZY_FETCH: '1', GIT_ALLOW_PROTOCOL: '', GIT_TERMINAL_PROMPT: '0'},
    stdio: ['ignore', 'pipe', 'pipe']
  })
}

function resolve(ref) {
  if (ref !== 'HEAD' && !fullId(ref)) throw new Error('Expected HEAD or a full commit ID')
  const id = git('rev-parse', '--verify', ref + '^{commit}').toString('ascii').trim()
  if (!fullId(id) || (ref !== 'HEAD' && ref.toLowerCase() !== id)) {
    throw new Error('Expected an exact commit ID')
  }
  return id
}

function readAt(revision, path) {
  return decode(git('cat-file', 'blob', revision + ':' + path))
}

function check(revision) {
  const lines = readAt(revision, guide).split('\n').map(line => line.trim()).filter(Boolean)
  const errors = []
  if (lines[0] !== '# Reading a trail map') errors.push('Expected the title "# Reading a trail map"')
  for (const heading of ['## Symbols', '## Scale']) {
    const i = lines.indexOf(heading)
    if (i < 0 || lines.lastIndexOf(heading) !== i) {
      errors.push(`Expected exactly one "${heading}" heading`)
    } else if (!lines[i + 1] || lines[i + 1].startsWith('#')) {
      errors.push(`Missing text after "${heading}"`)
    }
  }
  return {revision, test, path: guide, passed: errors.length === 0, errors}
}

function plan(revision, receiptPath) {
  const receipt = JSON.parse(decode(readFileSync(receiptPath)))
  if (receipt?.test !== test || receipt.path !== guide || !fullId(receipt.revision)) {
    throw new Error('Wrong receipt test, path or revision')
  }
  const verified = check(resolve(receipt.revision))
  if (!isDeepStrictEqual(verified, receipt)) throw new Error('Receipt differs from the repeated check')
  const tasks = parsePlan(readAt(revision, 'examples/lea/plan.jsonl'))
  const source = tasks.find(task => task.id === 'source')
  if (!source) throw new Error('Plan has no source task')
  source.evidence = {revision: verified.revision, passed: verified.passed}
  return evaluate(tasks, revision)
}

try {
  const [command, ref, file, ...extra] = process.argv.slice(2)
  if (command === 'check' && ref && file === undefined) {
    const receipt = check(resolve(ref))
    console.log(JSON.stringify(receipt, null, 2))
    if (!receipt.passed) process.exitCode = 1
  } else if (command === 'plan' && ref && file && !extra.length) {
    console.log(JSON.stringify(plan(resolve(ref), file), null, 2))
  } else {
    throw new Error('Usage: node examples/lea/snapshot.mjs check REV | plan REV RECEIPT.json')
  }
} catch (error) {
  console.error(error.message)
  process.exitCode = 2
}
