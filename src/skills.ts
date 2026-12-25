// Store lifetime uses only. Each new level takes one more batch of practice.
export const skills = {
  darkning: { name: 'Darkning', batch: 40, unit: 'hits', effect: 'damage per hit', base: 3, gain: 1 },
  potions: { name: 'Potions', batch: 12, unit: 'drinks', effect: 'hearts per potion', base: 3, gain: 1 },
}
export type Skill = keyof typeof skills
export type Practice = Record<Skill, number>

export function loadPractice(saved?: Partial<Practice>): Practice {
  const uses = (skill: Skill) => {
    const value = saved?.[skill] ?? 0
    return Number.isSafeInteger(value) && value >= 0 ? value : 0
  }
  return { darkning: uses('darkning'), potions: uses('potions') }
}

export function progress(practice: Practice, skill: Skill) {
  const { batch, base, gain } = skills[skill]
  const total = practice[skill]
  // The first n levels cost batch * (1 + 2 + ... + n) uses in total.
  const gained = Math.floor((Math.sqrt(1 + 8 * total / batch) - 1) / 2)
  const level = gained + 1
  const power = base + gained * gain
  return {
    level, current: total - batch * gained * level / 2, needed: batch * level,
    power, nextPower: power + gain,
  }
}
