import { useMemo, useRef, useState } from 'react'
import { Pause, Play } from 'lucide-react'
import type { Exercise } from './content'
import { clips, frames, secondsOf, type Limb, type Point } from './motion'

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const text = (points: Point[]) => points.map(point => point.map(n => n.toFixed(1)).join(',')).join(' ')

/** A line that follows its frames. The browser plays it, so nothing runs in React while it moves. */
function Moving({ steps, seconds, color, width, shown }: { steps: Limb[]; seconds: number; color: string; width: number; shown: number }) {
  const values = steps.map(text), moves = values.some(value => value !== values[0])
  return <polyline points={values[shown]} fill="none" stroke={color} strokeWidth={width}>
    {moves && !still() && <animate attributeName="points" values={values.join(';')} dur={seconds + 's'} repeatCount="indefinite"/>}
  </polyline>
}
function Disc({ steps, seconds, radius, fill, stroke, shown }: { steps: Point[]; seconds: number; radius: number; fill: string; stroke?: string; shown: number }) {
  return <circle cx={steps[shown][0]} cy={steps[shown][1]} r={radius} fill={fill} stroke={stroke} strokeWidth="3">
    {!still() && ([0, 1] as const).map(axis => <animate key={axis} attributeName={axis ? 'cy' : 'cx'} values={steps.map(point => point[axis].toFixed(1)).join(';')} dur={seconds + 's'} repeatCount="indefinite"/>)}
  </circle>
}

const paint = { lime: '#b7ff00', limeFar: '#6b9500', body: '#f4f7f2', limb: '#c3cec5', limbFar: '#6d7d71', gear: '#718879', edge: '#0e1410' }

export function FormFigure({ exercise, controls }: { exercise: Exercise; controls?: boolean }) {
  const svg = useRef<SVGSVGElement>(null)
  const [paused, setPaused] = useState(false)
  const loop = useMemo(() => frames(exercise.id), [exercise.id])
  const clip = clips[exercise.id]
  if (!clip) return null
  const seconds = secondsOf(exercise.id)
  // With reduced motion the figure stays at the working end of the move.
  const shown = still() ? clip.cycle ? 4 : clip.lowers ? 16 : 11 : 0
  const both = clip.works === 'body'
  const arm = clip.works === 'arm' ? [paint.lime, paint.limeFar] : [paint.limb, paint.limbFar]
  const leg = clip.works === 'leg' ? [paint.lime, paint.limeFar] : [paint.limb, paint.limbFar]
  const shared = { seconds, shown }
  const leg3 = (limbs: Limb[], color: string) => <>
    <Moving steps={limbs.map(l => [l[2], l[3]])} color={color} width={6} {...shared}/>
    <Moving steps={limbs.map(l => [l[1], l[2]])} color={color} width={8} {...shared}/>
    <Moving steps={limbs.map(l => [l[0], l[1]])} color={color} width={10} {...shared}/>
  </>
  const arm2 = (limbs: Limb[], color: string, edge = false) => <>
    {edge && <Moving steps={limbs} color={paint.edge} width={10} {...shared}/>}
    <Moving steps={limbs.map(l => [l[1], l[2]])} color={color} width={5.5} {...shared}/>
    <Moving steps={limbs.map(l => [l[0], l[1]])} color={color} width={7} {...shared}/>
  </>
  const gear = (held: boolean) => loop[0].gear.map((item, i) => !!item.held === held && (item.disc
    ? <Disc key={i} steps={loop.map(frame => frame.gear[i].disc!)} radius={item.r!} fill="#17201a" stroke={paint.gear} {...shared}/>
    : <Moving key={i} steps={loop.map(frame => frame.gear[i].line!)} color={paint.gear} width={3} {...shared}/>))
  const facing = !!loop[0].torso[2]

  function toggle() {
    if (paused) svg.current?.unpauseAnimations()
    else svg.current?.pauseAnimations()
    setPaused(!paused)
  }
  const drawing = <svg ref={svg} key={exercise.id} className="form-illustration" viewBox="20 2 180 130" role="img" aria-label={exercise.name + ' form' + (clip.above ? ', seen from above' : '')} strokeLinecap="round" strokeLinejoin="round">
    {clip.above ? <rect x="26" y="22" width="168" height="96" rx="8" fill="#ffffff05" stroke="#4a5d4e"/> : <line x1="25" y1="125.5" x2="195" y2="125.5" stroke="#4a5d4e"/>}
    {gear(false)}
    {loop[0].far.leg && leg3(loop.map(frame => frame.far.leg!), leg[1 - Number(facing)])}
    {loop[0].far.arm && !facing && arm2(loop.map(frame => frame.far.arm!), arm[1])}
    {leg3(loop.map(frame => frame.near.leg), leg[0])}
    <Moving steps={loop.map(frame => frame.torso)} color={both ? paint.lime : paint.body} width={facing ? 10 : 14} {...shared}/>
    <Disc steps={loop.map(frame => frame.head)} radius={8} fill={paint.body} {...shared}/>
    {loop[0].far.arm && facing && arm2(loop.map(frame => frame.far.arm!), arm[0], true)}
    {arm2(loop.map(frame => frame.near.arm), arm[0], true)}
    {gear(true)}
    {clip.hold && <text x="34" y="24" fontSize="9" fill="#a4aea5">Hold steady and breathe</text>}
    {clip.above && <text x="34" y="36" fontSize="8" fill="#a4aea5">Seen from above</text>}
  </svg>
  if (!controls || still()) return drawing
  return <div className="form-clip">{drawing}<button type="button" className="icon-button" onClick={toggle} aria-label={paused ? 'Play the movement' : 'Pause the movement'}>{paused ? <Play size={18} aria-hidden/> : <Pause size={18} aria-hidden/>}</button></div>
}
