# A small LEA example

Can the subject index of a static guide be built after the guide changes?

In this fictional plan, someone checked the source of revision `r1`. The index needs checked source. Publishing needs a finished, checked index. Change only the revision supplied to the evaluator and watch what happens to all three tasks.

## Run it

From the repository root with Node.js 22 or later, run these commands. No packages are required.

```sh
node examples/lea/demo.mjs r1
node examples/lea/demo.mjs r2
node examples/lea/test.mjs
```

| Task | At r1 | At r2 |
| --- | --- | --- |
| source | DONE | RETEST |
| index | READY | WAITING |
| publish | WAITING | WAITING |

At `r2`, the source check still describes `r1`. The index is waiting for the source, and publishing is waiting for the index. The evaluator leaves the plan untouched.

## Try another plan

Save a copy of [plan.jsonl](./plan.jsonl) as `my-plan.jsonl` in the repository root. In that copy, change the source evidence revision to `r2` to simulate a successful new check. Set the index state to `doing`. Then run the following command.

```sh
node examples/lea/demo.mjs r2 --plan my-plan.jsonl
```

The source should be `DONE`, the index `IN_PROGRESS` and publishing `WAITING`. To make publishing ready, give the index a passing check for `r2` and set its state to `done`.

## Use the evaluator

[engine.mjs](./engine.mjs) is a standard JavaScript module for browsers and Node.js. The command-line wrapper reads the file. The engine only consumes the data supplied to it.

```js
import {parsePlan, evaluate} from './examples/lea/engine.mjs'

const text = '{"id":"source","dependsOn":[],"state":"done","evidence":{"revision":"r1","passed":true}}'
const tasks = parsePlan(text)
const rows = evaluate(tasks, 'r2')
console.log(rows[0].status) // RETEST
```

`parsePlan(text)` reads one JSON object per nonblank line and returns a validated array in file order. Each task has the following fields.

| Field | Accepted value |
| --- | --- |
| `id` | Unique task ID |
| `dependsOn` | Array of distinct task IDs, possibly empty |
| `state` | `open`, `doing` or `done` |
| `evidence` | Optional object containing `revision` and a boolean `passed` |

Task IDs and revisions are nonempty, case-sensitive strings without surrounding whitespace. Both entry points reject empty plans, invalid records, unknown fields, duplicate IDs, missing dependencies and cycles. Forward references are allowed.

`evaluate(tasks, revision)` returns one `{id, status, reason}` object per task in the original order. The first matching rule wins.

| Condition | Status |
| --- | --- |
| Any direct dependency has a status other than `DONE` | WAITING |
| State is `doing` | IN_PROGRESS |
| State is `open` | READY |
| State is `done` and a check passed for this exact revision | DONE |
| State is `done` with missing, failed or outdated evidence | RETEST |

The evaluator trusts the supplied records. It cannot tell whether a check ran or whether a revision identifies particular content. The next example adds a separate check for the source task.

## Check a committed guide

Run these commands from the root of a local Git checkout that already contains the committed [guide](./guide.md) and [plan](./plan.jsonl). Use a new output file. Shell redirection overwrites an existing file.

```sh
node examples/lea/snapshot.mjs check HEAD > receipt.json
node examples/lea/snapshot.mjs plan HEAD receipt.json
node examples/lea/snapshot-test.mjs
```

The first command resolves `HEAD` once. It reads the committed guide directly from Git, ignoring edits in the working tree. The JSON receipt contains the full commit ID in `revision`, the test ID `guide-sections-v1` in `test`, the guide `path`, a boolean `passed` and an array of `errors`.

The check trims each line and skips blank lines. The first remaining line must be `# Reading a trail map`. Both `## Symbols` and `## Scale` must appear exactly once. Each must be followed by a nonblank line that does not start with `#`. This simple text check cannot interpret Markdown or judge factual accuracy.

The second command reads the plan from its target commit. It verifies the test and path, reruns the current check against the receipt's commit and compares the entire result with the receipt. It replaces only the source evidence in memory, then prints the array from `evaluate`. A different target commit makes the old source evidence stale even if the file contents are identical. The test command reproduces that case in a temporary Git repository and removes it afterwards.

| Exit code | Meaning |
| --- | --- |
| 0 | The check passed, or the plan was evaluated successfully. Inspect the returned statuses for blocked work. |
| 1 | The guide failed a content requirement. The check still wrote a receipt. |
| 2 | Invalid arguments, unreadable input, unavailable Git objects, an invalid plan or a receipt mismatch. The diagnostic goes to standard error. |

### Boundaries

- Use `HEAD` or a full 40- or 64-digit hexadecimal commit ID. Both commits and their required files must be available locally. The commands never fetch, check out a tree or run code retrieved from a commit.
- Use UTF-8 without a BOM for the guide, plan and receipt. Use unique JSON keys. With duplicate keys, `JSON.parse` keeps the last value. The example cannot detect duplicates after parsing.
- A matching receipt shows that the current checker can reproduce the result. It cannot establish who originally ran the check or when. The other tasks still rely on the plan's own records.
- Neither example builds an index or publishes anything.
