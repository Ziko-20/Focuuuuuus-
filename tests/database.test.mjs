import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { empty, workspace } from '../shared/workspace.js'

test('migration, RLS, revision races, offline replay and device convergence', async () => {
  const db = new PGlite()
  const a = '00000000-0000-4000-8000-000000000001',
    b = a.replace(/1$/, '2')
  await db.exec(`create role authenticated;create role anon;create schema auth;
create table auth.users(id uuid primary key);
insert into auth.users values ('${a}'),('${b}');
create function auth.uid() returns uuid language sql as $$select current_setting('test.uid')::uuid$$;
grant usage on schema auth to authenticated;`)
  await db.exec(
    readFileSync('supabase/migrations/202612290001_focus.sql', 'utf8'),
  )
  await db.exec(`set role authenticated;set test.uid='${a}'`)
  const save = (id, rev, data) =>
    db.query('select flow_save($1,$2,$3)', [id, rev, JSON.stringify(data)])
  const load = async (id) =>
    (await db.query('select flow_load($1) as data', [id])).rows[0].data
  const initial = {
    ...empty,
    habits: [
      {
        id: 'h',
        createdAt: 1,
        name: 'Walk',
        frequency: 'daily',
        days: [1],
        completedDates: ['2026-12-20'],
      },
    ],
    tasks: [
      {
        id: 't',
        title: 'Read',
        createdAt: 1,
        description: '',
        deadline: null,
        priority: 2,
        difficulty: 3,
        energyRequired: 'low',
        estimatedTime: 10,
        focusRequired: false,
        completed: false,
      },
    ],
    sessions: [
      { id: 's', taskId: 't', startTime: 1, duration: 60, completed: true },
    ],
  }
  await save(a, 0, initial)
  assert.deepEqual((await load(a)).data, initial)
  await assert.rejects(save(a, 0, empty), /Revision conflict/)
  await assert.rejects(save(a, 1, { ...initial, tasks: [] }), /foreign key/)
  await db.exec(`set test.uid='${b}'`)
  assert.equal(await load(a), null)
  assert.deepEqual((await db.query('select * from flow.tasks')).rows, [])
  await assert.rejects(save(a, 1, empty), /Account mismatch/)
  await assert.rejects(
    db.exec(`insert into flow.notes values ('${a}','n','x',1)`),
    /row-level/,
  )
  await db.exec(`set test.uid='${a}'`)
  const client = {
    async rpc(name, args) {
      return name === 'flow_load'
        ? { data: await load(a) }
        : await save(a, args.expected, args.payload)
    },
  }
  let raw
  const storage = {
    setItem: (_, v) => {
      raw = v
    },
  }
  const phone = workspace(client, a, storage)
  await phone.sync()
  phone.change((d) => ({
    ...d,
    notes: [{ id: 'n', content: 'hello', createdAt: 2 }],
  }))
  await phone.flush()
  const restored = workspace(client, a, storage, raw)
  const web = workspace(client, a, { setItem() {} })
  await web.sync()
  web.change((d) => ({ ...d, tasks: [] }))
  await web.sync()
  await restored.sync()
  await web.sync()
  assert.equal(web.read().notes.length, 1)
  assert.equal(web.read().sessions[0].taskId, null)
  assert.deepEqual(web.read(), restored.read())
  await db.close()
})
