// A small LEA example. The caller supplies both the plan and the current revision.
function requireText(value, label) {
  if (typeof value !== 'string' || !value || value.trim() !== value) {
    throw new TypeError(`${label} must be a nonempty string without surrounding whitespace`)
  }
}

function requireRecord(value, fields, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError(`${label} must be an object`)
  }
  for (const key of Object.keys(value)) {
    if (!fields.includes(key)) throw new TypeError(`${label} has an unknown field "${key}"`)
  }
}

function validateTask(task, position) {
  requireRecord(task, ['id', 'dependsOn', 'state', 'evidence'], `Task ${position}`)
  requireText(task.id, `Task ${position} id`)
  if (!['open', 'doing', 'done'].includes(task.state)) {
    throw new TypeError(`Invalid state for "${task.id}"`)
  }
  if (!Array.isArray(task.dependsOn)) {
    throw new TypeError(`dependsOn for "${task.id}" must be an array`)
  }
  for (const id of task.dependsOn) requireText(id, `Dependency of "${task.id}"`)
  if (new Set(task.dependsOn).size !== task.dependsOn.length) {
    throw new TypeError(`Duplicate dependency for "${task.id}"`)
  }
  if (Object.hasOwn(task, 'evidence')) {
    requireRecord(task.evidence, ['revision', 'passed'], `Evidence for "${task.id}"`)
    requireText(task.evidence.revision, `Evidence revision for "${task.id}"`)
    if (typeof task.evidence.passed !== 'boolean') {
      throw new TypeError(`Evidence passed for "${task.id}" must be a boolean`)
    }
  }
}

// Visit prerequisites first, even if they appear later in the file.
function orderedTasks(tasks) {
  if (!Array.isArray(tasks) || !tasks.length) throw new TypeError('Expected a nonempty task array')
  const children = new Map()
  const pending = new Map()
  for (const [i, task] of tasks.entries()) {
    validateTask(task, i + 1)
    if (children.has(task.id)) throw new Error(`Duplicate task id "${task.id}"`)
    children.set(task.id, [])
    pending.set(task.id, task.dependsOn.length)
  }
  for (const task of tasks) {
    for (const id of task.dependsOn) {
      if (!children.has(id)) throw new Error(`Unknown dependency "${id}" for "${task.id}"`)
      children.get(id).push(task)
    }
  }

  const queue = tasks.filter(task => task.dependsOn.length === 0)
  for (let i = 0; i < queue.length; i++) {
    for (const child of children.get(queue[i].id)) {
      const remaining = pending.get(child.id) - 1
      pending.set(child.id, remaining)
      if (remaining === 0) queue.push(child)
    }
  }
  if (queue.length !== tasks.length) throw new Error('Dependency cycle detected')
  return queue
}

export function parsePlan(text) {
  if (typeof text !== 'string') throw new TypeError('Expected JSON Lines text')
  const tasks = []
  for (const [i, line] of text.split('\n').entries()) {
    if (!line.trim()) continue
    try {
      tasks.push(JSON.parse(line))
    } catch {
      throw new SyntaxError(`Invalid JSON on line ${i + 1}`)
    }
  }
  orderedTasks(tasks)
  return tasks
}

function assess({id, dependsOn, state, evidence}, revision, results) {
  const waiting = dependsOn.filter(key => results.get(key).status !== 'DONE')
  if (waiting.length) {
    const blockers = waiting.map(key => `${key} (${results.get(key).status})`)
    return {id, status: 'WAITING', reason: `Waiting for ${blockers.join(', ')}.`}
  }
  if (state === 'doing') return {id, status: 'IN_PROGRESS', reason: 'Work is underway.'}
  if (state === 'open') return {id, status: 'READY', reason: 'No outstanding dependencies.'}
  if (!evidence) return {id, status: 'RETEST', reason: `No check recorded for ${revision}.`}
  if (evidence.revision !== revision) {
    return {id, status: 'RETEST', reason: `Check covers ${evidence.revision}. Run it for ${revision}.`}
  }
  if (!evidence.passed) return {id, status: 'RETEST', reason: `Check failed for ${revision}.`}
  return {id, status: 'DONE', reason: `Check passed for ${revision}.`}
}

export function evaluate(tasks, revision) {
  requireText(revision, 'Revision')
  const results = new Map()
  for (const task of orderedTasks(tasks)) {
    results.set(task.id, assess(task, revision, results))
  }
  return tasks.map(task => results.get(task.id))
}
