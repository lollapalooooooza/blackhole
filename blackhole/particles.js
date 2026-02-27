// ─── particles.js ── absorption & visual FX ───────────────────

class DissolveParticle {
  constructor(x, y, col) {
    this.pos = createVector(x, y);
    let angle = random(TWO_PI);
    let speed = random(0.5, 2.5);
    this.vel = createVector(cos(angle) * speed, sin(angle) * speed);
    this.life = 1.0;
    this.decay = random(0.015, 0.04);
    this.size = random(0.8, 2.5);
    this.col = col || color(255, 240, 220);
  }

  update(dt) {
    this.pos.add(p5.Vector.mult(this.vel, dt * 60));
    this.vel.mult(0.96);
    this.life -= this.decay * dt * 60;
  }

  render() {
    if (this.life <= 0) return;
    let a = this.life * 120;
    fill(red(this.col), green(this.col), blue(this.col), a);
    noStroke();
    ellipse(this.pos.x, this.pos.y, this.size * this.life, this.size * this.life);
  }

  isDead() {
    return this.life <= 0;
  }
}

class LensingPulse {
  constructor(x, y) {
    this.pos = createVector(x, y);
    this.radius = 5;
    this.maxRadius = random(40, 80);
    this.life = 1.0;
    this.speed = random(1.5, 3.0);
  }

  update(dt) {
    this.radius += this.speed * dt * 60;
    this.life = 1.0 - (this.radius / this.maxRadius);
  }

  render() {
    if (this.life <= 0) return;
    noFill();
    let a = this.life * 40;
    stroke(255, 250, 240, a);
    strokeWeight(1.0 * this.life);
    ellipse(this.pos.x, this.pos.y, this.radius * 2, this.radius * 2);
    // inner ring
    stroke(255, 255, 255, a * 0.5);
    strokeWeight(0.5 * this.life);
    ellipse(this.pos.x, this.pos.y, this.radius * 1.4, this.radius * 1.4);
    noStroke();
  }

  isDead() {
    return this.life <= 0;
  }
}

class OverlayText {
  constructor(text, x, y, duration) {
    this.text = text;
    this.pos = createVector(x, y);
    this.life = 1.0;
    this.decay = 1.0 / (duration || 3.0);
    this.offset = createVector(random(-30, 30), random(-20, 20));
    this.drift = createVector(random(-0.3, 0.3), random(-0.5, -0.1));
  }

  update(dt) {
    this.life -= this.decay * dt;
    this.pos.add(p5.Vector.mult(this.drift, dt * 60));
  }

  render() {
    if (this.life <= 0) return;
    let a = this.life * 100;
    fill(200, 195, 190, a);
    noStroke();
    textAlign(CENTER, CENTER);
    textSize(11);
    textFont('monospace');
    text(this.text, this.pos.x + this.offset.x, this.pos.y + this.offset.y);
  }

  isDead() {
    return this.life <= 0;
  }
}

// ─── FX Manager ─────────────────────────────────────────────

class FXManager {
  constructor() {
    this.dissolves = [];
    this.pulses = [];
    this.overlays = [];
  }

  spawnDissolve(x, y, count, col) {
    for (let i = 0; i < count; i++) {
      this.dissolves.push(new DissolveParticle(x, y, col));
    }
  }

  spawnPulse(x, y) {
    this.pulses.push(new LensingPulse(x, y));
  }

  spawnOverlayText(text, x, y, dur) {
    this.overlays.push(new OverlayText(text, x, y, dur));
  }

  update(dt) {
    for (let i = this.dissolves.length - 1; i >= 0; i--) {
      this.dissolves[i].update(dt);
      if (this.dissolves[i].isDead()) this.dissolves.splice(i, 1);
    }
    for (let i = this.pulses.length - 1; i >= 0; i--) {
      this.pulses[i].update(dt);
      if (this.pulses[i].isDead()) this.pulses.splice(i, 1);
    }
    for (let i = this.overlays.length - 1; i >= 0; i--) {
      this.overlays[i].update(dt);
      if (this.overlays[i].isDead()) this.overlays.splice(i, 1);
    }
  }

  render() {
    for (let p of this.dissolves) p.render();
    for (let p of this.pulses) p.render();
    for (let o of this.overlays) o.render();
  }

  clear() {
    this.dissolves = [];
    this.pulses = [];
    this.overlays = [];
  }
}
