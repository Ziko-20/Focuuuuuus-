import test from 'node:test'
import assert from 'node:assert/strict'
import {
  merge,
  empty,
  workspace,
  secondsLeft,
  importBackup,
} from '../shared/workspace.js'
import { getBestTask, classifyTask } from '../src/utils/taskUtils.js'
import { demoData } from '../src/utils/seedData.js'

test('legacy import preserves separate timer runs and excludes credentials', () => {
  const sample = demoData()
  const s = sample.sessions[0]
  sample.sessions.push({ ...s, startTime: s.startTime + 5000 })
  const data = importBackup(empty, { ...sample, password: 'ignored' })
  assert.equal(data.sessions.length, sample.sessions.length)
  assert.equal(data.password, undefined)
  assert.deepEqual(importBackup(data, sample), data)
  assert.throws(() => importBackup(data, { notes: [{ id: 'bad' }] }))
})
test('merge check-ins, independent fields, last scalar edit and deletions', () => {
  const base = importBackup(empty, demoData())
  const local = structuredClone(base),
    remote = structuredClone(base)
  local.habits[0].completedDates.push('2020-01-01')
  remote.habits[0].completedDates.push('2020-02-02')
  local.tasks[0].title = 'local'
  remote.tasks[0].title = 'remote'
  remote.tasks[0].difficulty = 4
  remote.notes.pop()
  const next = merge(base, local, remote)
  assert.equal(next.tasks[0].title, 'local')
  assert.equal(next.tasks[0].difficulty, 4)
  assert.equal(next.notes.length, remote.notes.length)
  assert.ok(
    ['2020-01-01', '2020-02-02'].every((day) =>
      next.habits[0].completedDates.includes(day),
    ),
  )
})
test('offline retry restores account cache, then pushes once', async () => {
  let raw,
    online = false,
    count = 0,
    server = null
  const storage = {
    setItem: (key, value) => {
      assert.equal(key, 'flow-v2:A')
      raw = value
    },
  }
  const api = {
    rpc: async (name, args) => {
      if (!online) throw Error('offline')
      if (name === 'flow_load') return { data: server }
      server = { revision: ++count, data: args.payload }
      return {}
    },
  }
  const first = workspace(api, 'A', storage)
  first.change((d) => ({ ...d, settings: { ...d.settings, theme: 'dark' } }))
  await first.sync()
  await first.flush()
  assert.match(first.status(), /Offline/)
  const restored = workspace(api, 'A', storage, raw)
  online = true
  await restored.sync()
  await restored.sync()
  assert.equal(server.data.settings.theme, 'dark')
  assert.equal(count, 1)
})
test('reopened running and paused timers account for suspension', () => {
  const timer = JSON.parse(JSON.stringify({ end: 100000, left: 90 }))
  assert.equal(secondsLeft(timer, 60500), 40)
  assert.equal(secondsLeft(timer, 150000), 0)
  assert.equal(secondsLeft({ ...timer, end: null }, 150000), 90)
})
test('recommendation ignores completed tasks and matrix uses urgency and priority', () => {
  const urgent = {
    deadline: Date.now() - 10,
    energyRequired: 'low',
    priority: 5,
  }
  assert.deepEqual(classifyTask(urgent), { important: true, urgent: true })
  assert.equal(
    getBestTask([{ ...urgent, completed: true }, urgent], 'low'),
    urgent,
  )
})
