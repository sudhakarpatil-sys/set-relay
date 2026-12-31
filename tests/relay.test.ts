import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import relay from '../api/relay.js'
import { visitFile } from '../src/calendar.ts'
import { equipmentFor, findExercise, type Goal } from '../src/content.ts'
import { acceptProposal, blankState, closeVisit, createMeet, defaultProfile, localDay, makePacket, newId, receivePacket, syncPacket, todayProgress, type State } from '../src/model.ts'
import { workoutFor } from '../src/planner.ts'
import { relayView } from '../src/relay.ts'

const today = localDay()
const person = (name: string): State => ({ ...blankState(), profile: { ...defaultProfile(today), name } })

async function post(body: object) {
  const res = { statusCode: 0, body: '', setHeader() {}, end(text: string) { this.body = text } }
  await relay({ method: 'POST', headers: { 'content-type': 'application/json' }, body }, res)
  return { status: res.statusCode, data: JSON.parse(res.body) }
}
const send = (state: State, more: object = {}) => post({ pair: state.pair!.id, id: state.id, key: state.syncKey, ...more })
const push = (state: State, now = Date.now()) => send(state, { packet: makePacket(state, state.pair!.peer ? 'update' : 'invite', now) })

function pairUp() {
  let host = person('Asha')
  host = { ...host, pair: { ...createMeet(host, today, '18:00', 1000), sharing: 'Duo' } }
  let guest = receivePacket(person('Dev'), makePacket(host, 'invite', 1001)!)
  guest = { ...guest, pair: { ...guest.pair!, sharing: 'Duo' } }
  return { host, guest }
}

afterEach(() => { for (const name of ['VERCEL', 'KV_REST_API_URL', 'KV_REST_API_TOKEN', 'UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN']) delete process.env[name] })

test('the mailbox delivers each side to the other and confirms the pair without a second link', async () => {
  const { host, guest } = pairUp()
  assert.deepEqual((await push(host)).data, { peer: null, left: false })
  assert.equal((await push(guest)).data.peer.sender.name, 'Asha')
  const joined = syncPacket(host, (await send(host)).data.peer)
  assert.equal(joined.pair?.phase, 'confirmed')
  assert.equal(joined.pair?.peer?.name, 'Dev')
  assert.equal(syncPacket(joined, (await send(host)).data.peer), joined)
})

test('the mailbox refuses strangers, a wrong key, a third seat and mismatched packets', async () => {
  const { host, guest } = pairUp()
  await push(host)
  await push(guest)
  assert.equal((await send(host, { key: newId() })).status, 403)
  assert.equal((await send({ ...person('Zed'), pair: host.pair })).status, 403)
  assert.equal((await push({ ...person('Zed'), pair: host.pair })).status, 409)
  assert.equal((await send(host, { packet: makePacket(guest, 'update') })).status, 400)
  assert.equal((await post({ pair: 'x', id: host.id, key: host.syncKey })).status, 400)
  assert.equal((await send(guest, { leave: true })).status, 200)
  assert.deepEqual((await send(host)).data, { peer: null, left: true })
  assert.equal((await push({ ...person('Zed'), pair: host.pair })).status, 409)
})

test('without storage a hosted copy says so, and both Redis variable names work', async () => {
  const { host } = pairUp()
  process.env.VERCEL = '1'
  assert.equal((await push(host)).status, 503)
  const calls: string[][] = []
  const original = globalThis.fetch
  globalThis.fetch = (async (_url: string, options: { body: string }) => {
    calls.push(JSON.parse(options.body))
    return new Response(JSON.stringify({ result: [] }))
  }) as typeof fetch
  try {
    for (const prefix of ['KV_REST_API', 'UPSTASH_REDIS_REST']) {
      process.env[prefix + '_URL'] = 'https://redis.test'
      process.env[prefix + '_TOKEN'] = 'test'
      assert.equal((await push(host)).status, 200)
      delete process.env[prefix + '_URL']
      delete process.env[prefix + '_TOKEN']
    }
  } finally { globalThis.fetch = original }
  assert.deepEqual(calls.map(call => call[0]), ['HGETALL', 'HSET', 'EXPIRE', 'HGETALL', 'HSET', 'EXPIRE'])
})

test('sets move my lane, a short visit finishes it, and only the live level shares the count', () => {
  const { host } = pairUp()
  const session = workoutFor(host)
  const first = session.items.find(item => item.sets)!
  const training: State = { ...host, draft: { short: false, home: false, comeback: false, session, started: today, log: { [first.exercise.id]: [{ reps: 8, done: true }] } } }
  const total = session.items.reduce((sum, item) => sum + (item.sets || 1), 0)
  assert.deepEqual(todayProgress(training), { day: today, done: 1, total })
  assert.equal(relayView(training).mine, 1 / total)
  assert.equal(makePacket(training, 'invite')!.today?.done, 1)
  assert.equal(makePacket({ ...training, pair: { ...training.pair!, sharing: 'Activity' } }, 'invite')!.today, undefined)
  assert.equal(relayView(closeVisit(host, findExercise('walk'), true)).mine, 1)
})

test('a new time from a friend waits for a yes, and older check-ins never overwrite newer ones', () => {
  const { host, guest } = pairUp()
  const joined = syncPacket(host, makePacket(guest, 'update', 2000))
  const moved: State = { ...joined, pair: createMeet(joined, '2027-03-01', '07:00', 3000) }
  const asked = syncPacket({ ...guest, pair: { ...guest.pair!, phase: 'confirmed' } }, makePacket(moved, 'update', 3001))
  assert.equal(asked.pair?.phase, 'proposed')
  const accepted = acceptProposal(asked)
  assert.equal(accepted.pair?.phase, 'send')
  assert.equal(accepted.profile?.day, '2027-03-01')
  assert.equal(syncPacket(moved, makePacket(accepted, 'update', 3002)).pair?.phase, 'confirmed')
  assert.equal(syncPacket(asked, makePacket(joined, 'update', 2500)), asked)
  assert.equal(syncPacket(host, { hello: true }), host)
})

test('a gym plan uses gym equipment, goals differ, and beginners never get a barbell', () => {
  const plan = (goal: Goal, more = {}) => workoutFor({ ...person('Asha'), profile: { ...defaultProfile(today), goal, minutes: 45, ...more } })
  const plans = (['confidence', 'routine', 'strength', 'muscle'] as const).map(goal => plan(goal))
  assert(plans.every(({ items }) => items.some(item => !['body', 'bench'].includes(item.exercise.equipment))))
  assert.equal(new Set(plans.map(({ items }) => JSON.stringify(items.map(item => [item.exercise.id, item.sets, item.reps, item.rest])))).size, 4)
  assert(plan('strength', { equipment: [...equipmentFor('Gym'), 'barbell'] }).items.every(item => item.exercise.equipment !== 'barbell'))
  assert(plan('strength', { equipment: [...equipmentFor('Gym'), 'barbell'], experience: 'regular' }).items.some(item => item.exercise.equipment === 'barbell'))
})

test('the calendar file keeps local time, length and an hour of notice', () => {
  const file = visitFile({ id: 'abc', day: '2027-01-02', time: '18:30' }, 'Set Relay with Dev, Sat', 45)
  assert.match(file, /DTSTART:20270102T183000\r\nDTEND:20270102T191500\r\n/)
  assert.match(file, /SUMMARY:Set Relay with Dev\\, Sat/)
  assert.match(file, /TRIGGER:-PT1H/)
})
