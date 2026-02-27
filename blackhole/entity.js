// ─── entity.js ── world entities ───────────────────────────────

const ENTITY_TYPES = { STAR: 'star', DUST: 'dust', FRAGMENT: 'fragment' };

const ENTITY_CAPS = { star: 80, dust: 500, fragment: 40 };

const FRAGMENT_GLYPHS = [
  '、', '。', '…', '，', '：', '；',
  '「', '」', '『', '』', '·', '—',
  '□', '■', '△', '○', '◇'
];

class Entity {
  constructor(type, x, y) {
    this.type = type;
    this.pos = createVector(x, y);
    this.vel = createVector(0, 0);
    this.acc = createVector(0, 0);
    this.alive = true;
    this.age = 0;
    this.fadeIn = 0;

    switch (type) {
      case ENTITY_TYPES.STAR:
        this.mass = random(0.8, 2.0);
        this.baseGlow = random(140, 255);
        this.size = random(1.2, 2.8);
        this.color = this._starColor();
        this.trail = [];
        this.trailMax = floor(random(8, 18));
        this.vel = p5.Vector.random2D().mult(random(0.15, 0.5));
        break;
      case ENTITY_TYPES.DUST:
        this.mass = random(0.1, 0.5);
        this.baseGlow = random(30, 80);
        this.size = random(0.5, 1.5);
        this.color = color(200, 200, 220, this.baseGlow);
        this.trail = [];
        this.trailMax = floor(random(3, 8));
        this.vel = p5.Vector.random2D().mult(random(0.05, 0.25));
        break;
      case ENTITY_TYPES.FRAGMENT:
        this.mass = random(1.5, 3.5);
        this.baseGlow = random(100, 180);
        this.size = random(8, 14);
        this.glyph = random(FRAGMENT_GLYPHS);
        this.color = color(220, 210, 200, this.baseGlow);
        this.trail = [];
        this.trailMax = floor(random(5, 12));
        this.rotation = random(TWO_PI);
        this.rotSpeed = random(-0.02, 0.02);
        this.vel = p5.Vector.random2D().mult(random(0.1, 0.35));
        break;
    }
  }

  _starColor() {
    let r = random();
    if (r < 0.3) return color(255, 240, 220, this.baseGlow); // warm white
    if (r < 0.55) return color(200, 210, 255, this.baseGlow); // cool blue
    if (r < 0.7) return color(255, 220, 180, this.baseGlow);  // gold
    if (r < 0.85) return color(180, 200, 255, this.baseGlow); // pale blue
    return color(255, 200, 200, this.baseGlow); // faint red
  }

  applyForce(f) {
    let a = p5.Vector.div(f, this.mass);
    this.acc.add(a);
  }

  update(dt) {
    this.age += dt;
    this.fadeIn = min(this.fadeIn + dt * 1.5, 1);

    this.vel.add(this.acc);
    // damping
    this.vel.mult(0.998);
    this.pos.add(p5.Vector.mult(this.vel, dt * 60));
    this.acc.set(0, 0);

    // trail
    if (this.trail.length === 0 || p5.Vector.dist(this.pos, this.trail[this.trail.length - 1]) > 1.5) {
      this.trail.push(this.pos.copy());
      if (this.trail.length > this.trailMax) this.trail.shift();
    }

    if (this.type === ENTITY_TYPES.FRAGMENT) {
      this.rotation += this.rotSpeed;
    }

    // offscreen cull (generous margin)
    let margin = 120;
    if (this.pos.x < -margin || this.pos.x > width + margin ||
        this.pos.y < -margin || this.pos.y > height + margin) {
      if (this.age > 2) this.alive = false;
    }
  }

  render() {
    if (!this.alive) return;
    let fa = this.fadeIn;

    // draw trail
    if (this.trail.length > 1) {
      noFill();
      for (let i = 1; i < this.trail.length; i++) {
        let t = i / this.trail.length;
        let a = t * fa * (this.type === ENTITY_TYPES.DUST ? 15 : 30);
        stroke(red(this.color), green(this.color), blue(this.color), a);
        strokeWeight(this.size * t * 0.6);
        line(this.trail[i - 1].x, this.trail[i - 1].y, this.trail[i].x, this.trail[i].y);
      }
      noStroke();
    }

    switch (this.type) {
      case ENTITY_TYPES.STAR:
        this._renderStar(fa);
        break;
      case ENTITY_TYPES.DUST:
        this._renderDust(fa);
        break;
      case ENTITY_TYPES.FRAGMENT:
        this._renderFragment(fa);
        break;
    }
  }

  _renderStar(fa) {
    let glowAlpha = this.baseGlow * fa;
    let flickr = 0.85 + 0.15 * sin(this.age * 3 + this.pos.x * 0.1);
    let c = color(red(this.color), green(this.color), blue(this.color), glowAlpha * flickr);
    drawSoftCircle(this.pos.x, this.pos.y, this.size * 2.2, c, 5);
    // bright core
    fill(255, 255, 255, glowAlpha * flickr * 0.9);
    noStroke();
    ellipse(this.pos.x, this.pos.y, this.size * 0.8, this.size * 0.8);
  }

  _renderDust(fa) {
    let a = this.baseGlow * fa * 0.7;
    fill(red(this.color), green(this.color), blue(this.color), a);
    noStroke();
    ellipse(this.pos.x, this.pos.y, this.size, this.size);
  }

  _renderFragment(fa) {
    push();
    translate(this.pos.x, this.pos.y);
    rotate(this.rotation);
    let a = this.baseGlow * fa;
    // glow behind
    drawSoftCircle(0, 0, this.size * 1.2, color(200, 190, 180, a * 0.3), 4);
    // glyph
    fill(220, 215, 210, a);
    noStroke();
    textAlign(CENTER, CENTER);
    textSize(this.size);
    textFont('serif');
    text(this.glyph, 0, 0);
    pop();
  }
}

// ─── Spawner ───────────────────────────────────────────────────

class EntitySpawner {
  constructor() {
    this.entities = [];
    this.counts = { star: 0, dust: 0, fragment: 0 };
    this.timers = { star: 0, dust: 0, fragment: 0 };
  }

  setRates(starRate, dustRate, fragRate) {
    this._starRate = starRate;
    this._dustRate = dustRate;
    this._fragRate = fragRate;
  }

  update(dt) {
    this.timers.star += dt;
    this.timers.dust += dt;
    this.timers.fragment += dt;

    if (this.timers.star >= this._starRate && this.counts.star < ENTITY_CAPS.star) {
      this._spawn(ENTITY_TYPES.STAR);
      this.timers.star = 0;
    }

    if (this.timers.dust >= this._dustRate && this.counts.dust < ENTITY_CAPS.dust) {
      let batch = floor(random(2, 5));
      for (let i = 0; i < batch; i++) {
        if (this.counts.dust < ENTITY_CAPS.dust) this._spawn(ENTITY_TYPES.DUST);
      }
      this.timers.dust = 0;
    }

    if (this.timers.fragment >= this._fragRate && this.counts.fragment < ENTITY_CAPS.fragment) {
      this._spawn(ENTITY_TYPES.FRAGMENT);
      this.timers.fragment = 0;
    }

    // update & cull
    for (let i = this.entities.length - 1; i >= 0; i--) {
      let e = this.entities[i];
      e.update(dt);
      if (!e.alive) {
        this.counts[e.type]--;
        this.entities.splice(i, 1);
      }
    }
  }

  _spawn(type) {
    let edge = floor(random(4));
    let x, y;
    let margin = 30;
    switch (edge) {
      case 0: x = random(width); y = -margin; break;           // top
      case 1: x = width + margin; y = random(height); break;  // right
      case 2: x = random(width); y = height + margin; break;  // bottom
      case 3: x = -margin; y = random(height); break;         // left
    }
    let e = new Entity(type, x, y);
    // give initial velocity toward center-ish
    let toCenter = createVector(width / 2 + random(-200, 200), height / 2 + random(-200, 200));
    toCenter.sub(e.pos).normalize().mult(random(0.1, 0.4));
    e.vel.add(toCenter);
    this.entities.push(e);
    this.counts[type]++;
  }

  render() {
    for (let e of this.entities) {
      e.render();
    }
  }
}
