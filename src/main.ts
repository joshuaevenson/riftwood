import Phaser from 'phaser'
import { AudioFX } from './audio'
import { direction, distance, door, height, reach, step, walkable, width, type Point } from './field'

const ui = (id: string) => document.getElementById(id)!
const audio = new AudioFX()
const saveKey = 'gigi.riftwood.v1'
const initial = () => ({ hearts: 5, gold: 10, potions: 1, raptor: 4 })
function load() {
  try {
    const data = JSON.parse(localStorage.getItem(saveKey) ?? 'null')
    if (data && Object.keys(initial()).every(key => Number.isInteger(data[key]) && data[key] >= 0)
        && data.hearts > 0 && data.hearts <= 5 && data.raptor <= 4) return data as ReturnType<typeof initial>
  } catch { /* Private browsing can disable storage. */ }
  return initial()
}

type Menu = 'pause' | 'shop' | 'defeat' | 'restart'
type Target = Point & { action?: 'shop' | 'attack' }
type Sprite = Phaser.GameObjects.Sprite

class Clearing extends Phaser.Scene {
  private stats = load()
  private gigi!: Sprite
  private raptor!: Sprite
  private shade!: Phaser.GameObjects.Ellipse
  private raptorShade!: Phaser.GameObjects.Ellipse
  private bar!: Phaser.GameObjects.Graphics
  private ambient!: Phaser.GameObjects.Graphics
  private motes = Array.from({ length: 58 }, (_, i) => ({
    x: i < 20 ? 1309 + Phaser.Math.Between(-68, 68) : Phaser.Math.Between(105, 1585),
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
  private stun = 0
  private push = { x: 0, y: 0 }
  private bite = 0
  private chasing = false
  private toastTime = 0

  preload() {
    this.load.image('glade', './riftwood.png')
    this.load.image('actors', './actors.png')
  }

  create() {
    this.add.image(0, 0, 'glade').setOrigin(0)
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
    this.raptorShade = this.add.ellipse(0, 0, 134, 30, 0x08061c, .55)
    this.gigi = this.add.sprite(0, 0, 'actors', '0').setOrigin(.5, 1).setScale(.37)
    this.raptor = this.add.sprite(0, 0, 'actors', '12').setOrigin(.5, 1).setScale(.48)
    this.bar = this.add.graphics().setDepth(height)
    this.positionActors()
    this.bindControls()
    this.refresh()
  }

  private positionActors() {
    this.gigi.setPosition(770, 637).setFrame('0').setFlipX(false).clearTint()
    this.raptor.setPosition(1170, 545).setFrame('12').setFlipX(false).clearTint()
    this.facing = { x: 0, y: 1 }
    this.clock = this.cooldown = this.invulnerable = this.stun = this.bite = 0
    this.chasing = false
    this.cancelTarget()
  }

  private refresh() {
    const { hearts, gold, potions, raptor } = this.stats
    ui('hearts').innerHTML = Array.from({ length: 5 }, (_, i) =>
      '<svg class="' + (i < hearts ? '' : 'empty') + '"><use href="#heart"/></svg>').join('')
    ui('hearts').setAttribute('aria-label', hearts + ' of 5 hearts')
    ui('purse').setAttribute('aria-label', gold + ' gold')
    document.querySelector('.gold')!.textContent = String(gold)
    ui('count').textContent = '×' + potions
    ui('stock').textContent = potions + ' in bag  •  ' + gold + ' gold left'
    const buy = ui('buy') as HTMLButtonElement
    buy.disabled = gold < 5
    if (buy.disabled) ui('stock').textContent += ' • Need 5 gold'
    this.raptor.setVisible(!!raptor)
    this.raptorShade.setVisible(!!raptor)
    if (!raptor) this.bar.clear()
    try {
      if (hearts) localStorage.setItem(saveKey, JSON.stringify(this.stats))
      else localStorage.removeItem(saveKey)
    } catch { /* The game remains playable without persistence. */ }
  }

  private note(text: string, seconds = 1.7) {
    ui('note').textContent = text
    ui('note').hidden = false
    this.toastTime = seconds
  }

  private get nearShop() { return distance(this.gigi, door) < 148 }

  private show(menu?: Menu) {
    this.menu = menu
    this.keys.clear()
    this.cancelTarget()
    ui('hint').hidden = true
    ui('note').hidden = true
    ui('overlay').hidden = !menu
    for (const id of ['world', 'pause', 'sound', 'cast', 'drink', 'interact']) ui(id).inert = !!menu
    if (!menu) {
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
      return
    }
    ui('title').textContent = {
      shop: 'Potion Shop', pause: 'Paused', defeat: 'Gigi fell', restart: 'Start over?',
    }[menu]
    ui('shop').hidden = menu !== 'shop'
    ui('help').hidden = menu !== 'pause'
    ui('message').hidden = menu === 'shop' || menu === 'pause'
    ui('message').textContent = menu === 'defeat' ? 'The raptor got you this time.' : 'Reset your potions, gold and the raptor?'
    ui('resume').hidden = menu === 'defeat'
    ui('resume').textContent = menu === 'shop' ? 'Leave shop' : menu === 'restart' ? 'Cancel' : 'Resume'
    ui('restart').hidden = menu === 'shop'
    ui('restart').textContent = menu === 'defeat' ? 'Try again' : 'Start over'
    const focus = menu === 'shop' && this.stats.gold >= 5 ? 'buy' : menu === 'defeat' ? 'restart' : 'resume'
    ui(focus).focus({ preventScroll: true })
  }

  private interact() {
    if (this.nearShop) {
      audio.chime()
      this.show('shop')
    } else this.note('Approach the cottage to shop')
  }

  private drink() {
    if (!this.stats.potions) return this.note('Out of potions • Visit the shop')
    if (this.stats.hearts === 5) return this.note('Hearts already full')
    this.stats.potions--
    this.stats.hearts = Math.min(5, this.stats.hearts + 3)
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
      if (key === 'Escape' || key === 'KeyP') {
        if (this.menu !== 'defeat') this.show(this.menu === 'restart' ? 'pause' : this.menu ? undefined : 'pause')
        return
      }
      if (this.menu) {
        if (key === 'KeyE' && this.menu === 'shop') this.show()
        return
      }
      this.keys.add(key)
      if (key === 'KeyE') this.interact()
      if (key === 'KeyQ') this.drink()
      if (key === 'Space') this.cast()
    })
    window.addEventListener('keyup', event => this.keys.delete(event.code))
    window.addEventListener('blur', () => {
      this.keys.clear()
      if (!this.menu && this.chasing) this.show('pause')
    })
    window.addEventListener('pointerdown', () => audio.unlock())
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
      this.positionActors()
      this.refresh()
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
    ui('visit').onclick = ui('interact').onclick = () => this.interact()
    ui('drink').onclick = () => this.drink()
    ui('cast').onclick = () => this.cast()
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.menu) return
      const { x, y } = pointer
      this.cancelTarget()
      if (x > 250 && x < 694 && y > 110 && y < 438) {
        if (this.nearShop) this.interact()
        else this.target = { ...door, action: 'shop' }
      } else if (this.stats.raptor && distance({ x, y: y + 62 }, this.raptor) < 102) {
        if (distance(this.gigi, this.raptor) <= reach) this.cast()
        else this.target = { x, y, action: 'attack' }
      } else {
        this.target = walkable(pointer)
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
      const attack = this.target.action === 'attack'
      const target = attack ? this.raptor : this.target
      const d = distance(this.gigi, target)
      if (attack && d <= reach) {
        if (!this.cooldown) { this.cast(); this.cancelTarget() }
        return
      }
      if (d < 4) {
        const shop = this.target.action === 'shop'
        this.cancelTarget()
        if (shop) this.interact()
        return
      }
      dx = target.x - this.gigi.x
      dy = target.y - this.gigi.y
      stride = Math.min(stride, d)
    }
    if (dx || dy) {
      const dir = direction({ x: 0, y: 0 }, { x: dx, y: dy })
      const next = step(this.gigi, dir, stride)
      this.gigi.setPosition(next.x, next.y)
      this.face(dir, Math.floor(this.clock * 10) % 4)
    } else this.face(this.facing, 0)
    if (this.keys.has('Space')) this.cast()
  }

  private burst(at: Point, color: number) {
    for (let i = 0; i < 18; i++) {
      const bit = this.add.rectangle(at.x, at.y - 48, 8, 8, i % 3 ? color : 0xffedba).setDepth(1000)
      this.tweens.add({
        targets: bit, x: at.x + Phaser.Math.Between(-84, 84), y: at.y - Phaser.Math.Between(12, 152),
        angle: 90, alpha: 0, duration: 510, ease: 'Quad.Out', onComplete: () => bit.destroy(),
      })
    }
  }

  private lightning(start: Point, end: Point) {
    const arc = this.add.graphics().setDepth(990)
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

  private cast() {
    if (this.cooldown || this.menu) return
    this.cooldown = .52
    audio.bolt()
    const hit = this.stats.raptor > 0 && distance(this.gigi, this.raptor) <= reach
    const dir = hit ? direction(this.gigi, this.raptor) : this.facing
    const origin = { x: this.gigi.x + dir.x * 32, y: this.gigi.y - 43 + dir.y * 17 }
    this.face(dir, 0)
    this.lightning(origin, hit
      ? { x: this.raptor.x, y: this.raptor.y - 58 }
      : { x: this.gigi.x + dir.x * reach, y: this.gigi.y - 43 + dir.y * reach })
    if (!hit) {
      if (this.stats.raptor && !this.toastTime) this.note('Move closer to the raptor', 1)
      return
    }
    this.stats.raptor--
    this.stun = .14
    this.push = dir
    this.chasing = true
    this.raptor.setTintFill(0xe6a6ff)
    this.burst(this.raptor, 0xae54ff)
    if (!this.stats.raptor) {
      this.chasing = false
      this.cancelTarget()
      this.stats.gold += 10
      audio.chime()
      this.note('Raptor defeated!  +10 gold', 3.2)
      this.burst(this.raptor, 0xffc646)
    }
    this.refresh()
  }

  private enemy(dt: number) {
    if (!this.stats.raptor) return
    const foe = this.raptor
    const d = distance(foe, this.gigi)
    if (d < 312) this.chasing = true
    if (d > 480 || this.nearShop) this.chasing = false
    const home = { x: 1170 + 52 * Math.sin(this.clock * .76), y: 549 + 17 * Math.sin(this.clock * 1.52) }
    const dest = this.chasing ? this.gigi : home
    const dir = direction(foe, dest)
    const gap = distance(foe, dest)
    const moving = this.chasing ? gap > 107 : gap > 4
    // Make room for the bolt even when Gigi runs directly into the raptor.
    if (gap < 106 && this.chasing) {
      const back = step(this.gigi, dir, -106)
      foe.setPosition(back.x, back.y)
      if (distance(foe, this.gigi) < 96) {
        const free = step(foe, dir, 100)
        this.gigi.setPosition(free.x, free.y)
      }
    }
    if (this.stun) {
      const back = step(foe, this.push, 550 * dt * this.stun / .14)
      foe.setPosition(back.x, back.y)
    }
    if (!this.stun) {
      foe.clearTint()
      if (this.chasing || gap > 80) foe.setFlipX(dir.x > 0)
      else foe.setFlipX(false)
      if (moving && !this.bite) {
        const next = step(foe, dir, Math.min(gap, dt * (this.chasing ? 164 : 103)))
        foe.setPosition(next.x, next.y)
      }
      if (this.chasing && d < 121 && !this.invulnerable && !this.bite) {
        this.bite = .38
      } else if (this.bite > 0 && this.bite <= .14 && !this.invulnerable && d < 138 && this.chasing) {
        this.stats.hearts--
        this.invulnerable = 1.13
        this.cameras.main.shake(115, .003)
        audio.bite()
        this.refresh()
        if (!this.stats.hearts) this.show('defeat')
      }
      const pose = this.bite ? 3 : moving ? 1 + Math.floor(this.clock * 7) % 2 : 0
      foe.setFrame(String(12 + pose))
    }
    this.raptorShade.setPosition(foe.x, foe.y - 6)
    foe.setDepth(foe.y)
    const x = Math.round(foe.x) - 50
    const y = Math.round(foe.y) - 149
    this.bar.clear().fillStyle(0x120e23).fillRect(x - 4, y - 4, 108, 18)
      .fillStyle(0x451831).fillRect(x, y, 100, 10)
      .fillStyle(0xf34355).fillRect(x, y, this.stats.raptor * 25, 10)
      .fillStyle(0xff9686).fillRect(x, y, this.stats.raptor * 25, 3)
  }

  private sparkle(t: number) {
    const g = this.ambient.clear()
    this.motes.forEach(({ x, y, phase }, i) => {
      const rift = i < 20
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
    this.clock += dt
    this.invulnerable = Math.max(0, this.invulnerable - dt)
    this.stun = Math.max(0, this.stun - dt)
    this.bite = Math.max(0, this.bite - dt)
    this.cooldown = Math.max(0, this.cooldown - dt)
    this.toastTime = Math.max(0, this.toastTime - dt)
    if (!this.toastTime) ui('note').hidden = true
    this.move(dt)
    if (this.menu) return
    this.enemy(dt)
    this.gigi.setDepth(this.gigi.y)
    this.shade.setPosition(this.gigi.x, this.gigi.y - 6)
    if (this.invulnerable && Math.floor(this.invulnerable * 9) % 2) this.gigi.setTint(0xff718f)
    else this.gigi.clearTint()
    ui('cast').classList.toggle('cooling', this.cooldown > 0)
    ui('hint').hidden = !this.nearShop || !!this.menu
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
