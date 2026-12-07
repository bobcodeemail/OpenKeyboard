/**
 * Real-Time OmniPoint Magnetic Switch Visualizer & Travel Waveform
 *
 * Simulates Hall-effect travel (0.0mm - 4.0mm), fixed actuation point,
 * Rapid Trigger dynamic reset/re-trigger thresholds, and Continuous RT.
 */

export class SwitchVisualizer {
  constructor(switchCanvas, waveCanvas, statePillEl, metricsEl, travelSliderEl, travelValEl) {
    this.switchCanvas = switchCanvas;
    this.sCtx = switchCanvas.getContext('2d');
    this.waveCanvas = waveCanvas;
    this.wCtx = waveCanvas.getContext('2d');
    this.statePillEl = statePillEl;
    this.metricsEl = metricsEl;
    this.travelSliderEl = travelSliderEl;
    this.travelValEl = travelValEl;

    this.config = {
      actuation: 0.4,
      rapidTrigger: true,
      rtSensitivity: 0.2,
      rtReleaseSensitivity: 0.2,
      separateRt: false,
      continuousRt: false,
    };

    // Simulation state
    this.travel = 0; // 0.0 .. 4.0 mm
    this.targetTravel = 0;
    this.isActuated = false;
    this.rtActiveZone = false;
    this.rtPeakDepth = 0;
    this.rtTroughDepth = 0;
    this.autoAnimating = false;
    this.tapAnimTimer = null;

    this.history = new Array(160).fill(null).map(() => ({
      travel: 0,
      actuated: false,
      rtLine: null,
    }));

    this.bindSlider();
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  setConfig(cfg) {
    this.config = { ...this.config, ...cfg };
    const rtText = this.config.rapidTrigger
      ? `RT: ${this.config.rtSensitivity.toFixed(2)}mm${this.config.continuousRt ? ' (Cont)' : ''}`
      : 'RT: Off';
    this.metricsEl.textContent = `Act: ${this.config.actuation.toFixed(1)}mm · ${rtText}`;
  }

  bindSlider() {
    this.travelSliderEl.addEventListener('input', () => {
      this.autoAnimating = false;
      this.targetTravel = parseFloat(this.travelSliderEl.value);
    });
  }

  triggerKeyPress(pressed) {
    this.autoAnimating = false;
    this.targetTravel = pressed ? 3.85 : 0;
    this.travelSliderEl.value = String(this.targetTravel);
  }

  simulateTap() {
    if (this.tapAnimTimer) clearTimeout(this.tapAnimTimer);
    this.autoAnimating = true;
    // Play a quick double-flutter sequence that showcases Rapid Trigger!
    const steps = [
      { t: 0, d: 3.4 },
      { t: 180, d: 2.2 },
      { t: 310, d: 3.5 },
      { t: 440, d: 1.9 },
      { t: 570, d: 3.2 },
      { t: 740, d: 0.0 },
    ];
    steps.forEach((step) => {
      this.tapAnimTimer = setTimeout(() => {
        if (!this.autoAnimating) return;
        this.targetTravel = step.d;
        this.travelSliderEl.value = String(step.d);
      }, step.t);
    });
  }

  updateSwitchPhysics() {
    // Smoothly approach target travel
    this.travel += (this.targetTravel - this.travel) * 0.28;
    if (Math.abs(this.travel - this.targetTravel) < 0.005) {
      this.travel = this.targetTravel;
    }

    const act = this.config.actuation;
    const rtOn = this.config.rapidTrigger;
    const pressSens = this.config.rtSensitivity || 0.2;
    const releaseSens = this.config.separateRt
      ? this.config.rtReleaseSensitivity || pressSens
      : pressSens;

    let rtLine = null;

    if (!rtOn) {
      // Standard hysteresis around fixed actuation point
      if (!this.isActuated && this.travel >= act) {
        this.isActuated = true;
      } else if (this.isActuated && this.travel <= Math.max(0.05, act - 0.1)) {
        this.isActuated = false;
      }
      this.rtActiveZone = false;
    } else {
      // Rapid Trigger logic
      if (!this.rtActiveZone) {
        if (this.travel >= act) {
          this.isActuated = true;
          this.rtActiveZone = true;
          this.rtPeakDepth = this.travel;
          this.rtTroughDepth = this.travel;
        } else {
          this.isActuated = false;
        }
      } else {
        // Inside Rapid Trigger active zone
        if (this.isActuated) {
          if (this.travel > this.rtPeakDepth) this.rtPeakDepth = this.travel;
          rtLine = Math.max(0.05, this.rtPeakDepth - releaseSens);
          if (this.travel <= rtLine) {
            this.isActuated = false;
            this.rtTroughDepth = this.travel;
          }
        } else {
          if (this.travel < this.rtTroughDepth) this.rtTroughDepth = this.travel;
          rtLine = Math.min(4.0, this.rtTroughDepth + pressSens);
          if (this.travel >= rtLine) {
            this.isActuated = true;
            this.rtPeakDepth = this.travel;
          }
        }

        // Exit Rapid Trigger zone when returned above actuation (or 0.05mm if Continuous RT)
        const exitThreshold = this.config.continuousRt ? 0.05 : act;
        if (this.travel <= exitThreshold && !this.isActuated) {
          this.rtActiveZone = false;
        }
      }
    }

    // Update UI indicators
    this.travelValEl.textContent = `${this.travel.toFixed(2)} mm`;
    this.statePillEl.textContent = this.isActuated ? 'ACTUATED' : 'RELEASED';
    this.statePillEl.className = `state-pill ${this.isActuated ? 'actuated' : 'idle'}`;

    this.history.push({ travel: this.travel, actuated: this.isActuated, rtLine });
    if (this.history.length > 160) this.history.shift();
  }

  syncCanvasSize(canvas, ctx, fallbackW, fallbackH) {
    const rect = canvas.getBoundingClientRect();
    // Clamp to sane layout dimensions so a missing CSS size can never cause a DPR feedback loop
    const cssW = Math.max(1, Math.min(2000, Math.round(rect.width || fallbackW)));
    const cssH = Math.max(1, Math.min(800, Math.round(rect.height || fallbackH)));
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const targetW = Math.round(cssW * dpr);
    const targetH = Math.round(cssH * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { W: cssW, H: cssH };
  }

  drawSwitchCrossSection() {
    const ctx = this.sCtx;
    const { W, H } = this.syncCanvasSize(this.switchCanvas, ctx, 140, 190);
    ctx.clearRect(0, 0, W, H);

    const topY = 22;
    const maxPx = 112; // 4.0mm travel span
    const mmToY = (mm) => topY + (mm / 4.0) * maxPx;

    // Switch housing shell
    ctx.fillStyle = '#151821';
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, 26, 62, W - 52, 114, 8);
    ctx.fill();
    ctx.stroke();

    // Hall-effect magnetic sensor at base
    ctx.fillStyle = this.isActuated ? 'rgba(34,211,122,0.22)' : 'rgba(255,85,0,0.12)';
    ctx.strokeStyle = this.isActuated ? '#22d37a' : '#ff5500';
    roundRect(ctx, 44, 152, W - 88, 18, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#9aa3b2';
    ctx.font = '600 8px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('HALL SENSOR', W / 2, 164);

    // Stem + Keycap moving with travel
    const stemOffset = (this.travel / 4.0) * maxPx * 0.52;

    // Spring coils
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    const springTop = 84 + stemOffset;
    const springBot = 148;
    const coils = 5;
    for (let i = 0; i <= coils; i++) {
      const y = springTop + ((springBot - springTop) * i) / coils;
      const x = i % 2 === 0 ? W / 2 - 12 : W / 2 + 12;
      if (i === 0) ctx.moveTo(W / 2, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // OmniPoint Stem + Neodymium Magnet
    ctx.fillStyle = '#2d3342';
    roundRect(ctx, W / 2 - 11, 34 + stemOffset, 22, 54, 4);
    ctx.fill();

    // Magnet tip
    ctx.fillStyle = this.isActuated ? '#22d37a' : '#ff6b1a';
    roundRect(ctx, W / 2 - 9, 78 + stemOffset, 18, 10, 2);
    ctx.fill();

    // Keycap top
    ctx.fillStyle = this.isActuated ? '#1f2d27' : '#252a36';
    ctx.strokeStyle = this.isActuated ? '#22d37a' : 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, 20, 10 + stemOffset, W - 40, 28, 6);
    ctx.fill();
    ctx.stroke();

    // Actuation threshold marker line on left ruler
    const actY = mmToY(this.config.actuation);
    ctx.strokeStyle = '#ff6b1a';
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(8, actY);
    ctx.lineTo(W - 8, actY);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#ff7426';
    ctx.font = '700 9px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`${this.config.actuation.toFixed(1)}mm`, 6, Math.max(12, actY - 4));

    // Bottom depth label
    ctx.fillStyle = '#656e7d';
    ctx.textAlign = 'center';
    ctx.fillText('0.1mm – 4.0mm MAGNETIC', W / 2, H - 8);
  }

  drawWaveform() {
    const ctx = this.wCtx;
    const { W, H } = this.syncCanvasSize(this.waveCanvas, ctx, 320, 130);
    ctx.clearRect(0, 0, W, H);

    const padTop = 16;
    const padBot = 14;
    const padLeft = 34;
    const usableW = Math.max(10, W - padLeft);
    const usableH = H - padTop - padBot;
    const mmToY = (mm) => padTop + (mm / 4.0) * usableH;

    // Horizontal grid lines (0, 1, 2, 3, 4 mm)
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    ctx.font = '500 10px "JetBrains Mono", monospace';
    ctx.fillStyle = '#6b7485';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';

    for (let mm = 0; mm <= 4; mm++) {
      const y = Math.round(mmToY(mm)) + 0.5;
      ctx.beginPath();
      ctx.moveTo(padLeft, y);
      ctx.lineTo(W, y);
      ctx.stroke();
      ctx.fillText(`${mm}.0`, padLeft - 6, y);
    }

    // Actuation line
    const actY = Math.round(mmToY(this.config.actuation)) + 0.5;
    ctx.strokeStyle = 'rgba(255, 116, 38, 0.85)';
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(padLeft, actY);
    ctx.lineTo(W, actY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Shaded actuated regions
    const stepX = usableW / (this.history.length - 1);
    for (let i = 1; i < this.history.length; i++) {
      const pt = this.history[i];
      if (pt.actuated) {
        ctx.fillStyle = 'rgba(34, 211, 122, 0.12)';
        ctx.fillRect(padLeft + (i - 1) * stepX, padTop, stepX + 1, usableH);
      }
    }

    // Dynamic RT threshold trail
    ctx.strokeStyle = 'rgba(0, 210, 255, 0.85)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    let startedRt = false;
    this.history.forEach((pt, i) => {
      if (pt.rtLine == null) {
        startedRt = false;
        return;
      }
      const x = padLeft + i * stepX;
      const y = mmToY(pt.rtLine);
      if (!startedRt) {
        ctx.moveTo(x, y);
        startedRt = true;
      } else {
        ctx.lineTo(x, y);
      }
    });
    ctx.stroke();

    // Stem travel curve
    ctx.strokeStyle = '#22d37a';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    this.history.forEach((pt, i) => {
      const x = padLeft + i * stepX;
      const y = mmToY(pt.travel);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
  }

  loop() {
    this.updateSwitchPhysics();
    this.drawSwitchCrossSection();
    this.drawWaveform();
    requestAnimationFrame(this.loop);
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
