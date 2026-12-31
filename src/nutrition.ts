import { daysFrom, type Meal, type MealKind, type Nutrients, type FoodTarget } from './model.ts'

export const mealKinds: readonly MealKind[] = ['Breakfast', 'Lunch', 'Dinner', 'Snacks']
export const macroKeys = ['kcal', 'protein', 'carbs', 'fat'] as const
export const nutritionKeys = [...macroKeys, 'fiber', 'sugar', 'sodium'] as const
export type MacroKey = typeof macroKeys[number]
export type CatalogFood = Nutrients & {
  id: number
  name: string
  source: 'legacy' | 'survey' | 'sr'
  portions?: [label: string, grams: number][]
}
export type BarcodeFood = Nutrients & { name: string; barcode: string; brand?: string }

export const nutrientLabels = {
  kcal: 'Calories', protein: 'Protein', carbs: 'Carbs', fat: 'Fat',
  fiber: 'Fiber', sugar: 'Sugar', sodium: 'Sodium',
} as const

const legacyPortions: Record<number, Nutrients> = {
  173944: { kcal: 89, protein: 1.09, carbs: 22.84, fat: .33, fiber: 2.6, sugar: 12.23, sodium: 1 },
  168878: { kcal: 130, protein: 2.69, carbs: 28.17, fat: .28, fiber: .4, sodium: 1 },
  172421: { kcal: 116, protein: 9.02, carbs: 20.13, fat: .38, fiber: 7.9, sugar: 1.8, sodium: 2 },
  173424: { kcal: 155, protein: 12.58, carbs: 1.12, fat: 10.61, fiber: 0, sugar: 1.12, sodium: 124 },
}

export function scaleNutrition(values: Nutrients, factor: number): Nutrients {
  const result: Nutrients = { kcal: 0 }
  for (const key of nutritionKeys) {
    const value = values[key]
    if (value !== undefined && Number.isFinite(value)) result[key] = value * factor
  }
  return result
}

export function withMealDefaults(meal: Meal): Meal {
  if (meal.carbs !== undefined || meal.fat !== undefined || !meal.sourceId || !meal.portion) {
    return { ...meal, meal: meal.meal ?? 'Snacks' }
  }
  const legacy = legacyPortions[meal.sourceId]
  if (!legacy) return { ...meal, meal: meal.meal ?? 'Snacks' }
  return { ...scaleNutrition(legacy, meal.portion / 100), ...meal, meal: meal.meal ?? 'Snacks' }
}

export function totalNutrition(meals: Meal[]) {
  const values: Required<Nutrients> = { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sugar: 0, sodium: 0 }
  const missing = new Set<typeof nutritionKeys[number]>()
  for (const entry of meals) {
    const meal = withMealDefaults(entry)
    for (const key of nutritionKeys) {
      if (meal[key] !== undefined) values[key] += meal[key]
      else missing.add(key)
    }
  }
  return { values, missing }
}

const simplify = (value: string) => value.toLowerCase().normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\d]+/gu, ' ').trim()
const synonyms: Record<string, string> = {
  dal: 'lentils', daal: 'lentils', dhal: 'lentils', chana: 'chickpeas',
  curd: 'yogurt', garbanzo: 'chickpeas', roti: 'chapati', chapatti: 'chapati',
}

export function searchCatalog(entries: readonly CatalogFood[], query: string, limit = 30) {
  const input = simplify(query)
  if (!input) return entries.slice(0, limit)
  const singular = (word: string) => word.length > 3 && word.endsWith('s') ? word.slice(0, -1) : word
  const words = input.split(' ').map(word => singular(synonyms[word] ?? word))
  const normalized = words.join(' ')
  const matches: { food: CatalogFood; score: number }[] = []
  for (const food of entries) {
    const title = simplify(food.name).split(' ').map(singular).join(' ')
    if (!words.every(word => title.includes(word) || (word.endsWith('s') && title.includes(word.slice(0, -1))))) continue
    let score = title === normalized ? 100 : title.startsWith(normalized) ? 68 : title.includes(normalized) ? 50 : 35
    if (food.source !== 'survey') score += 5
    if ([173944, 168878, 172421, 173424].includes(food.id)) score += 8
    score -= Math.min(21, Math.max(0, title.length - normalized.length) * .17)
    matches.push({ food, score })
  }
  return matches.sort((a, b) => b.score - a.score || a.food.name.localeCompare(b.food.name)).slice(0, limit).map(entry => entry.food)
}

export function weeklyNutrition(entries: Meal[], ending: string) {
  return Array.from({ length: 7 }, (_, index) => {
    const day = daysFrom(ending, index - 6)
    const meals = entries.filter(meal => meal.day === day)
    return { day, count: meals.length, kcal: totalNutrition(meals).values.kcal }
  })
}

export function targetIsSet(targets?: FoodTarget) {
  return Boolean(targets && (targets.fiber || macroKeys.some(key => (targets[key] ?? 0) > 0)))
}

export function displayNutrient(key: typeof nutritionKeys[number], quantity: number) {
  return key === 'kcal' || key === 'sodium' ? String(Math.round(quantity)) : String(Math.round(quantity * 10) / 10)
}
