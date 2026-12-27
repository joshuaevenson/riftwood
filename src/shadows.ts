import Phaser from 'phaser'
import { direction, distance, rift, type Area, type Point } from './field'
import { aligned, bus, byBus, crossing, duskbell, flowers, lamp, truck, type Passenger } from './passenger'

type Ink = Phaser.GameObjects.Graphics
const night = 0x100925
const lilac = 0xd7acff
const gold = 0xffda78
const mix = Phaser.Math.Linear
const clamp = (t: number) => Phaser.Math.Clamp(t, 0, 1)
const between = (a: Point, b: Point, t: number) => ({ x: mix(a.x, b.x, t), y: mix(a.y, b.y, t) })

// Draw small pixel motifs once. Positions below use the same foot coordinates as the field.
function pixelArt(scene: Phaser.Scene, key: string, colors: number[], rows: string[]) {
  const ink = scene.make.graphics({ x: 0, y: 0 }, false)
  rows.forEach((row, y) =>
    [...row].forEach((pixel, x) => {
      if (pixel !== '.') ink.fillStyle(colors[Number(pixel)]).fillRect(x * 3, y * 3, 3, 3)
    }),
  )
  ink.generateTexture(key, Math.max(...rows.map((row) => row.length)) * 3, rows.length * 3)
  ink.destroy()
}

function glow(g: Ink, p: Point, radius: number, color: number, power = 1) {
  for (let i = 1; i <= 8; i++) g.fillStyle(color, power * (9 - i) * 0.023).fillCircle(p.x, p.y, (radius * i) / 8)
}

function star(g: Ink, x: number, y: number, color: number, alpha: number) {
  g.fillStyle(color, alpha)
    .fillRect(x - 2, y - 9, 4, 18)
    .fillRect(x - 9, y - 2, 18, 4)
  g.fillStyle(0xffffff, alpha).fillRect(x - 2, y - 2, 4, 4)
}

function shade(g: Ink, p: Point, q: Point, alpha: number, size: number) {
  g.lineStyle(size, night, alpha)
    .lineBetween(p.x, p.y, q.x, q.y)
    .fillStyle(night, alpha)
    .fillEllipse(q.x, q.y, size * 1.35, size)
}

export type Sequence = 'cross' | 'scout'

// Everything advances on the scene clock so a menu freezes even a mid-crossing pose.
export class Shadows {
  private ground: Ink
  private magic: Ink
  private moth: Phaser.GameObjects.Image
  private lantern: Phaser.GameObjects.Image
  private blooms: Phaser.GameObjects.Image[]
  private until = 0
  private metAt = 0
  private brewing?: { from: Point; start: number }
  private sleep = 0
  private lastTime = 0
  private snapAt = -1
  private snapFrom = duskbell
  private vision?: Point

  constructor(scene: Phaser.Scene) {
    this.ground = scene.add.graphics()
    pixelArt(
      scene,
      'bells',
      [night, 0x183849, 0x42ac84, 0xa3e791, 0x533086, 0x9750e8, 0xe79aff, 0xffedc2],
      [
        '..........333........',
        '.........32223.......',
        '........32...2.......',
        '.......22...454......',
        '...33322...45654.....',
        '..22...2...56765.....',
        '..2....2..5667665....',
        '.454...2..6554556....',
        '45654..2...7..7..33..',
        '56765..2......332..2.',
        '667665.2.....2....454',
        '554556.2....2....4565',
        '.7..7..2...2.....5765',
        '.......2..2.....56766',
        '..133..2..2..33.65545',
        '...123.2.2..32...7.7.',
        '.31.122222.32..31....',
        '..33212221222332.....',
        '....1221122211.......',
        '......001100.........',
      ],
    )
    pixelArt(
      scene,
      'lamp',
      [night, 0x493452, 0x935638, 0xd59149, gold, 0xfffbd1],
      [
        '.....00.....',
        '....0330....',
        '.....02.....',
        '....0230....',
        '...033330...',
        '..02333220..',
        '.0232111120.',
        '033444333320',
        '.0000000000.',
        '.0344444430.',
        '..04555540..',
        '..04555540..',
        '..04555540..',
        '..04555540..',
        '..03444430..',
        '..00000000..',
        '...023320...',
        '....0110....',
        '....0330....',
        '....0210....',
        '....0210....',
        '....0210....',
        '....0210....',
        '....0210....',
        '....0210....',
        '....0210....',
        '....0210....',
        '....0210....',
        '....0210....',
        '....0210....',
        '...023320...',
        '...011110...',
        '..01222210..',
        '..00000000..',
      ],
    )
    this.lantern = scene.add.image(lamp.x, lamp.y, 'lamp').setOrigin(0.5, 1).setDepth(lamp.y)
    this.blooms = flowers.map((p) => scene.add.image(p.x, p.y, 'bells').setOrigin(0.5, 1))
    this.magic = scene.add.graphics().setDepth(950)
    this.moth = scene.add.image(0, 0, 'moth').setDepth(951).setVisible(false)
  }

  reset() {
    this.metAt = 0
    this.brewing = undefined
    this.sleep = this.lastTime = 0
    this.until = 0
    this.ground.clear()
    this.magic.clear()
    this.moth.setVisible(false)
    this.vision = undefined
    this.snapAt = -1
  }

  meet(time: number) {
    this.metAt = time
  }

  flash(p: Point, time: number) {
    this.vision = { x: p.x, y: p.y }
    this.until = time + 3
  }

  pick(p: Point, time: number) {
    this.snapAt = time
    this.snapFrom = { x: p.x, y: p.y - 28 }
  }

  brew(p: Point, time: number) {
    this.brewing = { from: { x: p.x + 30, y: p.y - 44 }, start: time }
  }

  private essence(p: Point, t: number) {
    const tip = { x: p.x + 30, y: p.y - 44 }
    if (this.brewing) {
      const f = clamp((t - this.brewing.start) / 1.1)
      const bottle = { x: 574, y: 339 }
      glow(this.magic, bottle, 65, lilac, f)
      if (f === 1) {
        if (t - this.brewing.start > 1.6) this.brewing = undefined
        return
      }
      Object.assign(tip, between(this.brewing.from, bottle, f))
      tip.y -= Math.sin(f * Math.PI) * 75
    }
    const g = this.magic
    glow(g, tip, 34, lilac, 0.7)
    for (let i = 0; i < 16; i++) {
      const phase = i * 0.44 + t * 4
      const x = tip.x + Math.cos(phase) * (11 + i * 0.5)
      const y = tip.y + Math.sin(phase) * 7 + i - 8
      g.fillStyle(night).fillRect(x - 4, y - 4, 8, 8)
      if (!i) star(g, x, y, lilac, 1)
    }
  }

  private home(p: Point, t: number, story: Passenger) {
    const g = this.ground
    const nearBed = p.x > 1110 && p.y < 690
    this.sleep = clamp(this.sleep + (nearBed ? 1 : -1) * (t - this.lastTime) * 0.85)
    this.lastTime = t
    if (this.sleep) {
      // The shadow climbs into bed on its own. The quilt rises under its chin.
      const f = this.sleep
      const head = between(p, { x: 1350, y: 263 }, f)
      shade(g, p, head, 0.7 * (1 - f), 22)
      g.fillStyle(night, 0.93).fillEllipse(head.x, head.y, 72, 64)
      for (const side of [-1, 1]) {
        g.fillEllipse(head.x + side * 39, head.y - 11, 23, 30)
          .fillEllipse(head.x + side * 45, head.y + 5, 15, 23)
          .fillStyle(lilac).fillRect(head.x + side * 12 - 5, head.y, 10, f > 0.94 ? 3 : 9)
          .fillStyle(night, 0.93)
      }
      if (f > 0.8) {
        const y = Math.round(317 - (f - 0.8) * 180 + 2 * Math.sin(t * 3))
        g.fillStyle(0x522355).fillRect(1295, y, 106, 330 - y)
          .fillStyle(0xb975b5).fillRect(1295, y, 106, 6)
        for (let i = 0; i < 5; i++) g.fillStyle(0x8d4586).fillRect(1304 + i * 20, y + 11, 8, 6)
      }
    }
    if (story.rescued) {
      for (const x of [285, 327, 369]) {
        g.fillStyle(0x602e30).fillEllipse(x, 364, 35, 11)
          .fillStyle(0xffe0b7).fillEllipse(x, 361, 33, 9).fillRect(x - 10, 346, 20, 15)
          .fillStyle(0x743749).fillEllipse(x, 347, 17, 5)
        const steam = Math.sin(t * 2 + x)
        g.fillStyle(0xffefd9, 0.65).fillRect(x + steam * 4, 329, 4, 12).fillRect(x - steam * 3, 321, 4, 8)
      }
    }
  }

  private reveal(p: Point, range: number, t: number) {
    if (!this.vision || distance(this.vision, p) > range) return 0
    return clamp((this.until - t) / 1.1)
  }

  private glade(p: Point, t: number, story: Passenger) {
    const g = this.ground
    this.blooms.forEach((image, i) => {
      const f = flowers[i]
      const real = f === duskbell
      image.setVisible(!real || !(story.flower === 'picked' || story.dose || story.rescued))
      if (!image.visible) return
      g.fillStyle(night, 0.45).fillEllipse(f.x, f.y, 78, 15)
      const a = this.reveal(f, 490, t)
      const held = real && story.flower === 'found'
      glow(g, { x: f.x, y: f.y - 35 }, 52, lilac, 0.35 + a * 0.5)
      if (held || a) {
        const tip = held && distance(f, p) < 360 ? { x: p.x, y: p.y - 25 } : { x: f.x - 65, y: f.y + 52 }
        const strength = held ? Math.max(0.64, a) : a
        const end = between(f, tip, strength)
        shade(g, f, end, strength, 9)
        for (const sign of [-1, 1]) {
          const side = { x: end.x + sign * 17, y: end.y - sign * 5 }
          shade(g, between(f, end, 0.48), side, strength, 7)
          g.fillStyle(night, strength).fillEllipse(side.x, side.y, 17, 12)
        }
        if (held) {
          g.lineStyle(3, lilac, 0.8).strokeCircle(end.x, end.y, 10)
          star(this.magic, f.x, f.y - 76 + Math.sin(4 * t) * 5, lilac, 0.95)
        }
      }
    })
    if (this.snapAt >= 0 && t - this.snapAt < 0.32)
      shade(this.magic, duskbell, between(this.snapFrom, duskbell, (t - this.snapAt) / 0.32), 1, 12)
    const a = this.reveal(truck, 360, t)
    if (a) {
      // A skeletal passenger waves from behind the cracked glass.
      glow(g, { x: 219, y: 790 }, 62, lilac, a)
      g.fillStyle(0xf6edff, a)
        .fillRect(202, 775, 23, 17)
        .fillRect(207, 792, 13, 6)
        .fillStyle(night, a)
        .fillRect(205, 781, 6, 6)
        .fillRect(215, 781, 6, 6)
      const x = 238 + Math.round(6 * Math.sin(t * 7))
      g.lineStyle(4, 0xf6edff, a).lineBetween(236, 795, x, 784)
      for (let k = -1; k <= 1; k++) g.lineBetween(x, 784, x + k * 7, 774)
    }
    const b = this.reveal(rift, 315, t)
    if (b) {
      g.fillStyle(night, b)
        .fillEllipse(1309, 238, 60, 40)
        .fillStyle(0xffe8a6, b)
        .fillEllipse(1309, 238, 50, 26)
        .fillStyle(night, b)
        .fillEllipse(1309 + Math.sin(t * 3) * 9, 238, 11, 27)
    }
  }

  private windows(t: number) {
    const g = this.ground
    // A fight on either branch can light the windows across the whole Fork.
    const a = this.vision ? clamp((this.until + 1.2 - t) / 1.1) : 0
    if (!a) return 0
    for (const [i, x] of [225, 263, 299, 336].entries()) {
      const y = 144 - i * 5
      glow(g, { x, y }, 40, 0x80edff, a)
      g.fillStyle(0xb8fff7, 0.87 * a).fillRect(x - 15, y - 16, 30, 33)
      if (i === 1) {
        g.fillStyle(0x58418b, a)
          .fillRect(x - 7, y - 6, 4, 6)
          .fillRect(x + 4, y - 6, 4, 6)
        g.lineStyle(3, 0x58418b, a)
          .beginPath()
          .arc(x, y + 1, 8, 0.2, Math.PI - 0.2)
          .strokePath()
      } else {
        g.fillStyle(0x33224d, a)
          .fillRect(x - 8, y - 7, 16, 15)
          .fillRect(x - 12, y + 8, 24, 9)
        if (i === 2) g.fillRect(x - 13, y - 6, 26, 7)
        g.fillStyle(0xfff9ce, a)
          .fillRect(x - 5, y - 1, 3, 4)
          .fillRect(x + 3, y - 1, 3, 4)
      }
    }
    return a
  }

  private showMoth(at: Point, t: number, size = 1, angle = 0) {
    glow(this.magic, at, 50 * size, 0xa954ff, 0.74)
    this.moth
      .setVisible(true)
      .setAlpha(1)
      .setPosition(at.x, at.y + Math.sin(t * 6) * 3)
      .setScale((0.61 + 0.08 * Math.sin(t * 15)) * size, 0.6 * size)
      .setAngle(angle)
  }

  private fork(p: Point, t: number, story: Passenger, cross: number) {
    const g = this.ground
    const flash = this.windows(t)
    if (story.rescued || cross > 1.95) {
      g.fillStyle(0xffefc0).fillRect(423, 117, 20, 13).fillStyle(0x7d5144).fillRect(427, 121, 11, 3)
      if (!story.read) {
        star(g, 434, 106 + Math.sin(t * 4) * 4, gold, 0.95)
        if (byBus(p)) shade(g, p, between(p, { x: 434, y: 123 }, 0.77 + 0.14 * Math.sin(t * 2)), 0.56, 6)
      }
      if (cross) this.showMoth({ x: p.x + 40, y: p.y - 93 }, t, 1.08)
      return
    }
    const pulse = 0.9 + 0.1 * Math.sin(t * 4)
    for (const [x, y] of [
      [473, 179],
      [522, 171],
    ]) {
      glow(g, { x, y }, 47, gold, pulse)
      g.fillStyle(0xfffac6).fillEllipse(x, y, 13, 18)
    }
    glow(g, { x: lamp.x, y: lamp.y - 66 }, 90, gold, pulse)
    for (let i = 0; i < 8; i++) {
      const w = 110 - i * 10
      g.fillStyle(gold, 0.045).fillPoints(
        [
          { x: bus.x - w * 0.4, y: bus.y },
          { x: bus.x + w * 0.4, y: bus.y },
          { x: lamp.x + w, y: lamp.y },
          { x: lamp.x - w, y: lamp.y },
        ],
        true,
      )
    }
    const near = byBus(p)
    const aim = aligned(p)
    if (near) {
      const dir = direction(lamp, p)
      const length = distance(p, bus)
      const tip = (d: number) => ({ x: p.x + dir.x * d, y: p.y + dir.y * d })
      const dest = aim ? bus : tip(length)
      const end = between(p, dest, Math.min(95 / length, 1 - 44 / length))
      if (story.dose && !cross) {
        g.lineStyle(5, aim ? lilac : gold, 0.5)
          .lineBetween(end.x, end.y, dest.x, dest.y)
          .strokeEllipse(dest.x, dest.y, 50, 20)
      }
      const reach = between(end, dest, clamp(cross / 0.55))
      const head = between(reach, p, clamp((cross - 1.45) / 0.5))
      const neckline = between(head, p, 0.25)
      g.fillStyle(night, 0.88)
        .fillPoints(
          [
            { x: p.x - 22, y: p.y + 3 },
            { x: p.x + 18, y: p.y - 9 },
            { x: neckline.x + 9, y: neckline.y - 10 },
            { x: neckline.x - 14, y: neckline.y + 7 },
          ],
          true,
        )
        .fillEllipse(head.x, head.y, 45, 33)
      for (const side of [-1, 1]) {
        g.fillEllipse(head.x + side * 19, head.y - side * 11, 15, 17)
        g.fillEllipse(head.x + side * 24 + 4, head.y - side * 11 + 8, 12, 15)
      }
      if (aim && story.dose && !cross) star(g, end.x, end.y, lilac, pulse)
    }
    if (cross) {
      const at =
        cross < 1.45
          ? between(bus, p, clamp((cross - 0.5) / 0.95))
          : between(p, { x: p.x + 40, y: p.y - 93 }, clamp((cross - 1.45) / 0.42))
      this.showMoth(at, t, 1.08)
    } else if (!story.met) {
      if (near) star(g, 379, 193 + Math.sin(t * 4) * 4, lilac, pulse)
      if (flash > 0.1) {
        this.showMoth({ x: 305 + Math.sin(t * 3) * 69, y: 134 }, t, 0.88)
        this.moth.setAlpha(flash)
        return
      }
      const x = 225 + Math.round(clamp((p.x - 380) / 460) * 3) * 37
      const y = 143 - (x - 225) * 0.13
      glow(g, { x, y }, 35, lilac)
      g.fillStyle(0xffffff)
        .fillRect(x - 10, y - 4, 7, 11)
        .fillRect(x + 3, y - 4, 7, 11)
    } else {
      const beat = (t - this.metAt + 1.2) % 6
      const x = bus.x + Phaser.Math.Clamp((p.x - crossing.x) * 0.32, -42, 42)
      const edge = { x, y: bus.y - 7 }
      const leaf = { x: x + (beat - 2) * 55, y: bus.y + (beat - 2) * 38 }
      if (beat > 1.6 && beat < 4.6) {
        g.fillStyle(night, 0.93).fillEllipse(leaf.x, leaf.y, 49, 22)
        const lx = leaf.x + Math.sin(beat * 5) * 7,
          ly = leaf.y - 46
        g.fillStyle(0x9e4523)
          .fillRect(lx - 9, ly - 5, 18, 13)
          .fillRect(lx - 4, ly - 9, 14, 8)
          .fillStyle(0xffac39)
          .fillRect(lx - 9, ly - 9, 17, 13)
          .fillRect(lx + 5, ly - 12, 7, 7)
          .lineStyle(3, 0xffed85)
          .lineBetween(lx - 15, ly + 8, lx + 6, ly - 7)
      }
      const ride = clamp(Math.min((beat - 2) * 5, (3.24 - beat) * 4))
      const seats = clamp(Math.abs(beat - 5.15) * 1.55)
      const perch =
        seats < 0.6
          ? between({ x: 235, y: 151 }, { x: 380, y: 134 }, seats / 0.6)
          : between({ x: 380, y: 134 }, edge, (seats - 0.6) / 0.4)
      this.showMoth(between(perch, leaf, ride), t, 1, Math.max(0, 1 - Math.abs(beat - 3.3) * 5) * -48)
    }
  }

  draw(area: Area, p: Point, t: number, story: Passenger, sequence?: Sequence, elapsed = 0, scout?: Point) {
    this.magic.clear()
    this.ground.clear()
    this.moth.setVisible(false)
    this.lantern.setVisible(area === 'fork')
    if (story.rescued || (sequence === 'cross' && elapsed > 1.95)) this.lantern.setTint(0x736698)
    else this.lantern.clearTint()
    if (area === 'glade') this.glade(p, t, story)
    else {
      this.blooms.forEach((image) => image.setVisible(false))
      if (area === 'home') this.home(p, t, story)
      else this.fork(p, t, story, sequence === 'cross' ? elapsed : 0)
    }
    if (story.flower === 'picked' || this.brewing) this.essence(p, t)
    if (this.vision && t < this.until) {
      const a = clamp((this.until - t) / 2)
      for (let i = 0; i < 18; i++) {
        const phase = i * 2.4 + t * 0.4
        const r = 100 + (i % 4) * 44
        star(
          this.magic,
          this.vision.x + Math.cos(phase) * r,
          this.vision.y + Math.sin(phase) * r * 0.6,
          lilac,
          a * 0.7,
        )
      }
    }
    if (sequence === 'scout' && scout) {
      const home = { x: p.x + 55, y: p.y - 65 }
      const f = clamp(Math.min(elapsed / 0.68, (2.25 - elapsed) / 0.66))
      const at = between(home, scout, f)
      at.y -= Math.sin(f * Math.PI) * 35
      shade(this.ground, p, at, 0.55, 13)
      this.showMoth(at, t, 1.15)
    }
  }
}
