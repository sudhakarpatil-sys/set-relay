import assert from 'node:assert/strict'
import { test } from 'node:test'
import { blankState, defaultProfile, type State } from '../src/model.ts'
import { migrateProgress, saveTrainingProfile, setRestWeek, trainingStreak } from '../src/streak.ts'

const mon = '2027-01-04'
const next = '2027-01-11'
const third = '2027-01-18'

function profile() {
  return { ...defaultProfile(mon), name: 'Asha', frequency: 2 as const }
}

function log(state: State, ...days: string[]): State {
  return {
    ...state,
    visits: [...state.visits, ...days.map(day => ({
      day, id: day + state.visits.length, exercise: 'walk', short: true,
    }))],
  }
}

test('a 30-minute default and local migration preserve chosen time, old profile, diary, and visit records', () => {
  const old = log({ ...blankState(), profile: { ...profile(), minutes: 20 }, meals: [
    { id: 'banana', day: mon, kcal: 89, name: 'Banana' },
  ] }, mon)
  const migrated = migrateProgress(old, mon)
  assert.equal(defaultProfile(mon).minutes, 30)
  assert.equal(migrated.profile?.minutes, 20)
  assert.equal(migrated.profile?.name, 'Asha')
  assert.equal(migrated.id, old.id)
  assert.equal(migrated.visits, old.visits)
  assert.equal(migrated.meals, old.meals)
  assert.equal(trainingStreak(migrated, mon).count, 1)
})

test('unique logged workout days advance a weekly streak, and quiet days leave it intact', () => {
  const start = saveTrainingProfile(blankState(), profile(), mon)
  const partial = log(start, mon, mon)
  assert.equal(trainingStreak(partial, '2027-01-08').count, 1)
  assert.equal(trainingStreak(partial, '2027-01-08').current, 0)
  const earned = log(partial, '2027-01-06')
  assert.equal(trainingStreak(earned, '2027-01-10').current, 1)
  assert.equal(trainingStreak(earned, '2027-01-15').current, 1)
  const returned = trainingStreak(earned, third)
  assert.equal(returned.current, 0)
  assert.equal(returned.best, 1)
  assert.equal(earned.visits.length, 3)
})

test('one protected week preserves the count, requires a streak, and must be followed by an earned week', () => {
  const start = saveTrainingProfile(blankState(), profile(), mon)
  assert.equal(setRestWeek(start, true, mon), start)
  const earned = log(start, mon, '2027-01-06')
  const protectedState = setRestWeek(earned, true, next)
  assert.equal(trainingStreak(protectedState, next).resting, true)
  assert.equal(trainingStreak(protectedState, third).current, 1)
  assert.equal(trainingStreak(protectedState, third).canRest, false)
  assert.equal(setRestWeek(protectedState, true, third), protectedState)
  const again = log(protectedState, third, '2027-01-20')
  assert.equal(trainingStreak(again, '2027-01-22').current, 2)
  assert.equal(trainingStreak(again, '2027-01-25').canRest, true)
  assert.equal(trainingStreak(setRestWeek(protectedState, false, next), third).current, 0)
})

test('editing weekly frequency takes effect the next week and preserves earlier achievements', () => {
  const earned = log(saveTrainingProfile(blankState(), profile(), mon), mon, '2027-01-06')
  const raised = saveTrainingProfile(earned, { ...profile(), frequency: 4 }, '2027-01-07')
  assert.equal(trainingStreak(raised, '2027-01-07').target, 2)
  assert.equal(trainingStreak(raised, '2027-01-07').current, 1)
  assert.equal(trainingStreak(raised, next).target, 4)
  const reverted = saveTrainingProfile(raised, profile(), '2027-01-09')
  assert.equal(trainingStreak(reverted, next).target, 2)
  assert.equal(trainingStreak(saveTrainingProfile(blankState(), { ...profile(), day: next }, mon), mon).target, undefined)
})

