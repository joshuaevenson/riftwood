export class AudioFX {
  private context?: AudioContext
  muted = false

  unlock() {
    if (this.muted || !window.AudioContext) return
    this.context ??= new AudioContext()
    if (this.context.state === 'suspended') void this.context.resume()
  }

  private tone(from: number, to: number, length: number, wave: OscillatorType, delay = 0) {
    const ctx = this.context
    if (!ctx || this.muted) return
    const start = ctx.currentTime + delay
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = wave
    osc.frequency.setValueAtTime(from, start)
    osc.frequency.exponentialRampToValueAtTime(to, start + length)
    gain.gain.setValueAtTime(0, start)
    gain.gain.linearRampToValueAtTime(.055, start + .008)
    gain.gain.exponentialRampToValueAtTime(.0001, start + length)
    osc.connect(gain).connect(ctx.destination)
    osc.start(start)
    osc.stop(start + length)
  }

  tug() { this.tone(540, 1450, .18, 'sine') }
  summon() {
    this.tone(180, 560, .65, 'triangle')
    this.tone(1040, 410, .8, 'sine', .16)
  }
  bolt() {
    this.tone(360, 35, .27, 'sawtooth')
    this.tone(1300, 96, .14, 'square', .035)
  }
  bite() { this.tone(140, 32, .3, 'square') }
  chime() {
    this.tone(740, 740, .28, 'sine')
    this.tone(988, 988, .42, 'sine', .09)
  }
  heal() {
    for (const [i, note] of [392, 494, 587, 784].entries()) this.tone(note, note, .32, 'triangle', i * .075)
  }
}
