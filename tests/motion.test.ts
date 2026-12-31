import assert from 'node:assert/strict'
import test from 'node:test'
import { exercises } from '../src/content.ts'
import { clips, frames, lengths, type Point } from '../src/motion.ts'

const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1])

test('every exercise has a moving form clip', () => {
  assert.deepEqual(exercises.map(exercise => exercise.id).filter(id => !clips[id]), [])
  for (const { id } of exercises) {
    const loop = frames(id)
    const moved = Math.max(...loop.flatMap(frame => [...frame.near.arm, ...frame.near.leg, frame.head].map((point, i) =>
      distance(point, [...loop[0].near.arm, ...loop[0].near.leg, loop[0].head][i]))))
    assert.ok(clips[id].hold || moved > 4, id + ' barely moves')
  }
})

test('clips loop without a jump and stay inside the picture', () => {
  for (const { id } of exercises) {
    const loop = frames(id), first = loop[0], last = loop.at(-1)!
    for (const [i, point] of [...first.near.arm, ...first.near.leg, first.head].entries())
      assert.ok(distance(point, [...last.near.arm, ...last.near.leg, last.head][i]) < 1, id + ' jumps when it repeats')
    for (const frame of loop) for (const [x, y] of [frame.head, ...frame.near.arm, ...frame.near.leg, ...frame.far.arm ?? [], ...frame.far.leg ?? []])
      assert.ok(x > 20 && x < 200 && y > 2 && y < 130, id + ' leaves the picture at ' + x + ', ' + y)
  }
})

test('limbs never stretch', () => {
  for (const { id } of exercises) for (const { near: { arm, leg } } of frames(id)) {
    assert.ok(distance(arm[0], arm[1]) < lengths.upperArm + 3.5 && distance(arm[1], arm[2]) < lengths.forearm + 1, id + ' arm')
    assert.ok(distance(leg[0], leg[1]) < lengths.thigh + 1 && distance(leg[1], leg[2]) < lengths.shin + 1, id + ' leg')
  }
})
