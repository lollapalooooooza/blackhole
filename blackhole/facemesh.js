// ─── facemesh.js ── MediaPipe FaceMesh integration ─────────────

// Landmark indices (MediaPipe FaceMesh 468 landmarks)
const LM = {
  upperLip: 13,
  lowerLip: 14,
  leftMouth: 61,
  rightMouth: 291,
  noseTip: 1,
  chin: 152,
  leftEye: 33,
  rightEye: 263
};

class FaceTracker {
  constructor() {
    this.ready = false;
    this.mouthCenter = null;
    this.mouthOpenRatio = 0;
    this.smoothMouthCenter = null;
    this.smoothMouthOpen = 0;
    this.faceDetected = false;
    this.video = null;
    this.faceMesh = null;
    this.results = null;
    this._initPromise = null;
  }

  async init() {
    if (this._initPromise) return this._initPromise;

    this._initPromise = new Promise(async (resolve) => {
      try {
        // Create video element
        this.video = document.createElement('video');
        this.video.setAttribute('playsinline', '');
        this.video.style.display = 'none';
        document.body.appendChild(this.video);

        // Get camera
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 640, height: 480, facingMode: 'user' }
        });
        this.video.srcObject = stream;
        await this.video.play();

        // Init FaceMesh
        this.faceMesh = new FaceMesh({
          locateFile: (file) => {
            return `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`;
          }
        });

        this.faceMesh.setOptions({
          maxNumFaces: 1,
          refineLandmarks: true,
          minDetectionConfidence: 0.5,
          minTrackingConfidence: 0.5
        });

        this.faceMesh.onResults((results) => {
          this.results = results;
          this._processResults(results);
        });

        // Use Camera utility
        this.camera = new Camera(this.video, {
          onFrame: async () => {
            if (this.faceMesh) {
              await this.faceMesh.send({ image: this.video });
            }
          },
          width: 640,
          height: 480
        });
        await this.camera.start();

        this.ready = true;
        resolve(true);
      } catch (err) {
        console.warn('FaceMesh init failed:', err);
        this.ready = false;
        resolve(false);
      }
    });

    return this._initPromise;
  }

  _processResults(results) {
    if (!results.multiFaceLandmarks || results.multiFaceLandmarks.length === 0) {
      this.faceDetected = false;
      return;
    }

    this.faceDetected = true;
    const lm = results.multiFaceLandmarks[0];

    // Get landmark positions (normalized 0-1, mirrored)
    let upperLip = lm[LM.upperLip];
    let lowerLip = lm[LM.lowerLip];
    let leftMouth = lm[LM.leftMouth];
    let rightMouth = lm[LM.rightMouth];

    // mouth center in screen coords (mirror x)
    let cx = (1 - (leftMouth.x + rightMouth.x) / 2) * width;
    let cy = ((upperLip.y + lowerLip.y) / 2) * height;

    // mouth open ratio
    let lipDist = Math.sqrt(
      Math.pow(upperLip.x - lowerLip.x, 2) +
      Math.pow(upperLip.y - lowerLip.y, 2)
    );
    let mouthWidth = Math.sqrt(
      Math.pow(leftMouth.x - rightMouth.x, 2) +
      Math.pow(leftMouth.y - rightMouth.y, 2)
    );

    let ratio = mouthWidth > 0 ? lipDist / mouthWidth : 0;

    // Raw values
    this.mouthCenter = createVector(cx, cy);
    this.mouthOpenRatio = ratio;

    // Smoothing
    let smoothFactor = 0.3;
    if (this.smoothMouthCenter) {
      this.smoothMouthCenter = p5.Vector.lerp(this.smoothMouthCenter, this.mouthCenter, smoothFactor);
    } else {
      this.smoothMouthCenter = this.mouthCenter.copy();
    }
    this.smoothMouthOpen = lerp(this.smoothMouthOpen, this.mouthOpenRatio, smoothFactor);
  }

  getMouthCenter() {
    return this.smoothMouthCenter;
  }

  getMouthOpenRatio() {
    return this.smoothMouthOpen;
  }

  isMouthOpen(threshold) {
    return this.faceDetected && this.smoothMouthOpen > (threshold || 0.22);
  }
}
