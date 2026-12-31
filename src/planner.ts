import { exercises, findExercise, type Equipment, type Exercise, type Goal, type Pattern } from './content.ts'
import type { Profile, State } from './model.ts'

export const durations = [10, 20, 30, 45, 60, 75, 90] as const
export const frequencies = [2, 3, 4, 5, 6] as const
export type Duration = typeof durations[number]
export type Frequency = typeof frequencies[number]
export type Experience = 'beginner' | 'regular'

type Focus = { label: string; patterns: Pattern[] }

const fullA: Focus = { label: 'Full body A', patterns: ['squat', 'chest', 'row', 'hinge', 'core', 'delts', 'calves', 'cardio'] }
const fullB: Focus = { label: 'Full body B', patterns: ['hinge', 'pulldown', 'shoulders', 'squat', 'core', 'biceps', 'triceps', 'cardio'] }
const upperA: Focus = { label: 'Upper A', patterns: ['chest', 'row', 'shoulders', 'pulldown', 'delts', 'triceps', 'biceps', 'core'] }
const upperB: Focus = { label: 'Upper B', patterns: ['pulldown', 'shoulders', 'row', 'chest', 'delts', 'biceps', 'triceps', 'core'] }
const lowerA: Focus = { label: 'Lower A', patterns: ['squat', 'hinge', 'single-leg', 'hamstrings', 'calves', 'core', 'glutes', 'cardio'] }
const lowerB: Focus = { label: 'Lower B', patterns: ['hinge', 'single-leg', 'squat', 'glutes', 'hamstrings', 'calves', 'core', 'cardio'] }
const push: Focus = { label: 'Push', patterns: ['chest', 'shoulders', 'triceps', 'delts', 'chest', 'triceps', 'core'] }
const pull: Focus = { label: 'Pull', patterns: ['row', 'pulldown', 'biceps', 'rear-delts', 'row', 'biceps', 'core'] }
const legs: Focus = { label: 'Legs', patterns: ['squat', 'hinge', 'single-leg', 'hamstrings', 'calves', 'glutes', 'core'] }
const arms: Focus = { label: 'Arms', patterns: ['biceps', 'triceps', 'biceps', 'triceps', 'delts', 'core'] }

export const splits = {
  full: { label: 'Full body', description: 'Train the whole body across each cycle.', sessions: [fullA, fullB] },
  upper: { label: 'Upper / Lower', description: 'Alternate upper- and lower-body sessions.', sessions: [upperA, lowerA, upperB, lowerB] },
  ppl: { label: 'Push / Pull / Legs', description: 'Rotate presses, pulls, and leg work.', sessions: [push, pull, legs] },
  bro: { label: 'Bro split', description: 'Give chest, back, legs, shoulders, and arms their own days.', sessions: [
    { label: 'Chest', patterns: ['chest', 'chest', 'triceps', 'shoulders', 'core'] },
    { label: 'Back', patterns: ['row', 'pulldown', 'row', 'rear-delts', 'biceps', 'core'] },
    legs,
    { label: 'Shoulders', patterns: ['shoulders', 'delts', 'rear-delts', 'shoulders', 'triceps', 'core'] },
    arms,
  ] },
  arnold: { label: 'Arnold split', description: 'Pair chest with back, shoulders with arms, then train legs.', sessions: [
    { label: 'Chest + back', patterns: ['chest', 'row', 'pulldown', 'chest', 'row', 'core'] },
    { label: 'Shoulders + arms', patterns: ['shoulders', 'biceps', 'triceps', 'delts', 'rear-delts', 'biceps', 'triceps'] },
    legs,
  ] },
  hybrid: { label: 'Upper / Lower + PPL', description: 'A five-session cycle that combines both splits.', sessions: [upperA, lowerA, push, pull, legs] },
} satisfies Record<string, { label: string; description: string; sessions: Focus[] }>

export type SplitId = keyof typeof splits
export type PlanChoice = SplitId | 'auto'

export function recommendedSplit(profile: Profile): SplitId {
  const frequency = profile.frequency ?? 3
  if (frequency <= 3) return 'full'
  if (profile.experience !== 'regular' || frequency === 4 || profile.goal === 'confidence') return 'upper'
  return frequency === 5 ? 'hybrid' : 'ppl'
}

export function selectedSplit(profile: Profile): SplitId {
  return !profile.split || profile.split === 'auto' ? recommendedSplit(profile) : profile.split
}

export function compatible(profile: Profile, exercise: Exercise) {
  return exercise.equipment === 'body' || profile.equipment.includes(exercise.equipment)
}

export type SessionItem = { exercise: Exercise; minutes: number; sets: number; reps: string; rest: number }
export type Session = { label: string; split: string; warmup: number; minutes: number; limit: Duration; items: SessionItem[]; focus: Pattern[] }

const sessionCounts: Record<Duration, number> = { 10: 2, 20: 3, 30: 4, 45: 5, 60: 6, 75: 7, 90: 8 }
const warmups: Record<Duration, number> = { 10: 2, 20: 3, 30: 4, 45: 6, 60: 7, 75: 9, 90: 10 }

const patternNames: Record<Pattern, string> = {
  cardio: 'easy cardio', chest: 'chest', row: 'row', pulldown: 'vertical pull', shoulders: 'shoulders',
  delts: 'side shoulders', 'rear-delts': 'rear shoulders', squat: 'quads', hinge: 'hip hinge',
  'single-leg': 'single-leg work', hamstrings: 'hamstrings', calves: 'calves', glutes: 'glutes',
  core: 'core', biceps: 'biceps', triceps: 'triceps',
}
export const patternName = (pattern: Pattern) => patternNames[pattern]

// Each goal has its own first choice of equipment, effort and rest. This is what makes two plans differ.
type Approach = { prefers: Equipment[]; sets: number; compound: string; isolation: string; rest: number; why: string; bare: string }
const approaches: Record<Goal, Approach> = {
  confidence: { prefers: ['machines', 'cable'], sets: 2, compound: '10–12 reps', isolation: '10–12 reps', rest: 60,
    why: 'Machines guide the movement while you get to know the gym.', bare: 'Two light sets of each move while you learn them.' },
  routine: { prefers: ['dumbbells', 'body', 'bench'], sets: 3, compound: '8–12 reps', isolation: '10–15 reps', rest: 75,
    why: 'Simple moves you can repeat at the gym or at home.', bare: 'Simple moves you can repeat anywhere.' },
  strength: { prefers: ['barbell', 'dumbbells'], sets: 3, compound: '6–8 reps', isolation: '8–12 reps', rest: 120,
    why: 'Free weights, fewer reps and longer rest to build skill.', bare: 'Slow, controlled reps with longer rest.' },
  muscle: { prefers: ['cable', 'machines', 'dumbbells'], sets: 3, compound: '8–12 reps', isolation: '12–15 reps', rest: 90,
    why: 'Steady sets, with arms and shoulders ahead of core.', bare: 'Steady sets close to your limit, with good control.' },
}

export function planReason(profile: Profile) {
  const { prefers, why, bare } = approaches[profile.goal]
  return profile.equipment.some(id => id !== 'body' && prefers.includes(id)) ? why : bare
}

function score(exercise: Exercise, profile: Profile) {
  const choice = approaches[profile.goal].prefers.indexOf(exercise.equipment)
  const preferred = choice < 0 ? 0 : 5 - choice
  const loaded = exercise.equipment === 'body' || exercise.equipment === 'bench' ? 0 : 2
  // Barbell and other advanced moves wait until someone says they already lift.
  const skill = exercise.skill !== 'regular' ? 0 : profile.experience === 'regular' ? 2 : -20
  return preferred + loaded + skill
}

export function rankedExercises(profile: Profile, pattern?: Pattern) {
  return exercises.filter(exercise => compatible(profile, exercise) && (!pattern || exercise.pattern === pattern))
    .sort((a, b) => score(b, profile) - score(a, profile))
}

function prescriptions(exercise: Exercise, profile: Profile, short: boolean): SessionItem {
  if (short) return { exercise, minutes: 5, sets: exercise.type === 'reps' ? 1 : 0, reps: '4–8 easy reps', rest: 0 }
  const minutes = profile.minutes
  if (exercise.type === 'steady') return { exercise, minutes: minutes <= 20 ? 6 : minutes <= 60 ? 8 : 12, sets: 0, reps: '', rest: 0 }
  const regular = profile.experience === 'regular'
  const compound = ['chest', 'row', 'pulldown', 'shoulders', 'squat', 'hinge', 'single-leg'].includes(exercise.pattern)
  const plan = approaches[profile.goal]
  const sets = minutes <= 20 ? 2 : minutes >= 75 && regular && compound ? 4 : minutes >= 60 ? 3 : plan.sets
  const rest = compound ? plan.rest : 60
  const reps = exercise.id === 'plank' ? '15–30 sec' : compound && exercise.equipment !== 'body' && exercise.equipment !== 'bench' ? plan.compound : plan.isolation
  const blockLength = Math.ceil((sets * 45 + (sets - 1) * rest + 45) / 60)
  return { exercise, minutes: blockLength, sets, reps, rest }
}

function addBlock(result: SessionItem[], exercise: Exercise | undefined, profile: Profile, limit: number) {
  if (!exercise || result.some(item => item.exercise.id === exercise.id)) return
  const block = prescriptions(exercise, profile, false)
  if (result.reduce((sum, item) => sum + item.minutes, 0) + block.minutes <= limit) result.push(block)
}

export function workoutFor(state: State, short = false): Session {
  const profile = state.profile
  if (!profile) return { label: '', split: '', warmup: 0, limit: 10, minutes: 0, items: [], focus: [] }
  const available = rankedExercises(profile)
  const split = selectedSplit(profile)
  const chosen = splits[split]
  const complete = state.visits.filter(visit => !visit.short).length
  const index = Math.max(0, complete - (profile.cycleStart ?? 0))
  const day = chosen.sessions[index % chosen.sessions.length]
  if (short) {
    const familiar = available.find(exercise => exercise.id === (state.favourite ?? state.visits.at(-1)?.exercise))
    const exercise = familiar ?? findExercise('walk')
    return { label: 'Short visit', split: chosen.label, warmup: 0, minutes: 5, limit: 10, items: [prescriptions(exercise, profile, true)], focus: [exercise.pattern] }
  }

  const warmup = warmups[profile.minutes]
  const budget = profile.minutes - warmup
  const items: SessionItem[] = []
  const count = sessionCounts[profile.minutes]
  const preference = available.find(exercise => exercise.id === state.nextExercise && day.patterns.includes(exercise.pattern))
  const startEasy = (!profile.split || profile.split === 'auto') &&
    profile.goal === 'confidence' && profile.minutes >= 20 && profile.minutes <= 30
  if (startEasy) addBlock(items, profile.equipment.includes('cardio') ? findExercise('bike') : findExercise('walk'), profile, budget)
  if (preference && items.length < count) addBlock(items, preference, profile, budget)

  const small: Pattern[] = ['core', 'cardio']
  const patterns = profile.goal !== 'muscle' ? day.patterns :
    [...day.patterns.filter(p => !small.includes(p)), ...day.patterns.filter(p => small.includes(p))]
  for (const pattern of patterns) {
    if (items.length >= count) break
    const options = available.filter(exercise => exercise.pattern === pattern && !items.some(item => item.exercise.id === exercise.id))
    addBlock(items, options[0], profile, budget)
  }
  if (!items.length) addBlock(items, findExercise('walk'), profile, budget)

  // Long visits leave room for setup, rest, and skill practice without adding sets for the sake of the clock.
  const time = warmup + items.reduce((sum, item) => sum + item.minutes, 0)
  return { label: day.label, split: chosen.label, warmup, minutes: time, limit: profile.minutes, items, focus: day.patterns }
}


export function swapInSession(session: Session, index: number, exercise: Exercise, profile: Profile, short: boolean): Session {
  const old = session.items[index]
  if (!old) return session
  const recommended = prescriptions(exercise, profile, short)
  const available = session.limit - session.minutes + old.minutes
  const replacement = recommended.minutes <= available ? recommended : { ...recommended, minutes: old.minutes, sets: Math.min(recommended.sets, old.sets || 1) }
  return {
    ...session,
    minutes: session.minutes - old.minutes + replacement.minutes,
    items: session.items.map((item, position) => position === index ? replacement : item),
  }
}
