import { useEffect, useId, useRef, type ReactNode } from 'react'
import { ArrowRight, Repeat2, X } from 'lucide-react'
import type { Exercise } from './content'
import { FormFigure } from './figure'

export function Primary({ children, onClick, type = 'button', disabled = false }: {
  children: ReactNode; onClick?: () => void; type?: 'submit' | 'button'; disabled?: boolean
}) {
  return <button className="primary" type={type} onClick={onClick} disabled={disabled}>{children}<ArrowRight size={19} aria-hidden /></button>
}

export function Drawer({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const heading = useId()
  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])
  return (
    <dialog className="drawer" ref={ref} aria-labelledby={heading} onCancel={event => { event.preventDefault(); onClose() }}>
      <div className="drawer-head"><h2 id={heading}>{title}</h2><button type="button" className="icon-button" aria-label="Close" onClick={onClose}><X size={19} /></button></div>
      {children}
    </dialog>
  )
}

export function Crest() {
  return <span className="crest" aria-hidden><Repeat2 size={22} strokeWidth={2.65} /></span>
}

const stations: Record<string,string> = {
  press: 'Look for a backrest and two chest-height handles that push forward.',
  leg: 'Look for a reclined seat facing a broad footplate.',
  pull: 'Look for a long bar overhead and thigh pads above a seat.',
  'machine-row': 'Look for a chest pad facing two handles you pull towards you.',
  'machine-shoulder': 'Look for an upright backrest and handles that travel overhead.',
  'machine-curl': 'Look for a seated station with a roller behind the lower legs.',
}

export function FormGuide({ exercise, onClose }: { exercise: Exercise; onClose: () => void }) {
  return <Drawer title={exercise.name} onClose={onClose}>
    <FormFigure exercise={exercise} controls/>
    <dl className="guide-list">
      {stations[exercise.id] && <div><dt>Find the machine</dt><dd>{stations[exercise.id]} Check its adjustment diagram or ask staff to show you the seat and pins.</dd></div>}
      <div><dt>Set up</dt><dd>{exercise.setup}</dd></div>
      <div><dt>Move</dt><dd>{exercise.move}</dd></div>
      <div><dt>Watch for</dt><dd>{exercise.avoid}</dd></div>
    </dl>
    <a className="text-button" href={exercise.reference} target="_blank" rel="noreferrer">Exercise reference <ArrowRight size={15} /></a>
  </Drawer>
}
