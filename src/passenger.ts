import { distance, type Point } from './field'

export const bus = { x: 380, y: 218 }
export const crossing = { x: 554, y: 339 }
export const lamp = { x: 745, y: 472 }
export const truck = { x: 282, y: 760 }
export const flowers = [
  { x: 270, y: 550 },
  { x: 549, y: 677 },
  { x: 797, y: 423 },
]
export const duskbell = flowers[1]
export const byBus = (p: Point) => distance(p, bus) < 295 && p.y < 411

// Project the ray away from the lamp. Allow a generous margin around the step.
export function aligned(p: Point) {
  const dx = p.x - lamp.x,
    dy = p.y - lamp.y
  const bx = bus.x - p.x,
    by = bus.y - p.y
  return byBus(p) && dx * bx + dy * by > 0 && Math.abs(dx * by - dy * bx) < 80 * Math.hypot(dx, dy)
}

// Finding the flower and meeting the passenger can happen in either order.
export type Passenger = {
  spell?: 'summon'
  potion?: 'longshadow'
  met?: boolean
  flower?: 'found' | 'picked'
  dose?: boolean
  rescued?: boolean
  read?: boolean
  cat?: boolean
  pale?: boolean
}

export function loadPassenger(data?: Passenger): Passenger | undefined {
  if (data?.rescued === true) {
    return {
      rescued: true,
      spell: data.spell === 'summon' ? 'summon' : undefined,
      read: data.read === true,
      cat: data.cat === true,
      pale: data.pale === true,
    }
  }
  if (data?.dose === true) return { met: true, dose: true, potion: data.potion === 'longshadow' ? 'longshadow' : undefined }
  const met = data?.met === true
  const flower = data?.flower === 'found' || data?.flower === 'picked' ? data.flower : undefined
  return met || flower ? { met, flower } : undefined
}

export function clue(story: Passenger) {
  if (story.read) return 'Who wrote the warning on the bus? Call Moth near old things to hear what he remembers.'
  if (story.rescued) return 'Something’s tucked behind the bus windshield. Cast Summon by the bus.'
  if (story.dose) return 'Longshadow ×1 • Stand between the lamp and the bus step at the Fork.'
  if (!story.met) return 'The old school bus has its lights on. Try Darkning beside it at the Fork.'
  if (story.flower === 'picked') return 'Take the duskbell to Mum at the apothecary.'
  if (story.flower === 'found') return 'Pick the violet flower whose shadow reached for you.'
  return 'Visit Mum. Try Darkning near the violet flowers in the Glade and watch their shadows.'
}

export function mum(story: Passenger) {
  if (story.rescued) return 'Two little eyes under your boots. Does your friend take sugar?'
  if (story.dose) return 'One dose, love. Line your shadow up with the bus step before you drink.'
  if (!story.met) return 'The bus at the Fork has its lights on again. They went out the year I was your age.'
  if (story.flower === 'picked') return 'A duskbell! I can stretch your shadow all the way to that step.'
  return 'I can brew Longshadow. Cast Darkning by the violet flowers and find me a duskbell. The trick is getting it to let go of you.'
}

export type Line = [speaker: 'Gigi' | 'Moth' | 'Mum' | '', words: string]
export const firstMeeting: Line[] = [
  ['Gigi', 'Someone’s still on the bus…'],
  ['Gigi', 'Oh! You can ride a leaf’s shadow.'],
  ['Gigi', 'My shadow’s too short. Hang on. Mum can make things grow.'],
]
const meeting: Line[] = [
  ['Moth', 'You came back!'],
  ['Gigi', 'Have we met?'],
  ['Moth', 'You were taller.'],
  ['Gigi', 'Where was this?'],
  ['Moth', 'I was hoping you’d know.'],
  ['Gigi', 'What should I call you?'],
  ['Moth', 'Could you try a few? I’ll see if I turn around.'],
  ['Gigi', 'Moth?'],
  ['', 'Moth turns around.'],
]
export const replayMeeting = [...firstMeeting, ...meeting]
export const reunion: Line[] = [
  ...meeting,
  ['', 'Learned Summon! Choose it on the spell bar to send Moth behind the windshield.'],
]
export const warning: Line[] = [
  ['Moth', '“In case of a rift, keep the children seated.”'],
  ['Gigi', 'Mum says nobody knew what a rift was back then.'],
  ['Moth', 'There’s a date. Somebody scratched it out.'],
  ['', 'Moth settles into your shadow. Summon him near other landmarks to scout.'],
]
export const windowSeat: Line[] = [
  ['Moth', 'I miss having a lap.'],
  ['Gigi', 'A lap?'],
  ['Moth', 'I think there was a cat.'],
]
export const closeCall: Line[] = [
  ['Moth', 'Oh, good. Your cheeks are pink again.'],
  ['Gigi', 'Were you worried?'],
  ['Moth', 'Last time I saw somebody go that pale, we all got dressed up.'],
]

export const observations = {
  bus: [
    'I know that sound. The doors always hissed twice.',
    'I counted the children. There are more shadows than seats.',
  ],
  door: [
    'Your mother has a very comfortable shadow.',
    'Somebody left a saucer out. I wish I knew what to call her.',
  ],
  rift: ['Something on the other side is looking at us.', 'I’ve been through here before. They carried me.'],
  truck: [
    'There are keys in there. And a skeleton. The skeleton has the keys.',
    'Someone’s still buckled in. That seems optimistic.',
  ],
  field: [
    'I used to hold my breath past graveyards. I’m very good at it now.',
    'I know your footsteps. I wish I knew mine.',
    'I like this bit of grass.',
    'I remember lilies. Everyone wore black. Was it my birthday?',
    'It’s quiet here. Even the dead are whispering.',
    'Do you think I had pockets? I miss looking for things.',
  ],
}
