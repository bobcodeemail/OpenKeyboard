/**
 * Interactive SteelSeries Apex Pro Keyboard View
 * Supports actuation heatmap colors, Rapid Trigger pips, SOCD tags,
 * click/Shift-click selection, marquee drag selection, and live keypress highlight.
 */

import { KEYBOARD_MODELS } from '../models/keyboards.js';

/**
 * Map actuation depth (0.1mm .. 4.0mm) to a vivid heatmap color:
 *  0.1mm -> fiery orange-red (#ff3b00)
 *  1.5mm -> warm amber (#f59e0b)
 *  2.6mm -> teal (#14b8a6)
 *  4.0mm -> cool royal blue (#3b82f6)
 */
export function actuationToColor(mm) {
  const t = Math.max(0, Math.min(1, (mm - 0.1) / 3.9));
  if (t < 0.35) {
    const p = t / 0.35;
    return lerpRgb([255, 59, 0], [245, 158, 11], p);
  }
  if (t < 0.7) {
    const p = (t - 0.35) / 0.35;
    return lerpRgb([245, 158, 11], [20, 184, 166], p);
  }
  const p = (t - 0.7) / 0.3;
  return lerpRgb([20, 184, 166], [59, 130, 246], p);
}

function lerpRgb(a, b, t) {
  const r = Math.round(a[0] + (b[0] - a[0]) * t);
  const g = Math.round(a[1] + (b[1] - a[1]) * t);
  const bl = Math.round(a[2] + (b[2] - a[2]) * t);
  return `rgb(${r}, ${g}, ${bl})`;
}

function hslToHex(h, s, l) {
  s /= 100;
  l /= 100;
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const toH = (x) => Math.round(255 * x).toString(16).padStart(2, '0');
  return `#${toH(f(0))}${toH(f(8))}${toH(f(4))}`;
}

function scaleHex(hex, factor) {
  const clean = (hex || '#ff5500').replace('#', '');
  const r = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(0, 2), 16) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(2, 4), 16) * factor)));
  const b = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(4, 6), 16) * factor)));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

function hexToRgba(hex, alpha) {
  const clean = (hex || '#ff5500').replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) || 0;
  const g = parseInt(clean.slice(2, 4), 16) || 0;
  const b = parseInt(clean.slice(4, 6), 16) || 0;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export class KeyboardView {
  constructor(chassisEl, viewportEl, marqueeEl, store) {
    this.chassisEl = chassisEl;
    this.viewportEl = viewportEl;
    this.marqueeEl = marqueeEl;
    this.store = store;
    this.keyElements = new Map();
    this.keyPositions = new Map();
    this.renderedModelId = null;
    this.rgbAnimPhase = 0;

    this.initMarquee();
    this.startRgbAnimation();
  }

  startRgbAnimation() {
    const tick = () => {
      const rgb = this.store.activeProfile.rgb || { mode: 'static', brightness: 100, speed: 50 };
      this.rgbAnimPhase += 0.015 + (rgb.speed || 50) * 0.0008;
      if (this.store.state.activeTab === 'rgb') {
        this.applyRgbPreview(rgb);
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  computeLiveRgbMap(rgb) {
    const profile = this.store.activeProfile;
    const bright = (rgb.brightness ?? 100) / 100;
    const map = new Map();

    for (const [code, el] of this.keyElements.entries()) {
      if (el.dataset.omni !== '1') continue;
      const pos = this.keyPositions.get(code) || { col: 0, row: 0 };
      let hex = profile.keys[code]?.color || rgb.primaryColor || '#ff5500';

      if (rgb.mode === 'wave') {
        const hue = ((pos.col * 22 + this.rgbAnimPhase * 45) % 360 + 360) % 360;
        hex = hslToHex(hue, 95, 54);
      } else if (rgb.mode === 'breathe') {
        const pulse = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(this.rgbAnimPhase * 1.8));
        hex = scaleHex(rgb.primaryColor || '#ff5500', pulse);
      } else if (rgb.mode === 'cyberpunk') {
        hex = pos.col < 7 ? (rgb.primaryColor || '#ff2e93') : (rgb.secondaryColor || '#00d2ff');
      } else if (rgb.mode === 'orange_pulse') {
        const wave = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(this.rgbAnimPhase * 2.2 - pos.col * 0.45));
        hex = scaleHex('#ff5500', wave);
      }

      map.set(code, scaleHex(hex, bright));
    }
    return map;
  }

  getLiveRgbMap() {
    const rgb = this.store.activeProfile.rgb || { mode: 'static', brightness: 100, speed: 50 };
    return this.computeLiveRgbMap(rgb);
  }

  applyRgbPreview(rgb) {
    const map = this.computeLiveRgbMap(rgb);
    for (const [code, finalHex] of map.entries()) {
      const el = this.keyElements.get(code);
      if (!el) continue;
      el.style.setProperty('--key-rgb', finalHex);
      el.style.setProperty('--key-rgb-glow', hexToRgba(finalHex, 0.48));
      el.style.setProperty('--key-rgb-soft', hexToRgba(finalHex, 0.2));
    }
  }

  render() {
    const state = this.store.state;
    const model = KEYBOARD_MODELS[state.modelId] || KEYBOARD_MODELS.apex_pro_tkl;

    if (this.renderedModelId !== model.id) {
      this.buildChassis(model);
      this.renderedModelId = model.id;
    }

    const etch = this.chassisEl.querySelector('.kb-brand-etch');
    if (etch) {
      const customLabel = this.store.state.activeKeyboardName;
      const brandPrefix = (model.brand || 'OPENKEYBOARD').toUpperCase();
      etch.textContent = customLabel
        ? customLabel.toUpperCase()
        : `${brandPrefix} · ${model.name.toUpperCase()}`;
    }

    this.updateKeys();
    this.updateOled();
  }

  buildChassis(model) {
    this.chassisEl.className = `keyboard-chassis ${model.layoutClass}`;
    this.chassisEl.innerHTML = '';
    this.keyElements.clear();
    this.keyPositions.clear();

    // Top deck (SteelSeries etch + OLED Smart Display on TKL / Full)
    const topDeck = document.createElement('div');
    topDeck.className = 'kb-top-deck';

    const etch = document.createElement('span');
    etch.className = 'kb-brand-etch';
    const brandPrefix = (model.brand || 'OPENKEYBOARD').toUpperCase();
    etch.textContent = `${brandPrefix} · ${model.name.toUpperCase()}`;
    topDeck.appendChild(etch);

    if (model.hasOled) {
      const oledWrap = document.createElement('div');
      oledWrap.className = 'kb-oled-module';
      oledWrap.innerHTML = `
        <div class="oled-screen" id="oledScreen">
          <span id="oledProfile">P1 FPS</span>
          <span id="oledStats">0.2mm RT</span>
        </div>
        <div class="oled-roller" title="Clickable Metal Roller"></div>
      `;
      topDeck.appendChild(oledWrap);
    }
    this.chassisEl.appendChild(topDeck);

    // Rows
    const rowsWrap = document.createElement('div');
    rowsWrap.className = 'kb-rows';

    model.rows.forEach((row, rowIdx) => {
      const rowEl = document.createElement('div');
      rowEl.className = 'kb-row';
      let colCursor = 0;

      for (const item of row) {
        if (item.spacer) {
          const sp = document.createElement('div');
          sp.className = 'kb-spacer';
          sp.style.width = `calc(var(--unit) * ${item.w} + var(--gap) * ${Math.max(0, item.w - 1)})`;
          rowEl.appendChild(sp);
          colCursor += item.w;
          continue;
        }

        const keyEl = document.createElement('div');
        keyEl.className = `keycap ${item.omni ? 'omni' : 'non-omni'}`;
        keyEl.dataset.code = item.code;
        keyEl.dataset.omni = item.omni ? '1' : '0';
        keyEl.style.width = `calc(var(--unit) * ${item.w} + var(--gap) * ${Math.max(0, item.w - 1)})`;
        keyEl.title = item.omni
          ? `${item.label} (OmniPoint Magnetic Switch)`
          : `${item.label} (Standard Mechanical Switch — fixed actuation)`;

        keyEl.innerHTML = `
          <div class="keycap-top">
            <span class="keycap-label">${item.label}</span>
            <span class="keycap-badges"></span>
          </div>
          <span class="keycap-val">${item.omni ? '1.8' : 'MECH'}</span>
          ${item.omni ? '<span class="keycap-heatbar"></span>' : ''}
        `;

        if (item.omni) {
          keyEl.addEventListener('click', (ev) => {
            if (this.justFinishedDrag) return;
            const additive = ev.shiftKey || ev.ctrlKey || ev.metaKey;
            this.store.toggleKeySelection(item.code, additive);
            if (this.store.state.activeTab === 'inspector') {
              this.store.setTab('actuation');
            }
          });
        }

        rowEl.appendChild(keyEl);
        this.keyElements.set(item.code, keyEl);
        this.keyPositions.set(item.code, { row: rowIdx, col: colCursor });
        colCursor += item.w;
      }

      rowsWrap.appendChild(rowEl);
    });

    this.chassisEl.appendChild(rowsWrap);
  }

  updateKeys() {
    const profile = this.store.activeProfile;
    const selectedSet = new Set(this.store.state.selectedKeys);
    const activeTab = this.store.state.activeTab;
    const isRgbTab = activeTab === 'rgb';
    const isKeymapTab = activeTab === 'keymap';
    this.chassisEl.classList.toggle('rgb-mode', isRgbTab);

    // Find the baseline (most common) actuation depth so only customized or selected keys show numbers
    const depthCounts = new Map();
    for (const [code, el] of this.keyElements.entries()) {
      if (el.dataset.omni !== '1') continue;
      const d = (profile.keys[code] || profile.defaults).actuation.toFixed(1);
      depthCounts.set(d, (depthCounts.get(d) || 0) + 1);
    }
    let baselineDepth = null;
    let maxCount = 0;
    for (const [d, c] of depthCounts.entries()) {
      if (c > maxCount) {
        maxCount = c;
        baselineDepth = d;
      }
    }

    // Map SOCD membership
    const socdMap = new Map();
    profile.socdPairs.forEach((pair, idx) => {
      if (!pair.enabled) return;
      socdMap.set(pair.keyA, `S${idx + 1}`);
      socdMap.set(pair.keyB, `S${idx + 1}`);
    });

    for (const [code, el] of this.keyElements.entries()) {
      const isOmni = el.dataset.omni === '1';
      const isSelected = selectedSet.has(code);
      el.classList.toggle('selected', isSelected);
      if (!isOmni) continue;

      const cfg = profile.keys[code] || profile.defaults;
      const heatColor = actuationToColor(cfg.actuation);
      el.style.setProperty('--key-heat', heatColor);

      const depthStr = cfg.actuation.toFixed(1);
      const isCustomized = baselineDepth !== null && depthStr !== baselineDepth;
      el.classList.toggle('val-muted', !isCustomized && !isSelected && !cfg.rapidTrigger);

      const valEl = el.querySelector('.keycap-val');
      if (valEl) {
        valEl.textContent = isRgbTab || isKeymapTab ? '' : depthStr;
      }

      const badgesEl = el.querySelector('.keycap-badges');
      if (badgesEl) {
        if (isRgbTab || isKeymapTab) {
          badgesEl.innerHTML = '';
        } else {
          let html = '';
          if (socdMap.has(code)) {
            html += `<span class="keycap-socd-badge" title="Rapid Tap (SOCD) Pair">${socdMap.get(code)}</span>`;
          }
          if (cfg.rapidTrigger) {
            html += `<span class="keycap-rt-badge" title="Rapid Trigger Active (${cfg.rtSensitivity.toFixed(2)}mm)"></span>`;
          }
          badgesEl.innerHTML = html;
        }
      }
    }
  }

  updateOled() {
    const profEl = this.chassisEl.querySelector('#oledProfile');
    const statEl = this.chassisEl.querySelector('#oledStats');
    if (!profEl || !statEl) return;

    const profile = this.store.activeProfile;
    const cfg = this.store.getTargetConfig();
    profEl.textContent = `P${profile.slot + 1} ${profile.name.slice(0, 8).toUpperCase()}`;
    statEl.textContent = `${cfg.actuation.toFixed(1)}mm${cfg.rapidTrigger ? ' ⚡RT' : ''}`;
  }

  setKeyPressed(code, pressed) {
    const el = this.keyElements.get(code);
    if (el) {
      el.classList.toggle('pressed', pressed);
    }
  }

  clearAllPressedKeys() {
    for (const el of this.keyElements.values()) {
      el.classList.remove('pressed');
    }
  }

  initMarquee() {
    let dragging = false;
    let startX = 0;
    let startY = 0;
    this.justFinishedDrag = false;

    this.viewportEl.addEventListener('mousedown', (ev) => {
      if (ev.button !== 0) return;
      dragging = true;
      startX = ev.clientX;
      startY = ev.clientY;
      this.justFinishedDrag = false;
    });

    window.addEventListener('mousemove', (ev) => {
      if (!dragging) return;
      const dx = Math.abs(ev.clientX - startX);
      const dy = Math.abs(ev.clientY - startY);
      if (dx < 6 && dy < 6) return;

      this.justFinishedDrag = true;
      const left = Math.min(startX, ev.clientX);
      const top = Math.min(startY, ev.clientY);
      const width = Math.abs(ev.clientX - startX);
      const height = Math.abs(ev.clientY - startY);

      this.marqueeEl.classList.remove('hidden');
      this.marqueeEl.style.left = `${left}px`;
      this.marqueeEl.style.top = `${top}px`;
      this.marqueeEl.style.width = `${width}px`;
      this.marqueeEl.style.height = `${height}px`;
    });

    window.addEventListener('mouseup', (ev) => {
      if (!dragging) return;
      dragging = false;

      if (!this.justFinishedDrag) return;
      const rect = this.marqueeEl.getBoundingClientRect();
      this.marqueeEl.classList.add('hidden');

      const hitCodes = [];
      for (const [code, el] of this.keyElements.entries()) {
        if (el.dataset.omni !== '1') continue;
        const kRect = el.getBoundingClientRect();
        const intersects =
          rect.left < kRect.right &&
          rect.right > kRect.left &&
          rect.top < kRect.bottom &&
          rect.bottom > kRect.top;
        if (intersects) hitCodes.push(code);
      }

      if (hitCodes.length > 0) {
        if (ev.shiftKey || ev.ctrlKey || ev.metaKey) {
          this.store.setSelectedKeys([...this.store.state.selectedKeys, ...hitCodes]);
        } else {
          this.store.setSelectedKeys(hitCodes);
        }
        if (this.store.state.activeTab === 'inspector') {
          this.store.setTab('actuation');
        }
      }

      setTimeout(() => {
        this.justFinishedDrag = false;
      }, 20);
    });
  }
}
