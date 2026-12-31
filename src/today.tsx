import { useState } from 'react'
import { CalendarDays, CalendarPlus, ChevronRight, Dumbbell, Footprints, House, Timer, Trophy } from 'lucide-react'
import { recordCount } from './achievements'
import { saveVisitFile } from './calendar'
import { findExercise, type Exercise } from './content'
import { atLocation, canComeBack, labelDay, labelTime, localDay, nextTrainingDay, suggestedDay, type State } from './model'
import { patternName, planReason, selectedSplit, splits, workoutFor } from './planner'
import { relayView } from './relay'
import { StreakCard } from './streak-card'
import { Drawer, Primary } from './ui'
import { Plates, RelayTrack } from './visuals'

type Start = (short: boolean, home: boolean, easy?: boolean) => void
type Sheet = 'options' | 'split' | 'intro' | 'discard'

export function Today({ state, onSetup, onStart, onDiscard, onReschedule, onProgress, onTogether, onGuide, onRest }: {
  state: State; onSetup: () => void; onStart: Start; onDiscard: () => void; onReschedule: (day: string) => void
  onProgress: () => void; onTogether: () => void; onGuide: (exercise: Exercise) => void; onRest: (value: boolean) => void
}) {
  const [sheet, setSheet] = useState<Sheet>()
  const [location, setLocation] = useState<boolean>()
  const close = () => setSheet(undefined)
  const profile = state.profile!
  const today = localDay()
  const doneToday = state.visits.some(visit => visit.day === today)
  const comeback = !state.draft && !doneToday && canComeBack(state)
  const home = state.draft?.home ?? location ?? profile.place === 'Home'
  const place = atLocation(profile, home)
  const planned = state.draft?.session ?? workoutFor({ ...state, profile: place }, comeback)
  const last = state.visits.at(-1)
  const records = last ? recordCount(state.visits, last.day) : 0
  const day = suggestedDay(state)
  const pair = state.pair
  const view = relayView(state)
  const sameGym = pair?.phase === 'confirmed' && pair.mode === 'together' && pair.peerMode === 'together' && pair.meet.day === day
  const fresh = !state.draft && !doneToday

  const remind = () => saveVisitFile({ id: (pair?.meet.id ?? state.id) + day, day, time: pair?.meet.time ?? '18:00' }, 'Set Relay · ' + planned.label, profile.minutes)

  const eyebrow = doneToday ? 'Visit saved' : state.draft ? 'In progress' : comeback ? 'Good to see you' : sameGym ? 'Buddy workout' : home ? 'Home workout' : 'Gym workout'
  const title = doneToday ? (pair?.peer ? (view.peerDone ? 'Relay complete' : 'Baton passed') : 'You did it') : comeback ? 'Start small' : planned.label
  const count = planned.items.length
  const detail = doneToday ? (last?.label ?? 'Workout') + ' · ' + labelDay(today)
    : state.draft ? 'Your sets and swaps are saved'
    : comeback ? 'One familiar move is enough. Your next full workout stays in order.'
    : count + (count === 1 ? ' move · ' : ' moves · ') + planned.minutes + ' min'

  return <div className="screen-stack">
    <section className="hero">
      <div className="hero-content">
        <div className="hero-copy"><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{detail}</p></div>
        <Plates complete={doneToday}/>
      </div>
      <div className="hero-meta">
        {doneToday ? <span><Trophy aria-hidden />+{last?.comeback ? 100 : 50} XP{records ? ' · ' + records + (records === 1 ? ' new record' : ' new records') : ''}</span>
          : <span><CalendarDays aria-hidden />{comeback ? 'Whenever you’re ready' : day === today ? 'Today' : labelDay(day)}{sameGym && !comeback ? ' · ' + labelTime(pair.meet.time) : ''}</span>}
        <span>{doneToday ? 'Next · ' + labelDay(day) : comeback ? '5 min' : sameGym ? 'With ' + view.name : planned.split}</span>
      </div>
      <Primary onClick={doneToday ? (pair?.peer ? onTogether : onProgress) : () => onStart(comeback, home)}>
        {doneToday ? (pair?.peer ? 'See our relay' : 'See my progress') : state.draft ? 'Resume workout' : comeback ? 'Start short visit' : 'Start my visit'}
      </Primary>
      {doneToday && <button className="secondary" onClick={remind}><CalendarPlus aria-hidden />Remind me for {labelDay(day)}</button>}
      {fresh && <button className="secondary" onClick={() => setSheet('options')}>{comeback ? 'Other ways back' : 'Not today'}</button>}
      {state.draft && <button className="text-button centered" onClick={() => setSheet('discard')}>Discard draft</button>}
    </section>

    <button className="card relay-card" onClick={onTogether}>
      <span className="row split"><strong>{pair?.peer ? 'You and ' + view.name : 'This week’s relay'}</strong>{pair ? <ChevronRight aria-hidden /> : <span className="pill">Invite</span>}</span>
      <RelayTrack mine={view.mine} peer={view.peer}/>
      <span className="muted small">{view.line}</span>
    </button>

    <StreakCard state={state} onRest={onRest}/>

    {!comeback && <section className="card preview-card">
      <div className="row split"><h2>{doneToday ? 'Next · ' + planned.label : 'Your moves'}</h2><button className="text-button" onClick={onSetup}>Edit plan</button></div>
      <p className="muted small">{planReason(place)}</p>
      {planned.items.map(({ exercise, sets, reps, minutes }) => <button key={exercise.id} className="list-row" onClick={() => onGuide(exercise)}>
        <span className="square-icon"><Dumbbell aria-hidden /></span>
        <span className="grow"><strong>{exercise.name}</strong><small>{sets ? sets + ' × ' + reps : minutes + ' min'} · {exercise.area}</small></span><ChevronRight aria-hidden />
      </button>)}
      <div className="row split">
        <button className="text-button" onClick={() => setSheet('intro')}>First day guide</button>
        <button className="text-button" onClick={() => setSheet('split')}>View split</button>
      </div>
    </section>}

    {state.visits.length > 0 && <section className="card history-card"><h2>Recent visits</h2>
      {state.visits.slice(-3).reverse().map(visit => <div key={visit.id} className="row split history-row">
        <span>{visit.short ? 'Short visit · ' + findExercise(visit.exercise).name : visit.label ?? findExercise(visit.exercise).name}</span><span className="muted">{labelDay(visit.day)}</span></div>)}
    </section>}

    {sheet === 'options' && <Options home={home} comeback={comeback} nextDay={nextTrainingDay(profile, today)} onClose={close}
      onStart={(...choice) => { close(); onStart(...choice) }} onPlace={() => { setLocation(!home); close() }} onMove={target => { close(); onReschedule(target) }}/>}
    {sheet === 'split' && <Drawer title={planned.split} onClose={close}>
      <p className="muted">Finish a full workout to move to the next one. Short visits count towards your week and keep your place.</p>
      <div className="cycle-stack">{splits[selectedSplit(profile)].sessions.map((session, i) => <div key={session.label + i} className="cycle-row">
        <span className="square-icon">{i + 1}</span>
        <span className="grow"><strong>{session.label}</strong><small>{session.patterns.slice(0, 3).map(patternName).join(' · ')}</small></span>
        {planned.label === session.label && <span className="subtle-pill">Next</span>}
      </div>)}</div>
    </Drawer>}
    {sheet === 'intro' && <Drawer title={home ? 'Your first home session' : 'Your first gym visit'} onClose={close}><div className="stack">
      <h3>1. Find your space</h3><p>{home ? 'Make room to move freely.' : 'Ask staff to show you how to adjust your first machine. The guide tells you what to look for.'}</p>
      <h3>2. Preview one move</h3><p>Tap an exercise to see the setup, the movement and what to watch for. Swap it if the station is busy.</p>
      <h3>3. Go at your pace</h3><p>Warm up, then complete one set at a time. You can pause and come back later.</p>
      <Primary onClick={() => { close(); onGuide(planned.items[0].exercise) }}>Preview my first move</Primary>
    </div></Drawer>}
    {sheet === 'discard' && <Drawer title="Discard this workout?" onClose={close}><div className="stack">
      <p>The sets from this workout will be removed. Your completed visits stay.</p>
      <Primary onClick={() => { onDiscard(); close() }}>Discard workout</Primary>
    </div></Drawer>}
  </div>
}

function Options({ home, comeback, nextDay, onStart, onPlace, onMove, onClose }: {
  home: boolean; comeback: boolean; nextDay: string; onStart: Start; onPlace: () => void; onMove: (day: string) => void; onClose: () => void
}) {
  const choices = [
    comeback ? { Icon: Dumbbell, title: 'My regular workout', detail: 'Pick up where you left off', run: () => onStart(false, home) }
      : { Icon: Timer, title: 'Five-minute version', detail: 'One familiar move. Counts as a full visit', run: () => onStart(true, home) },
    { Icon: Footprints, title: 'Easy walk', detail: 'Low energy? This counts too', run: () => onStart(true, home, true) },
    { Icon: House, title: home ? 'Switch to gym' : 'Switch to home workout', detail: 'Same plan, different equipment', run: onPlace },
    { Icon: CalendarDays, title: 'Move to ' + labelDay(nextDay), detail: 'Nothing is lost', run: () => onMove(nextDay) },
  ]
  return <Drawer title="What fits today?" onClose={onClose}>
    {choices.map(({ Icon, title, detail, run }) => <button key={title} className="list-row" onClick={run}>
      <span className="square-icon"><Icon aria-hidden /></span><span className="grow"><strong>{title}</strong><small>{detail}</small></span><ChevronRight aria-hidden />
    </button>)}
  </Drawer>
}
