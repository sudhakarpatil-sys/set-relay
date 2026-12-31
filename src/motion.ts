// How each exercise moves. A figure has fixed limb lengths on a 220 × 132 grid with the floor at y = 125.
// Angles are in degrees: 0 points right, 90 points down. Side views face right.
export type Point = [number, number]
export type Gear = { line?: Point[]; disc?: Point; r?: number; held?: boolean }
export type Limb = Point[]
export type Frame = { head: Point; torso: Point[]; near: { arm: Limb; leg: Limb }; far: { arm?: Limb; leg?: Limb }; gear: Gear[] }
type Clip = {
  /** t runs 0 → 1 → 0 through one repetition, or 0 → 1 once around a cycle such as walking. */
  at: (t: number) => Frame
  works: 'arm' | 'leg' | 'body'
  /** The first half is the lowering half, so it should be the slow one. */
  lowers?: boolean
  cycle?: boolean
  above?: boolean
  /** Shown when the point of the exercise is to stay still. */
  hold?: boolean
  seconds?: number
}

export const lengths = { upperArm: 16, forearm: 15, thigh: 24, shin: 23, torso: 31 }
const { upperArm, forearm, thigh, shin, torso: back } = lengths
const neck = 13, foot = 11

const mix = (a: number, b: number, t: number) => a + (b - a) * t
const between = (a: Point, b: Point, t: number): Point => [mix(a[0], b[0], t), mix(a[1], b[1], t)]
const add = ([x, y]: Point, dx: number, dy: number): Point => [x + dx, y + dy]
const from = ([x, y]: Point, angle: number, length: number): Point =>
  [x + Math.cos(angle * Math.PI / 180) * length, y + Math.sin(angle * Math.PI / 180) * length]
const wave = (t: number) => Math.sin(t * Math.PI * 2)

/** The knee or elbow between two fixed ends. Side 1 bends a hanging limb to the right, -1 to the left. */
function joint(a: Point, b: Point, first: number, second: number, side: number): Point {
  const dx = b[0] - a[0], dy = b[1] - a[1]
  const d = Math.min(Math.hypot(dx, dy) || .01, first + second - .01)
  const along = (first ** 2 - second ** 2 + d ** 2) / (2 * d)
  const out = Math.sqrt(Math.max(0, first ** 2 - along ** 2)) * side
  return [a[0] + (dx * along + dy * out) / d, a[1] + (dy * along - dx * out) / d]
}

type Arm = { hand: Point; bend?: number } | { angles: [number, number] } | { elbow: Point; hand: Point }
type Leg = { ankle: Point; toes?: number; bend?: number } | { angles: [number, number]; toes?: number }

function armFrom(shoulder: Point, arm: Arm): Limb {
  if ('angles' in arm) {
    const elbow = from(shoulder, arm.angles[0], upperArm)
    return [shoulder, elbow, from(elbow, arm.angles[1], forearm)]
  }
  if ('elbow' in arm) return [shoulder, arm.elbow, arm.hand]
  return [shoulder, joint(shoulder, arm.hand, upperArm, forearm, arm.bend ?? -1), arm.hand]
}
function legFrom(hip: Point, leg: Leg): Limb {
  if ('angles' in leg) {
    const knee = from(hip, leg.angles[0], thigh), ankle = from(knee, leg.angles[1], shin)
    return [hip, knee, ankle, from(ankle, leg.toes ?? leg.angles[1] - 90, foot)]
  }
  return [hip, joint(hip, leg.ankle, thigh, shin, leg.bend ?? 1), leg.ankle, from(leg.ankle, leg.toes ?? 20, foot)]
}

type SidePose = { hip: Point; lean: number; arm: Arm; leg: Leg; farArm?: Arm; farLeg?: Leg; head?: number; gear?: Gear[] | ((hand: Point, limb: { ankle: Point; shoulder: Point }) => Gear[]) }
function side({ hip, lean, arm, leg, farArm, farLeg, head = lean, gear = [] }: SidePose): Frame {
  const shoulder = from(hip, lean, back)
  const near = { arm: armFrom(shoulder, arm), leg: legFrom(hip, leg) }
  return {
    head: from(shoulder, head, neck), torso: [shoulder, hip], near,
    far: { arm: farArm && armFrom(shoulder, farArm), leg: farLeg && legFrom(hip, farLeg) },
    gear: typeof gear === 'function' ? gear(near.arm[2], { ankle: near.leg[2], shoulder }) : gear,
  }
}

type FrontPose = { hipY: number; shoulderY?: number; headY?: number; arm: { angles: [number, number] } | { hand: Point; bend?: number }; seated?: boolean; gear?: (hand: Point, mirror: (p: Point) => Point) => Gear[] }
const middle = 110
const mirror = ([x, y]: Point): Point => [middle * 2 - x, y]
/** Facing us. Both sides do the same thing, so only the right one is described. */
function front({ hipY, shoulderY = hipY - back, headY = shoulderY - neck - 1, arm, seated, gear }: FrontPose): Frame {
  const right = armFrom([middle + 10, shoulderY], arm)
  const leg: Limb = seated ? [[middle + 5, hipY], [middle + 15, hipY + 4], [middle + 15, 116], [middle + 19, 121]]
    : [[middle + 5, hipY], [middle + 8, hipY + 23], [middle + 9, 116], [middle + 14, 121]]
  return {
    head: [middle, headY], torso: [[middle - 5, shoulderY + 1], [middle + 5, shoulderY + 1], [middle + 3, hipY], [middle - 3, hipY], [middle - 5, shoulderY + 1]],
    near: { arm: right, leg }, far: { arm: right.map(mirror), leg: leg.map(mirror) },
    gear: gear?.(right[2], mirror) ?? [],
  }
}

/** A straight body from the ankles up, as in a push-up. */
const straight = (ankle: Point, angle: number, arm: Arm, toes: number, gear: Gear[]): Frame =>
  side({ hip: from(ankle, angle, thigh + shin - .5), lean: angle, arm, leg: { ankle, toes }, gear })

const dumbbell = ([x, y]: Point): Gear[] => [
  { line: [[x - 8, y], [x + 8, y]], held: true }, { line: [[x - 8, y - 4], [x - 8, y + 4]], held: true }, { line: [[x + 8, y - 4], [x + 8, y + 4]], held: true },
]
const plate = (disc: Point): Gear[] => [{ disc, r: 11, held: true }]
const cable = (hand: Point, pulley: Point): Gear[] => [{ line: [hand, pulley], held: true }, { line: [pulley, [178, pulley[1]], [178, 124]] }, { line: [[168, 124], [188, 124]] }]
const band = (hand: Point, anchor: Point): Gear => ({ line: [hand, anchor], held: true })
const seat = (x: number, y: number): Gear[] => [{ line: [[x - 12, y], [x + 16, y]] }, { line: [[x, y], [x, 124]] }, { line: [[x - 12, 124], [x + 14, 124]] }]

const standing: Leg = { ankle: [104, 117] }
const stand = (arm: Arm, gear?: SidePose['gear']): Frame => side({ hip: [103, 70.2], lean: -89, arm, leg: standing, gear })
const squat = (t: number, arm: Arm, gear?: SidePose['gear']) => side({ hip: between([103, 70.2], [87, 94], t), lean: mix(-89, -54, t), head: mix(-89, -68, t), arm, leg: standing, gear })
const hinge = (t: number, arm: (shoulder: Point, hip: Point) => Arm, gear?: SidePose['gear']) => {
  const hip = between([103, 70.2], [87, 77], t), lean = mix(-89, -18, t)
  return side({ hip, lean, head: mix(-89, -24, t), arm: arm(from(hip, lean, back), hip), leg: standing, gear })
}
const lunge = (t: number, arm: Arm, gear?: SidePose['gear'], farArm?: Arm) =>
  side({ hip: between([100, 76], [100, 93], t), lean: -88, arm, farArm, leg: { ankle: [121, 117] }, farLeg: { ankle: [72, 113], toes: 50 }, gear })
const curl = (t: number, gear: (hand: Point) => Gear[]) => stand({ angles: [mix(96, 90, t), mix(80, -52, t)] }, gear)
const press = (t: number): { angles: [number, number] } => ({ angles: [mix(28, -68, t), mix(-90, -88, t)] })
const raise = (t: number): { angles: [number, number] } => ({ angles: [mix(80, 4, t), mix(74, -2, t)] })

function stride(t: number, ground: number): { ankle: Point; toes: number } {
  const p = (t % 1 + 1) % 1
  if (p < .6) return { ankle: [110 + mix(14, -14, p / .6), ground], toes: 20 }
  const swing = (p - .6) / .4
  return { ankle: [110 + mix(-14, 14, swing), ground - 8 * Math.sin(swing * Math.PI)], toes: mix(55, 5, swing) }
}
function walking(t: number, ground: number, gear: Gear[]): Frame {
  const swing = Math.cos(t * Math.PI * 2) * 26
  return side({ hip: [109, ground - 45 + Math.abs(wave(t)) * -1], lean: -86, leg: stride(t, ground), farLeg: stride(t + .5, ground),
    arm: { angles: [92 + swing, 66 + swing] }, farArm: { angles: [92 - swing, 66 - swing] }, gear })
}
/** Marks on the ground that slide back as the person walks. */
const ground = (t: number, y: number, left: number, right: number): Gear[] =>
  Array.from({ length: Math.floor((right - left) / 23.33) }, (_, i) => ({ line: [[left + 23.33 * (i + 1) - 23.33 * (t * 2 % 1), y], [left + 23.33 * (i + 1) - 23.33 * (t * 2 % 1) + 6, y]] as Point[] }))

const crank: Point = [110, 102]
const pedal = (t: number): Point => from(crank, t * 360, 9)
const above = ([x, y]: Point): Point => [middle + (62 - y), 70 + (x - middle)]
const lying = (arm: Arm, gear: (hand: Point) => Gear[]) => side({ hip: [109, 117], lean: 180, arm, leg: { ankle: [137, 117] }, gear: hand => [{ line: [[52, 124], [160, 124]] }, ...gear(hand)] })

export const clips: Record<string, Clip> = {
  walk: { works: 'leg', cycle: true, seconds: 1.5, at: t => walking(t, 117, ground(t, 129, 36, 190)) },
  treadmill: { works: 'leg', cycle: true, seconds: 1.5, at: t => walking(t, 109, [
    { line: [[70, 116], [152, 116]] }, { line: [[66, 124], [160, 124]] }, { line: [[152, 116], [158, 52], [146, 56]] }]) },
  bike: { works: 'leg', cycle: true, seconds: 1.4, at: t => {
    const foot = pedal(t), other = pedal(t + .5)
    return side({ hip: [91, 71], lean: -64, arm: { hand: [132, 58] }, leg: { ankle: add(foot, -4, -4) }, farLeg: { ankle: add(other, -4, -4) }, gear: [
      { line: [[80, 78], [100, 78]] }, { line: [[89, 78], crank, [140, 108], [132, 58], [140, 55]] }, { line: [[89, 78], [82, 124]] }, { line: [[70, 124], [152, 124]] },
      { disc: [142, 106], r: 14 }, { line: [other, crank, foot] }] })
  } },

  wall: { works: 'arm', lowers: true, at: t => straight([108, 117], mix(-66, -55, t), { hand: [168, 51] }, 25, [{ line: [[172, 16], [172, 124]] }]) },
  'incline-push': { works: 'arm', lowers: true, at: t => straight([60, 115], mix(-37, -26, t), { hand: [120, 96] }, 50, [{ line: [[110, 101], [180, 101]] }, { line: [[118, 101], [118, 124]] }, { line: [[172, 101], [172, 124]] }]) },
  press: { works: 'arm', at: t => side({ hip: [88, 92], lean: -93, leg: { ankle: [114, 117] }, arm: { hand: between([101, 70], [116, 65], t) }, gear: hand => [
    ...seat(88, 100), { line: [[77, 50], [77, 100]] }, { line: [hand, add(hand, 8, 0), [150, 28]], held: true }, { line: [[150, 24], [150, 124]] }, { line: [add(hand, 0, -6), add(hand, 0, 6)], held: true }] }) },
  'floor-press': { works: 'arm', at: t => lying({ hand: between([87, 103], [79, 87], t) }, dumbbell) },
  'rack-press': { works: 'arm', lowers: true, at: t => side({ hip: [110, 89], lean: 180, leg: { ankle: [134, 117] }, arm: { hand: between([80, 58.5], [87, 76], t) }, gear: hand => [
    { line: [[56, 97], [122, 97]] }, { line: [[66, 97], [66, 124]] }, { line: [[114, 97], [114, 124]] }, { line: [[50, 48], [50, 124]] }, ...plate(hand)] }) },

  'db-shoulder': { works: 'arm', at: t => front({ hipY: 93, seated: true, arm: press(t), gear: (hand, other) => [{ line: [[92, 100], [128, 100]] }, { line: [[110, 100], [110, 124]] }, ...dumbbell(hand), ...dumbbell(other(hand))] }) },
  'machine-shoulder': { works: 'arm', at: t => front({ hipY: 93, seated: true, arm: press(t), gear: (hand, other) => [
    { line: [[92, 100], [128, 100]] }, { line: [[98, 40], [98, 98], [122, 98], [122, 40], [98, 40]] },
    ...[hand, other(hand)].flatMap((p, i) => [{ line: [add(p, i ? 6 : -6, 0), [i ? 66 : 154, p[1]]] as Point[], held: true }, { line: [[i ? 66 : 154, 14], [i ? 66 : 154, 124]] as Point[] }])] }) },
  'wall-slide': { works: 'arm', at: t => side({ hip: [111, 70.2], lean: -89, leg: { ankle: [111, 117] }, arm: { elbow: between([126, 47], [125.5, 31], t), hand: between([128, 32], [128, 16], t) }, gear: [{ line: [[133, 6], [133, 124]] }] }) },
  lateral: { works: 'arm', at: t => front({ hipY: 71, arm: raise(t), gear: (hand, other) => [...dumbbell(hand), ...dumbbell(other(hand))] }) },
  'band-lateral': { works: 'arm', at: t => front({ hipY: 71, arm: raise(t), gear: (hand, other) => [{ line: [hand, [118, 123], [102, 123], other(hand)], held: true }] }) },
  'reverse-fly': { works: 'arm', at: t => front({ hipY: 78, shoulderY: 62, headY: 58, arm: { angles: [mix(92, 8, t), mix(88, -2, t)] }, gear: (hand, other) => [...dumbbell(hand), ...dumbbell(other(hand))] }) },
  'face-pull': { works: 'arm', at: t => stand({ elbow: between([119.5, 38], [96, 33], t), hand: between([134.5, 36], [108, 24], t) }, hand => cable(hand, [168, 30])) },

  pull: { works: 'arm', at: t => front({ hipY: 95, seated: true, arm: { hand: between([133, 37], [135, 60], t), bend: -1 }, gear: ([, y]) => [
    { line: [[92, 102], [128, 102]] }, { line: [[110, 102], [110, 124]] }, { line: [[110, y], [110, 8]], held: true }, { line: [[64, y + 5], [72, y], [148, y], [156, y + 5]], held: true }, { line: [[84, 8], [136, 8]] }] }) },
  'cable-pull': { works: 'arm', at: t => side({ hip: [86, 94], lean: mix(-88, -98, t), leg: { ankle: [112, 117] }, arm: { hand: between([104, 41], [99, 68], t) }, gear: hand => [...seat(84, 102), ...cable(hand, [134, 12])] }) },
  'prone-pull': { works: 'arm', above: true, at: t => {
    const pose = front({ hipY: 93, arm: { angles: [mix(-68, 48, t), mix(-84, -74, t)] } })
    const legs: Limb = [[115, 93], [118, 117], [119, 140], [119, 147]]
    return { head: above(pose.head), torso: pose.torso.map(above), near: { arm: pose.near.arm.map(above), leg: legs.map(above) }, far: { arm: pose.far.arm!.map(above), leg: legs.map(mirror).map(above) }, gear: [] }
  } },
  'prone-w': { works: 'arm', at: t => side({ hip: [98, 117], lean: mix(-1, -5, t), head: mix(4, -4, t), leg: { angles: [180, 180], toes: 172 }, gear: [{ line: [[36, 124], [172, 124]] }],
    arm: { elbow: between([116, 119], [115, 102], t), hand: between([131, 120], [130, 101], t) } }) },
  'seated-row': { works: 'arm', at: t => side({ hip: [86, 98], lean: mix(-82, -94, t), leg: { ankle: [125, 105], toes: -72 }, arm: { hand: between([119, 78], [95, 85], t) }, gear: hand => [...seat(84, 106), { line: [[132, 90], [127, 114]] }, ...cable(hand, [168, 82])] }) },
  'machine-row': { works: 'arm', at: t => side({ hip: [88, 94], lean: -88, leg: { ankle: [113, 117] }, arm: { hand: between([118, 72], [103, 78], t) }, gear: hand => [
    ...seat(86, 102), { line: [[103, 56], [103, 84]] }, { line: [[103, 84], [124, 98], [152, 98]] }, { line: [hand, [152, hand[1] - 4]], held: true }, { line: [add(hand, 0, -5), add(hand, 0, 5)], held: true }, { line: [[152, 34], [152, 124]] }] }) },
  'dumbbell-row': { works: 'arm', at: t => side({ hip: [84, 77], lean: -26, head: -20, leg: { ankle: [70, 117] }, farLeg: { ankle: [104, 117] }, arm: { hand: between([111, 94], [95, 79], t) }, farArm: { hand: [101, 90] }, gear: dumbbell }) },
  'band-row': { works: 'arm', at: t => side({ hip: [94, 72], lean: -91, leg: { ankle: [97, 117] }, arm: { hand: between([123, 50], [104, 58], t) }, gear: hand => [band(hand, [176, 56]), { line: [[176, 24], [176, 124]] }] }) },

  chair: { works: 'leg', at: t => {
    const hip = between([84, 94], [103, 70.2], Math.max(0, t * 1.25 - .25)), lean = -87 + Math.sin(t * Math.PI) * 38
    return side({ hip, lean, head: lean, leg: standing, arm: { angles: [mix(48, 60, t), mix(8, 30, t)] }, gear: [{ line: [[68, 58], [68, 124]] }, { line: [[68, 101], [94, 101], [94, 124]] }] })
  } },
  squat: { works: 'leg', lowers: true, at: t => squat(t, { angles: [mix(82, 4, t), mix(74, -4, t)] }) },
  goblet: { works: 'leg', lowers: true, at: t => squat(t, { angles: [mix(80, 76, t), mix(-45, -38, t)] }, ([x, y]) => [
    { line: [[x + 3, y - 6], [x + 3, y + 8]], held: true }, { line: [[x - 2, y - 6], [x + 8, y - 6]], held: true }, { line: [[x - 2, y + 8], [x + 8, y + 8]], held: true }]) },
  'rack-squat': { works: 'leg', lowers: true, at: t => squat(t, { angles: [mix(76, 92, t), mix(-116, -92, t)] }, (_, { shoulder }) => [{ disc: add(shoulder, -5, 0), r: 9, held: true }]) },
  leg: { works: 'leg', at: t => {
    const ankle = between([108, 88], [124, 78.5], t)
    return side({ hip: [84, 100], lean: -140, leg: { ankle, toes: -118 }, arm: { hand: [83, 101] }, gear: [
      { line: [[44, 78], [80, 109], [98, 109]] }, { line: [[88, 109], [88, 124]] }, { line: [[66, 124], [176, 124]] }, { line: [[102, 112], [172, 70], [172, 124]] },
      { line: [add(ankle, 8, 7), add(ankle, -3, -16)], held: true }] })
  } },
  'split-squat': { works: 'leg', lowers: true, at: t => lunge(t, { hand: [128, 57] }, [{ line: [[133, 34], [133, 124]] }], { angles: [96, 78] }) },
  'db-split': { works: 'leg', lowers: true, at: t => lunge(t, { angles: [94, 88] }, dumbbell) },

  'body-hinge': { works: 'body', lowers: true, at: t => hinge(t, (_, hip) => ({ hand: from(hip, mix(-60, -30, t), 7) })) },
  'db-rdl': { works: 'body', lowers: true, at: t => hinge(t, () => ({ angles: [mix(80, 96, t), mix(76, 94, t)] }), dumbbell) },
  'barbell-rdl': { works: 'body', lowers: true, at: t => hinge(t, () => ({ angles: [mix(80, 96, t), mix(76, 94, t)] }), plate) },
  bridge: { works: 'body', at: t => {
    const lean = mix(180, 152, t), hip = from([72, 117], lean - 180, back)
    return side({ hip, lean, head: 176, leg: { ankle: [130, 117] }, arm: { angles: [10, 2] }, gear: [{ line: [[44, 124], [156, 124]] }] })
  } },
  'heel-walkout': { works: 'leg', cycle: true, seconds: 5, at: t => {
    const step = (i: number, row: number[]) => row[(i + 8) % 8], at = t * 8, i = Math.floor(at), move = Math.min(1, (at - i) * 1.6)
    const heel = (row: number[]): Leg => {
      const a = step(i, row), b = step(i + 1, row)
      return { ankle: [mix(a, b, move), 119 - (a === b ? 0 : Math.sin(move * Math.PI) * 6)], toes: -62 }
    }
    return side({ hip: from([72, 117], -26, back), lean: 154, head: 176, arm: { angles: [10, 2] }, gear: [{ line: [[44, 124], [168, 124]] }],
      leg: heel([122, 130, 130, 138, 138, 130, 130, 122]), farLeg: heel([122, 122, 130, 130, 138, 138, 130, 130]) })
  } },
  'machine-curl': { works: 'leg', at: t => side({ hip: [92, 85], lean: -100, leg: { angles: [2, mix(20, 112, t)] }, arm: { hand: [105, 78] }, gear: (_, { ankle }) => [
    { line: [[76, 50], [86, 95], [116, 95]] }, { line: [[98, 95], [98, 124]] }, { line: [[80, 124], [120, 124]] }, { line: [[104, 77], [116, 77]] }, { line: [[116, 86], from(ankle, mix(20, 112, t) + 90, 8)], held: true }, { disc: from(ankle, mix(20, 112, t) + 90, 8), r: 4, held: true }] }) },
  calf: { works: 'leg', at: t => {
    const ankle = between([104, 117], [107, 110], t)
    return side({ hip: add(ankle, -1, -46), lean: -89, leg: { ankle, toes: Math.atan2(121 - ankle[1], 114.4 - ankle[0]) * 180 / Math.PI }, arm: { hand: [128, 51] }, gear: [{ line: [[133, 14], [133, 124]] }] })
  } },

  'db-curl': { works: 'arm', at: t => curl(t, dumbbell) },
  'band-curl': { works: 'arm', at: t => curl(t, hand => [band(hand, [110, 122])]) },
  'cable-curl': { works: 'arm', at: t => curl(t, hand => cable(hand, [168, 114])) },
  pushdown: { works: 'arm', at: t => stand({ angles: [94, mix(-28, 78, t)] }, hand => cable(hand, [140, 12])) },
  'db-triceps': { works: 'arm', lowers: true, at: t => lying({ angles: [mix(-92, -98, t), mix(-92, -196, t)] }, ([x, y]) => [{ line: [[x, y - 7], [x, y + 7]], held: true }, { line: [[x - 4, y - 7], [x + 4, y - 7]], held: true }, { line: [[x - 4, y + 7], [x + 4, y + 7]], held: true }]) },
  'wall-triceps': { works: 'arm', lowers: true, at: t => straight([106, 117], mix(-68, -59, t), { hand: [164.5, 43] }, 25, [{ line: [[169, 12], [169, 124]] }]) },

  'dead-bug': { works: 'body', cycle: true, seconds: 6, at: t => {
    const reach = (x: number) => Math.max(0, wave(x)) ** .8, a = reach(t), b = reach(t + .5)
    const arm = (r: number): Arm => ({ angles: [mix(-90, -170, r), mix(-90, -174, r)] }), leg = (r: number): Leg => ({ angles: [mix(-90, -14, r), mix(0, -8, r)] })
    return side({ hip: [103, 117], lean: 180, arm: arm(a), farLeg: leg(a), farArm: arm(b), leg: leg(b), gear: [{ line: [[34, 124], [160, 124]] }] })
  } },
  plank: { works: 'body', hold: true, seconds: 4, at: t => straight([57, 115], mix(-8, -7.2, t), { elbow: [134, 119], hand: [149, 120] }, 50, []) },
}

const ease = (x: number) => (1 - Math.cos(x * Math.PI)) / 2

/** One loop of an exercise as evenly spaced frames. The lowering half is slower, and each end has a short pause. */
export function frames(id: string, count = 30): Frame[] {
  const clip = clips[id]
  if (!clip) return []
  const turn = clip.lowers ? .5 : .32, pause = .08
  return Array.from({ length: count + 1 }, (_, i) => {
    const u = i / count
    if (clip.cycle) return clip.at(u)
    return clip.at(u < turn ? ease(u / turn) : u < turn + pause ? 1 : u < 1 - pause ? 1 - ease((u - turn - pause) / (1 - 2 * pause - turn)) : 0)
  })
}
export const secondsOf = (id: string) => clips[id]?.seconds ?? 3.4
