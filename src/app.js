/**
 * Apexility — Main Application Controller
 */

import { AppStore, WASD_KEYS, FPS_CLUSTER, MODIFIER_KEYS, QUICK_PRESETS } from './state/store.js';
import { getOmniKeys, findKeyDef } from './models/keyboards.js';
import { SteelSeriesHidDriver } from './hid/steelseriesHid.js';
import { KeyboardView } from './ui/keyboardView.js';
import { SwitchVisualizer } from './ui/switchVisualizer.js';

const store = new AppStore();
const hid = new SteelSeriesHidDriver();

// DOM references
const modelSelect = document.getElementById('modelSelect');
const profileBar = document.getElementById('profileBar');
const connectionBadge = document.getElementById('connectionBadge');
const connectionLabel = document.getElementById('connectionLabel');
const btnConnectHid = document.getElementById('btnConnectHid');
const btnConnectText = document.getElementById('btnConnectText');
const btnCheckUpdates = document.getElementById('btnCheckUpdates');
const btnSaveKeyboard = document.getElementById('btnSaveKeyboard');

const APP_VERSION = '0.4.1';
const GITHUB_RELEASES_API = 'https://api.github.com/repos/bobcodeemail/apexility/releases/latest';
const dirtyDot = document.getElementById('dirtyDot');
const selectionSummary = document.getElementById('selectionSummary');
const liveKeyTestToggle = document.getElementById('liveKeyTestToggle');
const deckPrimary = document.getElementById('deckPrimary');
const visTargetLabel = document.getElementById('visTargetLabel');
const toastContainer = document.getElementById('toastContainer');
const importProfileInput = document.getElementById('importProfileInput');
const bridgeModal = document.getElementById('bridgeModal');
const bridgeDeviceList = document.getElementById('bridgeDeviceList');
const btnCloseBridgeModal = document.getElementById('btnCloseBridgeModal');
const btnRescanBridge = document.getElementById('btnRescanBridge');
const btnFallbackWebHid = document.getElementById('btnFallbackWebHid');
const bridgeShowAllToggle = document.getElementById('bridgeShowAllToggle');

const keyboardView = new KeyboardView(
  document.getElementById('keyboardChassis'),
  document.getElementById('keyboardViewport'),
  document.getElementById('marqueeBox'),
  store
);

const visualizer = new SwitchVisualizer(
  document.getElementById('switchCanvas'),
  document.getElementById('waveCanvas'),
  document.getElementById('visStatePill'),
  document.getElementById('waveMetrics'),
  document.getElementById('simTravelSlider'),
  document.getElementById('simTravelValue')
);

function showToast(message, type = 'info') {
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = message;
  toastContainer.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(6px)';
    el.style.transition = 'all 0.2s ease';
    setTimeout(() => el.remove(), 220);
  }, 3200);
}

/* ==================== Top Bar & Navigation ==================== */
function renderProfiles() {
  profileBar.innerHTML = '';
  store.state.profiles.forEach((prof, idx) => {
    const btn = document.createElement('button');
    btn.className = `profile-pill ${idx === store.state.activeProfileIndex ? 'active' : ''}`;
    btn.innerHTML = `<span class="profile-num">${idx + 1}</span><span>${prof.name}</span>`;
    btn.addEventListener('click', async () => {
      store.setActiveProfile(idx);
      showToast(`Switched to Onboard Config ${idx + 1}: ${prof.name}`, 'info');
      if (hid.isConnected && hid.transport === 'bridge') {
        await syncFromKeyboard(true);
      }
    });
    profileBar.appendChild(btn);
  });
}

function renderConnectionState() {
  if (hid.isConnected) {
    connectionBadge.className = 'conn-badge connected';
    const via = hid.transport === 'bridge' ? 'Bridge' : 'WebHID';
    connectionLabel.textContent = `${hid.connectedName || 'Apex Pro'} (${via})`;
    btnConnectText.textContent = 'Disconnect';
  } else if (hid.bridgeAvailable) {
    connectionBadge.className = 'conn-badge demo';
    connectionLabel.textContent = 'Bridge Ready · Demo';
    btnConnectText.textContent = 'Connect USB';
  } else {
    connectionBadge.className = 'conn-badge demo';
    connectionLabel.textContent = hid.isWebHidSupported ? 'Demo Mode' : 'Demo (Start Bridge)';
    btnConnectText.textContent = 'Connect USB';
  }
}

/* ==================== Tab Panels ==================== */
function renderDeck() {
  const tab = store.state.activeTab;
  const sel = store.state.selectedKeys;
  const cfg = store.getTargetConfig();

  const scopeLabel =
    sel.length === 0
      ? 'All OmniPoint Keys (no keys selected)'
      : sel.length === 1
      ? `Key: ${findKeyDef(store.state.modelId, sel[0])?.label || sel[0]}`
      : `${sel.length} Selected Keys`;

  visTargetLabel.textContent = scopeLabel;
  visualizer.setConfig(cfg);

  if (tab === 'actuation') renderActuationTab(cfg, scopeLabel);
  else if (tab === 'rapid_trigger') renderRapidTriggerTab(cfg, scopeLabel);
  else if (tab === 'socd') renderSocdTab();
  else if (tab === 'rgb') renderRgbTab(cfg, scopeLabel);
  else if (tab === 'profiles') renderPresetsTab();
  else if (tab === 'inspector') renderInspectorTab();
}

let liveActTimer = null;
function scheduleLiveActuation() {
  if (!hid.isConnected) return;
  if (liveActTimer) clearTimeout(liveActTimer);
  liveActTimer = setTimeout(() => {
    hid.sendLiveActuationOnly(store.state.modelId, store.activeProfile).catch(() => {});
  }, 120);
}

function renderActuationTab(cfg, scopeLabel) {
  deckPrimary.innerHTML = `
    <div class="panel-header">
      <div>
        <h2 class="panel-title">Actuation Point</h2>
        <p class="panel-subtitle">Adjust how far down a key travels before registering · <strong>${scopeLabel}</strong></p>
      </div>
      <span class="value-badge">${cfg.actuation.toFixed(1)} mm</span>
    </div>

    <div class="control-card">
      <div class="control-row">
        <span class="micro-label">OMNIPOINT MAGNETIC DEPTH (0.1 MM – 4.0 MM)</span>
        <span class="mono" style="font-size:11px; color:var(--text-secondary)">
          ${cfg.actuation <= 0.4 ? 'Hair-Trigger Esports' : cfg.actuation <= 1.5 ? 'Fast Gaming' : cfg.actuation <= 2.4 ? 'Balanced' : 'Deep Anti-Mistype'}
        </span>
      </div>

      <input id="actuationSlider" type="range" min="0.1" max="4.0" step="0.1" value="${cfg.actuation.toFixed(1)}" class="range-slider" />
      <div class="slider-ticks">
        <span>0.1mm</span><span>1.0mm</span><span>2.0mm</span><span>3.0mm</span><span>4.0mm</span>
      </div>

      <div class="preset-strip">
        ${[0.1, 0.2, 0.4, 0.8, 1.2, 1.8, 2.4, 3.6]
          .map(
            (v) =>
              `<button class="chip-btn ${Math.abs(cfg.actuation - v) < 0.05 ? 'active' : ''}" data-act-preset="${v}">${v.toFixed(1)}mm</button>`
          )
          .join('')}
      </div>
    </div>

    <div class="control-card">
      <div class="switch-row">
        <div>
          <div style="font-weight:600; font-size:13px;">Quick Rapid Trigger Toggle</div>
          <div style="font-size:11.5px; color:var(--text-secondary);">Dynamically reset &amp; re-actuate selected keys based on travel direction.</div>
        </div>
        <button id="quickRtToggle" class="switch-btn ${cfg.rapidTrigger ? 'on' : ''}" aria-label="Toggle Rapid Trigger"></button>
      </div>
    </div>
  `;

  const slider = document.getElementById('actuationSlider');
  slider.addEventListener('input', () => {
    store.updateSelectedKeys({ actuation: parseFloat(slider.value) });
    scheduleLiveActuation();
  });

  deckPrimary.querySelectorAll('[data-act-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.updateSelectedKeys({ actuation: parseFloat(btn.dataset.actPreset) });
      scheduleLiveActuation();
    });
  });

  document.getElementById('quickRtToggle').addEventListener('click', () => {
    store.updateSelectedKeys({ rapidTrigger: !cfg.rapidTrigger });
  });
}

function renderRapidTriggerTab(cfg, scopeLabel) {
  deckPrimary.innerHTML = `
    <div class="panel-header">
      <div>
        <h2 class="panel-title">Rapid Trigger</h2>
        <p class="panel-subtitle">Eliminate fixed reset delay for instant counter-strafing · <strong>${scopeLabel}</strong></p>
      </div>
      <span class="value-badge cyan">${cfg.rapidTrigger ? `${cfg.rtSensitivity.toFixed(2)} mm` : 'OFF'}</span>
    </div>

    <div class="control-card">
      <div class="switch-row">
        <div>
          <div style="font-weight:600; font-size:13px;">Enable Rapid Trigger</div>
          <div style="font-size:11.5px; color:var(--text-secondary);">Resets the key the instant you lift upward, and re-actuates the instant you press down.</div>
        </div>
        <button id="rtEnableBtn" class="switch-btn ${cfg.rapidTrigger ? 'on' : ''}" aria-label="Enable Rapid Trigger"></button>
      </div>
    </div>

    <div class="control-card" style="${cfg.rapidTrigger ? '' : 'opacity:0.45; pointer-events:none;'}">
      <div class="control-row">
        <span class="micro-label">RAPID TRIGGER SENSITIVITY (UP / DOWN TRAVEL)</span>
        <span class="mono" style="color:var(--cyan); font-weight:700;">${cfg.rtSensitivity.toFixed(2)} mm</span>
      </div>

      <input id="rtSensSlider" type="range" min="0.1" max="2.0" step="0.05" value="${cfg.rtSensitivity.toFixed(2)}" class="range-slider cyan" />
      <div class="slider-ticks">
        <span>0.10mm (Ultra)</span><span>0.50mm</span><span>1.00mm</span><span>1.50mm</span><span>2.00mm</span>
      </div>

      <div class="switch-row" style="margin-top:4px; padding-top:10px; border-top:1px solid var(--border-subtle);">
        <div>
          <div style="font-weight:600; font-size:12.5px;">Continuous Rapid Trigger</div>
          <div style="font-size:11px; color:var(--text-secondary);">Keep Rapid Trigger active all the way until full key release (0.0mm).</div>
        </div>
        <button id="rtContBtn" class="switch-btn orange ${cfg.continuousRt ? 'on' : ''}" aria-label="Toggle Continuous Rapid Trigger"></button>
      </div>
    </div>
  `;

  document.getElementById('rtEnableBtn').addEventListener('click', () => {
    store.updateSelectedKeys({ rapidTrigger: !cfg.rapidTrigger });
  });

  const sensSlider = document.getElementById('rtSensSlider');
  sensSlider.addEventListener('input', () => {
    const val = parseFloat(sensSlider.value);
    store.updateSelectedKeys({ rtSensitivity: val, rtReleaseSensitivity: val });
  });

  document.getElementById('rtContBtn').addEventListener('click', () => {
    store.updateSelectedKeys({ continuousRt: !cfg.continuousRt });
  });
}

function renderSocdTab() {
  const pairs = store.activeProfile.socdPairs;
  const omniKeys = getOmniKeys(store.state.modelId);
  const optionsHtml = omniKeys
    .map((k) => `<option value="${k.code}">${k.label}</option>`)
    .join('');

  deckPrimary.innerHTML = `
    <div class="panel-header">
      <div>
        <h2 class="panel-title">Rapid Tap (SOCD)</h2>
        <p class="panel-subtitle">Prioritize the last pressed key in opposing directional pairs without releasing the first.</p>
      </div>
      <span class="value-badge" style="color:#d8b4fe; background:rgba(168,85,247,0.16); border-color:rgba(168,85,247,0.4);">${pairs.length} Pairs</span>
    </div>

    <div class="control-card">
      <div class="control-row" style="flex-wrap:wrap;">
        <div style="display:flex; align-items:center; gap:8px;">
          <select id="socdKeyA" class="select-pill">${optionsHtml}</select>
          <span class="mono" style="color:var(--text-muted)">⇄</span>
          <select id="socdKeyB" class="select-pill">${optionsHtml}</select>
        </div>
        <button id="btnAddSocd" class="btn btn-secondary">+ Add Pair</button>
      </div>
    </div>

    <div class="socd-list">
      ${
        pairs.length === 0
          ? `<div style="color:var(--text-muted); font-size:12px; padding:12px; text-align:center;">No Rapid Tap pairs configured. Add A ⇄ D or W ⇄ S above.</div>`
          : pairs
              .map((p) => {
                const lblA = findKeyDef(store.state.modelId, p.keyA)?.label || p.keyA;
                const lblB = findKeyDef(store.state.modelId, p.keyB)?.label || p.keyB;
                return `
                  <div class="socd-pair-card">
                    <div class="socd-keys">
                      <span class="key-pill">${lblA}</span>
                      <span style="color:var(--text-muted)">⇄</span>
                      <span class="key-pill">${lblB}</span>
                      <span style="font-size:11px; color:var(--text-secondary); margin-left:6px;">
                        Last Input Priority · <strong style="color:${p.enabled ? 'var(--green)' : 'var(--text-muted)'}">${p.enabled ? 'ON' : 'OFF'}</strong>
                      </span>
                    </div>
                    <div style="display:flex; align-items:center; gap:10px;">
                      <button class="switch-btn orange ${p.enabled ? 'on' : ''}" data-socd-toggle="${p.id}"></button>
                      <button class="chip-btn" data-socd-del="${p.id}" title="Remove pair">✕</button>
                    </div>
                  </div>
                `;
              })
              .join('')
      }
    </div>
  `;

  document.getElementById('socdKeyA').value = 'KeyA';
  document.getElementById('socdKeyB').value = 'KeyD';

  document.getElementById('btnAddSocd').addEventListener('click', () => {
    const a = document.getElementById('socdKeyA').value;
    const b = document.getElementById('socdKeyB').value;
    if (a === b) {
      showToast('Pick two different keys for a Rapid Tap pair.', 'warn');
      return;
    }
    store.addSocdPair(a, b, 'last_input');
  });

  deckPrimary.querySelectorAll('[data-socd-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => store.toggleSocdPair(btn.dataset.socdToggle));
  });

  deckPrimary.querySelectorAll('[data-socd-del]').forEach((btn) => {
    btn.addEventListener('click', () => store.removeSocdPair(btn.dataset.socdDel));
  });
}

let rgbStreamTimer = null;
let rgbStreamBusy = false;

async function stopRgbStream() {
  if (rgbStreamTimer) {
    clearInterval(rgbStreamTimer);
    rgbStreamTimer = null;
  }
  rgbStreamBusy = false;
  if (hid.bridgeAvailable) {
    try {
      await fetch(`${hid.bridgeUrl}/api/rgb/stop`, { method: 'POST' });
    } catch {
      // ignore if bridge offline
    }
  }
}

async function startRgbStream() {
  await stopRgbStream();
  if (!hid.isConnected) return;
  const rgb = store.activeProfile.rgb || { mode: 'static', brightness: 100, speed: 50, primaryColor: '#ff5500' };
  if (!['wave', 'breathe', 'orange_pulse'].includes(rgb.mode)) return;

  // Prefer native C# bridge background thread so animation keeps running when tabbed out or browser is closed!
  if (hid.transport === 'bridge' && hid.bridgeDevice) {
    const clean = (rgb.primaryColor || '#ff5500').replace('#', '');
    const r = parseInt(clean.slice(0, 2), 16) || 0;
    const g = parseInt(clean.slice(2, 4), 16) || 0;
    const b = parseInt(clean.slice(4, 6), 16) || 0;
    const keys = [];
    const seen = new Set();
    for (const keyDef of getOmniKeys(store.state.modelId)) {
      const hidCode = keyDef.hid === 0x65 ? 0xe7 : keyDef.hid;
      if (seen.has(hidCode)) continue;
      seen.add(hidCode);
      const pos = keyboardView.keyPositions.get(keyDef.code) || { col: 0 };
      keys.push({ hid: hidCode, col: pos.col });
    }
    keys.sort((a, b2) => a.hid - b2.hid);

    const res = await fetch(`${hid.bridgeUrl}/api/rgb/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        path: hid.bridgeDevice.path,
        mode: rgb.mode,
        brightness: rgb.brightness ?? 100,
        speed: rgb.speed ?? 50,
        r,
        g,
        b,
        keys,
      }),
    });
    if (res.ok) {
      hid.log('info', `Started native bridge RGB animation (${rgb.mode} @ 25 FPS — runs even when tabbed out or browser closed!).`);
      return;
    }
  }

  // Fallback for Chromium WebHID without bridge
  rgbStreamTimer = setInterval(async () => {
    if (!hid.isConnected || rgbStreamBusy) return;
    const mode = store.activeProfile.rgb?.mode || 'static';
    if (mode === 'static' || mode === 'cyberpunk') {
      stopRgbStream();
      return;
    }
    rgbStreamBusy = true;
    try {
      await hid.sendRgbOnly(store.state.modelId, store.activeProfile, keyboardView.getLiveRgbMap(), true);
    } catch {
      stopRgbStream();
    } finally {
      rgbStreamBusy = false;
    }
  }, 66);
}

function renderRgbTab(cfg, scopeLabel) {
  const rgb = store.activeProfile.rgb || {
    mode: 'static',
    brightness: 100,
    speed: 50,
    primaryColor: '#ff5500',
    secondaryColor: '#00d2ff',
  };
  const activeColor = cfg.color || rgb.primaryColor || '#ff5500';
  const swatches = [
    '#ff5500', '#ff1e42', '#ff2e93', '#a855f7', '#3b82f6',
    '#00d2ff', '#22d37a', '#facc15', '#ffffff', '#000000',
  ];

  deckPrimary.innerHTML = `
    <div class="panel-header">
      <div>
        <h2 class="panel-title">Per-Key RGB Lighting</h2>
        <p class="panel-subtitle">Paint individual keys or pick an animated effect · <strong>${scopeLabel}</strong></p>
      </div>
      <button id="btnSendRgbLive" class="btn btn-primary" title="Send 513B Feature Report (0x3A) directly to keyboard">
        Send RGB Live
      </button>
    </div>

    <div class="control-card">
      <div class="control-row" style="flex-wrap:wrap;">
        <span class="micro-label">LIGHTING EFFECT</span>
        <div class="preset-strip">
          ${[
            { id: 'static', label: 'Per-Key Static' },
            { id: 'wave', label: 'Rainbow Wave' },
            { id: 'breathe', label: 'Breathing' },
            { id: 'cyberpunk', label: 'Cyberpunk Split' },
            { id: 'orange_pulse', label: 'SS Orange Pulse' },
          ]
            .map(
              (m) =>
                `<button class="chip-btn ${rgb.mode === m.id ? 'active' : ''}" data-rgb-mode="${m.id}">${m.label}</button>`
            )
            .join('')}
        </div>
      </div>

      <div class="control-row" style="flex-wrap:wrap; margin-top:4px;">
        <div class="color-swatch-row">
          <input type="color" id="rgbColorPicker" class="color-picker-input" value="${activeColor}" title="Pick custom RGB color" />
          ${swatches
            .map(
              (hex) =>
                `<button class="color-swatch" data-swatch="${hex}" style="background:${hex};" title="${hex}"></button>`
            )
            .join('')}
        </div>
        <button id="btnPaintAllRgb" class="chip-btn">Paint All Keys</button>
      </div>
    </div>

    <div class="control-card">
      <div class="control-row">
        <span class="micro-label">BRIGHTNESS</span>
        <span class="mono" style="font-size:11.5px; color:var(--text-primary);">${rgb.brightness}%</span>
      </div>
      <input id="rgbBrightSlider" type="range" min="0" max="100" step="5" value="${rgb.brightness}" class="range-slider" />

      <div class="control-row" style="margin-top:4px;">
        <span class="micro-label">ANIMATION SPEED</span>
        <span class="mono" style="font-size:11.5px; color:var(--text-primary);">${rgb.speed}%</span>
      </div>
      <input id="rgbSpeedSlider" type="range" min="10" max="100" step="5" value="${rgb.speed}" class="range-slider cyan" />
    </div>
  `;

  deckPrimary.querySelectorAll('[data-rgb-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.updateRgb({ mode: btn.dataset.rgbMode });
    });
  });

  const colorPicker = document.getElementById('rgbColorPicker');
  colorPicker.addEventListener('input', () => {
    store.updateSelectedKeys({ color: colorPicker.value });
    store.updateRgb({ primaryColor: colorPicker.value });
  });

  deckPrimary.querySelectorAll('[data-swatch]').forEach((sw) => {
    sw.addEventListener('click', () => {
      const hex = sw.dataset.swatch;
      colorPicker.value = hex;
      store.updateSelectedKeys({ color: hex });
      store.updateRgb({ primaryColor: hex });
    });
  });

  document.getElementById('btnPaintAllRgb').addEventListener('click', () => {
    store.setAllKeyColors(colorPicker.value);
    showToast(`Painted all keys ${colorPicker.value.toUpperCase()}`, 'info');
  });

  const brightSlider = document.getElementById('rgbBrightSlider');
  brightSlider.addEventListener('input', () => {
    store.updateRgb({ brightness: parseInt(brightSlider.value, 10) });
  });

  const speedSlider = document.getElementById('rgbSpeedSlider');
  speedSlider.addEventListener('input', () => {
    store.updateRgb({ speed: parseInt(speedSlider.value, 10) });
  });

  document.getElementById('btnSendRgbLive').addEventListener('click', async () => {
    try {
      const mode = store.activeProfile.rgb?.mode || 'static';
      const liveMap = keyboardView.getLiveRgbMap();
      const res = await hid.sendRgbOnly(store.state.modelId, store.activeProfile, liveMap, false);
      if (!res.simulated && ['wave', 'breathe', 'orange_pulse'].includes(mode)) {
        startRgbStream();
        showToast(`Streaming live "${mode}" animation to keyboard!`, 'success');
      } else {
        stopRgbStream();
        showToast(
          res.simulated
            ? 'Simulated 513B RGB packet (Demo Mode — connect USB to send live).'
            : 'Sent live Per-Key RGB frame (0x40) to keyboard!',
          res.simulated ? 'info' : 'success'
        );
      }
    } catch (err) {
      showToast(`RGB send failed: ${err.message}`, 'warn');
    }
  });
}

function renderPresetsTab() {
  deckPrimary.innerHTML = `
    <div class="panel-header">
      <div>
        <h2 class="panel-title">Pro Presets &amp; Profile Backup</h2>
        <p class="panel-subtitle">Apply tuned templates to <strong>${store.activeProfile.name}</strong> or share profiles as JSON.</p>
      </div>
      <div style="display:flex; gap:8px;">
        <button id="btnExportJson" class="btn btn-secondary">Export JSON</button>
        <button id="btnImportJson" class="btn btn-secondary">Import JSON</button>
      </div>
    </div>

    <div class="presets-grid">
      ${QUICK_PRESETS.map(
        (p) => `
          <button class="preset-card" data-apply-preset="${p.id}">
            <span class="preset-card-title">${p.title}</span>
            <span class="preset-card-desc">${p.desc}</span>
            <span class="preset-card-meta">${p.meta}</span>
          </button>
        `
      ).join('')}
    </div>
  `;

  deckPrimary.querySelectorAll('[data-apply-preset]').forEach((card) => {
    card.addEventListener('click', () => {
      const preset = QUICK_PRESETS.find((p) => p.id === card.dataset.applyPreset);
      store.applyQuickPreset(preset.id);
      showToast(`Applied "${preset.title}" to ${store.activeProfile.name}`, 'success');
    });
  });

  document.getElementById('btnExportJson').addEventListener('click', () => {
    const json = store.exportActiveProfile();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `apexility-${store.activeProfile.name.toLowerCase().replace(/\s+/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported profile JSON!', 'success');
  });

  document.getElementById('btnImportJson').addEventListener('click', () => {
    importProfileInput.click();
  });
}

function renderInspectorTab() {
  const logsHtml =
    hid.logs.length === 0
      ? `<div style="color:var(--text-muted)">No WebHID packets yet. Click "Connect USB" or "Save to Keyboard" to inspect frames.</div>`
      : hid.logs
          .slice()
          .reverse()
          .map(
            (l) => `
            <div class="hid-log-line">
              <span class="hid-log-time">[${l.time}]</span>
              <span class="hid-log-dir-${l.dir}">${l.dir.toUpperCase()}</span>
              <span>${l.message}</span>
            </div>`
          )
          .join('');

  deckPrimary.innerHTML = `
    <div class="panel-header">
      <div>
        <h2 class="panel-title">HID Bridge &amp; Protocol Inspector</h2>
        <p class="panel-subtitle">
          Bridge: <strong style="color:${hid.bridgeAvailable ? 'var(--green)' : '#fbbf24'}">${hid.bridgeAvailable ? 'Online (Firefox Ready)' : 'Offline'}</strong>
          · Transport: <strong>${hid.transport || 'Demo'}</strong>
          · VID <code>0x1038</code>
        </p>
      </div>
      <div style="display:flex; gap:8px;">
        <button id="btnSyncFromKb" class="chip-btn">Sync from Keyboard</button>
        <button id="btnProbeBridge" class="chip-btn">Check Bridge</button>
        <button id="btnToggleTransport" class="chip-btn">Report: ${hid.useFeatureReport ? 'Feature' : 'Output'}</button>
        <button id="btnClearLog" class="chip-btn">Clear Log</button>
      </div>
    </div>

    <div class="hid-log-box">${logsHtml}</div>

    <div class="hex-sender-row">
      <input id="rawHexInput" class="hex-input" type="text" placeholder="Test raw hex bytes (e.g. 3A 01 1A FF 55 00)" />
      <button id="btnSendRawHex" class="btn btn-secondary">Send Raw Hex</button>
    </div>
  `;

  document.getElementById('btnSendRawHex').addEventListener('click', async () => {
    const raw = document.getElementById('rawHexInput').value.trim();
    if (!raw) return;
    const tokens = raw.split(/[\s,]+/).filter(Boolean);
    const bytes = new Uint8Array(tokens.map((t) => parseInt(t, 16) & 0xff));
    try {
      await hid.sendRawPacket(bytes, `Custom Hex (${bytes.length}B)`);
      showToast(`Sent ${bytes.length} bytes via ${hid.useFeatureReport ? 'FeatureReport' : 'OutputReport'}.`, 'success');
    } catch (err) {
      showToast(`Raw send failed: ${err.message}`, 'warn');
    }
  });

  document.getElementById('btnSyncFromKb').addEventListener('click', async () => {
    await syncFromKeyboard(false);
  });

  document.getElementById('btnProbeBridge').addEventListener('click', async () => {
    const ok = await hid.probeBridge();
    showToast(ok ? 'Local HID Bridge is online!' : 'Bridge not detected at localhost:8080.', ok ? 'success' : 'warn');
    renderInspectorTab();
  });

  document.getElementById('btnToggleTransport').addEventListener('click', () => {
    hid.useFeatureReport = !hid.useFeatureReport;
    hid.log('info', `Switched HID report type to ${hid.useFeatureReport ? 'FeatureReport' : 'OutputReport'}.`);
    renderInspectorTab();
  });

  document.getElementById('btnClearLog').addEventListener('click', () => {
    hid.clearLogs();
    renderInspectorTab();
  });
}

/* ==================== Global Event Wiring ==================== */
function renderAll() {
  modelSelect.value = store.state.modelId;
  dirtyDot.classList.toggle('hidden', !store.state.dirty);

  const count = store.state.selectedKeys.length;
  selectionSummary.textContent =
    count === 0 ? 'All OmniPoint (global)' : `${count} key${count === 1 ? '' : 's'} selected`;

  document.querySelectorAll('.nav-item').forEach((item) => {
    item.classList.toggle('active', item.dataset.tab === store.state.activeTab);
  });

  renderProfiles();
  renderConnectionState();
  keyboardView.render();
  renderDeck();
}

store.subscribe(renderAll);
hid.subscribe(() => {
  renderConnectionState();
  if (store.state.activeTab === 'inspector') renderInspectorTab();
});

// Model switcher
modelSelect.addEventListener('change', () => {
  store.setModel(modelSelect.value);
  showToast(`Switched layout to ${modelSelect.options[modelSelect.selectedIndex].text}`, 'info');
});

// Nav rail tabs
document.querySelectorAll('.nav-item').forEach((btn) => {
  btn.addEventListener('click', () => store.setTab(btn.dataset.tab));
});

// Quick-select chips
document.querySelectorAll('[data-select]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const mode = btn.dataset.select;
    if (mode === 'wasd') store.setSelectedKeys(WASD_KEYS);
    else if (mode === 'gaming') store.setSelectedKeys(FPS_CLUSTER);
    else if (mode === 'modifiers') store.setSelectedKeys(MODIFIER_KEYS);
    else if (mode === 'all_omni') store.setSelectedKeys(getOmniKeys(store.state.modelId).map((k) => k.code));
    else if (mode === 'none') store.setSelectedKeys([]);
  });
});

async function syncFromKeyboard(silent = false) {
  if (!hid.isConnected || hid.transport !== 'bridge') {
    if (!silent) showToast('Connect via Local HID Bridge first.', 'warn');
    return;
  }
  try {
    const slotIdx = store.state.activeProfileIndex;
    const { keyUpdates, rapidTapEnabled } = await hid.readOnboardConfig(store.state.modelId, slotIdx);
    const profile = store.activeProfile;
    for (const [code, patch] of Object.entries(keyUpdates)) {
      if (profile.keys[code]) {
        profile.keys[code] = { ...profile.keys[code], ...patch };
      }
    }
    if (profile.socdPairs.length > 0) {
      profile.socdPairs[0].enabled = rapidTapEnabled;
    }
    store.emit();
    if (!silent) showToast(`Synced Config ${slotIdx + 1} from keyboard flash!`, 'success');
  } catch (err) {
    if (!silent) showToast(`Sync failed: ${err.message}`, 'warn');
  }
}

/* ==================== Bridge Device Picker Modal ==================== */
function scoreInterface(dev) {
  // Prefer writable vendor control interface (e.g. UsagePage 0xFFC0 with 65B Out / 513B Feat)
  let score = 0;
  if (dev.usagePage === 0xffc0) score += 100;
  else if (dev.isVendor) score += 60;
  if (dev.outputReportLength >= 64) score += 40;
  if (dev.featureReportLength >= 64) score += 35;
  if (dev.outputReportLength === 0 && dev.featureReportLength === 0) score -= 50;
  return score;
}

function isKeyboardDevice(group) {
  // Known Apex PID, name contains Apex/Keyboard, or exposes a standard keyboard HID collection (UsagePage 0x01, Usage 0x06)
  return group.some(
    (d) =>
      Boolean(d.detectedModelId) ||
      /apex|keyboard/i.test(d.productName || '') ||
      (d.usagePage === 0x0001 && d.usage === 0x0006)
  );
}

function deduplicateBridgeDevices(devices) {
  const byPid = new Map();
  for (const dev of devices) {
    const key = `${dev.vendorId}:${dev.productId}`;
    if (!byPid.has(key)) byPid.set(key, []);
    byPid.get(key).push(dev);
  }

  const deduped = [];
  for (const group of byPid.values()) {
    if (!isKeyboardDevice(group)) continue;
    const ranked = group.slice().sort((a, b) => scoreInterface(b) - scoreInterface(a));
    const best = ranked[0];
    deduped.push({
      ...best,
      interfaceCount: group.length,
    });
  }
  return deduped;
}

async function openBridgePicker() {
  bridgeModal.classList.remove('hidden');
  btnFallbackWebHid.classList.toggle('hidden', !hid.isWebHidSupported);
  bridgeDeviceList.innerHTML = `<div style="color:var(--text-secondary); padding:16px; text-align:center;">Scanning USB HID devices (SteelSeries VID 0x1038)...</div>`;

  try {
    const rawDevices = await hid.listBridgeDevices();
    const showAll = bridgeShowAllToggle.checked;
    const list = showAll
      ? rawDevices.slice().sort((a, b) => scoreInterface(b) - scoreInterface(a))
      : deduplicateBridgeDevices(rawDevices);

    if (list.length === 0) {
      bridgeDeviceList.innerHTML = `
        <div style="color:var(--text-secondary); padding:18px 12px; text-align:center; line-height:1.6;">
          <div style="font-weight:700; color:var(--text-primary); margin-bottom:4px;">No SteelSeries keyboards detected</div>
          <div>Plug in your Apex Pro via USB (or toggle <strong>Show all raw HID interfaces</strong> below) and click <strong>Rescan USB</strong>.</div>
        </div>
      `;
      return;
    }

    bridgeDeviceList.innerHTML = '';

    list.forEach((dev) => {
      const btn = document.createElement('button');
      const isControl = dev.isVendor && (dev.outputReportLength >= 64 || dev.featureReportLength >= 64);
      btn.className = `bridge-device-row ${isControl ? 'recommended' : ''}`;
      btn.innerHTML = `
        <div>
          <div class="bridge-dev-name">
            <span>${dev.productName || dev.knownName || 'SteelSeries HID Device'}</span>
            ${isControl ? '<span class="badge-rec">READY</span>' : ''}
          </div>
          <div class="bridge-dev-meta">
            PID ${dev.pidHex} · UsagePage ${dev.usagePageHex} · Feat ${dev.featureReportLength}B / Out ${dev.outputReportLength}B${
              dev.interfaceCount > 1 ? ` · Best of ${dev.interfaceCount} HID interfaces` : ''
            }
          </div>
        </div>
        <span class="chip-btn">Connect</span>
      `;
      btn.addEventListener('click', async () => {
        const res = hid.connectBridgeDevice(dev);
        if (res.detectedModelId) store.setModel(res.detectedModelId);
        bridgeModal.classList.add('hidden');
        showToast(`Connected to ${res.productName} via Local HID Bridge!`, 'success');
        await syncFromKeyboard(true);
      });
      bridgeDeviceList.appendChild(btn);
    });
  } catch (err) {
    bridgeDeviceList.innerHTML = `<div style="color:#fca5a5; padding:14px;">${err.message}</div>`;
  }
}

btnCloseBridgeModal.addEventListener('click', () => bridgeModal.classList.add('hidden'));
bridgeModal.addEventListener('click', (ev) => {
  if (ev.target === bridgeModal) bridgeModal.classList.add('hidden');
});
btnRescanBridge.addEventListener('click', openBridgePicker);
bridgeShowAllToggle.addEventListener('change', openBridgePicker);
btnFallbackWebHid.addEventListener('click', async () => {
  bridgeModal.classList.add('hidden');
  try {
    const res = await hid.connectWebHid();
    if (!res) return;
    if (res.detectedModelId) store.setModel(res.detectedModelId);
    showToast(`Connected to ${res.productName} via WebHID!`, 'success');
  } catch (err) {
    showToast(err.message || 'WebHID connection failed.', 'warn');
  }
});

// Check GitHub for updates
function isNewerSemver(latestTag, current) {
  const parse = (s) =>
    String(s || '')
      .trim()
      .replace(/^v/i, '')
      .split('.')
      .map((n) => parseInt(n, 10) || 0);
  const a = parse(latestTag);
  const b = parse(current);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = a[i] || 0;
    const y = b[i] || 0;
    if (x > y) return true;
    if (x < y) return false;
  }
  return false;
}

if (btnCheckUpdates) {
  btnCheckUpdates.addEventListener('click', async () => {
    const prevText = btnCheckUpdates.textContent;
    btnCheckUpdates.textContent = 'Checking...';
    btnCheckUpdates.disabled = true;
    try {
      const res = await fetch(GITHUB_RELEASES_API, { headers: { Accept: 'application/vnd.github+json' } });
      if (!res.ok) throw new Error(`GitHub API HTTP ${res.status}`);
      const data = await res.json();
      const latestTag = data.tag_name || '';
      const url = data.html_url || 'https://github.com/bobcodeemail/apexility/releases/latest';

      if (isNewerSemver(latestTag, APP_VERSION)) {
        btnCheckUpdates.textContent = `Update ${latestTag} Ready!`;
        btnCheckUpdates.classList.add('active');
        showToast(`New version ${latestTag} available on GitHub! Opening release page...`, 'success');
        window.open(url, '_blank', 'noopener');
      } else {
        btnCheckUpdates.textContent = `v${APP_VERSION} · Up to Date`;
        showToast(`You're on the latest version (v${APP_VERSION}).`, 'info');
      }
    } catch (err) {
      btnCheckUpdates.textContent = prevText;
      showToast(`Update check failed: ${err.message}`, 'warn');
    } finally {
      btnCheckUpdates.disabled = false;
    }
  });
}

// Connect / Disconnect USB (Bridge-first so Firefox works seamlessly!)
btnConnectHid.addEventListener('click', async () => {
  if (hid.isConnected) {
    await stopRgbStream();
    await hid.disconnect();
    showToast('Disconnected from USB keyboard.', 'info');
    return;
  }

  // Re-probe local bridge first
  const bridgeUp = await hid.probeBridge();
  if (bridgeUp) {
    openBridgePicker();
    return;
  }

  // Fallback to native Chromium WebHID if bridge isn't running
  try {
    const res = await hid.connectWebHid();
    if (!res) return;
    if (res.detectedModelId) store.setModel(res.detectedModelId);
    showToast(`Connected to ${res.productName} via WebHID!`, 'success');
  } catch (err) {
    showToast(err.message || 'Could not connect. Run start.bat to enable the Firefox HID Bridge.', 'warn');
  }
});

// Save to Keyboard
btnSaveKeyboard.addEventListener('click', async () => {
  try {
    await stopRgbStream();
    const liveMap = keyboardView.getLiveRgbMap();
    const res = await hid.flashProfile(store.state.modelId, store.activeProfile, liveMap);
    store.markSaved();
    if (!res.simulated && ['wave', 'breathe', 'orange_pulse'].includes(store.activeProfile.rgb?.mode)) {
      await startRgbStream();
    } else {
      await stopRgbStream();
    }
    if (res.simulated) {
      showToast(`Saved locally & simulated ${res.packetCount} HID frames (Demo Mode).`, 'info');
    } else {
      showToast(`Flashed ${res.packetCount} HID frames to keyboard!`, 'success');
    }
  } catch (err) {
    showToast(`Flash failed: ${err.message}`, 'warn');
  }
});

// Profile JSON import
importProfileInput.addEventListener('change', async (ev) => {
  const file = ev.target.files?.[0];
  if (!file) return;
  try {
    const text = await file.text();
    store.importProfileJson(text);
    showToast(`Imported profile "${store.activeProfile.name}"!`, 'success');
  } catch (err) {
    showToast(err.message || 'Failed to import JSON.', 'warn');
  } finally {
    importProfileInput.value = '';
  }
});

// Simulate Tap button
document.getElementById('btnSimTap').addEventListener('click', () => {
  visualizer.simulateTap();
});

// Live physical keyboard tester
liveKeyTestToggle.addEventListener('change', () => {
  store.state.liveKeyTest = liveKeyTestToggle.checked;
});

window.addEventListener('keydown', (ev) => {
  if (!store.state.liveKeyTest) return;
  if (['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
  keyboardView.setKeyPressed(ev.code, true);
  visualizer.triggerKeyPress(true);
});

window.addEventListener('keyup', (ev) => {
  if (!store.state.liveKeyTest) return;
  keyboardView.setKeyPressed(ev.code, false);
  visualizer.triggerKeyPress(false);
});

// Initial boot
hid.log('info', 'Apexility initialized. Probing Local HID Bridge (Firefox-compatible)...');
hid.probeBridge();
renderAll();
