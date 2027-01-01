import {readFile} from 'node:fs/promises'
import {evaluate, parsePlan} from './engine.mjs'

const [revision, flag, file, ...extra] = process.argv.slice(2)
const usage = 'Usage: node examples/lea/demo.mjs REVISION [--plan path/to/plan.jsonl]'

if (revision === '--help') {
  console.log(usage)
} else {
  try {
    if (!revision || revision.startsWith('--') || extra.length ||
        (flag !== undefined && (flag !== '--plan' || !file))) {
      throw new Error(usage)
    }
    const input = file ?? new URL('./plan.jsonl', import.meta.url)
    const tasks = parsePlan(await readFile(input, 'utf8'))
    const rows = evaluate(tasks, revision)
    console.log(`Guide revision ${revision}`)
    for (const {id, status, reason} of rows) {
      console.log(`${id.padEnd(10)} ${status.padEnd(12)} ${reason}`)
    }
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
