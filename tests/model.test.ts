import { test } from 'node:test'
import assert from 'node:assert/strict'
import { blankState, canComeBack, closeVisit, createMeet, decodePacket, defaultProfile, encodePacket, makePacket, packetIssue, receivePacket, sessionPlan, supports, weekVisits, type State } from '../src/model.ts'
import { findExercise } from '../src/content.ts'

function person(name: string, equipment: State['profile'] extends infer T ? NonNullable<T>['equipment'] : never = ['body']): State {
  return { ...blankState(), profile: { ...defaultProfile('2027-01-02'), name, equipment, minutes: 20 } }
}

test('solo plans use allowed equipment and respect the selected visit length', () => {
  const alice = person('Asha', ['body', 'machines'])
  const bob: State = { ...person('Dev', ['body', 'cardio']), profile: { ...person('Dev', ['body', 'cardio']).profile!, minutes: 10 } }
  const first = sessionPlan(alice, false)
  const second = sessionPlan(bob, false)
  assert.equal(first.length, 3)
  assert.equal(second.length, 2)
  assert(first.every(exercise => supports(alice.profile!, exercise)))
  assert(second.every(exercise => supports(bob.profile!, exercise)))
  assert.notEqual(first[0].id, second[0].id)
})

test('a missed visit uses a familiar move, keeps history, and counts once', () => {
  const initial = person('Asha', ['body', 'cardio'])
  const visited = closeVisit(initial, findExercise('bike'), false, '2027-01-02')
  assert.equal(canComeBack(visited, '2027-01-04'), false)
  assert.equal(canComeBack(visited, '2027-01-05'), true)
  assert.equal(sessionPlan(visited, true)[0].id, 'bike')
  const done = closeVisit(visited, findExercise('bike'), true, '2027-01-05')
  assert.equal(done.visits.length, 2)
  assert.equal(done.visits[1].short, true)
  assert.equal(closeVisit(done, findExercise('walk'), true, '2027-01-05'), done)
  assert.equal(weekVisits(done.visits, '2027-01-05'), 1)
})

test('a browser can accept once, import a solo update, and repeat without sharing food', () => {
  const initial = person('Asha')
  const date = new Date()
  const host = { ...initial, pair: createMeet(initial, '2027-01-02', '18:30', date.getTime()) }
  const invited = person('Dév')
  invited.meals.push({ id: 'local-only', day: '2027-01-02', name: 'Private meal', kcal: 200, protein: 10 })
  const invite = decodePacket(encodePacket(makePacket(host, 'invite', date.getTime() + 1)!))!
  assert.equal(packetIssue(host, invite), 'This link was made on this browser. Send it to your gym buddy.')
  const accepted = receivePacket(invited, invite)
  assert.equal(receivePacket(accepted, invite), accepted)
  const reply = makePacket(accepted, 'accept', date.getTime() + 2)!
  assert.equal(reply.sender.name, 'Dév')
  assert(!JSON.stringify(reply).includes('Private meal'))
  const connected = receivePacket(host, reply)
  assert.equal(connected.pair?.phase, 'confirmed')
  const solo = { ...accepted, pair: { ...accepted.pair!, mode: 'solo' as const } }
  const update = makePacket(solo, 'update', date.getTime() + 3)!
  const imported = receivePacket(connected, update)
  assert.equal(imported.pair?.peerMode, 'solo')
  assert.equal(receivePacket(imported, update), imported)
  assert.equal(receivePacket(imported, reply), imported)
  assert.equal(packetIssue(person('Other'), reply), 'This link is for the browser your buddy used to join.')
  assert.equal(decodePacket('bad!'), null)
  const next = createMeet(imported, '2027-01-09', '18:30', date.getTime() + 4)
  assert.equal(next.id, imported.pair?.id)
  assert.notEqual(next.meet.id, imported.pair?.meet.id)
})

