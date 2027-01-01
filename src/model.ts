import { equipmentFor, exercises, goals, tips, type Exercise, type Equipment, type Goal } from './content.ts'
import type { StreakGoal } from './streak.ts'
import { compatible, rankedExercises, workoutFor, type Session, type Duration, type Experience, type Frequency, type PlanChoice } from './planner.ts'

export type Profile = {
  name: string
  goal: Goal
  equipment: Equipment[]
  minutes: Duration
  split?: PlanChoice
  experience?: Experience
  frequency?: Frequency
  weekdays?: number[]
  place?: 'Gym' | 'Home' | 'Both'
  homeKit?: Equipment[]
  cycleStart?: number
  day: string
}

export type Effort = { kg?: number; reps?: number; done?: boolean }
export type Log = Record<string, Effort[]>
export type Draft = {
  short: boolean; session: Session; home: boolean; comeback: boolean
  at?: number // exercise on screen
  log: Log; favourite?: string; restUntil?: number; restSeconds?: number; started: string
}
export type Visit = { id: string; day: string; exercise: string; short: boolean; log?: Log; label?: string; home?: boolean; comeback?: boolean; discovery?: boolean; duo?: string }
export type MealKind = 'Breakfast' | 'Lunch' | 'Dinner' | 'Snacks'
export type Nutrients = { kcal: number; protein?: number; carbs?: number; fat?: number; fiber?: number; sugar?: number; sodium?: number }
export type Meal = Nutrients & {
  id: string
  day: string
  name: string
  meal?: MealKind
  portion?: number
  sourceId?: number
  barcode?: string
  unit?: string
  approximate?: boolean
}
export type FoodTarget = Pick<Nutrients, 'kcal' | 'protein' | 'carbs' | 'fat' | 'fiber'>
export type SavedMeal = { id: string; name: string; entries: Meal[]; servings?: number }
export type Mode = 'together' | 'solo'
export type Meet = { id: string; by: string; day: string; time: string; created: number }
export type Suggestion = { exercise: string; tip: number }
export const privacyLevels = ['Private', 'Activity', 'Progress', 'Duo'] as const
export const cheers = ['Nice work!', 'Meet tomorrow?', 'Welcome back!', 'Let’s go!'] as const
export type Sharing = typeof privacyLevels[number]
// reply: I invited. proposed: my friend suggested a time. send: I accepted, not delivered yet.
export type Phase = 'reply' | 'proposed' | 'send' | 'confirmed'
export type Today = { day: string; done: number; total: number }
export type Pair = {
  id: string
  peer?: { id: string; name: string }
  meet: Meet
  phase: Phase
  left?: boolean
  peerToday?: Today
  mode: Mode
  peerMode: Mode
  sharing?: Sharing
  peerSharing?: Sharing
  peerTarget?: number
  peerWeek?: string
  peerBadge?: string
  reaction?: string
  receivedCheer?: string
  since?: string
  peerVisits: Visit[]
  received?: number
  openedAt?: number
  suggested?: Suggestion
  outgoing?: Suggestion
}
export type State = {
  id: string
  syncKey?: string
  profile: Profile | null
  streakGoals?: StreakGoal[]
  restWeeks?: string[]
  visits: Visit[]
  draft?: Draft
  badge?: string
  duoWins?: string[]
  meals: Meal[]
  targets?: FoodTarget
  savedMeals?: SavedMeal[]
  customFoods?: Meal[]
  skippedDay: string | null
  favourite?: string
  nextExercise?: string
  pair: Pair | null
  leaving?: string[] // relays I left that the server has not confirmed yet
}
export type Packet = {
  version: 1
  kind: 'invite' | 'accept' | 'update'
  pair: string
  sender: { id: string; name: string }
  to?: string
  meet: Meet
  sent: number
  mode: Mode
  visits: Visit[]
  agreed?: boolean
  today?: Today
  sharing?: Sharing
  target?: number
  week?: string
  cheer?: string
  badge?: string
  suggestion?: Suggestion
}

const storageKey = 'first-four-v1'

export function newId() {
  return globalThis.crypto?.randomUUID?.() ?? Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('')
}

export function blankState(): State {
  return { id: newId(), syncKey: newId(), profile: null, visits: [], meals: [], skippedDay: null, pair: null }
}

export function loadState(): State {
  try {
    const saved = localStorage.getItem(storageKey)
    if (saved) {
      const state = JSON.parse(saved) as State
      if (idOK(state.id) && Array.isArray(state.visits) && Array.isArray(state.meals)) return { ...state, syncKey: state.syncKey ?? newId() }
    }
  } catch { /* An unavailable or damaged store starts an empty session. */ }
  return blankState()
}

export function saveState(state: State) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state))
    return true
  } catch {
    return false
  }
}

export function localDay(date = new Date()) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(part => String(part).padStart(2, '0')).join('-')
}

function dateFromDay(day: string) {
  return new Date(day + 'T12:00:00')
}

export function daysFrom(day: string, amount: number) {
  const date = dateFromDay(day)
  date.setDate(date.getDate() + amount)
  return localDay(date)
}

export function weekStart(day: string) {
  return daysFrom(day, -((dateFromDay(day).getDay() + 6) % 7))
}

export function weekVisits(visits: Visit[], day: string) {
  const start = weekStart(day)
  return visits.filter(visit => visit.day >= start && visit.day < daysFrom(start, 7)).length
}

export function labelDay(day: string) {
  return dateFromDay(day).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
}

export function labelTime(time: string) {
  return new Date('2000-01-01T' + time).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
}

export function supports(profile: Profile, exercise: Exercise) {
  return compatible(profile, exercise)
}

export function orderedExercises(profile: Profile) {
  return rankedExercises(profile)
}

export function dayIndex(day: string) {
  return (dateFromDay(day).getDay() + 6) % 7
}

export function trainingDays(profile: Profile) {
  const count = profile.frequency ?? 3
  if (profile.weekdays?.length === count) return profile.weekdays
  return Array.from({ length: count }, (_, i) => (dayIndex(profile.day) + Math.floor(i * 7 / count)) % 7)
}

export function nextTrainingDay(profile: Profile, today: string) {
  const weekdays = trainingDays(profile)
  for (let i = 1; i <= 7; i++) {
    const day = daysFrom(today, i)
    if (weekdays.includes(dayIndex(day))) return day
  }
  return daysFrom(today, 1)
}

export function atLocation(profile: Profile, home: boolean): Profile {
  // Someone who normally trains at home gets the usual gym equipment when they switch to a gym.
  if (!home) return profile.place === 'Home' ? { ...profile, equipment: [...new Set([...profile.equipment, ...equipmentFor('Gym')])] } : profile
  return { ...profile, equipment: profile.place === 'Home' ? profile.equipment : profile.homeKit ?? ['body'] }
}

export function suggestedDay(state: State) {
  if (!state.profile) return ''
  if (state.pair?.phase === 'confirmed' && state.pair.meet.day >= state.profile.day &&
      !state.visits.some(visit => visit.day === state.pair?.meet.day)) return state.pair.meet.day
  return state.profile.day
}

export function canComeBack(state: State, today = localDay()) {
  const day = suggestedDay(state)
  return Boolean(day && (day < today || state.skippedDay === day))
}

export function sessionPlan(state: State, short: boolean) {
  return workoutFor(state, short).items.map(item => item.exercise)
}

export function closeVisit(state: State, exercise: Exercise, short: boolean, today = localDay()): State {
  if (!state.profile || suggestedDay(state) === '' || state.visits.some(visit => visit.day === today)) return state
  const completed = { id: newId(), day: today, exercise: exercise.id, short }
  return {
    ...state,
    visits: [...state.visits, completed],
    profile: { ...state.profile, weekdays: trainingDays(state.profile), day: nextTrainingDay(state.profile, today) },
    draft: undefined,
    nextExercise: undefined,
    skippedDay: null,
  }
}

export function createMeet(state: State, day: string, time: string, now = Date.now()): Pair {
  return {
    ...state.pair,
    since: state.pair?.since ?? localDay(),
    id: state.pair?.id ?? newId(),
    peer: state.pair?.peer,
    meet: { id: newId(), by: state.id, day, time, created: now },
    phase: 'reply',
    left: undefined,
    mode: 'together',
    peerMode: 'together',
    peerVisits: state.pair?.peerVisits ?? [],
    received: state.pair?.received,
    openedAt: state.pair?.openedAt,
    suggested: state.pair?.suggested,
    outgoing: state.pair?.outgoing,
  }
}

/** Sets done in today's workout. A saved visit is a finished lane, however short it was. */
export function todayProgress(state: State, day = localDay()): Today {
  if (state.visits.some(visit => visit.day === day)) return { day, done: 1, total: 1 }
  const { session, log } = state.draft ?? {}
  const total = session?.items.reduce((sum, item) => sum + (item.sets || 1), 0) ?? 0
  const done = session?.items.reduce((sum, item) => sum + (log?.[item.exercise.id] ?? []).slice(0, item.sets || 1).filter(set => set.done).length, 0) ?? 0
  return { day, done, total }
}

export function makePacket(state: State, kind: Packet['kind'], now = Date.now()): Packet | null {
  if (!state.profile || !state.pair) return null
  const pair = state.pair
  const sharing = pair.sharing ?? 'Private'
  const progress = sharing === 'Progress' || sharing === 'Duo'
  const week = weekStart(localDay())
  const rule = state.streakGoals?.filter(goal => goal.week <= week).at(-1)
  return {
    sharing, week, target: progress ? (rule?.week === week ? rule.firstTarget ?? rule.target : rule?.target) : undefined,
    badge: progress ? state.badge : undefined,
    agreed: pair.phase === 'send' || pair.phase === 'confirmed',
    today: sharing === 'Duo' ? todayProgress(state) : undefined,
    cheer: pair.reaction,
    version: 1,
    kind,
    pair: pair.id,
    sender: { id: state.id, name: state.profile.name },
    to: pair.peer?.id,
    meet: pair.meet,
    sent: now,
    mode: pair.mode,
    visits: sharing === 'Private' ? [] : state.visits.filter(v => v.day >= (pair.since ?? localDay())).slice(-21)
      .map(({ id, day, short, comeback, discovery, duo }) => ({
        id, day, exercise: 'hidden', short: false,
        ...(progress && { short, comeback, discovery, duo: duo === pair.id ? pair.id : undefined }),
      })),
    suggestion: pair.outgoing && { exercise: pair.outgoing.exercise, tip: pair.outgoing.tip },
  }
}

const idOK = (value: unknown): value is string => typeof value === 'string' && /^[a-f0-9-]{32,36}$/i.test(value)
const dayOK = (value: unknown): value is string => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && localDay(dateFromDay(value)) === value
const exerciseOK = (value: unknown): value is string => exercises.some(exercise => exercise.id === value)
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null
const timestamp = (value: unknown): value is number => Number.isSafeInteger(value) && Number(value) > 0

function validVisit(value: unknown): value is Visit {
  return isRecord(value) && idOK(value.id) && dayOK(value.day) && (value.exercise === 'hidden' || exerciseOK(value.exercise)) &&
    (value.discovery === undefined || typeof value.discovery === 'boolean') &&
    (value.comeback === undefined || typeof value.comeback === 'boolean') &&
    (value.duo === undefined || idOK(value.duo)) && typeof value.short === 'boolean'
}

function validSuggestion(value: unknown) {
  return isRecord(value) && exerciseOK(value.exercise) && typeof value.tip === 'number' &&
    Number.isInteger(value.tip) && value.tip >= 0 && value.tip < tips.length
}

function validToday(value: unknown) {
  return isRecord(value) && dayOK(value.day) && [value.done, value.total].every(n => Number.isInteger(n) && Number(n) >= 0 && Number(n) <= 99)
}

function validPacket(value: unknown): value is Packet {
  if (!isRecord(value) || value.version !== 1 || !['invite', 'accept', 'update'].includes(String(value.kind))) return false
  const { pair, sender, to, meet, sent, mode, visits, suggestion, kind } = value
  if (!idOK(pair) || (to !== undefined && !idOK(to)) || (kind !== 'invite' && !idOK(to))) return false
  if (!isRecord(sender) || !idOK(sender.id) || typeof sender.name !== 'string' || !sender.name.trim() || sender.name.length > 18) return false
  if (!isRecord(meet) || !idOK(meet.id) || !idOK(meet.by) || !dayOK(meet.day) || !timestamp(meet.created)) return false
  if (typeof meet.time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(meet.time)) return false
  if (kind === 'invite' && meet.by !== sender.id) return false
  if (value.badge !== undefined && (typeof value.badge !== 'string' || value.badge.length > 18)) return false
  if (value.sharing !== undefined && !privacyLevels.some(level => level === value.sharing)) return false
  if (value.cheer !== undefined && !cheers.some(text => text === value.cheer)) return false
  if (value.target !== undefined && ![1,2,3,4,5,6].includes(Number(value.target))) return false
  if (value.week !== undefined && !dayOK(value.week)) return false
  if (value.agreed !== undefined && typeof value.agreed !== 'boolean') return false
  if (value.today !== undefined && !validToday(value.today)) return false
  return timestamp(sent) && (mode === 'together' || mode === 'solo') &&
    Array.isArray(visits) && visits.length <= 28 && visits.every(validVisit) &&
    (suggestion === undefined || validSuggestion(suggestion))
}

export function encodePacket(packet: Packet) {
  const bytes = new TextEncoder().encode(JSON.stringify(packet))
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}

export function decodePacket(encoded: string): Packet | null {
  if (encoded.length > 7200 || !/^[\w-]+$/.test(encoded)) return null
  try {
    const bytes = Uint8Array.from(atob(encoded.replaceAll('-', '+').replaceAll('_', '/')), character => character.charCodeAt(0))
    const value: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
    return validPacket(value) ? value : null
  } catch {
    return null
  }
}

export function packetIssue(state: State, packet: Packet) {
  if (packet.sender.id === state.id) return 'This link was made on this browser. Send it to your gym buddy.'
  if (state.leaving?.includes(packet.pair)) return 'You’re still leaving this relay. Ask your friend for a new invite.'
  if (packet.to && packet.to !== state.id) return 'This link is for the browser your buddy used to join.'
  const pair = state.pair
  if (pair && pair.id !== packet.pair) return 'This link belongs to another pair. Leave your current plan first.'
  if (pair?.peer && pair.peer.id !== packet.sender.id) return 'This update is from another buddy.'
  if (packet.kind === 'invite' && pair && packet.meet.created <= pair.meet.created) return 'You already have this visit or a newer plan.'
  if (packet.kind !== 'invite' && (!pair || pair.meet.id !== packet.meet.id)) return 'This update is for a different visit. Open the latest invite first.'
  if (packet.kind === 'accept' && pair?.meet.by !== state.id) return 'This reply belongs to the person who planned the visit.'
  if (packet.kind === 'update' && !pair?.peer) return 'Open your buddy’s acceptance before importing updates.'
  if (packet.kind === 'update' && pair?.phase === 'reply') return 'Open your buddy’s acceptance before importing updates for this visit.'
  if (packet.kind !== 'invite' && pair?.received && packet.sent <= pair.received) return 'You already have this update or a newer one.'
  return ''
}

function mergeVisits(first: Visit[], second: Visit[]) {
  const uniqueByDay = new Map<string, Visit>()
  for (const visit of [...first, ...second]) uniqueByDay.set(visit.day, visit)
  return [...uniqueByDay.values()].sort((a, b) => a.day.localeCompare(b.day)).slice(-90)
}

/** Everything a buddy packet says about the buddy, however it arrived. */
function peerFields(pair: Pair | null, packet: Packet, now: number) {
  return {
    peer: packet.sender, peerMode: packet.mode, peerSharing: packet.sharing, peerToday: packet.today,
    peerTarget: packet.target, peerWeek: packet.week, peerBadge: packet.badge, receivedCheer: packet.cheer,
    peerVisits: packet.sharing === 'Private' ? [] : mergeVisits(pair?.peerVisits ?? [], packet.visits),
    received: packet.sent, openedAt: now, suggested: packet.suggestion, left: undefined,
  }
}

export function receivePacket(state: State, packet: Packet, now = Date.now()): State {
  if (!state.profile || packetIssue(state, packet)) return state
  const pair = state.pair
  return {
    ...state,
    profile: packet.kind === 'invite' ? { ...state.profile, day: packet.meet.day } : state.profile,
    skippedDay: packet.kind === 'invite' ? null : state.skippedDay,
    pair: {
      ...peerFields(pair, packet, now),
      id: packet.pair,
      meet: packet.kind === 'invite' ? packet.meet : pair!.meet,
      phase: packet.kind === 'invite' ? 'send' : 'confirmed',
      mode: packet.kind === 'invite' ? 'together' : pair!.mode,
      since: pair?.since ?? localDay(),
      sharing: pair?.sharing ?? 'Private',
      reaction: pair?.reaction,
      outgoing: pair?.outgoing,
    },
  }
}

/** Apply the friend's latest check-in from the mailbox. A new time from them waits for my yes. */
export function syncPacket(state: State, value: unknown, now = Date.now()): State {
  const pair = state.pair
  if (!pair || !validPacket(value)) return state
  if (value.pair !== pair.id || value.sender.id === state.id) return state
  if (pair.peer && pair.peer.id !== value.sender.id) return state
  if (pair.received && value.sent <= pair.received) return state
  const sameVisit = value.meet.id === pair.meet.id
  const newer = !sameVisit && value.meet.created > pair.meet.created
  const accepted = sameVisit && value.agreed && pair.phase === 'reply'
  return { ...state, pair: {
    ...pair, ...peerFields(pair, value, now),
    meet: newer ? value.meet : pair.meet,
    phase: newer ? 'proposed' : accepted ? 'confirmed' : pair.phase,
  } }
}

/** Sharing stops at once. The relay stays on the leaving list until the server says my check-in is gone. */
export function leavePair(state: State): State {
  if (!state.pair) return state
  return { ...state, pair: null, leaving: [...new Set([...(state.leaving ?? []), state.pair.id])] }
}

export function confirmLeft(state: State, removed: string[]): State {
  const leaving = state.leaving?.filter(id => !removed.includes(id))
  return { ...state, leaving: leaving?.length ? leaving : undefined }
}

export function acceptProposal(state: State): State {
  if (!state.profile || state.pair?.phase !== 'proposed') return state
  return {
    ...state, skippedDay: null, profile: { ...state.profile, day: state.pair.meet.day },
    pair: { ...state.pair, phase: 'send', mode: 'together' },
  }
}

export const defaultProfile = (day = localDay()): Profile => ({
  name: '',
  goal: goals[0].id,
  place: 'Gym',
  equipment: equipmentFor('Gym'),
  minutes: 30,
  split: 'auto',
  experience: 'beginner',
  frequency: 3,
  day,
})
