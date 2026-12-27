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
  visit?: 'sent' | 'essence' | 'returned'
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
      visit: data.visit === 'returned' ? 'returned' : undefined,
      spell: data.spell === 'summon' ? 'summon' : undefined,
      read: data.read === true,
      cat: data.cat === true,
      pale: data.pale === true,
    }
  }
  if (data?.dose === true) return { met: true, dose: true, potion: data.potion === 'longshadow' ? 'longshadow' : undefined }
  const met = data?.met === true
  const flower = data?.flower === 'found' || data?.flower === 'picked' ? data.flower : undefined
  const visit = met ? (data?.visit === 'essence' ? 'essence' : undefined)
    : data?.visit === 'sent' ? 'sent' : undefined
  return met || flower || visit ? { met, flower, visit } : undefined
}

export function clue(story: Passenger) {
  if (story.read) return 'Who wrote the warning on the bus? Call Moth near old things to hear what he remembers.'
  if (story.rescued) return 'Something’s tucked behind the bus windshield. Cast Summon by the bus.'
  if (story.dose) return 'Longshadow ×1 • Stand between the lamp and the bus step at the Fork.'
  if (!story.met) return story.visit === 'sent'
    ? 'Check the school bus at the Fork, south of home. Look for a pair of eyes and cast nearby.'
    : 'Talk to Mum at the cottage counter or follow the headlights south to the Fork.'
  if (story.flower === 'picked') return 'Bring the duskbell essence home to Mum.'
  if (story.visit !== 'essence') return 'Ask Mum how to stretch your shadow.'
  if (story.flower === 'found') return 'Pick the violet flower whose shadow reached for you.'
  return 'Bring Mum the essence of a duskbell from the Glade. Watch the violet flowers’ shadows.'
}

export function mum(story: Passenger) {
  if (story.rescued) return 'I’ve set out a third cup for Moth.'
  if (story.dose) return 'One dose, love. Line your shadow up with the bus step before you drink.'
  if (!story.met) return 'Follow the path south to the Fork. See if anyone’s still on that bus.'
  if (story.flower === 'picked') return 'A duskbell! I can stretch your shadow all the way to that step.'
  return 'Bring me a duskbell from the Glade. You’ll need to see its shadow to catch its essence.'
}

export type Line = [speaker: 'Gigi' | 'Moth' | 'Mum' | '', words: string]

// Pick the most advanced greeting. A trip straight to the Fork can skip the errand.
export function greeting(story: Passenger): { visit: Passenger['visit']; lines: Line[] } | undefined {
  if (story.rescued) return story.visit === 'returned' ? undefined : { visit: 'returned', lines: [
    ['Gigi', 'There was one passenger left.'],
    ['Mum', 'Does your friend take sugar?'],
  ] }
  if (story.dose) return
  if (story.met) {
    if (story.visit === 'essence') return
    const lines: Line[] = [
      ['Gigi', 'Mum, someone’s stuck on the bus. Can you make my shadow longer?'],
    ]
    if (story.flower === 'picked') {
      lines.push(['Mum', 'Longshadow should do it. And you’ve already caught a duskbell’s essence! I can brew it for you now.'])
    } else {
      lines.push(
        ['Mum', 'Longshadow should do it. Will you gather a duskbell for me?'],
        ['Mum', 'I need its essence, love. You’ll have to see its shadow to catch that.'],
        ['Gigi', 'How will I know which one?'],
        ['Mum', 'Walk away. See which one comes with you.'],
      )
    }
    return { visit: 'essence', lines }
  }
  if (!story.visit) return { visit: 'sent', lines: [
    ['Mum', 'Welcome home, love. Can you see the lights through that window?'],
    ['Gigi', 'The school bus?'],
    ['Mum', 'They went out the year I was your age. Will you go south to the Fork and see if anyone’s still aboard?'],
  ] }
}

export const firstMeeting: Line[] = [
  ['Gigi', 'Someone’s still on the bus…'],
  ['Gigi', 'Wait. You can stand on a shadow?'],
  ['Gigi', 'Here, try mine.'],
  ['Gigi', 'Too short. Stay there. I’ll ask Mum how to make it longer.'],
]
export const reunion: Line[] = [
  ['Moth', 'Hello, Gigi.'],
  ['Gigi', 'How do you know my name?'],
  ['Moth', 'I don’t know. I knew your footsteps first.'],
  ['Gigi', 'Have we met?'],
  ['Moth', 'You were taller.'],
  ['Gigi', 'What do I call you?'],
  ['Moth', 'Moth.'],
  ['Gigi', 'Is that your real name?'],
  ['Moth', 'I was hoping you’d know.'],
]
export const replayMeeting = [...firstMeeting, ...reunion]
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
  bed: [
    'Your shadow’s asleep. Shall I tell it you’re out?',
    'I used to be afraid of the dark. I think I was right.',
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
