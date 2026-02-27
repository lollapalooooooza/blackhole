// ─── stages.js ── narrative 3-act system ──────────────────────

const ACT = { SKY: 1, ORBIT: 2, COLLAPSE: 3 };

const ACT_CAPTIONS = {
  1: '你张嘴，宇宙开始靠近。',
  2: '它们绕着你转。',
  3: '你吞下的，不止是光。'
};

const COLLAPSE_TEXTS = ['MASS ↑', 'CRAVING ↑', 'SILENCE ↓', 'VOID ↑', 'LIGHT ↓', 'HUNGER ↑'];
const FINAL_LINE = '黑洞并不饱，它只会更像你。';

class StageManager {
  constructor() {
    this.reset();
  }

  reset() {
    this.act = ACT.SKY;
    this.actTime = 0;
    this.density = 0;
    this.swallowed = { star: 0, dust: 0, fragment: 0 };
    this.totalSwallowed = 0;

    // caption state
    this.caption = ACT_CAPTIONS[ACT.SKY];
    this.captionAlpha = 0;
    this.captionFadeIn = true;
    this.captionHold = 4.0;
    this.captionTimer = 0;

    // collapse event
    this.collapseTriggered = false;
    this.collapsePhase = 0; // 0=none, 1=freeze, 2=reverse, 3=fadeout, 4=finaltext
    this.collapseTimer = 0;
    this.mouthOpenAccum = 0; // how long mouth has been open in Act III

    // overlay text timer
    this._overlayTimer = 0;
  }

  recordSwallow(type) {
    this.swallowed[type]++;
    this.totalSwallowed++;

    // density grows faster with stars/fragments, slower with dust
    let inc = type === 'dust' ? 0.002 : (type === 'star' ? 0.012 : 0.025);
    this.density = min(this.density + inc, 1.0);
  }

  update(dt, mouthOpen, mouthCenter, fxManager) {
    this.actTime += dt;

    // caption animation
    this._updateCaption(dt);

    // collapse event handling
    if (this.collapsePhase > 0) {
      this._updateCollapse(dt);
      return; // freeze normal updates during collapse
    }

    // Act transitions
    if (this.act === ACT.SKY) {
      if (this.swallowed.star >= 18 || this.actTime >= 30) {
        this._enterAct(ACT.ORBIT);
      }
    } else if (this.act === ACT.ORBIT) {
      if (this.density >= 0.65 || this.actTime >= 45) {
        this._enterAct(ACT.COLLAPSE);
      }
    } else if (this.act === ACT.COLLAPSE) {
      // accumulate mouth-open time
      if (mouthOpen) {
        this.mouthOpenAccum += dt;
      } else {
        this.mouthOpenAccum = max(0, this.mouthOpenAccum - dt * 0.5);
      }

      // overlay text spawning
      this._overlayTimer += dt;
      if (this._overlayTimer > 2.5 && mouthCenter && fxManager) {
        let txt = random(COLLAPSE_TEXTS);
        fxManager.spawnOverlayText(
          txt,
          mouthCenter.x + random(-80, 80),
          mouthCenter.y + random(-60, 60),
          random(2.5, 4.0)
        );
        this._overlayTimer = 0;
      }

      // check collapse trigger
      if (this.density >= 0.92 && this.mouthOpenAccum >= 2.5) {
        this.collapseTriggered = true;
        this.collapsePhase = 1;
        this.collapseTimer = 0;
      }
    }
  }

  _enterAct(act) {
    this.act = act;
    this.actTime = 0;
    this.caption = ACT_CAPTIONS[act];
    this.captionAlpha = 0;
    this.captionFadeIn = true;
    this.captionTimer = 0;
    this.captionHold = act === ACT.COLLAPSE ? 5.0 : 4.0;
  }

  _updateCaption(dt) {
    if (this.captionFadeIn) {
      this.captionAlpha = min(this.captionAlpha + dt * 0.5, 1.0);
      if (this.captionAlpha >= 1.0) {
        this.captionFadeIn = false;
        this.captionTimer = 0;
      }
    } else if (this.captionAlpha > 0) {
      this.captionTimer += dt;
      if (this.captionTimer > this.captionHold) {
        this.captionAlpha = max(this.captionAlpha - dt * 0.4, 0);
      }
    }
  }

  _updateCollapse(dt) {
    this.collapseTimer += dt;

    switch (this.collapsePhase) {
      case 1: // freeze 0.8s
        if (this.collapseTimer >= 0.8) {
          this.collapsePhase = 2;
          this.collapseTimer = 0;
        }
        break;
      case 2: // reverse 1.5s
        if (this.collapseTimer >= 1.5) {
          this.collapsePhase = 3;
          this.collapseTimer = 0;
        }
        break;
      case 3: // fade to black 1.5s
        if (this.collapseTimer >= 1.5) {
          this.collapsePhase = 4;
          this.collapseTimer = 0;
        }
        break;
      case 4: // final text 5s
        if (this.collapseTimer >= 5.0) {
          this.collapsePhase = 0;
          this.collapseTriggered = false;
          this.reset(); // back to Act I
        }
        break;
    }
  }

  getSpawnRates() {
    switch (this.act) {
      case ACT.SKY:
        return { star: 1.2, dust: 0.3, fragment: 999 }; // no fragments in Act I
      case ACT.ORBIT:
        return { star: 0.6, dust: 0.15, fragment: 6.0 };
      case ACT.COLLAPSE:
        return { star: 0.35, dust: 0.08, fragment: 2.5 };
    }
  }

  renderCaption() {
    if (this.captionAlpha <= 0 && this.collapsePhase !== 4) return;

    textAlign(CENTER, CENTER);
    noStroke();

    if (this.collapsePhase === 4) {
      // final line
      let a = this.collapseTimer < 1.0 ? this.collapseTimer : (this.collapseTimer > 4.0 ? max(0, 1 - (this.collapseTimer - 4.0)) : 1.0);
      fill(220, 215, 210, a * 200);
      textSize(18);
      textFont('serif');
      text(FINAL_LINE, width / 2, height / 2);
    } else {
      // act caption
      fill(200, 195, 185, this.captionAlpha * 160);
      textSize(16);
      textFont('serif');
      text(this.caption, width / 2, height * 0.88);
    }
  }

  renderCollapseEffects() {
    if (this.collapsePhase === 1) {
      // horizon line
      let a = min(this.collapseTimer / 0.3, 1.0) * 200;
      stroke(255, 250, 240, a);
      strokeWeight(0.8);
      line(0, height / 2, width, height / 2);
      noStroke();
    }

    if (this.collapsePhase === 3) {
      // fade to black
      let a = (this.collapseTimer / 1.5) * 255;
      fill(0, a);
      noStroke();
      rect(0, 0, width, height);
    }

    if (this.collapsePhase === 4) {
      fill(0);
      noStroke();
      rect(0, 0, width, height);
    }
  }

  isReversing() {
    return this.collapsePhase === 2;
  }

  isFrozen() {
    return this.collapsePhase === 1 || this.collapsePhase >= 3;
  }
}
