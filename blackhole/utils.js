// ─── utils.js ── helpers ───────────────────────────────────────

function smoothstep(edge0, edge1, x) {
  let t = constrain((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function filmGrain(density, alpha) {
  loadPixels();
  let d = pixelDensity();
  let total = 4 * (width * d) * (height * d);
  for (let i = 0; i < total; i += 4) {
    if (random() < density) {
      let v = random(255);
      pixels[i] = v;
      pixels[i + 1] = v;
      pixels[i + 2] = v;
      pixels[i + 3] = alpha;
    }
  }
  updatePixels();
}

function filmGrainFast(count, alpha) {
  noStroke();
  for (let i = 0; i < count; i++) {
    let v = random(100, 220);
    fill(v, alpha);
    let x = random(width);
    let y = random(height);
    rect(x, y, 1, 1);
  }
}

function softGlow(x, y, r, col, passes) {
  noStroke();
  for (let i = passes; i > 0; i--) {
    let ratio = i / passes;
    let a = ratio * alpha(col);
    fill(red(col), green(col), blue(col), a);
    let sz = r * (1 + (1 - ratio) * 2.5);
    ellipse(x, y, sz, sz);
  }
}

function drawSoftCircle(x, y, r, col, softness) {
  noStroke();
  let steps = softness || 6;
  for (let i = steps; i > 0; i--) {
    let ratio = i / steps;
    let a = ratio * ratio * alpha(col);
    fill(red(col), green(col), blue(col), a);
    let sz = r * (1 + (1 - ratio) * 1.8);
    ellipse(x, y, sz, sz);
  }
}

function perlinWind(x, y, t, strength) {
  let nx = noise(x * 0.003, y * 0.003, t * 0.15) - 0.5;
  let ny = noise(x * 0.003 + 100, y * 0.003 + 100, t * 0.15) - 0.5;
  return createVector(nx * strength, ny * strength);
}

function lerpColor2(c1, c2, amt) {
  return lerpColor(c1, c2, amt);
}

function easeOutQuad(t) {
  return t * (2 - t);
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - pow(-2 * t + 2, 3) / 2;
}
