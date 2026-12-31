import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { equipmentOptions, exercises, findExercise } from '../src/content.ts'
import { blankState, closeVisit, defaultProfile, type Profile, type State } from '../src/model.ts'
import { durations, recommendedSplit, splits, workoutFor, type PlanChoice } from '../src/planner.ts'
import { scaleNutrition, searchCatalog, totalNutrition, weeklyNutrition, type CatalogFood } from '../src/nutrition.ts'
import { parseProduct } from '../api/barcode.js'

function state(overrides: Partial<Profile> = {}): State {
  return { ...blankState(), profile: {
    ...defaultProfile('2027-01-01'), equipment: equipmentOptions.map(option => option.id),
    goal: 'strength', experience: 'regular', minutes: 60, ...overrides,
  } }
}

test('every split walks its cycle without counting a short visit as a training day', () => {
  const starts = { full: 'Full body A', upper: 'Upper A', ppl: 'Push', bro: 'Chest', arnold: 'Chest + back', hybrid: 'Upper A' }
  for (const [split, name] of Object.entries(starts)) {
    const plan = workoutFor(state({ split: split as PlanChoice }))
    assert.equal(plan.label, name)
  }
  const initial = state({ split: 'ppl' })
  assert.equal(workoutFor(initial).label, 'Push')
  const push = closeVisit(initial, findExercise('floor-press'), false, '2027-01-01')
  assert.equal(workoutFor(push).label, 'Pull')
  const comeback = closeVisit(push, findExercise('walk'), true, '2027-01-02')
  assert.equal(workoutFor(comeback).label, 'Pull')
  assert.equal(workoutFor(closeVisit(comeback, findExercise('machine-row'), false, '2027-01-03')).label, 'Legs')
})

test('automatic suggestions use frequency and experience, with a beginner default', () => {
  assert.equal(recommendedSplit(state({ frequency: 2 }).profile!), 'full')
  assert.equal(recommendedSplit(state({ frequency: 4 }).profile!), 'upper')
  assert.equal(recommendedSplit(state({ frequency: 5 }).profile!), 'hybrid')
  assert.equal(recommendedSplit(state({ frequency: 6 }).profile!), 'ppl')
  assert.equal(recommendedSplit(state({ frequency: 6, experience: 'beginner' }).profile!), 'upper')
})

test('long workouts add usable blocks or sets, stay within time, and honor equipment', () => {
  const oneHour = workoutFor(state({ minutes: 60, split: 'full' }))
  const ninety = workoutFor(state({ minutes: 90, split: 'full' }))
  const sets = (plan: typeof ninety) => plan.items.reduce((total, block) => total + block.sets, 0)
  assert(ninety.items.length > oneHour.items.length)
  assert(sets(ninety) > sets(oneHour))
  assert(oneHour.items.some(item => item.exercise.equipment === 'barbell' || item.exercise.equipment === 'machines'))
  assert.equal(new Set(exercises.map(exercise => exercise.id)).size, exercises.length)
  for (const choice of Object.keys(splits) as PlanChoice[]) {
    for (const duration of durations) {
      for (const equipment of [['body'], ['body', 'dumbbells'], ['body', 'cardio', 'machines']] as Profile['equipment'][]) {
        const routine = workoutFor(state({ split: choice, minutes: duration, equipment }))
        assert(routine.items.length > 0)
        assert(routine.minutes <= duration)
        assert(routine.items.every(item => equipment.includes(item.exercise.equipment)))
        assert.equal(new Set(routine.items.map(item => item.exercise.id)).size, routine.items.length)
      }
    }
  }
})

test('the food catalog includes real nutrient values, relevant ranked search, and serving data', () => {
  const catalog = JSON.parse(readFileSync('public/data/usda-foods.json', 'utf8')) as CatalogFood[]
  assert(catalog.length > 7500)
  const banana = searchCatalog(catalog, 'banana raw')[0]
  assert.equal(banana.id, 173944)
  assert.equal(banana.kcal, 89)
  assert((banana.portions?.length || 0) > 0)
  assert(searchCatalog(catalog, 'dal', 10).some(food => food.name.toLowerCase().includes('lentil')))
  assert.equal(searchCatalog(catalog, 'qxzkz').length, 0)
})

test('nutrient scaling, legacy meals, incomplete labels, and day isolation', () => {
  assert.deepEqual(scaleNutrition({ kcal: 200, protein: 8, fat: 2, carbs: 9 }, .5), { kcal: 100, protein: 4, fat: 1, carbs: 4.5 })
  const original = { id: 'sample', day: '2027-01-01', name: 'Banana', kcal: 89, protein: 1.09, portion: 100, sourceId: 173944 }
  const manual = { id: 'manual', day: '2027-01-02', name: 'Manual food', kcal: 125 }
  const total = totalNutrition([original, manual])
  assert.equal(total.values.kcal, 214)
  assert.equal(total.values.carbs, 22.84)
  assert(total.missing.has('carbs'))
  assert(total.missing.has('protein'))
  const week = weeklyNutrition([original, manual], '2027-01-02')
  assert.equal(week.at(-1)?.kcal, 125)
  assert.equal(week.at(-2)?.kcal, 89)
})

test('barcode parsing uses 100 g figures, converts kJ, and leaves missing nutrients unspecified', () => {
  assert.equal(parseProduct({ status: 0 }, '3017620422003'), null)
  assert.equal(parseProduct({ status: 1, product: { product_name: 'No nutrients' } }, '3017620422003'), null)
  const parsed = parseProduct({
    status: 1,
    product: { product_name: 'Label test', brands: 'Example', nutriments: {
      'energy-kj_100g': 418.4, 'fat_100g': 2, 'proteins_serving': 1, 'sodium_100g': .2,
    } },
  }, '3017620422003')
  assert.equal(parsed.kcal, 100)
  assert.equal(parsed.fat, 2)
  assert.equal(parsed.sodium, 200)
  assert.equal(Object.hasOwn(parsed, 'protein'), false)
})

