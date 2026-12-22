// The orbit is the clock: sunlight to prepare, shadow to defend.
export class Orbit {
  constructor({ sun = 60, dark = 36, total = 3, first = 1, onPhase = () => {} } = {}) { Object.assign(this, { sun, dark, total, n: first, t: 0, phase: 'sun', onPhase, running: false, warned: false, speed: 1 }); this.dawn = 5; }
  start() { this.running = true; this.t = 0; this.onPhase('sun', this.n); }
  go(phase) { this.phase = phase; this.t = 0; this.warned = false; this.onPhase(phase, this.n); }
  get left() { return Math.max(0, this[this.phase] - this.t); }
  get k() { return Math.min(1, this.t / this[this.phase]); }
  // 1 = full sunlight, 0 = none
  get light() { if (this.phase === 'sun') return Math.min(1, this.left / 9); if (this.phase === 'dawn') return Math.min(1, this.t / this.dawn); return 0; }
  // 0..1 across the whole orbit, for the line at the top of the screen
  get pos() { const T = this.sun + this.dark; if (this.phase === 'sun') return this.t / T; if (this.phase === 'dark') return (this.sun + this.t) / T; return 1; }
  update(dt) {
    if (!this.running) return; this.t += dt * this.speed;
    if (this.phase === 'sun' && !this.warned && this.left < 10) { this.warned = true; this.onPhase('dusk', this.n); }
    if (this.t < this[this.phase]) return;
    if (this.phase === 'sun') this.go('dark'); else if (this.phase === 'dark') this.go('dawn');
    else if (this.n >= this.total) { this.running = false; this.onPhase('end', this.n); } else { this.n++; this.go('sun'); }
  }
}
