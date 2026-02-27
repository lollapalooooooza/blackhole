// ─── sketch.js ── main loop ────────────────────────────────────

const OPEN_THRESH = 0.22;
const G_CONSTANT = 0.45;
const TRAIL_ALPHA = 22;

let faceTracker;
let audioAnalyzer;
let spawner;
let fxManager;
let stageManager;

let debugMode = false;
let grainEnabled = true;
let lastFrameTime = 0;
let initDone = false;

// black hole rendering
let bhRadius = 0;
let bhTargetRadius = 0;
let bhStrength = 0;
let bhOrbitAngle = 0;

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  colorMode(RGB, 255, 255, 255, 255);
  textFont('serif');
  noStroke();

  faceTracker = new FaceTracker();
  audioAnalyzer = new AudioAnalyzer();
  spawner = new EntitySpawner();
  fxManager = new FXManager();
  stageManager = new StageManager();

  // set initial spawn rates
  let rates = stageManager.getSpawnRates();
  spawner.setRates(rates.star, rates.dust, rates.fragment);

  lastFrameTime = millis() / 1000;

  // async init
  initSystems();
}

async function initSystems() {
  // start face tracking
  let faceOk = await faceTracker.init();
  console.log('FaceMesh:', faceOk ? 'ready' : 'failed');

  // try mic (optional, non-blocking)
  audioAnalyzer.init().then(ok => {
    console.log('Mic:', ok ? 'ready' : 'skipped');
  });

  initDone = true;
}

function draw() {
  let now = millis() / 1000;
  let dt = min(now - lastFrameTime, 0.05); // cap dt
  lastFrameTime = now;

  // trail fade
  fill(0, 0, 0, TRAIL_ALPHA);
  noStroke();
  rect(0, 0, width, height);

  if (!initDone) {
    // loading
    fill(120, 115, 110, 150);
    textAlign(CENTER, CENTER);
    textSize(14);
    textFont('serif');
    text('正在连接…', width / 2, height / 2);
    return;
  }

  // ── UPDATE ──
  audioAnalyzer.update();

  let mouthCenter = faceTracker.getMouthCenter();
  let mouthOpenRatio = faceTracker.getMouthOpenRatio();
  let mouthOpen = faceTracker.isMouthOpen(OPEN_THRESH);
  let blowIntensity = audioAnalyzer.getBlowIntensity();

  // compute black hole params
  if (mouthOpen && mouthCenter) {
    bhTargetRadius = map(mouthOpenRatio, OPEN_THRESH, 0.50, 25, 90);
    bhTargetRadius = constrain(bhTargetRadius, 25, 90);
    bhStrength = smoothstep(OPEN_THRESH, 0.50, mouthOpenRatio);
  } else {
    bhTargetRadius = 0;
    bhStrength = lerp(bhStrength, 0, 0.08);
  }
  bhRadius = lerp(bhRadius, bhTargetRadius, 0.12);

  // check if frozen/reversing
  let frozen = stageManager.isFrozen();
  let reversing = stageManager.isReversing();

  // spawn rate update
  let rates = stageManager.getSpawnRates();
  spawner.setRates(rates.star, rates.dust, rates.fragment);

  if (!frozen) {
    // spawner
    spawner.update(dt);

    // physics
    applyPhysics(dt, mouthCenter, mouthOpen, blowIntensity, reversing);

    // check absorptions
    if (mouthOpen && mouthCenter && bhRadius > 5) {
      checkAbsorptions(mouthCenter);
    }

    // FX
    fxManager.update(dt);
  }

  if (reversing) {
    // reverse all velocities
    for (let e of spawner.entities) {
      e.vel.mult(-1.003);
      e.update(dt);
    }
    fxManager.update(dt);
  }

  // stage update
  stageManager.update(dt, mouthOpen, mouthCenter, fxManager);

  // black hole orbit ring angle
  bhOrbitAngle += dt * (0.5 + bhStrength * 1.5);

  // ── RENDER ──
  spawner.render();
  fxManager.render();

  // black hole visual
  if (mouthCenter && bhRadius > 2) {
    renderBlackHole(mouthCenter.x, mouthCenter.y, bhRadius, bhStrength);
  }

  // stage FX
  stageManager.renderCollapseEffects();
  stageManager.renderCaption();

  // film grain
  if (grainEnabled) {
    filmGrainFast(floor(width * height * 0.003), 12);
  }

  // no-face hint
  if (!faceTracker.faceDetected && faceTracker.ready && millis() > 5000) {
    fill(100, 95, 90, 80 + 30 * sin(now * 2));
    textAlign(CENTER, CENTER);
    textSize(13);
    textFont('serif');
    text('面对镜头，张嘴开始', width / 2, height * 0.92);
  }

  // debug
  if (debugMode) renderDebug(mouthCenter, mouthOpenRatio, blowIntensity);
}

function applyPhysics(dt, mouthCenter, mouthOpen, blowIntensity, reversing) {
  let t = millis() / 1000;

  for (let e of spawner.entities) {
    // Perlin wind
    let wind = perlinWind(e.pos.x, e.pos.y, t, 0.015);
    e.applyForce(wind);

    // gravity toward mouth
    if (mouthOpen && mouthCenter && bhStrength > 0.01) {
      let r = p5.Vector.sub(mouthCenter, e.pos);
      let d = max(r.mag(), 5);
      let forceMag = G_CONSTANT * e.mass * bhStrength / (d * d);

      // gravitational pull
      let forceDir = r.copy().normalize();
      let gForce = forceDir.mult(forceMag * 60);
      e.applyForce(gForce);

      // accretion swirl: perpendicular component near mouth
      if (d < bhRadius * 1.4) {
        let swirlFactor = (1 - d / (bhRadius * 1.4)) * bhStrength * 0.35;
        let perp = createVector(-forceDir.y, forceDir.x);
        let swirlForce = perp.mult(forceMag * 60 * swirlFactor);
        e.applyForce(swirlForce);
      }

      // blow: tangential push (if mic active)
      if (blowIntensity > 0.05 && d < bhRadius * 2.0) {
        let perp = createVector(-forceDir.y, forceDir.x);
        let blowForce = perp.mult(blowIntensity * 0.8);
        e.applyForce(blowForce);
      }
    }
  }
}

function checkAbsorptions(mouthCenter) {
  let absorbDist = bhRadius * 0.35;

  for (let i = spawner.entities.length - 1; i >= 0; i--) {
    let e = spawner.entities[i];
    let d = p5.Vector.dist(e.pos, mouthCenter);

    if (d < absorbDist) {
      // absorb
      stageManager.recordSwallow(e.type);

      // FX
      fxManager.spawnPulse(e.pos.x, e.pos.y);
      let dissolveCount = e.type === 'dust' ? 3 : (e.type === 'star' ? 6 : 10);
      fxManager.spawnDissolve(e.pos.x, e.pos.y, dissolveCount, e.color);

      // remove
      spawner.counts[e.type]--;
      spawner.entities.splice(i, 1);
    }
  }
}

function renderBlackHole(x, y, r, strength) {
  // dark void center
  let steps = 10;
  for (let i = steps; i >= 0; i--) {
    let ratio = i / steps;
    let sz = r * (1 + ratio * 0.6);
    let a = (1 - ratio) * 255;
    fill(0, 0, 0, a);
    noStroke();
    ellipse(x, y, sz * 2, sz * 2);
  }

  // rim glow
  if (strength > 0.05) {
    noFill();
    for (let i = 3; i > 0; i--) {
      let ratio = i / 3;
      let a = strength * ratio * 35;
      let rimR = r + 3 + (1 - ratio) * 12;
      stroke(180, 160, 140, a);
      strokeWeight(1.0 * ratio);
      ellipse(x, y, rimR * 2, rimR * 2);
    }
    noStroke();
  }

  // orbiting dust ring
  if (strength > 0.1) {
    let ringParticles = floor(8 + strength * 16);
    for (let i = 0; i < ringParticles; i++) {
      let angle = bhOrbitAngle + (TWO_PI / ringParticles) * i;
      let orbitR = r * 0.8 + sin(angle * 3 + bhOrbitAngle * 2) * r * 0.2;
      let px = x + cos(angle) * orbitR;
      let py = y + sin(angle) * orbitR * 0.5; // squashed ellipse
      let a = strength * 50 * (0.5 + 0.5 * sin(angle * 2 + bhOrbitAngle));
      fill(200, 190, 170, a);
      noStroke();
      ellipse(px, py, 1.5, 1.5);
    }
  }
}

function renderDebug(mouthCenter, mouthOpenRatio, blowIntensity) {
  push();
  fill(0, 180);
  noStroke();
  rect(8, 8, 220, 210, 4);

  fill(0, 255, 0);
  textAlign(LEFT, TOP);
  textSize(11);
  textFont('monospace');

  let y = 16;
  let gap = 17;
  text(`FPS: ${floor(frameRate())}`, 16, y); y += gap;
  text(`mouthOpen: ${mouthOpenRatio.toFixed(3)}`, 16, y); y += gap;
  text(`mouthCenter: ${mouthCenter ? `${floor(mouthCenter.x)}, ${floor(mouthCenter.y)}` : 'none'}`, 16, y); y += gap;
  text(`bhRadius: ${bhRadius.toFixed(1)}  str: ${bhStrength.toFixed(2)}`, 16, y); y += gap;
  text(`act: ${stageManager.act}  time: ${stageManager.actTime.toFixed(1)}s`, 16, y); y += gap;
  text(`density: ${stageManager.density.toFixed(3)}`, 16, y); y += gap;

  // density bar
  fill(40);
  rect(16, y, 190, 8, 2);
  fill(0, 200, 100);
  rect(16, y, 190 * stageManager.density, 8, 2);
  y += gap;

  fill(0, 255, 0);
  text(`★${stageManager.swallowed.star} ·${stageManager.swallowed.dust} ▣${stageManager.swallowed.fragment}`, 16, y); y += gap;
  text(`entities: ${spawner.entities.length}`, 16, y); y += gap;
  text(`blow: ${blowIntensity.toFixed(2)}`, 16, y); y += gap;
  text(`face: ${faceTracker.faceDetected ? 'YES' : 'NO'}`, 16, y);
  pop();
}

function keyPressed() {
  if (key === 'd' || key === 'D') {
    debugMode = !debugMode;
  }
  if (key === 'r' || key === 'R') {
    resetAll();
  }
  if (key === 'g' || key === 'G') {
    grainEnabled = !grainEnabled;
  }
}

function resetAll() {
  spawner = new EntitySpawner();
  fxManager.clear();
  stageManager.reset();
  bhRadius = 0;
  bhStrength = 0;
  let rates = stageManager.getSpawnRates();
  spawner.setRates(rates.star, rates.dust, rates.fragment);
  background(0);
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  background(0);
}
