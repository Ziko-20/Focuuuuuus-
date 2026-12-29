import { z } from 'zod'
const id = z.string().min(1)
const stamp = z.int().nonnegative()
const row = { id, createdAt: stamp }
const label = z.string().refine((s) => !!s.trim())
const score = z.int().min(1).max(5)
/** @template {import("zod").ZodType} T @param {T} s */
const unique = (s) => z.array(s).transform((a) => [...new Set(a)].sort())
/** @template {import("zod").ZodRawShape} T @param {T} s */
const rows = (s) =>
  z
    .array(z.object(s))
    .refine((a) => new Set(a.map((x) => x.id)).size === a.length)
export const defaults = {
  focusDuration: 25,
  shortBreak: 5,
  longBreak: 15,
  theme: /** @type {const} */ ('light'),
}
export const empty = {
  tasks: [],
  sessions: [],
  habits: [],
  notes: [],
  settings: defaults,
}
export const schema = z
  .object({
    tasks: rows({
      ...row,
      title: label,
      description: z.string().default(''),
      deadline: stamp.nullable(),
      priority: score,
      difficulty: score,
      energyRequired: z.enum(['low', 'medium', 'high']),
      estimatedTime: z.int().positive(),
      focusRequired: z.boolean(),
      completed: z.boolean(),
    }),
    habits: rows({
      ...row,
      name: label,
      frequency: z.enum(['daily', 'custom']),
      days: unique(z.int().min(0).max(6)),
      completedDates: unique(z.iso.date()),
    }),
    notes: rows({ ...row, content: label }),
    sessions: rows({
      id,
      taskId: z.string().nullable(),
      duration: z.int().nonnegative(),
      startTime: stamp,
      completed: z.boolean(),
    }),
    settings: z.object({
      theme: z.enum(['light', 'dark']),
      focusDuration: z.int().min(1).max(120),
      shortBreak: z.int().min(1).max(30),
      longBreak: z.int().min(1).max(120),
    }),
  })
  .transform((data) => {
    const ids = new Set(data.tasks.map((t) => t.id))
    for (const s of data.sessions) if (!ids.has(s.taskId)) s.taskId = null
    return data
  })
const groups = ['tasks', 'habits', 'notes', 'sessions']
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
export function importBackup(current, input) {
  if (
    !input ||
    (!groups.some((k) => Array.isArray(input[k])) && !input.settings)
  )
    throw Error('Invalid backup')
  const result = { settings: { ...current.settings, ...input.settings } }
  for (const k of groups) {
    const ids = new Set(current[k].map((x) => x.id))
    const seen = new Set()
    const incoming = []
    for (const item of input[k] ?? []) {
      let x = item
      // Older timers reused an ID after reset. Keep distinct runs on repeat imports.
      if (k === 'sessions' && seen.has(x.id))
        x = { ...item, id: item.id + '-run-' + item.startTime }
      if (seen.has(x.id)) continue
      seen.add(x.id)
      if (!ids.has(x.id)) incoming.push(x)
    }
    result[k] = [...current[k], ...incoming]
  }
  return schema.parse(result)
}

// Apply local edits to the latest remote copy. Deletion wins over a stale edit.
// Concurrent changes to the same scalar use the last successful writer.
export function merge(base, local, remote) {
  function fields(b, l, r) {
    const out = { ...r }
    for (const key of Object.keys(l)) {
      if (same(b[key], l[key])) continue
      if (Array.isArray(l[key])) {
        out[key] = [
          ...new Set([
            ...r[key].filter((x) => !b[key].includes(x) || l[key].includes(x)),
            ...l[key].filter((x) => !b[key].includes(x)),
          ]),
        ]
      } else out[key] = l[key]
    }
    return out
  }
  const data = {
    settings: fields(base.settings, local.settings, remote.settings),
  }
  for (const k of groups) {
    const index = (a) => new Map(a.map((x) => [x.id, x]))
    const b = index(base[k]),
      l = index(local[k]),
      r = index(remote[k])
    data[k] = []
    for (const [key, x] of l) {
      if (!b.has(key)) data[k].push(r.get(key) ?? x)
      else if (r.has(key)) data[k].push(fields(b.get(key), x, r.get(key)))
    }
    for (const [key, x] of r) if (!b.has(key) && !l.has(key)) data[k].push(x)
  }
  return schema.parse(data)
}

/** @typedef {import("zod").infer<typeof schema>} Data */
export function workspace(client, account, storage, raw) {
  const key = 'flow-v2:' + account
  const cached = raw ? JSON.parse(raw) : {}
  /** @type {Data} */
  let base = schema.parse(cached.base ?? empty),
    data = schema.parse(cached.data ?? empty)
  let status = client ? 'Connecting…' : 'Local demo',
    busy = false,
    disposed = false,
    delay,
    interval
  let writes = Promise.resolve()
  const listeners = new Set()
  const notify = () => listeners.forEach((fn) => fn())
  function persist() {
    const value = JSON.stringify({ base, data })
    writes = writes
      .then(() => storage.setItem(key, value))
      .catch(() => {
        status = 'Device storage failed. Keep this window open.'
        notify()
      })
    notify()
  }
  async function sync() {
    if (!client || busy || disposed) return
    busy = true
    try {
      const load = await client.rpc('flow_load', { account })
      if (load.error) throw load.error
      if (disposed) return
      const remote = schema.parse(load.data?.data ?? empty)
      const before = data
      const next = same(base, before) ? remote : merge(base, before, remote)
      if (!same(next, remote)) {
        const save = await client.rpc('flow_save', {
          account,
          expected: load.data?.revision ?? 0,
          payload: next,
        })
        if (save.error) throw save.error
      }
      if (disposed) return
      const updated = data === before ? next : merge(before, data, next)
      const changed = !same(base, next) || !same(updated, data)
      base = next
      if (!same(updated, data)) data = updated
      status = same(data, base) ? 'Synced' : 'Pending'
      if (changed) persist()
      else notify()
    } catch (e) {
      status =
        e.code === '40001'
          ? 'Concurrent edit · retrying'
          : e.code
            ? 'Sync error ' + e.code + ' · retrying'
            : 'Offline · retrying'
      notify()
    } finally {
      busy = false
    }
  }
  return {
    read: () => data,
    status: () => status,
    subscribe: (fn) => {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    change(fn) {
      data = schema.parse(fn(data))
      if (client) status = 'Pending'
      persist()
      clearTimeout(delay)
      delay = setTimeout(sync, 350)
    },
    sync,
    flush: () => writes,
    start() {
      disposed = false
      sync()
      interval = setInterval(sync, 15000)
      return () => {
        disposed = true
        clearInterval(interval)
        clearTimeout(delay)
      }
    },
  }
}
export function secondsLeft(timer, now = Date.now()) {
  return timer.end
    ? Math.max(0, Math.ceil((timer.end - now) / 1000))
    : timer.left
}
