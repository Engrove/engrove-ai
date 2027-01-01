import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {evaluate, parsePlan} from './engine.mjs'

const sample = readFileSync(new URL('./plan.jsonl', import.meta.url), 'utf8')
const pass = {revision: 'r1', passed: true}
const open = {id: 'source', dependsOn: [], state: 'open'}
const done = {...open, state: 'done', evidence: pass}
const statuses = (tasks, revision = 'r1') => evaluate(tasks, revision).map(row => row.status)

test('changing only the revision blocks both downstream tasks', () => {
  const plan = parsePlan(sample)
  const before = structuredClone(plan)
  assert.deepEqual(statuses(plan), ['DONE', 'READY', 'WAITING'])
  assert.deepEqual(statuses(plan, 'r2'), ['RETEST', 'WAITING', 'WAITING'])
  const [source, index, publish] = evaluate(plan, 'r2')
  assert.match(source.reason, /r1.*r2/)
  assert.match(index.reason, /source \(RETEST\)/)
  assert.match(publish.reason, /index \(WAITING\)/)
  assert.deepEqual(plan, before)
})

test('forward references preserve input order and output fields', () => {
  const tasks = parsePlan(sample).reverse()
  const rows = evaluate(tasks, 'r1')
  assert.deepEqual(rows.map(row => row.id), ['publish', 'index', 'source'])
  assert.deepEqual(statuses(tasks), ['WAITING', 'READY', 'DONE'])
  for (const row of rows) {
    assert.deepEqual(Object.keys(row).sort(), ['id', 'reason', 'status'])
    assert.ok(row.reason.length)
  }
})

test('each prerequisite must pass before publishing', () => {
  const tasks = [{...done, id: 'publish', dependsOn: ['source', 'index']},
    {...open, id: 'index', state: 'doing'}, done]
  assert.deepEqual(statuses(tasks), ['WAITING', 'IN_PROGRESS', 'DONE'])
  tasks[1] = {...done, id: 'index'}
  assert.deepEqual(statuses(tasks), ['DONE', 'DONE', 'DONE'])
})

test('dependency checks take priority over state and evidence', () => {
  const blocked = {id: 'index', state: 'done', dependsOn: ['source']}
  const later = {id: 'publish', state: 'doing', dependsOn: ['index']}
  assert.deepEqual(statuses([open, blocked, later]), ['READY', 'WAITING', 'WAITING'])
  assert.deepEqual(statuses([done, blocked, later]), ['DONE', 'RETEST', 'WAITING'])
})

test('an open task stays open even with a passing record', () => {
  assert.deepEqual(statuses([{...open, evidence: pass}]), ['READY'])
})

test('missing, failed and differently cased evidence require a fresh check', () => {
  assert.deepEqual(statuses([{...open, state: 'done'}]), ['RETEST'])
  assert.deepEqual(statuses([{...done, evidence: {...pass, passed: false}}]), ['RETEST'])
  assert.deepEqual(statuses([done], 'R1'), ['RETEST'])
})

test('blank lines and CRLF are accepted, syntax errors identify the physical line', () => {
  assert.deepEqual(parsePlan('\r\n' + sample.replaceAll('\n', '\r\n')), parsePlan(sample))
  assert.throws(() => parsePlan(sample.trimEnd() + '\n\n{'), /line 5/)
  assert.throws(() => parsePlan('  \n'), /nonempty/)
  assert.throws(() => parsePlan(null), /text/)
})

test('invalid revision IDs are rejected', () => {
  for (const value of ['', ' r1', 'r1 ', 1, null]) {
    assert.throws(() => evaluate([done], value), /Revision/)
  }
})

for (const [label, tasks, message] of [
  ['duplicate ID', [open, done], /Duplicate task/],
  ['missing dependency', [{...open, dependsOn: ['other']}], /Unknown dependency/],
  ['repeated dependency', [done, {...open, id: 'index', dependsOn: ['source', 'source']}], /Duplicate dependency/],
  ['self cycle', [{...open, dependsOn: ['source']}], /cycle/],
  ['cycle beside valid tasks', [done, {...open, id: 'index', dependsOn: ['publish']},
    {...open, id: 'publish', dependsOn: ['index']}], /cycle/],
  ['null task', [null], /object/],
  ['empty ID', [{...open, id: ''}], /id/],
  ['unsupported state', [{...open, state: 'ready'}], /state/],
  ['extra field', [{...open, status: 'DONE'}], /unknown field/],
  ['dependency type', [{...open, dependsOn: 'source'}], /array/],
  ['dependency ID type', [{...open, dependsOn: [4]}], /Dependency/],
  ['null evidence', [{...done, evidence: null}], /object/],
  ['missing evidence revision', [{...done, evidence: {passed: true}}], /revision/],
  ['nonboolean result', [{...done, evidence: {...pass, passed: 'true'}}], /boolean/],
]) {
  test(`rejects ${label} in both entry points`, () => {
    assert.throws(() => evaluate(tasks, 'r1'), message)
    assert.throws(() => parsePlan(tasks.map(task => JSON.stringify(task)).join('\n')), message)
  })
}
