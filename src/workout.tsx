import { useEffect, useState } from 'react'
import { Bookmark, Check, ChevronRight, Dumbbell, List, Minus, Plus, Repeat2, Undo2 } from 'lucide-react'
import type { Exercise } from './content'
import { SessionRelay, type Room } from './duo'
import { FormFigure } from './figure'
import { atLocation, localDay, orderedExercises, todayProgress, type Draft, type Effort, type State } from './model'
import { patternName, type Session, type SessionItem } from './planner'
import { relayView } from './relay'
import { Drawer, Primary } from './ui'
import { Dial, RelayTrack, SessionMeter } from './visuals'

const unloaded = ['body', 'bench', 'cardio', 'band']
/** Timed moves such as walking have no sets, so finishing one is a single check. */
const setCount = (item: SessionItem) => item.sets || 1
const buzz = (ms: number) => { try { navigator.vibrate?.(ms) } catch { /* Not every phone vibrates. */ } }

export function Workout({ state, session, short, room, change, onGuide, onSwap, onFinish, onClose }: {
  state: State; session: Session; short: boolean; room: Room; change: (patch: Partial<Draft>) => void
  onGuide: (exercise: Exercise) => void; onSwap: (index: number, exercise: Exercise) => void
  onFinish: () => void; onClose: () => void
}) {
  const [sheet, setSheet] = useState<'list' | 'swap' | 'empty'>()
  const [picked, setPicked] = useState<number>()
  const draft = state.draft!
  const { log } = draft
  const at = Math.min(draft.at ?? 0, session.items.length - 1)
  const item = session.items[at]
  const { exercise } = item
  const efforts = log[exercise.id] ?? []
  const finished = (entry: SessionItem) => Array.from({ length: setCount(entry) }, (_, i) => log[entry.exercise.id]?.[i]?.done).every(Boolean)
  const open = Array.from({ length: setCount(item) }, (_, i) => i).find(i => !efforts[i]?.done)
  const index = picked ?? open ?? setCount(item) - 1
  const effort = efforts[index] ?? {}
  const last = at === session.items.length - 1
  const progress = todayProgress(state)
  const resting = useRest(draft.restUntil ?? 0)
  const pair = state.pair
  const sameGym = pair?.phase === 'confirmed' && pair.mode === 'together' && pair.peerMode === 'together' && pair.meet.day === localDay()

  const past = [...state.visits].reverse().find(visit => visit.log?.[exercise.id]?.length)?.log?.[exercise.id]
  const reference = efforts[index - 1] ?? past?.[index] ?? past?.at(-1)
  const seconds = exercise.id === 'plank'
  const reps = effort.reps ?? reference?.reps ?? (Number.parseInt(item.reps) || 8)
  const kg = effort.kg ?? reference?.kg

  function save(patch: Effort, extra: Partial<Draft> = {}) {
    const next = [...efforts]
    while (next.length <= index) next.push({})
    next[index] = { ...next[index], ...patch }
    change({ log: { ...log, [exercise.id]: next }, ...extra })
  }
  function complete() {
    const more = Array.from({ length: setCount(item) }, (_, i) => i).some(i => i !== index && !efforts[i]?.done)
    save(item.sets ? { done: true, reps, ...(kg !== undefined && { kg }) } : { done: true },
      more && item.rest ? { restSeconds: item.rest, restUntil: Date.now() + item.rest * 1000 } : { restUntil: 0 })
    setPicked(undefined)
    buzz(12)
  }
  function move(to: number) {
    setPicked(undefined)
    change({ at: to, restUntil: 0 })
    window.scrollTo(0, 0)
  }
  function finish() {
    if (progress.done) onFinish()
    else setSheet('empty')
  }

  // Looking back at a finished set must not change what comes next.
  const upNext = effort.done ? open : index
  const main = resting > 0 && item.sets > 0 && upNext !== undefined ? { label: 'Start set ' + (upNext + 1), run: () => { setPicked(upNext); change({ restUntil: 0 }) } }
    : !effort.done ? { label: item.sets ? 'Complete set ' + (index + 1) : 'Mark as done', run: complete }
    : open !== undefined ? { label: 'Go to set ' + (open + 1), run: () => setPicked(undefined) }
    : !last ? { label: 'Next: ' + session.items[at + 1].exercise.name, run: () => move(at + 1) }
    : { label: 'Finish visit', run: finish }

  return <div className="screen-stack workout">
    <div className="row split">
      <button className="text-button" onClick={onClose}>← Pause</button>
      <button className="text-button" onClick={() => setSheet('list')}><List aria-hidden />Move {at + 1} of {session.items.length}</button>
    </div>
    <WorkoutLane state={state} done={progress.done} total={progress.total}/>
    <section className="card focus-card motion-in" key={exercise.id}>
      <button className="figure-button" onClick={() => onGuide(exercise)} aria-label="Form guide"><FormFigure exercise={exercise}/><span>Form guide</span></button>
      <div>
        <h1>{exercise.name}</h1>
        <p className="muted">{item.sets ? item.sets + ' × ' + item.reps : 'About ' + item.minutes + ' min'} · {exercise.area}</p>
      </div>
      {item.sets > 0 && <>
        <div className="set-pills" role="group" aria-label="Sets">
          {Array.from({ length: item.sets }, (_, i) => {
            const set = efforts[i]
            return <button key={i} className={set?.done ? 'done' : ''} aria-pressed={i === index} aria-label={'Set ' + (i + 1) + (set?.done ? ', done' : '')} onClick={() => setPicked(i)}>
              <small>Set {i + 1}</small><strong>{set?.done ? <><Check aria-hidden />{set.kg !== undefined ? set.kg + ' × ' : ''}{set.reps}</> : '–'}</strong>
            </button>
          })}
        </div>
        <div className="steppers">
          {!unloaded.includes(exercise.equipment) && <Stepper label="Weight" unit="kg" value={kg} step={2.5} onChange={value => save({ kg: value })}/>}
          <Stepper label={seconds ? 'Hold' : 'Reps'} unit={seconds ? 'sec' : 'reps'} value={reps} step={seconds ? 5 : 1} onChange={value => save({ reps: value })}/>
        </div>
        {past && <small className="prior">Last time · {past.map(set => (set.kg !== undefined ? set.kg + ' kg × ' : '') + (set.reps ?? '✓') + (seconds ? 's' : '')).join(' / ')}</small>}
      </>}
      {at === 0 && !progress.done && !short && <p className="notice">Warm up first with {session.warmup} min of easy movement.</p>}
      <p>{progress.done ? exercise.move : exercise.setup}</p>
      <div className="row split">
        <button className="text-button" onClick={() => setSheet('swap')}><Repeat2 aria-hidden />{exercise.equipment === 'machines' ? 'Machine busy? Swap' : 'Swap'}</button>
        {effort.done ? <button className="text-button" onClick={() => save({ done: false }, { restUntil: 0 })}><Undo2 aria-hidden />Undo this set</button>
          : !last && <button className="text-button" onClick={() => move(at + 1)}>Skip move<ChevronRight aria-hidden /></button>}
      </div>
    </section>
    {sameGym && <details className="card"><summary>Sharing one station? Take turns</summary><SessionRelay state={state} room={room}/></details>}

    <div className="workout-actions">
      {resting > 0 && <div className="rest-chip row" role="timer"><Dial fraction={resting / (draft.restSeconds ?? 90)} size={44}/>
        <span><strong>{resting} sec rest</strong><small>Your lane moved. Breathe.</small></span></div>}
      <Primary onClick={main.run}>{main.label}</Primary>
    </div>

    {sheet === 'list' && <Drawer title={session.label} onClose={() => setSheet(undefined)}>
      {session.items.map((entry, i) => <button key={entry.exercise.id} className="list-row" aria-current={i === at ? 'step' : undefined} onClick={() => { setSheet(undefined); move(i) }}>
        <span className="square-icon">{finished(entry) ? <Check aria-hidden /> : i + 1}</span>
        <span className="grow"><strong>{entry.exercise.name}</strong><small>{entry.sets ? entry.sets + ' × ' + entry.reps : entry.minutes + ' min'} · {entry.exercise.area}</small></span>
      </button>)}
      <div className="stack"><p className="muted small">Done enough for today? Finishing early still counts as a visit.</p>
        <button className="secondary" onClick={() => { setSheet(undefined); finish() }}>Finish early</button></div>
    </Drawer>}
    {sheet === 'swap' && <SwapSheet state={state} home={draft.home} session={session} index={at} onClose={() => setSheet(undefined)}
      onPick={choice => { setPicked(undefined); onSwap(at, choice); setSheet(undefined) }}
      kept={draft.favourite === exercise.id} onKeep={() => change({ favourite: draft.favourite === exercise.id ? undefined : exercise.id })}/>}
    {sheet === 'empty' && <Drawer title="No sets checked yet" onClose={() => setSheet(undefined)}><div className="stack">
      <p className="muted">A visit counts once you’ve moved. One set is enough.</p>
      <Primary onClick={() => setSheet(undefined)}>Back to my workout</Primary>
      <button className="secondary" onClick={onFinish}>I trained, I just didn’t log it</button>
    </div></Drawer>}
  </div>
}

function WorkoutLane({ state, done, total }: { state: State; done: number; total: number }) {
  if (!state.pair?.peer) return <div className="stack tight"><div className="row split small"><strong>Your lane</strong><span className="muted">{done} / {total} sets</span></div><SessionMeter done={done} total={total}/></div>
  const view = relayView(state)
  return <div className="workout-lane">
    <div className="row split small"><strong>You · {done} / {total} sets</strong><span className="muted">{view.peerDone ? view.name + ' finished' : view.peer ? view.name + ' · ' + Math.round(view.peer * 100) + '%' : view.name}</span></div>
    <RelayTrack mine={view.mineDone ? 1 : view.mine} peer={view.peer}/>
    <span className="sr-only" role="progressbar" aria-label="Checked sets" aria-valuenow={done} aria-valuemin={0} aria-valuemax={total}/>
  </div>
}

function Stepper({ label, unit, value, step, onChange }: { label: string; unit: string; value?: number; step: number; onChange: (value?: number) => void }) {
  const change = (by: number) => onChange(Math.min(999, Math.max(0, Math.round(((value ?? 0) + by) * 100) / 100)))
  return <div className="stepper">
    <button type="button" aria-label={'Less ' + label.toLowerCase()} onClick={() => change(-step)}><Minus aria-hidden /></button>
    <label><small>{label}</small><input type="number" inputMode="decimal" min="0" max="999" step="any" placeholder="–" value={value ?? ''} aria-label={label}
      onChange={event => {
        const next = event.target.valueAsNumber
        if (!event.target.value) onChange(undefined)
        else if (next >= 0 && next <= 999) onChange(next)
      }}/><small>{unit}</small></label>
    <button type="button" aria-label={'More ' + label.toLowerCase()} onClick={() => change(step)}><Plus aria-hidden /></button>
  </div>
}

function SwapSheet({ state, home, session, index, kept, onKeep, onPick, onClose }: {
  state: State; home: boolean; session: Session; index: number; kept: boolean; onKeep: () => void; onPick: (exercise: Exercise) => void; onClose: () => void
}) {
  const source = session.items[index].exercise
  const options = orderedExercises(atLocation(state.profile!, home)).filter(option => !session.items.some(item => item.exercise.id === option.id))
  const same = options.filter(option => option.pattern === source.pattern)
  const other = options.filter(option => option.pattern !== source.pattern)
  return <Drawer title="Swap an exercise" onClose={onClose}>
    <p className="muted">{same.length ? 'Same movement first. Other moves using your equipment are listed below.' : 'Choose another move you can do with your equipment.'}</p>
    <button className="text-button" aria-pressed={kept} onClick={onKeep}><Bookmark aria-hidden />{kept ? source.name + ' is saved for next time' : 'Keep ' + source.name.toLowerCase() + ' for next time'}</button>
    {[...same, ...other].map(option => <button className="list-row" key={option.id} onClick={() => onPick(option)}>
      <Dumbbell aria-hidden /><span className="grow"><strong>{option.name}</strong><small className="sentence">{patternName(option.pattern)} · {option.area}</small></span><ChevronRight aria-hidden />
    </button>)}
  </Drawer>
}

/** Seconds of rest left. Reads the clock, so it stays right after the phone was locked. */
function useRest(until: number) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    setNow(Date.now())
    if (until <= Date.now()) return
    const timer = window.setInterval(() => {
      setNow(Date.now())
      if (Date.now() >= until) { window.clearInterval(timer); buzz(200) }
    }, 250)
    return () => window.clearInterval(timer)
  }, [until])
  return Math.max(0, Math.ceil((until - now) / 1000))
}
