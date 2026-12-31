import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowLeft, ShieldCheck } from 'lucide-react'
import { goals } from './content'
import { defaultProfile, labelDay, labelTime, localDay, type Packet, type Profile } from './model'
import { Equipment, PlanStyle, TrainingSchedule } from './plan-controls'
import { Crest, Drawer, Primary } from './ui'
import { Plates, RelayTrack } from './visuals'

const steps = [
  { title: 'What’s your goal?', detail: 'It changes your exercises, reps and rest.' },
  { title: 'What fits your week?', detail: 'Start small. You can change this any time.' },
]

function ProfileGoals({ draft, update }: { draft: Profile; update: (value: Profile) => void }) {
  return <>
    <label className="field">Gym nickname<input value={draft.name} placeholder="Gym buddy" maxLength={18}
      onChange={event => update({ ...draft, name: event.target.value })} />
      <small>Optional. Your friend sees this name.</small>
    </label>
    <fieldset className="choices"><legend>Your goal</legend>
      {goals.map(goal => <label className={'goal-choice' + (draft.goal === goal.id ? ' selected' : '')} key={goal.id}>
        <input type="radio" name="goal" checked={draft.goal === goal.id} onChange={() => update({ ...draft, goal: goal.id })} />
        <span><strong>{goal.label}</strong><small>{goal.detail}</small></span>
      </label>)}
    </fieldset>
  </>
}

const clean = (draft: Profile) => ({
  ...draft,
  name: draft.name.trim() || 'Gym buddy',
  equipment: [...new Set<Profile['equipment'][number]>(['body', ...draft.equipment])],
})

export function Onboarding({ invite, onDone, saveFailed }: { invite?: Packet; onDone: (profile: Profile) => void; saveFailed: boolean }) {
  const today = localDay()
  const [step, setStep] = useState(0)
  const [draft, setDraft] = useState(() => defaultProfile(invite && invite.meet.day >= today ? invite.meet.day : today))
  const title = useRef<HTMLHeadingElement>(null)
  const screen = useRef(0)

  useEffect(() => {
    if (screen.current !== step) {
      window.scrollTo(0, 0)
      title.current?.focus({ preventScroll: true })
      screen.current = step
    }
  }, [step])

  function submit(event: FormEvent) {
    event.preventDefault()
    if (step < steps.length) setStep(step + 1)
    else onDone(clean(draft))
  }

  const current = steps[step - 1]
  const name = invite && (invite.sender.name === 'Gym buddy' ? 'Your friend' : invite.sender.name)
  const live = invite?.today?.total ? invite.today.done / invite.today.total : 0

  return <div className="phone onboarding">
    <header className="app-header"><div className="brand"><Crest /><span>set<span>relay</span></span></div></header>
    <main className="screen-stack">
      {saveFailed && <p className="notice" role="status">This browser couldn’t save your details. Your plan will work for this session.</p>}
      {step === 0 ? <section className="welcome-panel motion-in">
        {name && live > 0 ? <div className="invite-lanes"><RelayTrack mine={0} peer={live}/><div className="row split small"><span>Your lane</span><span>{name}</span></div></div> : <Plates pair />}
        <div className="welcome-copy">
          <h1 tabIndex={-1} ref={title}>{name ? name + ' saved you a lane' : 'Train together, at your pace'}</h1>
          {invite && <p className="invite-time"><strong>{labelDay(invite.meet.day)} · {labelTime(invite.meet.time)}</strong></p>}
          <p>{name ? 'Do your own workout, at any gym or at home. One visit each completes your week.' : 'Your sets move your lane. A friend’s sets move theirs. One visit each keeps your shared streak going.'}</p>
        </div>
        <Primary onClick={() => setStep(1)}>{name ? 'Set up my workout' : 'Get started'}</Primary>
        <p className="privacy-copy"><ShieldCheck aria-hidden />No sign-up. Exercises and weights stay on this phone</p>
      </section> : <>
        <div className="setup-top">
          <button className="text-button" onClick={() => setStep(step - 1)}><ArrowLeft aria-hidden />Back</button>
          <span>Step {step} of {steps.length}</span>
        </div>
        <div className="setup-progress" role="progressbar" aria-label="Setup progress" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={step}>
          {steps.map((item, index) => <i className={index < step ? 'filled' : ''} key={item.title} />)}
        </div>
        <div className="page-title motion-in" key={step}><h1 tabIndex={-1} ref={title}>{current.title}</h1><p>{current.detail}</p></div>
        <form className="card stack setup-panel" onSubmit={submit}>
          {step === 1 ? <ProfileGoals draft={draft} update={setDraft} /> : <>
            <TrainingSchedule draft={draft} update={setDraft} />
            <details><summary>Fine-tune equipment, split and start date</summary><div className="stack">
              <Equipment draft={draft} update={setDraft} />
              <PlanStyle draft={draft} update={setDraft} />
              <label className="field">First training day<input type="date" required value={draft.day} min={today} onChange={event => setDraft({ ...draft, day: event.target.value })} /></label>
            </div></details>
          </>}
          <div className="setup-submit"><Primary type="submit">{step === steps.length ? 'Show my workout' : 'Continue'}</Primary></div>
        </form>
      </>}
    </main>
  </div>
}

export function EditTrainingProfile({ profile, onClose, onSave }: { profile: Profile; onClose: () => void; onSave: (profile: Profile) => void }) {
  const today = localDay()
  const [draft, setDraft] = useState(profile.day < today ? { ...profile, day: today } : profile)
  return <Drawer title="Edit your plan" onClose={onClose}>
    <form className="stack" onSubmit={event => { event.preventDefault(); onSave(clean(draft)) }}>
      <ProfileGoals draft={draft} update={setDraft} />
      <TrainingSchedule draft={draft} update={setDraft} />
      <Equipment draft={draft} update={setDraft} />
      <PlanStyle draft={draft} update={setDraft} />
      <label className="field">Next training day<input type="date" required value={draft.day} min={today} onChange={event => setDraft({ ...draft, day: event.target.value })} /></label>
      <p className="muted small">Changes to the weekly streak target start next Monday.</p>
      <div className="setup-submit"><Primary type="submit">Save changes</Primary></div>
    </form>
  </Drawer>
}
