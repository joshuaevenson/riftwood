import { test, expect } from '@playwright/test'
import { loadPractice, progress } from '../src/skills'

test('each skill takes more practice per level and keeps gaining power', () => {
  for (const skill of ['darkning', 'potions'] as const) {
    const uses = loadPractice()
    const batch = skill === 'darkning' ? 40 : 12
    for (let level = 1; level <= 100; level++) {
      const needed = batch * level
      expect(progress(uses, skill)).toMatchObject({ level, current: 0, needed, power: level + 2 })
      uses[skill] += needed - 1
      expect(progress(uses, skill)).toMatchObject({ level, current: needed - 1 })
      uses[skill]++
    }
  }
})
