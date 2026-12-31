import { daysFrom, trainingDays, dayIndex, localDay, weekStart, type Profile, type State } from './model.ts'
import { selectedSplit, type Frequency } from './planner.ts'

export type StreakGoal = { week: string; target: Frequency; firstTarget?: number }

function normalizeProfile(profile: Profile): Profile {
  return { ...profile, weekdays: trainingDays(profile), place: profile.place ?? 'Gym', frequency: profile.frequency ?? 3 }
}

export function migrateProgress(state: State, today = localDay()): State {
  if (!state.profile) return state
  const profile = normalizeProfile(state.profile)
  return { ...state, profile, streakGoals: state.streakGoals ?? [{ week: weekStart(today), target: profile.frequency! }] }
}

export function saveTrainingProfile(state: State, draft: Profile, today = localDay()): State {
  const previous = state.profile
  const profile = normalizeProfile(draft)
  const currentWeek = weekStart(today)
  const target = profile.frequency!
  const goals = state.streakGoals ?? []
  const existing = goals.at(-1)
  let streakGoals = goals

  if (!existing) {
    const first = profile.day >= today ? profile.day : today
    const possible = 1 + trainingDays(profile).filter(day => day > dayIndex(first)).length
    streakGoals = [{ week: weekStart(first), target, firstTarget: Math.min(possible, target) }]
  } else if (existing.target !== target) {
    const nextWeek = existing.week > currentWeek ? existing.week : daysFrom(currentWeek, 7)
    const earlier = goals.filter(goal => goal.week < nextWeek)
    streakGoals = earlier.at(-1)?.target === target ? earlier : [...earlier, { week: nextWeek, target }]
  }

  const splitChanged = !previous || selectedSplit(previous) !== selectedSplit(profile)
  const cycleStart = splitChanged ? state.visits.filter(visit => !visit.short).length : previous.cycleStart
  return {
    ...state,
    profile: { ...profile, cycleStart },
    streakGoals,
    skippedDay: previous?.day === profile.day ? state.skippedDay : null,
  }
}

export function trainingStreak(state: State, today = localDay()) {
  const week = weekStart(today)
  const goals = state.streakGoals ?? []
  const firstWeek = goals[0]?.week
  const nextGoal = goals.find(goal => goal.week > week)
  const savedRest = new Set(state.restWeeks ?? [])
  const days = new Set(state.visits.map(visit => visit.day).filter(day => day <= today))
  const counts = new Map<string, number>()
  for (const day of days) {
    const start = weekStart(day)
    counts.set(start, (counts.get(start) ?? 0) + 1)
  }
  let current = 0
  let best = 0
  let target: number | undefined
  let usedRestLastWeek = false
  let usedRestThisWeek = false
  let met = false
  let goalIndex = 0

  if (firstWeek && firstWeek <= week) {
    for (let start = firstWeek; start <= week; start = daysFrom(start, 7)) {
      while (goals[goalIndex + 1] && goals[goalIndex + 1].week <= start) goalIndex += 1
      const rule = goals[goalIndex]
      const weekTarget = rule.week === start ? rule.firstTarget ?? rule.target : rule.target
      const qualifies = (counts.get(start) ?? 0) >= weekTarget
      const resting = savedRest.has(start) && !qualifies && current > 0
      if (qualifies) current += 1
      else if (!resting && start !== week) current = 0
      best = Math.max(best, current)
      if (start === daysFrom(week, -7)) usedRestLastWeek = resting
      if (start === week) {
        target = weekTarget
        met = qualifies
        usedRestThisWeek = resting
      }
    }
  }
  return {
    week, current, best, target, met, nextGoal,
    count: counts.get(week) ?? 0,
    resting: usedRestThisWeek,
    canRest: !!target && current > 0 && !met && !usedRestThisWeek && !usedRestLastWeek,
    days: Array.from({ length: 7 }, (_, index) => {
      const date = daysFrom(week, index)
      return { date, logged: days.has(date), today: date === today }
    }),
  }
}

export function setRestWeek(state: State, rest: boolean, today = localDay()): State {
  const status = trainingStreak(state, today)
  if (rest && !status.canRest) return state
  const weeks = new Set(state.restWeeks ?? [])
  if (rest) weeks.add(status.week)
  else weeks.delete(status.week)
  return { ...state, restWeeks: [...weeks].sort() }
}
