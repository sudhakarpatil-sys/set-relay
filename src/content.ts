export const equipmentOptions = [
  { id: 'body', label: 'Open space' },
  { id: 'cardio', label: 'Bike or treadmill' },
  { id: 'machines', label: 'Strength machines' },
  { id: 'bench', label: 'Bench or chair' },
  { id: 'dumbbells', label: 'Dumbbells' },
  { id: 'cable', label: 'Cable station' },
  { id: 'barbell', label: 'Barbell + rack' },
  { id: 'band', label: 'Resistance bands' },
] as const

export type Equipment = typeof equipmentOptions[number]['id']

/** What a place usually has. People can change it, but a gym plan should never start with only a floor. */
export function equipmentFor(place: 'Gym' | 'Home' | 'Both'): Equipment[] {
  return place === 'Home' ? ['body'] : ['body', 'cardio', 'machines', 'bench', 'dumbbells', 'cable']
}
export type Goal = 'confidence' | 'routine' | 'strength' | 'muscle'
export type Pattern = 'cardio' | 'chest' | 'row' | 'pulldown' | 'shoulders' | 'delts' | 'rear-delts'
  | 'squat' | 'hinge' | 'single-leg' | 'hamstrings' | 'calves' | 'glutes' | 'core' | 'biceps' | 'triceps'
export type Exercise = {
  id: string
  name: string
  equipment: Equipment
  type: 'steady' | 'reps'
  pattern: Pattern
  skill?: 'regular'
  area: string
  setup: string
  move: string
  avoid: string
  reference: string
}

const gymGuide = 'https://www.puregym.com/blog/how-to-use-gym-equipment/'

const starterExercises: readonly Exercise[] = [
  {
    id: 'walk', name: 'Easy walk', equipment: 'body', type: 'steady', pattern: 'cardio', area: 'Open space',
    setup: 'Find a clear walking route or a place to march gently in place.',
    move: 'Take relaxed steps at a pace you can comfortably talk at.',
    avoid: 'Give yourself space and avoid treating it as a speed test.',
    reference: 'https://www.nhs.uk/live-well/exercise/walking-for-health/',
  },
  {
    id: 'wall', name: 'Wall push-up', equipment: 'body', type: 'reps', pattern: 'chest', area: 'Clear wall',
    setup: 'Place your hands on a clear wall around shoulder height. Stand a short step away.',
    move: 'Bend your elbows to come toward the wall, then gently press away.',
    avoid: 'Keep your body moving as one unit instead of reaching forward with your chin.',
    reference: 'https://www.nhs.uk/live-well/exercise/strength-exercises/',
  },
  {
    id: 'chair', name: 'Sit to stand', equipment: 'bench', type: 'reps', pattern: 'squat', area: 'Stable chair',
    setup: 'Sit toward the front of a stable chair with both feet flat.',
    move: 'Lean forward slightly, stand up, then lower back down with control.',
    avoid: 'Use a steady chair and slow down before returning to the seat.',
    reference: 'https://www.nhs.uk/live-well/exercise/strength-exercises/',
  },
  {
    id: 'squat', name: 'Bodyweight squat', equipment: 'body', type: 'reps', pattern: 'squat', area: 'Open space',
    setup: 'Stand with feet roughly shoulder-width apart and room around you.',
    move: 'Bend your hips and knees through a comfortable range, then stand tall.',
    avoid: 'Keep your feet grounded and skip the urge to go deeper than feels steady.',
    reference: 'https://www.acefitness.org/resources/everyone/exercise-library/135/bodyweight-squat/',
  },
  {
    id: 'bike', name: 'Stationary bike', equipment: 'cardio', type: 'steady', pattern: 'cardio', area: 'Cardio area',
    setup: 'Ask gym staff to show you the seat and resistance adjustments if the bike is unfamiliar.',
    move: 'Start with easy resistance and pedal at an even, comfortable pace.',
    avoid: 'Set the seat before starting so you can pedal without reaching.',
    reference: gymGuide,
  },
  {
    id: 'treadmill', name: 'Treadmill walk', equipment: 'cardio', type: 'steady', pattern: 'cardio', area: 'Cardio area',
    setup: 'Read the treadmill instructions and find the stop control before starting.',
    move: 'Start at a low speed and settle into a comfortable walk.',
    avoid: 'Wait for the belt to stop before stepping off.',
    reference: gymGuide,
  },
  {
    id: 'press', name: 'Seated chest press', equipment: 'machines', type: 'reps', pattern: 'chest', area: 'Strength machines',
    setup: 'Set the seat so the handles are around chest height. Ask staff to show you the controls.',
    move: 'From a supported seat, press smoothly away and bring the handles back slowly.',
    avoid: 'Keep the weight manageable so you can control the return without rocking forward.',
    reference: 'https://www.puregym.com/blog/how-to-use-the-chest-press/',
  },
  {
    id: 'leg', name: 'Seated leg press', equipment: 'machines', type: 'reps', pattern: 'squat', area: 'Strength machines',
    setup: 'Ask staff to show you how that machine adjusts. Plant both feet on the plate.',
    move: 'Push through both feet and bend your knees again slowly through a comfortable range.',
    avoid: 'Keep your back supported and avoid snapping your knees straight.',
    reference: 'https://www.puregym.com/blog/how-to-use-the-leg-press/',
  },
  {
    id: 'pull', name: 'Lat pulldown', equipment: 'machines', type: 'reps', pattern: 'pulldown', area: 'Strength machines',
    setup: 'Adjust the thigh pad with help if needed. Sit tall with feet grounded.',
    move: 'Draw the bar toward the upper chest, then let it return with control.',
    avoid: 'Choose a light setting so the movement stays smooth without swinging.',
    reference: 'https://www.puregym.com/exercises/back/lat-exercises/lat-pulldown/',
  },
]

function strengthMove(
  id: string,
  name: string,
  equipment: Equipment,
  pattern: Pattern,
  cues: [setup: string, move: string, avoid: string],
  options: { skill?: 'regular'; reference?: string } = {},
): Exercise {
  const areas: Record<Equipment, string> = {
    body: 'Open space', cardio: 'Cardio area', bench: 'Stable bench or chair',
    machines: 'Strength machines', dumbbells: 'Dumbbell area', cable: 'Cable station',
    barbell: 'Barbell rack', band: 'Resistance bands',
  }
  return {
    id, name, equipment, pattern, area: areas[equipment], type: 'reps',
    setup: cues[0], move: cues[1], avoid: cues[2],
    reference: options.reference ?? 'https://www.puregym.com/blog/a-guide-to-weight-training-equipment-at-the-gym/',
    skill: options.skill,
  }
}

const basics = { reference: 'https://www.nhs.uk/live-well/exercise/strength-exercises/' }
const additionalExercises = [
  strengthMove('seated-row', 'Seated cable row', 'cable', 'row', [
    'Sit tall with feet braced and a light setting selected.',
    'Pull the handle toward your lower ribs. Let it return with control.',
    'Keep your torso quiet instead of leaning back to move the weight.',
  ]),
  strengthMove('machine-row', 'Supported machine row', 'machines', 'row', [
    'Adjust the seat so you can reach the handles with your chest on the pad.',
    'Bring the handles toward your ribs, then extend your arms slowly.',
    'Keep the weight light enough to stay against the pad.',
  ]),
  strengthMove('dumbbell-row', 'Dumbbell row', 'dumbbells', 'row', [
    'Set a staggered stance and rest your free hand on your front thigh for support.',
    'Draw the dumbbell toward your hip, then lower it slowly.',
    'Keep your torso steady instead of twisting for extra range.',
  ]),
  strengthMove('band-row', 'Resistance-band row', 'band', 'row', [
    'Use an anchor designed for bands and check it is secure before pulling.',
    'Draw both hands toward your ribs while keeping your shoulders relaxed.',
    'Leave tension in the band as you slowly release the handles.',
  ]),
  strengthMove('prone-w', 'Prone W raise', 'body', 'row', [
    'Lie face down and bend your arms into a W shape.',
    'Gently lift your hands and elbows, then lower them.',
    'Keep your neck relaxed and skip any range that feels uncomfortable.',
  ], basics),
  strengthMove('cable-pull', 'Cable lat pulldown', 'cable', 'pulldown', [
    'Set a stable seat below the high cable and start with an easy load.',
    'Pull your elbows down toward your sides, then slowly let them rise.',
    'Keep the pull in front of your head.',
  ]),
  strengthMove('prone-pull', 'Prone pulldown practice', 'body', 'pulldown', [
    'Lie face down with your arms reaching forward and eyes down.',
    'Draw your elbows toward your ribs and then reach forward again.',
    'Use a small controlled range instead of arching your back.',
  ], basics),
  strengthMove('floor-press', 'Dumbbell floor press', 'dumbbells', 'chest', [
    'Lie on a mat with knees bent and light dumbbells beside your chest.',
    'Press upward and lower until your arms gently approach the floor.',
    'Avoid bouncing your elbows off the mat.',
  ]),
  strengthMove('incline-push', 'Incline push-up', 'bench', 'chest', [
    'Use a stable raised surface that cannot move as you lean against it.',
    'Lower your chest toward the edge and push back with your body aligned.',
    'Choose a higher surface if you cannot control the movement.',
  ], basics),
  strengthMove('rack-press', 'Barbell bench press', 'barbell', 'chest', [
    'Use a proper bench and rack with safeties and ask for a spot when needed.',
    'Lower under control toward the chest and press smoothly back up.',
    'Practice the setup with an unloaded or easily managed bar first.',
  ], { skill: 'regular' }),
  strengthMove('db-shoulder', 'Dumbbell shoulder press', 'dumbbells', 'shoulders', [
    'Stand or sit tall with light dumbbells near your shoulders.',
    'Press overhead through a comfortable range and lower deliberately.',
    'Keep your ribs settled instead of arching your lower back.',
  ]),
  strengthMove('machine-shoulder', 'Machine shoulder press', 'machines', 'shoulders', [
    'Adjust the seat so the handles are near shoulder level.',
    'Press evenly with both arms and return the handles slowly.',
    'Keep your back supported throughout the move.',
  ]),
  strengthMove('wall-slide', 'Wall slide', 'body', 'shoulders', [
    'Stand with your forearms lightly touching a wall.',
    'Slide both forearms up as far as you can with a comfortable posture.',
    'Use a small range if you need to arch your back to go higher.',
  ], basics),
  strengthMove('lateral', 'Dumbbell lateral raise', 'dumbbells', 'delts', [
    'Hold light dumbbells at your sides with elbows softly bent.',
    'Raise your arms to a comfortable height and lower steadily.',
    'Start lighter if you need to swing the weights.',
  ]),
  strengthMove('band-lateral', 'Band lateral raise', 'band', 'delts', [
    'Stand on the center of a light band and hold its ends.',
    'Raise your arms outward with elbows soft, then lower slowly.',
    'Check the band is securely underfoot before starting.',
  ]),
  strengthMove('reverse-fly', 'Dumbbell reverse fly', 'dumbbells', 'rear-delts', [
    'With light weights, hinge forward slightly while keeping feet steady.',
    'Bring your arms out to the sides, then return them slowly.',
    'Keep the range small enough to stay balanced.',
  ]),
  strengthMove('face-pull', 'Cable face pull', 'cable', 'rear-delts', [
    'Set a rope slightly above shoulder height and choose a light load.',
    'Pull toward the sides of your face with elbows comfortably high.',
    'Keep one foot back if you need a more stable stance.',
  ]),
  strengthMove('goblet', 'Goblet squat', 'dumbbells', 'squat', [
    'Hold one light dumbbell against your chest with feet grounded.',
    'Sit down between your hips through a controlled depth, then stand.',
    'Use a range you can control without lifting your heels.',
  ]),
  strengthMove('rack-squat', 'Barbell squat', 'barbell', 'squat', [
    'Set rack safeties and position a manageable bar with gym staff guidance if needed.',
    'Sit down through a steady range and stand smoothly.',
    'Keep early sets easy enough to repeat your setup every time.',
  ], { skill: 'regular' }),
  strengthMove('db-rdl', 'Dumbbell Romanian deadlift', 'dumbbells', 'hinge', [
    'Hold light dumbbells in front of your thighs with soft knees.',
    'Move your hips back as the dumbbells travel close to your legs, then stand.',
    'Stop the descent before you lose a comfortable back position.',
  ]),
  strengthMove('barbell-rdl', 'Barbell Romanian deadlift', 'barbell', 'hinge', [
    'Begin standing with a manageable bar close to your thighs.',
    'Send hips back with soft knees, then stand tall again.',
    'Control the bar close to your body rather than reaching for the floor.',
  ], { skill: 'regular' }),
  strengthMove('body-hinge', 'Standing hip hinge', 'body', 'hinge', [
    'Stand tall with soft knees and hands at your hips.',
    'Send your hips back, then gently return upright.',
    'Keep the movement small enough to feel steady throughout.',
  ], basics),
  strengthMove('split-squat', 'Supported split squat', 'body', 'single-leg', [
    'Take a staggered stance beside a stable support.',
    'Bend both knees slightly, then press up. Switch sides between sets.',
    'Shorten your range if your balance changes.',
  ], basics),
  strengthMove('db-split', 'Dumbbell split squat', 'dumbbells', 'single-leg', [
    'Take a stable staggered stance with light dumbbells at your sides.',
    'Lower straight down through a comfortable range, then drive back up.',
    'Practice without the dumbbells first if the stance feels unsteady.',
  ]),
  strengthMove('machine-curl', 'Seated leg curl', 'machines', 'hamstrings', [
    'Set the pads according to this machine’s instructions.',
    'Pull your heels back smoothly, then return slowly.',
    'Use a load that lets you keep your hips and back supported.',
  ]),
  strengthMove('heel-walkout', 'Bridge heel walkout', 'body', 'hamstrings', [
    'Start lying on your back with knees bent, heels grounded, and hips gently raised.',
    'Take a few small heel steps away, then walk back in.',
    'Keep the steps short enough to control your hips.',
  ], { ...basics, skill: 'regular' }),
  strengthMove('bridge', 'Glute bridge', 'body', 'glutes', [
    'Lie on your back with knees bent and both feet flat.',
    'Lift your hips gently, then lower them with control.',
    'Stop at a comfortable height before your lower back arches.',
  ], basics),
  strengthMove('calf', 'Supported calf raise', 'body', 'calves', [
    'Stand upright beside a solid support for balance.',
    'Rise onto the balls of your feet, pause briefly, and lower slowly.',
    'Stay on level ground while learning the movement.',
  ], basics),
  strengthMove('db-curl', 'Dumbbell curl', 'dumbbells', 'biceps', [
    'Stand with elbows near your sides and light weights in hand.',
    'Bend your elbows to raise the weights, then extend slowly.',
    'Keep your upper arms quiet and skip the swing.',
  ]),
  strengthMove('band-curl', 'Band biceps curl', 'band', 'biceps', [
    'Step on the middle of the band and hold an end in each hand.',
    'Curl with elbows close to your body, then lower with control.',
    'Check the band is secured under your shoes.',
  ]),
  strengthMove('cable-curl', 'Cable biceps curl', 'cable', 'biceps', [
    'Attach a handle to the low pulley and choose a light setting.',
    'Curl the handle while keeping your elbows near your sides.',
    'Step closer if the cable pulls you off balance.',
  ]),
  strengthMove('pushdown', 'Cable triceps pushdown', 'cable', 'triceps', [
    'Hold the rope with elbows at your sides and wrists comfortable.',
    'Straighten your elbows smoothly, then let the rope rise.',
    'Keep your shoulders steady and avoid leaning onto the cable.',
  ]),
  strengthMove('db-triceps', 'Dumbbell triceps extension', 'dumbbells', 'triceps', [
    'Lie on a mat with a light dumbbell held securely in both hands.',
    'Bend your elbows within a comfortable range and straighten slowly.',
    'Keep the load easy enough to control throughout.',
  ]),
  strengthMove('wall-triceps', 'Wall triceps extension', 'body', 'triceps', [
    'Face a clear wall with palms at shoulder height and feet close to it.',
    'Bend only your elbows to lean in a little, then straighten gently.',
    'Step closer if you need to make the move easier.',
  ], basics),
  strengthMove('dead-bug', 'Dead bug', 'body', 'core', [
    'Lie on your back with bent knees raised and arms pointing upward.',
    'Reach one arm and the opposite heel away, return, and switch.',
    'Stop the reach before your lower back lifts away from the floor.',
  ], basics),
  strengthMove('plank', 'Forearm plank', 'body', 'core', [
    'Place your forearms down with elbows underneath your shoulders. Lower your knees if needed.',
    'Hold a comfortable straight line and keep breathing.',
    'End the hold before your hips begin to sag.',
  ], basics),
]

export const exercises: readonly Exercise[] = [...starterExercises, ...additionalExercises]

export function findExercise(id: string | undefined): Exercise {
  return exercises.find(exercise => exercise.id === id) ?? exercises[0]
}

export const goals: { id: Goal; label: string; detail: string }[] = [
  { id: 'confidence', label: 'Feel at home', detail: 'Get familiar with a few stations' },
  { id: 'routine', label: 'Show up regularly', detail: 'Build a routine I can repeat' },
  { id: 'strength', label: 'Start strength training', detail: 'Build skill in the main lifts' },
  { id: 'muscle', label: 'Build muscle', detail: 'Use repeatable sets across the week' },
]

export const tips = [
  'An easy place to start',
  'Ask the desk for a quick setup demo',
  'A station worth trying',
  'Good for a shorter visit',
] as const

export const foods = [
  { name: 'Banana, raw', sourceId: 173944, kcal: 89, protein: 1.09 },
  { name: 'White rice, cooked', sourceId: 168878, kcal: 130, protein: 2.69 },
  { name: 'Lentils, cooked', sourceId: 172421, kcal: 116, protein: 9.02 },
  { name: 'Egg, hard-boiled', sourceId: 173424, kcal: 155, protein: 12.58 },
] as const

