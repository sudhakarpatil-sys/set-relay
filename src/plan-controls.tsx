import { CalendarRange, Check, Sparkles } from 'lucide-react'
import { equipmentFor, equipmentOptions } from './content'
import { trainingDays, type Profile } from './model'
import { durations, recommendedSplit, selectedSplit, splits, type PlanChoice } from './planner'

type Controls = { draft: Profile; update: (profile: Profile) => void }
type Place = NonNullable<Profile['place']>
const portable = equipmentOptions.filter(option => ['body', 'band', 'dumbbells', 'bench', 'cardio'].includes(option.id))

/** Changing place also changes the kit, so a gym plan starts with gym equipment and a home plan with what's at home. */
function moveTo(draft: Profile, place: Place): Profile {
  if (place === (draft.place ?? 'Gym')) return draft
  if (place === 'Home') return { ...draft, place, equipment: draft.homeKit ?? ['body'] }
  if (draft.place === 'Home') return { ...draft, place, homeKit: draft.equipment, equipment: equipmentFor(place) }
  return { ...draft, place }
}

export function TrainingSchedule({ draft, update }: Controls) {
  const days = trainingDays(draft)
  return <>
    <fieldset className="choices"><legend>Where do you train?</legend>
      <div className="option-wrap">{(['Gym', 'Home', 'Both'] as const).map(place => <label className="chip" key={place}>
        <input type="radio" name="place" checked={(draft.place ?? 'Gym') === place} onChange={() => update(moveTo(draft, place))}/>{place}
      </label>)}</div>
    </fieldset>
    <fieldset className="choices"><legend>Time per workout</legend>
      <div className="option-wrap">{durations.map(minutes => <label className="chip" key={minutes}>
        <input type="radio" name="minutes" checked={draft.minutes === minutes} onChange={() => update({ ...draft, minutes })} />{minutes} min
      </label>)}</div>
    </fieldset>
    <fieldset className="choices"><legend>Which days?</legend>
      <div className="day-select">{['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map((label, i) =>
        <button type="button" key={label} aria-pressed={days.includes(i)} onClick={() => {
          const selected = days.includes(i) ? days.filter(day => day !== i) : [...days, i]
          if (selected.length >= 2 && selected.length <= 6) update({ ...draft, weekdays: selected, frequency: selected.length as Profile['frequency'] })
        }}>{label}</button>)}</div>
      <small>{days.length} days is your weekly target. Pick 2 to 6.</small>
    </fieldset>
    <fieldset className="choices"><legend>Experience</legend>
      <div className="option-wrap">{([['beginner', 'New to lifting'], ['regular', 'Lift regularly']] as const)
        .map(([experience, label]) => <label className="chip" key={experience}>
          <input type="radio" name="experience" checked={(draft.experience ?? 'beginner') === experience}
            onChange={() => update({ ...draft, experience })} />{label}
        </label>)}</div>
    </fieldset>
  </>
}

export function Equipment({ draft, update }: Controls) {
  const home = draft.place === 'Home'
  return <>
    <Kit legend={home ? 'Equipment at home' : 'Equipment at your gym'} options={home ? portable : equipmentOptions} chosen={draft.equipment} onChange={equipment => update({ ...draft, equipment })}/>
    {draft.place === 'Both' && <Kit legend="Equipment at home" options={portable} chosen={draft.homeKit ?? ['body']} onChange={homeKit => update({ ...draft, homeKit })}/>}
  </>
}

function Kit({ legend, options, chosen, onChange }: { legend: string; options: readonly typeof equipmentOptions[number][]; chosen: Profile['equipment']; onChange: (kit: Profile['equipment']) => void }) {
  return <fieldset className="choices"><legend>{legend}</legend>
    <div className="option-wrap">{options.map(({ id, label }) => <label className="chip" key={id}>
      <input type="checkbox" checked={chosen.includes(id)} disabled={id === 'body'} onChange={() => onChange(chosen.includes(id) ? chosen.filter(item => item !== id) : [...chosen, id])} />{label}
    </label>)}</div>
  </fieldset>
}

export function PlanStyle({ draft, update }: Controls) {
  const isAuto = !draft.split || draft.split === 'auto'
  const recommendation = recommendedSplit(draft)
  const active = splits[selectedSplit(draft)]

  function choose(split: PlanChoice) {
    update({ ...draft, split })
  }

  return <>
    <fieldset className="choices"><legend>How should we plan?</legend>
      <div className="plan-methods">
        <label className={'method' + (isAuto ? ' selected' : '')}>
          <input className="sr-only" type="radio" name="plan-method" checked={isAuto} onChange={() => choose('auto')} />
          <Sparkles size={20} aria-hidden /><span><strong>Build a plan for me</strong><small>Recommend a split</small></span>{isAuto && <Check size={15} aria-hidden />}
        </label>
        <label className={'method' + (!isAuto ? ' selected' : '')}>
          <input className="sr-only" type="radio" name="plan-method" checked={!isAuto} onChange={() => choose(recommendation)} />
          <CalendarRange size={20} aria-hidden /><span><strong>Choose a split</strong><small>Pick your rotation</small></span>{!isAuto && <Check size={15} aria-hidden />}
        </label>
      </div>
    </fieldset>
    {!isAuto && <fieldset className="choices split-fields motion-in"><legend>Workout split</legend>
      {(Object.entries(splits) as [keyof typeof splits, typeof active][]).map(([id, split]) =>
        <label className={'goal-choice' + (draft.split === id ? ' selected' : '')} key={id}>
          <input type="radio" name="manual-split" checked={draft.split === id} onChange={() => choose(id)} />
          <span><strong>{split.label}</strong><small>{split.description}</small></span>
        </label>)}
    </fieldset>}
    {isAuto ? <div className="notice plan-suggestion" aria-live="polite"><Sparkles size={18} />
      <span><strong>{active.label} recommended</strong><small>{active.description} Based on your schedule and experience.</small></span>
    </div> : (draft.frequency ?? 3) < active.sessions.length && <p className="muted small">Your rotation can continue into the next week. The next session stays in order after time off.</p>}
  </>
}
