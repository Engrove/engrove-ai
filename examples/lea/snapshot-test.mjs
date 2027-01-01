import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync, spawnSync} from 'node:child_process'
import {copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync} from 'node:fs'
import {devNull, tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'

const cli = fileURLToPath(new URL('./snapshot.mjs', import.meta.url))

test('read committed guide and plan with an isolated Git history', async t => {
  const cwd = mkdtempSync(join(tmpdir(), 'lea-check-'))
  t.after(() => rmSync(cwd, {recursive: true, force: true}))
  const options = {cwd, encoding: 'utf8', env: {
    PATH: process.env.PATH, GIT_CONFIG_GLOBAL: devNull, GIT_CONFIG_NOSYSTEM: '1',
    GIT_ALLOW_PROTOCOL: '', GIT_TERMINAL_PROMPT: '0'
  }}
  const git = (...args) => execFileSync('git', args, options).trim()
  const run = (status, ...args) => {
    const result = spawnSync(process.execPath, [cli, ...args], options)
    assert.equal(result.status, status, result.stderr || result.stdout)
    if (status === 2) {
      assert.equal(result.stdout, '')
      assert.ok(result.stderr)
      return
    }
    return JSON.parse(result.stdout)
  }
  const save = receipt => writeFileSync(join(cwd, 'receipt.json'), JSON.stringify(receipt))
  const plan = rev => run(0, 'plan', rev, 'receipt.json').map(row => row.status)
  const commit = () => {
    git('add', 'examples/lea')
    git('-c', 'user.name=fixture', '-c', 'user.email=', 'commit', '-qm', 'Fixture', '--allow-empty')
    return git('rev-parse', 'HEAD')
  }

  git('init', '-q', '--template=', '--object-format=sha1')
  const dir = join(cwd, 'examples/lea')
  mkdirSync(dir, {recursive: true})
  for (const file of ['guide.md', 'plan.jsonl']) {
    copyFileSync(new URL(file, import.meta.url), join(dir, file))
  }
  const first = commit()
  const receipt = run(0, 'check', 'HEAD')
  assert.deepEqual(receipt, {
    revision: first, test: 'guide-sections-v1', path: 'examples/lea/guide.md', passed: true, errors: []
  })

  await t.test('uncommitted edits affect neither guide nor plan', () => {
    writeFileSync(join(dir, 'guide.md'), 'unfinished')
    writeFileSync(join(dir, 'plan.jsonl'), 'unfinished')
    assert.deepEqual(run(0, 'check', 'HEAD'), receipt)
    save(receipt)
    assert.deepEqual(plan('HEAD'), ['DONE', 'READY', 'WAITING'])
    for (const file of ['guide.md', 'plan.jsonl']) {
      copyFileSync(new URL(file, import.meta.url), join(dir, file))
    }
  })

  await t.test('a different commit requires a new check even for identical content', () => {
    const second = commit()
    assert.notEqual(first, second)
    save(receipt)
    assert.deepEqual(plan('HEAD'), ['RETEST', 'WAITING', 'WAITING'])
    assert.deepEqual(plan(first), ['DONE', 'READY', 'WAITING'])
    save(run(0, 'check', second))
    assert.deepEqual(plan(second), ['DONE', 'READY', 'WAITING'])
  })

  await t.test('wrong test, path and altered results are rejected', () => {
    for (const change of [{test: 'other'}, {path: 'other.md'}, {passed: false},
      {errors: ['unexpected']}, {revision: 'HEAD'}, {revision: '0'.repeat(40)}]) {
      save({...receipt, ...change})
      run(2, 'plan', 'HEAD', 'receipt.json')
    }
  })

  await t.test('only HEAD and full commit IDs are accepted', () => {
    for (const ref of ['HEAD~1', first.slice(0, 12), '--help', git('rev-parse', 'HEAD^{tree}')]) {
      run(2, 'check', ref)
    }
  })

  await t.test('failed checks give usable receipts and cannot be changed into passes', () => {
    writeFileSync(join(dir, 'guide.md'), '# Reading a trail map\n\n## Symbols\n')
    commit()
    const failed = run(1, 'check', 'HEAD')
    assert.equal(failed.passed, false)
    assert.equal(failed.errors.length, 2)
    save(failed)
    assert.deepEqual(plan('HEAD'), ['RETEST', 'WAITING', 'WAITING'])
    save({...failed, passed: true, errors: []})
    run(2, 'plan', 'HEAD', 'receipt.json')
  })
})
