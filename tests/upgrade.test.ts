import assert from 'node:assert/strict'
import { test } from 'node:test'
import { atLocation, blankState, closeVisit, createMeet, daysFrom, decodePacket, defaultProfile, encodePacket, makePacket, newId, privacyLevels, type Profile, type State } from '../src/model.ts'
import { saveTrainingProfile, trainingStreak } from '../src/streak.ts'
import { findExercise } from '../src/content.ts'
import { workoutFor } from '../src/planner.ts'
import { duoStreak, recordCount, rewards } from '../src/achievements.ts'

const mon = '2027-01-04'
const state = saveTrainingProfile(blankState(), { ...defaultProfile(mon), name:'Rio', frequency:5, weekdays:[0,1,3,4,6] },mon)
test('five real training days with a missed Tuesday and an unscheduled visit',()=>{
  const walk = findExercise('walk')
  const first = closeVisit(state,walk,false,mon)
  assert.equal(first.profile?.day,'2027-01-05')
  const late = closeVisit(first,walk,true,'2027-01-06')
  assert.equal(late.profile?.day,'2027-01-07')
  assert.equal(workoutFor(late).label,workoutFor(first).label)
  assert.equal(closeVisit(late,walk,false,'2027-01-10').profile?.day,'2027-01-11')
})
test('Sunday starter gets one attainable visit then a normal target',()=>{
  const sunday = '2027-01-10'
  const initial = saveTrainingProfile(blankState(),{...defaultProfile(sunday),frequency:5},sunday)
  assert.equal(trainingStreak(initial,sunday).target,1)
  const trained = closeVisit(initial,findExercise('walk'),false,sunday)
  assert.equal(trainingStreak(trained,sunday).current,1)
  assert.equal(trainingStreak(trained,daysFrom(sunday,1)).target,5)
})
test('hybrid switch excludes gym-only stations across the full training cycle',()=>{
  for (let i=0;i<6;i++) {
    const profile = atLocation({...state.profile!,place:'Both',equipment:['body','machines'],homeKit:['body','band'],cycleStart:0},true)
    const session = workoutFor({...state,profile,visits:Array(i).fill({short:false})})
    assert(session.items.length && session.items.every(item=>['body','band'].includes(item.exercise.equipment)))
  }
})
test('records compare the same load, XP caps record credit at one bonus per day',()=>{
  const visits = [8,10,12].map((reps,i)=>({id:newId(),day:daysFrom(mon,i),short:false,exercise:'goblet',
    log:{goblet:[{kg:i===2?8:10,reps,done:true}],wall:[{kg:i===2?8:10,reps,done:true}]}}))
  assert.equal(recordCount(visits,mon),0)
  assert.equal(recordCount(visits,daysFrom(mon,1)),2)
  assert.equal(recordCount(visits,daysFrom(mon,2)),0)
  assert.equal(rewards({...state,visits}).xp,175)
})
test('privacy levels allow only selected fields and long packet round trips',()=>{
  const pair = {...createMeet(state,mon,'17:00'),since:mon}
  const visits = Array.from({length:30},(_,i)=>({id:newId(),day:daysFrom(mon,i),exercise:'goblet',short:false,
    log:{goblet:[{kg:52,reps:8,done:true}]},discovery:true,duo:pair.id,comeback:true}))
  for (const sharing of privacyLevels) {
    const snapshot: State = {...state,visits,pair:{...pair,sharing},badge:'Steady'}
    const packet = makePacket(snapshot,'invite')!
    assert(decodePacket(encodePacket(packet)))
    assert(!/goblet|kg|reps|log|meals/.test(JSON.stringify(packet)))
    assert.equal(packet.visits.length,sharing==='Private'?0:21)
    assert.equal(!!packet.badge,sharing==='Progress'||sharing==='Duo')
    if (sharing==='Activity') assert(!packet.visits[0].duo && !packet.visits[0].comeback)
  }
})
test('buddy streak requires both check-ins and preserves the unfinished week',()=>{
  const pair = {...createMeet(state,mon,'17:00'),since:mon}
  const visits = [mon,daysFrom(mon,7)].map(day=>({id:newId(),day,short:true,exercise:'walk'}))
  const earned = {...state,visits,pair:{...pair,peerVisits:visits}}
  assert.equal(duoStreak(earned,daysFrom(mon,15)),2)
  assert.equal(duoStreak(earned,daysFrom(mon,22)),0)
  assert.equal(duoStreak({...earned,pair},mon),0)
})

test('someone who trains at home gets gym equipment when they switch to a gym', () => {
  const home: Profile = { ...defaultProfile(), place: 'Home', equipment: ['body', 'band'] }
  const plan = (profile: Profile) => workoutFor({ ...blankState(), profile }).items.map(item => item.exercise.equipment)
  assert(atLocation(home, false).equipment.includes('band'))
  assert(plan(atLocation(home, false)).includes('machines'))
  assert(!plan(atLocation(home, true)).includes('machines'))
})
