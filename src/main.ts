import Phaser from 'phaser'
import { loadPractice, progress, skills, type Skill } from './skills'
import { AudioFX } from './audio'
import { atExit, exits, direction, distance, door, height, reach, rift, step, walkable, width, type Area, type Point } from './field'
import { aligned, byBus, clue, closeCall, crossing, duskbell, flowers, firstMeeting, loadPassenger, mum,
  observations, replayMeeting, reunion, truck, warning, windowSeat, type Line, type Passenger } from './passenger'
import { Shadows, type Sequence } from './shadows'

const ui = (id: string) => document.getElementById(id)!
const audio = new AudioFX()
const saveKey = 'gigi.riftwood.v1'
const raptorHealth = 12
const initial = () => ({
  area: 'glade' as Area, hearts: 5, gold: 10, potions: 1, skills: loadPractice(), passenger: undefined as Passenger | undefined,
})
function load(): ReturnType<typeof initial> {
  try {
    // Older saves may omit the area or include raptor health.
    const { area = 'glade', hearts, gold, potions, skills: savedSkills, passenger } = JSON.parse(localStorage.getItem(saveKey) ?? '{}')
    const practice = loadPractice(savedSkills)
    const bonus = progress(practice, 'potions').power - skills.potions.base
    if ((area === 'glade' || area === 'fork') &&
        [hearts, gold, potions].every(n => Number.isInteger(n) && n >= 0) &&
        hearts > 0 && hearts <= 5 + bonus) {
      return { area, hearts, gold, potions, skills: practice, passenger: loadPassenger(passenger) }
    }
  } catch { /* Private browsing can disable storage. */ }
  return initial()
}

type Slot = 'spell' | 'potion'
type Menu = Slot | 'skills' | 'pause' | 'shop' | 'defeat' | 'restart'
type Raptor = {
  id: 'raptor' | 'west' | 'east'
  health: number
  home: Point
  sprite: Sprite
  shade: Phaser.GameObjects.Ellipse
  chasing: boolean
  bite: number
  stun: number
  push: Point
}
type Target = Point & { interact?: boolean; enemy?: Raptor }
type Sprite = Phaser.GameObjects.Sprite

class Clearing extends Phaser.Scene {
  private stats = load()
  private story: Passenger = this.stats.passenger ?? {}
  private shadows!: Shadows
  private lines: Line[] = []
  private sequence?: Sequence
  private started = 0
  private scout?: Point
  private report?: Line[]
  private visits = { bus: 0, door: 0, field: 0, rift: 0, truck: 0 }
  private watchingBus = false
  private closeCallPending = false
  private gigi!: Sprite
  private background!: Phaser.GameObjects.Image
  private raptors: Raptor[] = []
  private shade!: Phaser.GameObjects.Ellipse
  private bar!: Phaser.GameObjects.Graphics
  private ambient!: Phaser.GameObjects.Graphics
  private effects!: Phaser.GameObjects.Container
  private motes = Array.from({ length: 58 }, (_, i) => ({
    x: i < 20 ? rift.x + Phaser.Math.Between(-68, 68) : Phaser.Math.Between(105, 1585),
    y: Phaser.Math.Between(245, 845), phase: Math.random() * 6.28,
  }))
  private keys = new Set<string>()
  private menu?: Menu
  private target?: Target
  private marker?: Phaser.GameObjects.Arc
  private facing = { x: 0, y: 1 }
  private clock = 0
  private cooldown = 0
  private invulnerable = 0
  private toastTime = 0
  private levelTime = 0

  preload() {
    this.load.image('glade', './riftwood.png')
    this.load.image('fork', './fork.png')
    this.load.svg('moth', './moth.svg')
    this.load.image('actors', './actors.png')
  }

  create() {
    this.background = this.add.image(0, 0, 'glade').setOrigin(0)
    this.shadows = new Shadows(this)
    this.ambient = this.add.graphics()
    // Each row uses the same foot baseline. Trim the transparent gutters between poses.
    const atlas = this.textures.get('actors')
    const centers = [[165, 467, 780, 1086], [149, 459, 770, 1080],
                     [168, 474, 785, 1094], [160, 464, 772, 1092]]
    centers.forEach((row, r) => row.forEach((cx, c) => {
      const w = r === 3 ? 300 : 260
      atlas.add(String(r * 4 + c), 0, cx - w / 2, [12, 325, 637, 960][r], w, r === 3 ? 266 : 294)
    }))
    this.shade = this.add.ellipse(0, 0, 91, 25, 0x08061c, .55)
    this.gigi = this.add.sprite(0, 0, 'actors', '0').setOrigin(.5, 1).setScale(.37)
    this.bar = this.add.graphics().setDepth(height)
    this.effects = this.add.container().setDepth(990)
    this.enter(this.stats.area)
    this.bindControls()
  }

  private spawn(id: Raptor['id'], x: number, y: number) {
    const shade = this.add.ellipse(x, y - 6, 134, 30, 0x08061c, .55)
    const sprite = this.add.sprite(x, y, 'actors', '12').setOrigin(.5, 1).setScale(.48)
    this.raptors.push({ id, health: raptorHealth, home: { x, y }, sprite, shade, chasing: false,
      bite: 0, stun: 0, push: { x: 0, y: 0 } })
  }

  private enter(area: Area, travelling = false) {
    this.cancelTarget()
    this.tweens.killTweensOf(this.effects.list)
    this.effects.removeAll(true)
    for (const { sprite, shade } of this.raptors) {
      sprite.destroy()
      shade.destroy()
    }
    this.raptors = []
    this.bar.clear()
    this.shadows.reset()
    this.stats.area = area
    const glade = area === 'glade'
    this.background.setTexture(area).setDisplaySize(width, height)
    if (glade) this.spawn('raptor', 1170, 545)
    else {
      this.spawn('west', 410, 525)
      this.spawn('east', 1262, 570)
    }
    const name = glade ? 'Riftwood Glade' : 'Riftwood Fork'
    ui('area').textContent = name
    ui('screen').setAttribute('aria-label', 'Gigi in ' + name)
    document.title = 'Gigi • ' + name
    ui('exit').classList.toggle('north', !glade)
    ui('exit').setAttribute('aria-label', glade ? 'Go south to Riftwood Fork' : 'Return north to Riftwood Glade')
    ui('action').hidden = true
    ui('note').hidden = true
    this.toastTime = 0
    if (glade && !travelling) this.gigi.setPosition(770, 637)
    else this.gigi.setPosition(exits[area].x, glade ? 710 : 280)
    this.gigi.clearTint()
    this.face({ x: 0, y: travelling && glade ? -1 : 1 }, 0)
    this.clock = this.cooldown = this.invulnerable = 0
    if (travelling) this.cameras.main.fadeIn(220, 6, 9, 21)
    this.refresh()
  }

  private refresh() {
    const { hearts, gold, potions } = this.stats
    ui('hearts').innerHTML = Array.from({ length: 5 }, (_, i) =>
      '<svg class="' + (i < hearts ? '' : 'empty') + '"><use href="#heart"/></svg>').join('')
    ui('hearts').setAttribute('aria-label', Math.min(hearts, 5) + ' of 5 hearts')
    const bonus = Math.max(0, hearts - 5)
    ui('bonus').hidden = !bonus
    ui('bonus').textContent = '+' + bonus
    ui('bonus').setAttribute('aria-label', bonus + (bonus === 1 ? ' bonus heart' : ' bonus hearts'))
    ui('purse').setAttribute('aria-label', gold + ' gold')
    document.querySelector('.gold')!.textContent = String(gold)
    this.refreshSlots()
    ui('stock').textContent = potions + ' in bag  •  ' + gold + ' gold left'
    const buy = ui('buy') as HTMLButtonElement
    buy.disabled = gold < 5
    if (buy.disabled) ui('stock').textContent += ' • Need 5 gold'
    this.save()
  }

  private refreshSlots() {
    const { spell, potion, rescued, dose } = this.story
    const moth = spell === 'summon'
    const longshadow = potion === 'longshadow'
    ui('cast').querySelector('img')!.src = moth ? './moth.svg' : './bolt.svg'
    ui('cast').querySelector('span')!.textContent = moth ? 'Summon' : 'Darkning'
    ui('drink').classList.toggle('longshadow', longshadow)
    ui('drink').querySelector('span')!.textContent = longshadow ? 'Longshadow' : 'Healing'
    ui('count').textContent = '×' + (longshadow ? 1 : this.stats.potions)
    ui('choose-spell').hidden = ui('companion').hidden = !rescued
    ui('choose-potion').hidden = !dose
  }

  private equip(slot: Slot, alternate: boolean) {
    if (slot === 'spell') {
      if (!this.story.rescued) return
      this.story.spell = alternate ? 'summon' : undefined
    } else {
      if (!this.story.dose) return
      this.story.potion = alternate ? 'longshadow' : undefined
    }
    this.cancelTarget()
    this.keys.clear()
    this.refreshSlots()
    this.save()
    if (this.menu) this.show()
    audio.chime()
  }

  private showChoices(slot: Slot) {
    const spell = slot === 'spell'
    const selected = spell ? this.story.spell ?? 'darkning' : this.story.potion ?? 'healing'
    ui('equip-healing').querySelector('small')!.textContent = '×' + this.stats.potions
    for (const name of ['darkning', 'summon', 'healing', 'longshadow']) {
      const choice = ui('equip-' + name)
      choice.hidden = spell !== (name === 'darkning' || name === 'summon')
      choice.setAttribute('aria-pressed', String(name === selected))
    }
    return 'equip-' + selected
  }

  private save() {
    this.stats.passenger = Object.keys(this.story).length ? this.story : undefined
    try {
      if (this.stats.hearts) localStorage.setItem(saveKey, JSON.stringify(this.stats))
      else localStorage.removeItem(saveKey)
    } catch { /* The game remains playable without persistence. */ }
  }

  private practice(skill: Skill) {
    this.stats.skills[skill]++
    const { level, current, power } = progress(this.stats.skills, skill)
    if (current === 0) {
      ui('level-up').textContent = skills[skill].name + ' reached level ' + level + '!'
      ui('level-up').hidden = false
      this.levelTime = 3
    }
    return power
  }

  private showSkills() {
    for (const id of Object.keys(skills) as Skill[]) {
      const { level, current, needed, power, nextPower } = progress(this.stats.skills, id)
      const row = ui(id)
      row.querySelector('strong')!.textContent = skills[id].name
      row.querySelector('b')!.textContent = 'Level ' + level
      row.querySelector('p')!.textContent = power + ' ' + skills[id].effect
      row.querySelector('small')!.textContent = 'Next: ' + nextPower
      row.querySelector('span')!.textContent = current + ' / ' + needed + ' ' + skills[id].unit
      const bar = row.querySelector('progress')!
      bar.max = needed
      bar.value = current
    }
  }

  private note(text: string, seconds = 1.7) {
    ui('note').textContent = text
    ui('note').hidden = false
    this.toastTime = seconds
  }

  private get nearShop() { return this.stats.area === 'glade' && distance(this.gigi, door) < 148 }
  private get atRift() { return this.stats.area === 'glade' && distance(this.gigi, rift) < 80 }

  private lockControls(locked: boolean) {
    for (const id of ['world', 'exit', 'pause', 'sound', 'open-skills', 'cast', 'drink', 'choose-spell', 'choose-potion'])
      ui(id).inert = locked
  }

  private show(menu?: Menu) {
    this.menu = menu
    this.keys.clear()
    this.cancelTarget()
    ui('hint').hidden = true
    ui('note').hidden = true
    ui('action').hidden = true
    ui('overlay').hidden = !menu
    this.lockControls(!!menu)
    if (!menu) {
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
      return
    }
    ui('title').textContent = {
      spell: 'Choose spell', potion: 'Choose potion', skills: 'Skills', shop: 'Potion Shop', pause: 'Paused', defeat: 'Gigi fell', restart: 'Start over?',
    }[menu]
    const picker = menu === 'spell' || menu === 'potion'
    ui('picker').hidden = !picker
    ui('skills').hidden = menu !== 'skills'
    if (menu === 'skills') this.showSkills()
    if (menu === 'pause') {
      ui('replay').hidden = !(this.story.met || this.story.rescued) || !!this.sequence
      ui('quest').querySelector('strong')!.textContent = this.story.rescued ? 'Moth' : 'The Last Passenger'
      ui('quest').querySelector('p')!.textContent = clue(this.story)
    }
    if (menu === 'shop') {
      ui('mum').querySelector('p')!.textContent = mum(this.story)
      ui('brew').hidden = !(this.story.met && this.story.flower === 'picked')
      ui('healing').textContent = 'Restores ' + progress(this.stats.skills, 'potions').power + ' hearts'
    }
    ui('shop').hidden = menu !== 'shop'
    ui('help').hidden = menu !== 'pause'
    ui('message').hidden = menu !== 'defeat' && menu !== 'restart'
    ui('message').textContent = menu === 'defeat' ? 'The raptor got you this time.' : 'Return to the Glade and reset your mission, skills, hearts, gold and potions?'
    ui('resume').hidden = menu === 'defeat'
    ui('resume').textContent = menu === 'shop' ? 'Leave shop' : menu === 'restart' || picker ? 'Cancel' : 'Resume'
    ui('restart').hidden = picker || menu === 'shop' || menu === 'skills'
    ui('restart').textContent = menu === 'defeat' ? 'Try again' : 'Start over'
    let focus = menu === 'defeat' ? 'restart' : 'resume'
    if (menu === 'shop' && this.stats.gold >= 5) focus = 'buy'
    if (menu === 'shop' && !ui('brew').hidden) focus = 'brew'
    if (picker) focus = this.showChoices(menu)
    ui(focus).focus({ preventScroll: true })
  }

  private get atBus() { return this.stats.area === 'fork' && byBus(this.gigi) }

  private get nearbyFlower() {
    if (this.stats.area !== 'glade') return
    return flowers.find(f => distance(this.gigi, f) < 125 &&
      !(f === duskbell && (this.story.flower === 'picked' || this.story.dose || this.story.rescued)))
  }

  private updatePrompt() {
    let label = ''
    if (this.atBus) {
      if (this.story.rescued) label = this.story.spell ? 'Scout the bus' : 'Choose Summon'
      else if (!this.story.met) label = 'Cast Darkning'
      else if (this.story.dose) {
        if (!aligned(this.gigi)) label = 'Line up with the step'
        else label = this.story.potion ? 'Use Longshadow · 1 dose' : 'Choose Longshadow'
      } else label = 'Watch the passenger'
    } else if (this.atRift) label = 'Inspect rift'
    else if (this.nearbyFlower && !this.story.rescued && !this.story.dose) {
      label = this.nearbyFlower === duskbell && this.story.flower === 'found' ? 'Pick duskbell' : 'Cast Darkning'
    }
    ui('action').hidden = !label || !!this.menu
    const name = ui('action').querySelector('span')!
    if (name.textContent !== label) name.textContent = label
    ui('hint').hidden = !this.nearShop || !!this.menu
  }

  private reveal() {
    this.shadows.flash(this.gigi, this.clock)
    if (this.atBus && !this.story.met && !this.story.rescued) {
      this.shadows.meet(this.clock)
      this.story.met = true
      this.save()
      this.talk(firstMeeting)
      return true
    }
    if (this.stats.area === 'glade' && !this.story.flower && !this.story.dose && !this.story.rescued &&
        distance(this.gigi, duskbell) < 193) {
      this.story.flower = 'found'
      this.save()
      this.note('Gigi • Something’s tugging at my cloak!', 3)
      audio.tug()
      return true
    }
    if (this.nearbyFlower && this.nearbyFlower !== duskbell && !this.toastTime)
      this.note('Gigi • This shadow stays put.')
    return this.atBus || !!this.nearbyFlower || this.atRift
  }

  private brew() {
    if (this.menu !== 'shop' || !this.story.met || this.story.flower !== 'picked') return
    this.story = { met: true, dose: true }
    this.refreshSlots()
    this.save()
    this.show()
    audio.heal()
    this.talk([['Mum', 'One dose of Longshadow. Choose it on your potion bar. Drink when your shadow points at the step.']])
  }

  private talk(lines: Line[]) {
    this.watchingBus = lines === firstMeeting && this.atBus
    this.lines = [...lines]
    this.keys.clear()
    this.cancelTarget()
    ui('hint').hidden = ui('action').hidden = ui('note').hidden = true
    this.lockControls(true)
    ui('conversation').hidden = false
    this.nextLine()
  }

  private nextLine() {
    const line = this.lines.shift()
    if (!line) {
      this.watchingBus = false
      this.lockControls(false)
      ui('conversation').hidden = true
      ui('speech').blur()
      return
    }
    const [speaker, words] = line
    ui('speaker').hidden = !speaker
    ui('speaker').textContent = speaker
    ui('speaker-art').classList.toggle('gigi', speaker === 'Gigi')
    ui('speaker-art').hidden = speaker === 'Mum'
    ui('words').textContent = words
    ui('speech').focus({ preventScroll: true })
    if (speaker === 'Moth') audio.tug()
  }

  private cross() {
    if (!this.story.potion) return this.show('potion')
    if (!this.atBus || !aligned(this.gigi)) return this.note('Line up your shadow with the bus step first.', 3)
    this.startSequence('cross')
  }

  private startSequence(type: Sequence) {
    this.sequence = type
    this.started = this.clock
    this.keys.clear()
    this.cancelTarget()
    ui('note').hidden = ui('action').hidden = ui('hint').hidden = true
    audio.summon()
  }

  private summon() {
    if (!this.story.spell || this.menu || this.sequence) return
    this.reveal()
    const glade = this.stats.area === 'glade'
    const place = this.atBus ? 'bus' : glade && this.nearShop ? 'door'
      : glade && distance(this.gigi, rift) < 280 ? 'rift'
      : glade && distance(this.gigi, truck) < 340 ? 'truck' : 'field'
    const spots = {
      bus: { x: 438, y: 115 }, door: { x: 379, y: 330 }, rift,
      truck: { x: 222, y: 788 }, field: { x: this.gigi.x-76, y: this.gigi.y-95 },
    }
    this.scout = spots[place]
    this.startSequence('scout')
    if (place === 'bus' && !this.story.read) this.report = warning
    else if (place === 'door' && !this.story.cat) this.report = windowSeat
    else {
      const remarks = observations[place]
      this.report = [['Moth', remarks[this.visits[place]++ % remarks.length]]]
    }
  }

  private finishSequence() {
    if (this.sequence === 'cross') {
      this.story = { rescued: true }
      this.practice('potions')
      this.refresh()
    }
    this.sequence = undefined
    this.scout = undefined
    if (this.report === warning) this.story.read = true
    if (this.report === windowSeat) this.story.cat = true
    this.save()
    this.talk(this.report ?? reunion)
    this.report = undefined
  }

  private interact() {
    if (this.sequence) return
    if (this.atBus) {
      if (this.story.rescued) return this.story.spell ? this.summon() : this.show('spell')
      if (!this.story.met) return this.cast()
      if (this.story.dose) {
        if (aligned(this.gigi)) return this.cross()
        this.target = crossing
        return
      }
      return this.talk(firstMeeting)
    }
    if (this.nearbyFlower && !this.story.rescued && !this.story.dose) {
      if (this.nearbyFlower !== duskbell || this.story.flower !== 'found') return this.cast()
      this.story.flower = 'picked'
      this.shadows.pick(this.gigi, this.clock)
      this.save()
      audio.tug()
      this.note(this.story.met ? 'Duskbell • Bring it to Mum.' : 'Duskbell • I’d better keep this.', 3)
      return
    }
    if (this.stats.area !== 'glade') return this.note('The shop is north in Riftwood Glade')
    if (this.atRift) return this.note('You need to learn Rift Walking to travel through the rift.', 4)
    if (this.nearShop) {
      audio.chime()
      this.show('shop')
    } else this.note('Approach the cottage to shop')
  }

  private drink() {
    if (this.sequence) return
    if (this.story.potion) return this.cross()
    if (!this.stats.potions) return this.note('Out of potions • Visit the shop')
    if (this.stats.hearts >= 5) return this.note('Hearts already full')
    if (this.story.rescued && !this.story.pale && this.stats.hearts <= 2) this.closeCallPending = true
    this.stats.potions--
    // Only the skill bonus can overflow the five normal hearts.
    const healing = this.practice('potions')
    const bonus = healing - skills.potions.base
    this.stats.hearts = Math.min(5 + bonus, this.stats.hearts + healing)
    audio.heal()
    this.burst(this.gigi, 0xff6681)
    this.refresh()
  }

  private bindControls() {
    window.addEventListener('keydown', event => {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      const key = event.code
      if (key.startsWith('Arrow') || key === 'Space') event.preventDefault()
      if (event.repeat) return
      audio.unlock()
      if (!ui('conversation').hidden) {
        if (key === 'KeyE' || key === 'Space' || key === 'Enter' || key === 'Escape') {
          event.preventDefault()
          this.nextLine()
        }
        return
      }
      if (key === 'Escape' || key === 'KeyP') {
        if (this.menu !== 'defeat') this.show(this.menu === 'restart' ? 'pause' : this.menu ? undefined : 'pause')
        return
      }
      if (key === 'KeyK' && (!this.menu || this.menu === 'skills')) {
        this.show(this.menu ? undefined : 'skills')
        return
      }
      if (this.menu) {
        if (key === 'KeyE' && this.menu === 'shop') {
          if (ui('brew').hidden) this.show()
          else this.brew()
        }
        return
      }
      if (this.sequence) return
      this.keys.add(key)
      if (key === 'Digit1') this.equip('spell', !this.story.spell)
      if (key === 'Digit2') this.equip('potion', !this.story.potion)
      if (key === 'KeyE') this.interact()
      if (key === 'KeyQ') this.drink()
      if (key === 'Space') this.cast()
    })
    window.addEventListener('keyup', event => this.keys.delete(event.code))
    window.addEventListener('blur', () => {
      this.keys.clear()
      if (ui('conversation').hidden && !this.menu && this.raptors.some(r => r.chasing)) this.show('pause')
    })
    window.addEventListener('pointerdown', () => audio.unlock())
    ui('speech').onclick = () => this.nextLine()
    ui('replay').onclick = () => {
      this.show()
      this.talk(this.story.rescued ? replayMeeting : firstMeeting)
    }
    ui('brew').onclick = () => this.brew()
    ui('action').onclick = () => this.interact()
    ui('choose-spell').onclick = () => { if (!this.sequence) this.show('spell') }
    ui('choose-potion').onclick = () => { if (!this.sequence) this.show('potion') }
    ui('equip-darkning').onclick = () => this.equip('spell', false)
    ui('equip-summon').onclick = () => this.equip('spell', true)
    ui('equip-healing').onclick = () => this.equip('potion', false)
    ui('equip-longshadow').onclick = () => this.equip('potion', true)
    ui('overlay').onclick = event => {
      if (event.target === ui('overlay') && (this.menu === 'spell' || this.menu === 'potion')) this.show()
    }
    ui('open-skills').onclick = () => this.show('skills')
    ui('pause').onclick = () => this.show('pause')
    ui('sound').onclick = () => {
      audio.muted = !audio.muted
      ui('sound').classList.toggle('silent', audio.muted)
      ui('sound').setAttribute('aria-label', audio.muted ? 'Enable sound' : 'Mute sound')
      if (!audio.muted) { audio.unlock(); audio.chime() }
    }
    ui('resume').onclick = () => this.show(this.menu === 'restart' ? 'pause' : undefined)
    ui('restart').onclick = () => {
      if (this.menu === 'pause') return this.show('restart')
      this.stats = initial()
      this.story = {}
      this.sequence = undefined
      this.report = undefined
      this.scout = undefined
      this.closeCallPending = false
      this.visits = { bus: 0, door: 0, field: 0, rift: 0, truck: 0 }
      this.levelTime = 0
      ui('level-up').hidden = true
      this.enter('glade')
      this.show()
    }
    ui('buy').onclick = () => {
      if (this.menu !== 'shop' || this.stats.gold < 5) return
      this.stats.gold -= 5
      this.stats.potions++
      this.refresh()
      audio.chime()
      if (this.stats.gold < 5) ui('resume').focus()
    }
    ui('visit').onclick = () => this.interact()
    ui('drink').onclick = () => this.drink()
    ui('cast').onclick = () => this.cast()
    ui('exit').onclick = () => {
      this.cancelTarget()
      if (!this.sequence) this.target = exits[this.stats.area]
    }
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.menu || this.sequence || !ui('conversation').hidden) return
      const { x, y } = pointer
      this.cancelTarget()
      const area = this.stats.area
      const enemy = this.closest({ x, y: y + 62 }, 102)
      const flower = flowers.find(f => distance(f, { x, y: y+25 }) < 58 &&
        !(f === duskbell && (this.story.flower === 'picked' || this.story.dose || this.story.rescued)))
      if (area === 'fork' && x >= 123 && x <= 540 && y > 85 && y < 267) {
        if (this.atBus && !this.story.dose) this.interact()
        else this.target = crossing
      } else if (area === 'glade' && flower && !this.story.rescued && !this.story.dose) {
        if (this.nearbyFlower === flower) this.interact()
        else this.target = { x: flower.x+72, y: flower.y, interact: true }
      } else if (area === 'glade' && x > 250 && x < 694 && y > 110 && y < 438) {
        if (this.nearShop) this.interact()
        else this.target = { ...door, interact: true }
      } else if (enemy) {
        if (this.story.spell) return this.show('spell')
        if (distance(this.gigi, enemy.sprite) <= reach) this.cast(enemy)
        else this.target = { x, y, enemy }
      } else if (area === 'glade' && Math.abs(x - rift.x) < 70 && y > 95 && y <= rift.y) {
        if (this.atRift) this.interact()
        else this.target = rift
      } else if (Math.abs(x - exits[area].x) <= 100 && (area === 'glade' ? y >= 770 : y <= 180)) {
        this.target = exits[area]
      } else {
        this.target = walkable(area, pointer)
        this.marker = this.add.circle(this.target.x, this.target.y, 13).setStrokeStyle(3, 0xffe8a1, .84)
      }
    })
  }

  private cancelTarget() {
    this.target = undefined
    this.marker?.destroy()
    this.marker = undefined
  }

  private face(dir: Point, pose: number) {
    const side = Math.abs(dir.x) >= Math.abs(dir.y)
    const row = side ? 1 : dir.y < 0 ? 2 : 0
    this.gigi.setFrame(String(row * 4 + pose)).setFlipX(side && dir.x < 0)
    this.facing = dir
  }

  private move(dt: number) {
    const held = (key: string, arrow: string) => Number(this.keys.has('Key' + key) || this.keys.has('Arrow' + arrow))
    let dx = held('D', 'Right') - held('A', 'Left')
    let dy = held('S', 'Down') - held('W', 'Up')
    let stride = 295 * dt
    if (dx || dy) this.cancelTarget()
    else if (this.target) {
      const attack = this.target.enemy
      const target = attack?.sprite ?? this.target
      const d = distance(this.gigi, target)
      if (attack && d <= reach) {
        if (!this.cooldown) { this.cast(attack); this.cancelTarget() }
        return
      }
      if (d < 4) {
        const interact = this.target.interact
        this.cancelTarget()
        if (interact) this.interact()
        return
      }
      dx = target.x - this.gigi.x
      dy = target.y - this.gigi.y
      stride = Math.min(stride, d)
    }
    if (dx || dy) {
      const dir = direction({ x: 0, y: 0 }, { x: dx, y: dy })
      const next = step(this.stats.area, this.gigi, dir, stride)
      const wasAtRift = this.atRift
      this.gigi.setPosition(next.x, next.y)
      this.face(dir, Math.floor(this.clock * 10) % 4)
      if (!wasAtRift && this.atRift) this.interact()
      if (atExit(this.stats.area, next)) {
        this.enter(exits[this.stats.area].to, true)
        return
      }
    } else this.face(this.facing, 0)
    if (this.keys.has('Space')) this.cast()
  }

  private burst(at: Point, color: number) {
    for (let i = 0; i < 18; i++) {
      const bit = this.add.rectangle(at.x, at.y - 48, 8, 8, i % 3 ? color : 0xffedba)
      this.effects.add(bit)
      this.tweens.add({
        targets: bit, x: at.x + Phaser.Math.Between(-84, 84), y: at.y - Phaser.Math.Between(12, 152),
        angle: 90, alpha: 0, duration: 510, ease: 'Quad.Out', onComplete: () => bit.destroy(),
      })
    }
  }

  private lightning(start: Point, end: Point) {
    const arc = this.add.graphics()
    this.effects.add(arc)
    const line = (a: Point, b: Point, segments: number, size: number) => {
      const points = [a]
      for (let i = 1; i < segments; i++) {
        const jitter = () => Phaser.Math.Between(-16, 16) * size
        points.push({ x: a.x + (b.x - a.x) * i / segments + jitter(), y: a.y + (b.y - a.y) * i / segments + jitter() })
      }
      points.push(b)
      for (const [w, color, alpha] of [[31, 0x9016ed, .23], [15, 0x20042f, 1], [8, 0xb24aff, 1], [3, 0xf4dfff, 1]]) {
        arc.lineStyle(w * size, color, alpha).strokePoints(points)
      }
      return points
    }
    const points = line(start, end, 10, 1)
    for (const i of [3, 6, 8]) {
      line(points[i], { x: points[i].x + Phaser.Math.Between(-45, 45), y: points[i].y + (i === 6 ? 52 : -52) }, 5, .48)
    }
    this.tweens.add({ targets: arc, alpha: 0, duration: 178, delay: 60, onComplete: () => arc.destroy() })
  }

  private closest(point: Point, range: number) {
    let result: Raptor | undefined
    for (const r of this.raptors) {
      const d = distance(point, r.sprite)
      if (d <= range) {
        result = r
        range = d
      }
    }
    return result
  }

  private cast(hit = this.closest(this.gigi, reach)) {
    if (this.story.spell) return this.summon()
    if (this.cooldown || this.menu || this.sequence) return
    const found = this.reveal()
    this.cooldown = .52
    audio.bolt()
    const dir = hit ? direction(this.gigi, hit.sprite) : this.facing
    const origin = { x: this.gigi.x + dir.x * 32, y: this.gigi.y - 43 + dir.y * 17 }
    this.face(dir, 0)
    this.lightning(origin, hit
      ? { x: hit.sprite.x, y: hit.sprite.y - 58 }
      : { x: this.gigi.x + dir.x * reach, y: this.gigi.y - 43 + dir.y * reach })
    if (!hit) {
      if (!found && this.raptors.length && !this.toastTime) this.note('Move closer to the raptor', 1)
      return
    }
    hit.health -= this.practice('darkning')
    hit.stun = .14
    hit.push = dir
    hit.chasing = true
    hit.sprite.setTintFill(0xe6a6ff)
    this.burst(hit.sprite, 0xae54ff)
    if (hit.health <= 0) {
      if (this.target?.enemy === hit) this.cancelTarget()
      this.stats.gold += 10
      audio.chime()
      this.note('Raptor defeated!  +10 gold', 3.2)
      this.burst(hit.sprite, 0xffc646)
      hit.sprite.destroy()
      hit.shade.destroy()
      this.raptors = this.raptors.filter(r => r !== hit)
      this.refresh()
    } else this.save()
  }

  private enemy(r: Raptor, dt: number) {
    r.stun = Math.max(0, r.stun - dt)
    r.bite = Math.max(0, r.bite - dt)
    const foe = r.sprite
    const d = distance(foe, this.gigi)
    if (d < 312) r.chasing = true
    if (d > 480 || this.nearShop || this.atBus) r.chasing = false
    const phase = this.clock * .76 + (r.id === 'east' ? Math.PI : 0)
    const home = { x: r.home.x + 52 * Math.sin(phase), y: r.home.y + 17 * Math.sin(phase * 2) }
    const dest = r.chasing ? this.gigi : home
    const dir = direction(foe, dest)
    const gap = distance(foe, dest)
    const moving = r.chasing ? gap > 107 : gap > 4
    // Make room for the bolt even when Gigi runs directly into the raptor.
    if (gap < 106 && r.chasing) {
      const back = step(this.stats.area, this.gigi, dir, -106)
      foe.setPosition(back.x, back.y)
      if (distance(foe, this.gigi) < 96) {
        const free = step(this.stats.area, foe, dir, 100)
        this.gigi.setPosition(free.x, free.y)
      }
    }
    if (r.stun) {
      const back = step(this.stats.area, foe, r.push, 550 * dt * r.stun / .14)
      foe.setPosition(back.x, back.y)
    }
    if (!r.stun) {
      foe.clearTint()
      if (r.chasing || gap > 80) foe.setFlipX(dir.x > 0)
      else foe.setFlipX(r.id === 'west')
      if (moving && !r.bite) {
        const next = step(this.stats.area, foe, dir, Math.min(gap, dt * (r.chasing ? 164 : 103)))
        foe.setPosition(next.x, next.y)
      }
      if (r.chasing && d < 121 && !this.invulnerable && !r.bite) {
        r.bite = .38
      } else if (r.bite > 0 && r.bite <= .14 && !this.invulnerable && d < 138 && r.chasing) {
        this.stats.hearts--
        this.invulnerable = 1.13
        this.cameras.main.shake(115, .003)
        audio.bite()
        this.refresh()
        if (!this.stats.hearts) this.show('defeat')
      }
      const pose = r.bite ? 3 : moving ? 1 + Math.floor(this.clock * 7) % 2 : 0
      foe.setFrame(String(12 + pose))
    }
    r.shade.setPosition(foe.x, foe.y - 6)
    foe.setDepth(foe.y)
    const x = Math.round(foe.x) - 50
    const y = Math.round(foe.y) - 149
    const remaining = 100 * r.health / raptorHealth
    this.bar.fillStyle(0x120e23).fillRect(x - 4, y - 4, 108, 18)
      .fillStyle(0x451831).fillRect(x, y, 100, 10)
      .fillStyle(0xf34355).fillRect(x, y, remaining, 10)
      .fillStyle(0xff9686).fillRect(x, y, remaining, 3)
  }

  private sparkle(t: number) {
    const g = this.ambient.clear()
    this.motes.forEach(({ x, y, phase }, i) => {
      const rift = i < 20
      if (rift && this.stats.area !== 'glade') return
      const a = .5 + .5 * Math.sin(phase + t * (rift ? 3 : 1.6))
      const px = Math.round(x + Math.sin(phase + t) * 14)
      const py = Math.round(rift ? 346 - ((t * 56 + phase * 50) % 245) : y + Math.cos(phase + t) * 13)
      const color = rift ? 0xcc76ff : 0xffde69
      g.fillStyle(color, a * .09).fillCircle(px, py, 11)
       .fillStyle(color, a * .23).fillCircle(px, py, 6)
       .fillStyle(rift ? 0xffdeff : 0xfff9a6, a).fillRect(px - 2, py - 2, 4, 4)
      if (a > .96) g.fillRect(px - 5, py - 1, 10, 2).fillRect(px - 1, py - 5, 2, 10)
    })
  }

  update(_time: number, delta: number) {
    if (this.menu) return
    const dt = Math.min(delta / 1000, .05)
    if (!ui('conversation').hidden) {
      // Let the player study Moth and the leaf while the rest of the encounter waits.
      if (this.watchingBus) {
        this.clock += dt
        this.shadows.draw(this.stats.area, this.gigi, this.clock, this.story)
      }
      return
    }
    this.clock += dt
    this.invulnerable = Math.max(0, this.invulnerable - dt)
    this.cooldown = Math.max(0, this.cooldown - dt)
    this.toastTime = Math.max(0, this.toastTime - dt)
    if (!this.toastTime) ui('note').hidden = true
    this.levelTime = Math.max(0, this.levelTime - dt)
    if (!this.levelTime) ui('level-up').hidden = true
    if (this.sequence) {
      const elapsed = this.clock - this.started
      this.shadows.draw(this.stats.area, this.gigi, this.clock, this.story, this.sequence, elapsed, this.scout)
      if (elapsed >= 2.3) this.finishSequence()
      return
    }
    this.move(dt)
    if (this.menu || this.sequence || !ui('conversation').hidden) return
    this.bar.clear()
    for (const r of this.raptors) this.enemy(r, dt)
    this.gigi.setDepth(this.gigi.y)
    this.shade.setPosition(this.gigi.x, this.gigi.y - 6)
    if (this.invulnerable && Math.floor(this.invulnerable * 9) % 2) this.gigi.setTint(0xff718f)
    else this.gigi.clearTint()
    ui('cast').classList.toggle('cooling', !this.story.spell && this.cooldown > 0)
    this.shadows.draw(this.stats.area, this.gigi, this.clock, this.story)
    this.updatePrompt()
    if (!this.menu && this.closeCallPending && !this.raptors.some(r => r.chasing)) {
      this.closeCallPending = false
      this.story.pale = true
      this.save()
      this.talk(closeCall)
    }
    this.sparkle(this.clock)
  }
}

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'world',
  width, height,
  backgroundColor: '#060915',
  render: { roundPixels: true },
  audio: { noAudio: true },
  scene: Clearing,
  banner: false,
})
