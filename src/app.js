/**
 * OpenKeyboard — Main Application Controller
 */

import { AppStore, WASD_KEYS, FPS_CLUSTER, MODIFIER_KEYS, QUICK_PRESETS } from './state/store.js';
import { KEYBOARD_MODELS, getOmniKeys, findKeyDef } from './models/keyboards.js';
import { SteelSeriesHidDriver } from './hid/steelseriesHid.js';
import { KeyboardView } from './ui/keyboardView.js';
import { SwitchVisualizer } from './ui/switchVisualizer.js';
import {
  DEVICE_CATALOG,
  classifyHidInterface,
  groupSupportedKeyboards,
  buildVerificationIssueUrl,
} from './drivers/registry.js';
import { QMK_KEYCODES } from './drivers/viaDriver.js';
import {
  CODE_TO_CORSAIR_LED,
  EXTRA_MEDIA_LEDS,
  LIGHTEDGE_LEDS,
  DEFAULT_CORSAIR_GKEYS,
} from './drivers/corsairDriver.js';

const store = new AppStore();
const hid = new SteelSeriesHidDriver();

const CORSAIR_GKEY_STORAGE = 'openkeyboard.corsairGKeys';
let selectedCorsairGSlot = 'CorsairG1';
let corsairGKeyBindings = (() => {
  try {
    const raw = localStorage.getItem(CORSAIR_GKEY_STORAGE);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return { ...DEFAULT_CORSAIR_GKEYS, ...parsed };
    }
  } catch {
    // ignore
  }
  return { ...DEFAULT_CORSAIR_GKEYS };
})();

function saveCorsairGKeysLocal() {
  try {
    localStorage.setItem(CORSAIR_GKEY_STORAGE, JSON.stringify(corsairGKeyBindings));
  } catch {
    // ignore
  }
}

async function syncCorsairGKeysToBridge() {
  if (!hid.bridgeAvailable) return;
  const arr = [
    corsairGKeyBindings.CorsairG1 || 0x0068,
    corsairGKeyBindings.CorsairG2 || 0x0069,
    corsairGKeyBindings.CorsairG3 || 0x006a,
    corsairGKeyBindings.CorsairG4 || 0x006b,
    corsairGKeyBindings.CorsairG5 || 0x006c,
    corsairGKeyBindings.CorsairG6 || 0x006d,
  ];
  try {
    await fetch(`${hid.bridgeUrl}/api/corsair/gkeys`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        path: hid.transport === 'bridge' && hid.activeDriver === 'corsair' ? hid.bridgeDevice?.path || '' : '',
        bindings: arr,
      }),
    });
  } catch {
    // ignore if bridge offline
  }
}

async function initConnectedCorsair() {
  store.setTab('rgb');
  await hid.probeCorsairKeyboard().catch(() => {});
  await hid.sendRgbOnly(store.state.modelId, store.activeProfile, keyboardView.getLiveRgbMap(), true).catch(() => {});
  await syncCorsairGKeysToBridge();
}

// DOM references
const activeKeyboardName = document.getElementById('activeKeyboardName');
const activeKeyboardModeTag = document.getElementById('activeKeyboardModeTag');
const profileBar = document.getElementById('profileBar');
const connectionBadge = document.getElementById('connectionBadge');
const connectionLabel = document.getElementById('connectionLabel');
const btnConnectHid = document.getElementById('btnConnectHid');
const btnConnectText = document.getElementById('btnConnectText');
const btnCheckUpdates = document.getElementById('btnCheckUpdates');
const btnVerifyDevice = document.getElementById('btnVerifyDevice');
const btnSaveKeyboard = document.getElementById('btnSaveKeyboard');
const btnSaveText = document.getElementById('btnSaveText');

const APP_VERSION = '0.9.8';
const VERSION_MANIFEST_URL = 'https://raw.githubusercontent.com/bobcodeemail/OpenKeyboard/main/version.json';
const GITHUB_RELEASES_API = 'https://api.github.com/repos/bobcodeemail/OpenKeyboard/releases/latest';
const landingScreen = document.getElementById('landingScreen');
const downloadScreen = document.getElementById('downloadScreen');
const devicesScreen = document.getElementById('devicesScreen');
const donateScreen = document.getElementById('donateScreen');
const appShell = document.getElementById('app');
const controlDeck = document.querySelector('.control-deck');
const deckVisualizer = document.querySelector('.deck-visualizer');
const btnBackHome = document.getElementById('btnBackHome');
const btnTopHome = document.getElementById('btnTopHome');
const btnTopDownload = document.getElementById('btnTopDownload');
const btnNavDevices = document.getElementById('btnNavDevices');
const btnFooterDevices = document.getElementById('btnFooterDevices');
const btnHeroGetBridge = document.getElementById('btnHeroGetBridge');
const btnNavDownload = document.getElementById('btnNavDownload');
const btnNavDonate = document.getElementById('btnNavDonate');
const btnDlLogoHome = document.getElementById('btnDlLogoHome');
const btnDlBackHome = document.getElementById('btnDlBackHome');
const btnDlDevices = document.getElementById('btnDlDevices');
const btnDlDonate = document.getElementById('btnDlDonate');
const btnDlOpenApp = document.getElementById('btnDlOpenApp');
const btnDlHeroOpenApp = document.getElementById('btnDlHeroOpenApp');
const btnDevLogoHome = document.getElementById('btnDevLogoHome');
const btnDevBackHome = document.getElementById('btnDevBackHome');
const btnDevDownload = document.getElementById('btnDevDownload');
const btnDevDonate = document.getElementById('btnDevDonate');
const btnDevTryDemo = document.getElementById('btnDevTryDemo');
const btnDonLogoHome = document.getElementById('btnDonLogoHome');
const btnDonBackHome = document.getElementById('btnDonBackHome');
const btnDonDevices = document.getElementById('btnDonDevices');
const btnDonDownload = document.getElementById('btnDonDownload');
const btnDonOpenApp = document.getElementById('btnDonOpenApp');
const btnDonHeroApp = document.getElementById('btnDonHeroApp');
const btnDonViewDevices = document.getElementById('btnDonViewDevices');
const deviceSearchInput = document.getElementById('deviceSearchInput');
const deviceFilterPills = document.getElementById('deviceFilterPills');
const devicesCatalogGrid = document.getElementById('devicesCatalogGrid');
const bridgeSha256El = document.getElementById('bridgeSha256');
const btnCopyHash = document.getElementById('btnCopyHash');
const btnLandingOpenApp = document.getElementById('btnLandingOpenApp');
const btnHeroConnect = document.getElementById('btnHeroConnect');
const btnHeroDemo = document.getElementById('btnHeroDemo');
const landingBridgePill = document.getElementById('landingBridgePill');
const landingBridgeText = document.getElementById('landingBridgeText');
const landingDetectedWrap = document.getElementById('landingDetectedWrap');
const landingDetectedList = document.getElementById('landingDetectedList');
const kbCarouselTrack = document.getElementById('kbCarouselTrack');
const carouselActiveName = document.getElementById('carouselActiveName');
const carouselActiveBadge = document.getElementById('carouselActiveBadge');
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
const verifyModal = document.getElementById('verifyModal');
const verifyDeviceInfo = document.getElementById('verifyDeviceInfo');
const btnCloseVerifyModal = document.getElementById('btnCloseVerifyModal');
const btnCancelVerify = document.getElementById('btnCancelVerify');
const btnSubmitVerify = document.getElementById('btnSubmitVerify');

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

function showToast(message, type = 'info', durationMs = 3400) {
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  const textSpan = document.createElement('span');
  textSpan.textContent = message;
  el.appendChild(textSpan);

  const dismiss = () => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(6px)';
    el.style.transition = 'all 0.2s ease';
    setTimeout(() => el.remove(), 220);
  };

  if (durationMs === 0 || durationMs >= 6000) {
    const closeBtn = document.createElement('button');
    closeBtn.className = 'toast-close';
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', 'Dismiss notification');
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', dismiss);
    el.appendChild(closeBtn);
  }

  toastContainer.appendChild(el);
  if (durationMs > 0) {
    setTimeout(dismiss, durationMs);
  }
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
    const drv = (hid.activeDriver || 'hid').toUpperCase();
    connectionLabel.textContent = `${hid.connectedName || 'Keyboard'} (${drv} · ${via})`;
    btnConnectText.textContent = 'Disconnect';

    const status = hid.activeDeviceMeta?.status || 'untested';
    if (btnVerifyDevice) {
      btnVerifyDevice.classList.remove('hidden');
      if (status === 'verified') {
        btnVerifyDevice.textContent = '✓ Verified · Report Issue';
        btnVerifyDevice.classList.remove('verify-pill');
      } else {
        btnVerifyDevice.textContent = '⚠ Testing · Verify / Report';
        btnVerifyDevice.classList.add('verify-pill');
      }
    }
    if (btnSaveKeyboard && btnSaveText) {
      btnSaveKeyboard.className = 'btn btn-primary';
      btnSaveKeyboard.disabled = false;
      btnSaveText.textContent = 'Save to Keyboard';
      btnSaveKeyboard.title = 'Save active profile to keyboard onboard memory';
    }
    if (activeKeyboardModeTag) {
      activeKeyboardModeTag.textContent = 'USB';
      activeKeyboardModeTag.classList.add('live');
    }
  } else if (hid.bridgeAvailable) {
    connectionBadge.className = 'conn-badge demo';
    connectionLabel.textContent = 'Bridge Ready · Demo';
    btnConnectText.textContent = 'Connect USB';
    if (btnVerifyDevice) btnVerifyDevice.classList.add('hidden');
    if (btnSaveKeyboard && btnSaveText) {
      btnSaveKeyboard.className = 'btn btn-demo-muted';
      btnSaveKeyboard.disabled = true;
      btnSaveText.textContent = 'Simulate Flash (Demo)';
      btnSaveKeyboard.title = 'Connect a USB keyboard to flash real hardware (currently in Demo Mode)';
    }
    if (activeKeyboardModeTag) {
      activeKeyboardModeTag.textContent = 'DEMO';
      activeKeyboardModeTag.classList.remove('live');
    }
  } else {
    connectionBadge.className = 'conn-badge demo';
    connectionLabel.textContent = hid.isWebHidSupported ? 'Demo Mode' : 'Demo (Get Bridge)';
    btnConnectText.textContent = 'Connect USB';
    if (btnVerifyDevice) btnVerifyDevice.classList.add('hidden');
    if (btnSaveKeyboard && btnSaveText) {
      btnSaveKeyboard.className = 'btn btn-demo-muted';
      btnSaveKeyboard.disabled = true;
      btnSaveText.textContent = 'Simulate Flash (Demo)';
      btnSaveKeyboard.title = 'Connect a USB keyboard to flash real hardware (currently in Demo Mode)';
    }
    if (activeKeyboardModeTag) {
      activeKeyboardModeTag.textContent = 'DEMO';
      activeKeyboardModeTag.classList.remove('live');
    }
  }
}

/* ==================== Tab Panels ==================== */
function renderDeck() {
  const tab = store.state.activeTab;
  const sel = store.state.selectedKeys;
  const cfg = store.getTargetConfig();

  const scopeLabel =
    sel.length === 0
      ? 'All Keys (no keys selected)'
      : sel.length === 1
      ? `Key: ${findKeyDef(store.state.modelId, sel[0])?.label || sel[0]}`
      : `${sel.length} Selected Keys`;

  visTargetLabel.textContent = scopeLabel;
  visualizer.setConfig(cfg);

  // Only show the switch travel telemetry panel on tabs where switch depth is relevant
  const showTelemetry = tab === 'actuation' || tab === 'rapid_trigger';
  if (deckVisualizer) deckVisualizer.classList.toggle('hidden', !showTelemetry);
  if (controlDeck) controlDeck.classList.toggle('single-col', !showTelemetry);

  if (tab === 'actuation') renderActuationTab(cfg, scopeLabel);
  else if (tab === 'rapid_trigger') renderRapidTriggerTab(cfg, scopeLabel);
  else if (tab === 'socd') renderSocdTab();
  else if (tab === 'rgb') renderRgbTab(cfg, scopeLabel);
  else if (tab === 'keymap') renderKeymapTab(scopeLabel);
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
  const stats = store.getSelectionStats();
  const tierLabel = (mm) =>
    mm <= 0.4 ? 'Hair-Trigger Esports' : mm <= 1.5 ? 'Fast Gaming' : mm <= 2.4 ? 'Balanced' : 'Deep Anti-Mistype';

  const badgeText = stats.actMixed
    ? `Mixed (${stats.actMin.toFixed(1)}–${stats.actMax.toFixed(1)} mm)`
    : `${cfg.actuation.toFixed(1)} mm`;

  deckPrimary.innerHTML = `
    <div class="panel-header">
      <div>
        <h2 class="panel-title">Actuation Point</h2>
        <p class="panel-subtitle">Adjust how far down a key travels before registering · <strong>${scopeLabel}</strong></p>
      </div>
      <span id="actValBadge" class="value-badge">${badgeText}</span>
    </div>

    ${
      stats.actMixed
        ? `<div id="actMixedNotice" class="mixed-notice">Selected keys have different depths (${stats.actMin.toFixed(1)} mm – ${stats.actMax.toFixed(1)} mm). Adjusting the slider or clicking a preset will set all ${stats.count} selected keys to the same value.</div>`
        : ''
    }

    <div class="control-card">
      <div class="control-row">
        <span class="micro-label">MAGNETIC ACTUATION DEPTH (0.1 MM – 4.0 MM)</span>
        <span id="actTierLabel" class="mono" style="font-size:11px; color:var(--text-secondary)">
          ${stats.actMixed ? 'Mixed Selection' : tierLabel(cfg.actuation)}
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
              `<button class="chip-btn ${!stats.actMixed && Math.abs(cfg.actuation - v) < 0.05 ? 'active' : ''}" data-act-preset="${v}">${v.toFixed(1)}mm</button>`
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
        <button id="quickRtToggle" class="switch-btn ${!stats.rtMixed && cfg.rapidTrigger ? 'on' : ''}" aria-label="Toggle Rapid Trigger"></button>
      </div>
    </div>
  `;

  const slider = document.getElementById('actuationSlider');
  const actValBadge = document.getElementById('actValBadge');
  const actTierLabel = document.getElementById('actTierLabel');

  slider.addEventListener('input', () => {
    const val = parseFloat(slider.value);
    // Update state without tearing down the DOM slider while dragging!
    store.updateSelectedKeys({ actuation: val }, true);
    if (actValBadge) actValBadge.textContent = `${val.toFixed(1)} mm`;
    if (actTierLabel) actTierLabel.textContent = tierLabel(val);
    const mixedBanner = document.getElementById('actMixedNotice');
    if (mixedBanner) mixedBanner.remove();
    dirtyDot.classList.remove('hidden');
    deckPrimary.querySelectorAll('[data-act-preset]').forEach((b) => {
      b.classList.toggle('active', Math.abs(parseFloat(b.dataset.actPreset) - val) < 0.05);
    });
    keyboardView.updateKeys();
    keyboardView.updateOled();
    visualizer.setConfig(store.getTargetConfig());
    scheduleLiveActuation();
  });

  slider.addEventListener('change', () => {
    store.persist();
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
  const stats = store.getSelectionStats();
  const rtBadge = stats.rtMixed
    ? 'Mixed (On / Off)'
    : !cfg.rapidTrigger
    ? 'OFF'
    : stats.rtSensMixed
    ? `Mixed (${stats.rtSensMin.toFixed(2)}–${stats.rtSensMax.toFixed(2)} mm)`
    : `${cfg.rtSensitivity.toFixed(2)} mm`;

  deckPrimary.innerHTML = `
    <div class="panel-header">
      <div>
        <h2 class="panel-title">Rapid Trigger</h2>
        <p class="panel-subtitle">Eliminate fixed reset delay for instant counter-strafing · <strong>${scopeLabel}</strong></p>
      </div>
      <span id="rtValBadge" class="value-badge cyan">${rtBadge}</span>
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
        <span id="rtSensText" class="mono" style="color:var(--cyan); font-weight:700;">${cfg.rtSensitivity.toFixed(2)} mm</span>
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
  const rtValBadge = document.getElementById('rtValBadge');
  const rtSensText = document.getElementById('rtSensText');
  sensSlider.addEventListener('input', () => {
    const val = parseFloat(sensSlider.value);
    store.updateSelectedKeys({ rtSensitivity: val, rtReleaseSensitivity: val }, true);
    if (rtValBadge && cfg.rapidTrigger) rtValBadge.textContent = `${val.toFixed(2)} mm`;
    if (rtSensText) rtSensText.textContent = `${val.toFixed(2)} mm`;
    dirtyDot.classList.remove('hidden');
    keyboardView.updateKeys();
    visualizer.setConfig(store.getTargetConfig());
  });
  sensSlider.addEventListener('change', () => {
    store.persist();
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
    const cleanSec = (rgb.secondaryColor || '#00d2ff').replace('#', '');
    const sr = parseInt(cleanSec.slice(0, 2), 16) || 0;
    const sg = parseInt(cleanSec.slice(2, 4), 16) || 210;
    const sb = parseInt(cleanSec.slice(4, 6), 16) || 255;

    if (hid.activeDriver === 'corsair') {
      if (!hid.corsairInitialized) {
        await hid.sendRgbOnly(store.state.modelId, store.activeProfile, keyboardView.getLiveRgbMap(), true).catch(() => {});
      }
      const keys = [];
      const seenLeds = new Set();
      for (const [code, ledIdx] of Object.entries(CODE_TO_CORSAIR_LED)) {
        if (seenLeds.has(ledIdx)) continue;
        seenLeds.add(ledIdx);
        const pos = keyboardView.keyPositions.get(code) || { col: 0 };
        keys.push({ led: ledIdx, col: pos.col });
      }
      // Include ISO mirrors, media buttons, and 19-LED LightEdge bar in spatial column order
      for (const isoLed of [16, 114]) {
        if (!seenLeds.has(isoLed)) { seenLeds.add(isoLed); keys.push({ led: isoLed, col: isoLed === 114 ? 2 : 13 }); }
      }
      for (const mLed of EXTRA_MEDIA_LEDS) {
        if (!seenLeds.has(mLed)) { seenLeds.add(mLed); keys.push({ led: mLed, col: 18 }); }
      }
      LIGHTEDGE_LEDS.forEach((eLed, idx) => {
        if (!seenLeds.has(eLed)) { seenLeds.add(eLed); keys.push({ led: eLed, col: idx * 1.2 }); }
      });

      try {
        const cRes = await fetch(`${hid.bridgeUrl}/api/rgb/stream`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            path: hid.bridgeDevice.path,
            driver: 'corsair',
            pid: hid.bridgeDevice.productId || 0x1b2d,
            mode: rgb.mode,
            brightness: rgb.brightness ?? 100,
            speed: rgb.speed ?? 50,
            r, g, b, sr, sg, sb,
            keys,
          }),
        });
        if (cRes.ok) {
          hid.log('info', `Started native Corsair 24-bit RGB animation (${rgb.mode} @ 22 FPS — runs in background tray!).`);
          return;
        }
      } catch {
        // Fall through to JS frame streamer if running an older Bridge build
      }
    } else {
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
          driver: 'steelseries',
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
        <span id="rgbBrightVal" class="mono" style="font-size:11.5px; color:var(--text-primary);">${rgb.brightness}%</span>
      </div>
      <input id="rgbBrightSlider" type="range" min="0" max="100" step="5" value="${rgb.brightness}" class="range-slider" />

      <div class="control-row" style="margin-top:4px;">
        <span class="micro-label">ANIMATION SPEED</span>
        <span id="rgbSpeedVal" class="mono" style="font-size:11.5px; color:var(--text-primary);">${rgb.speed}%</span>
      </div>
      <input id="rgbSpeedSlider" type="range" min="10" max="100" step="5" value="${rgb.speed}" class="range-slider cyan" />

      <div style="margin-top:8px; padding:9px 11px; border-radius:8px; background:rgba(255,255,255,0.03); border:1px solid var(--border-subtle); font-size:11.5px; color:var(--text-secondary); line-height:1.5;">
        <strong style="color:var(--text-primary);">Note:</strong> Animated lighting effects (Rainbow Wave, Breathing, Orange Pulse) only run while the <strong>OpenKeyboard Bridge</strong> app is downloaded and running in the tray. Static per-key colors work directly in the browser.
      </div>
    </div>
  `;

  async function applyRgbToHardwareLive(silent = false) {
    if (!hid.isConnected) return;
    try {
      const mode = store.activeProfile.rgb?.mode || 'static';
      const liveMap = keyboardView.getLiveRgbMap();
      const res = await hid.sendRgbOnly(store.state.modelId, store.activeProfile, liveMap, silent);
      if (!res.simulated && ['wave', 'breathe', 'orange_pulse'].includes(mode)) {
        await startRgbStream();
        if (!silent) showToast(`Streaming live "${mode}" animation to keyboard!`, 'success');
      } else {
        await stopRgbStream();
        if (!silent) showToast('Sent live Per-Key RGB frame to keyboard!', 'success');
      }
    } catch (err) {
      if (!silent) showToast(`RGB send failed: ${err.message}`, 'warn');
    }
  }

  deckPrimary.querySelectorAll('[data-rgb-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.updateRgb({ mode: btn.dataset.rgbMode });
      applyRgbToHardwareLive(true);
    });
  });

  const colorPicker = document.getElementById('rgbColorPicker');
  colorPicker.addEventListener('input', () => {
    store.updateSelectedKeys({ color: colorPicker.value }, true);
    store.updateRgb({ primaryColor: colorPicker.value }, true);
    dirtyDot.classList.remove('hidden');
    keyboardView.updateKeys();
  });
  colorPicker.addEventListener('change', () => store.persist());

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
  const rgbBrightVal = document.getElementById('rgbBrightVal');
  brightSlider.addEventListener('input', () => {
    const v = parseInt(brightSlider.value, 10);
    store.updateRgb({ brightness: v }, true);
    if (rgbBrightVal) rgbBrightVal.textContent = `${v}%`;
    dirtyDot.classList.remove('hidden');
    keyboardView.updateKeys();
  });
  brightSlider.addEventListener('change', () => store.persist());

  const speedSlider = document.getElementById('rgbSpeedSlider');
  const rgbSpeedVal = document.getElementById('rgbSpeedVal');
  speedSlider.addEventListener('input', () => {
    const v = parseInt(speedSlider.value, 10);
    store.updateRgb({ speed: v }, true);
    if (rgbSpeedVal) rgbSpeedVal.textContent = `${v}%`;
    dirtyDot.classList.remove('hidden');
  });
  speedSlider.addEventListener('change', () => store.persist());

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

let selectedViaLayer = 0;
let selectedViaKeycode = 0x0004; // KC_A
let selectedViaCat = 'all';

function categorizeKeycode(k) {
  const c = k.code;
  if (c >= 0x0004 && c <= 0x001d) return 'letters';
  if (c >= 0x001e && c <= 0x0027) return 'numbers';
  if ((c >= 0x003a && c <= 0x0045) || (c >= 0x0068 && c <= 0x0073)) return 'function';
  if (c >= 0x00e0 && c <= 0x00e7) return 'modifiers';
  if (c >= 0x0049 && c <= 0x0052) return 'navigation';
  return 'special';
}

function renderKeymapTab(scopeLabel) {
  const isVia = hid.isConnected && hid.activeDriver === 'via';
  const isCorsairG = store.state.modelId === 'corsair_k95_platinum' || (hid.isConnected && hid.activeDriver === 'corsair');
  if (isCorsairG && store.state.selectedKeys.length === 1 && /^CorsairG[1-6]$/.test(store.state.selectedKeys[0])) {
    selectedCorsairGSlot = store.state.selectedKeys[0];
  }
  const activeKcObj = QMK_KEYCODES.find((k) => k.code === selectedViaKeycode) || QMK_KEYCODES[0];
  const gSlotShort = selectedCorsairGSlot.replace('Corsair', '');

  deckPrimary.innerHTML = `
    <div class="panel-header">
      <div>
        <h2 class="panel-title">${isCorsairG ? 'Programmable G-Keys &amp; Keymap' : 'Keymap &amp; Layers (VIA / QMK)'}</h2>
        <p class="panel-subtitle">${
          isCorsairG
            ? 'Bind Corsair G1–G6 macro keys (active while OpenKeyboard Bridge runs in the tray)'
            : `Remap keys live on VIA / Vial / QMK keyboards · <strong>${scopeLabel}</strong>`
        }</p>
      </div>
      ${isCorsairG ? '' : '<button id="btnProbeVia" class="btn btn-secondary">Probe VIA Info</button>'}
    </div>

    ${
      isCorsairG
        ? `
    <div class="control-card" style="margin-bottom:10px;">
      <div class="control-row" style="flex-wrap:wrap; gap:8px;">
        <span class="micro-label">CORSAIR PROGRAMMABLE G-KEYS (G1–G6)</span>
        <span style="font-size:11px; color:var(--text-muted);">Click a G-key below, choose any key tile, then click <strong>Bind to ${gSlotShort}</strong></span>
      </div>
      <div class="preset-strip" style="margin-top:6px;">
        ${['CorsairG1', 'CorsairG2', 'CorsairG3', 'CorsairG4', 'CorsairG5', 'CorsairG6']
          .map((gCode, idx) => {
            const boundKc = corsairGKeyBindings[gCode] || (0x0068 + idx);
            const boundLabel = QMK_KEYCODES.find((k) => k.code === boundKc)?.label || `0x${boundKc.toString(16).toUpperCase()}`;
            return `<button class="chip-btn ${selectedCorsairGSlot === gCode ? 'active' : ''}" data-gkey-slot="${gCode}"><strong>G${idx + 1}</strong> → ${boundLabel}</button>`;
          })
          .join('')}
      </div>
    </div>`
        : ''
    }

    <div class="control-card">
      ${
        isCorsairG
          ? ''
          : `<div class="control-row" style="flex-wrap:wrap; gap:10px;">
        <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
          <span class="micro-label" style="margin-right:4px;">LAYER</span>
          ${[0, 1, 2, 3]
            .map(
              (l) =>
                `<button class="chip-btn ${selectedViaLayer === l ? 'active' : ''}" data-via-layer="${l}">Layer ${l}${l === 0 ? ' (Base)' : l === 1 ? ' (Fn)' : ''}</button>`
            )
            .join('')}
        </div>
        <div style="display:flex; align-items:center; gap:8px;">
          <label class="micro-label" for="viaRowInp">ROW</label>
          <input id="viaRowInp" type="number" min="0" max="15" value="0" class="select-pill" style="width:54px;" />
          <label class="micro-label" for="viaColInp">COL</label>
          <input id="viaColInp" type="number" min="0" max="20" value="0" class="select-pill" style="width:54px;" />
        </div>
      </div>`
      }

      <div class="control-row" style="flex-wrap:wrap; gap:8px; margin-top:4px;">
        <div class="preset-strip" id="viaCatTabs">
          ${[
            { id: 'all', label: 'All' },
            { id: 'letters', label: 'Letters' },
            { id: 'numbers', label: 'Numbers' },
            { id: 'modifiers', label: 'Modifiers' },
            { id: 'navigation', label: 'Nav & Arrows' },
            { id: 'function', label: 'F-Keys' },
            { id: 'special', label: 'Special' },
          ]
            .map((cat) => `<button class="chip-btn ${selectedViaCat === cat.id ? 'active' : ''}" data-via-cat="${cat.id}">${cat.label}</button>`)
            .join('')}
        </div>
        <input id="viaSearchInp" type="search" class="hex-input" style="max-width:210px;" placeholder="Filter keys..." />
      </div>

      <div id="viaKeycodeGrid" class="keymap-picker-grid"></div>

      <div class="control-row" style="flex-wrap:wrap; margin-top:4px; padding-top:8px; border-top:1px solid var(--border-subtle);">
        <div style="font-size:12px; color:var(--text-secondary);">
          Selected keycode: <strong id="viaSelectedLabel" style="color:var(--text-primary);">${activeKcObj.label}</strong>
          <span class="mono" style="color:var(--text-muted); margin-left:6px;">0x${activeKcObj.code.toString(16).padStart(4, '0').toUpperCase()}</span>
        </div>
        ${
          isCorsairG
            ? `<button id="btnBindCorsairGKey" class="btn btn-primary">Bind to ${gSlotShort}</button>`
            : `<button id="btnApplyViaKey" class="btn ${isVia ? 'btn-primary' : 'btn-demo-muted'}" ${isVia ? '' : 'disabled title="Connect a VIA / QMK keyboard via USB to write live keymaps"'}>${isVia ? 'Write Keycode Live' : 'Simulate Keycode (Demo)'}</button>`
        }
      </div>
      <div style="font-size:11px; color:var(--text-muted);">
        ${
          isCorsairG
            ? 'Hardware Profile, Brightness, and Win-Lock buttons stay active natively. G1–G6 emit your bound keys across Windows while OpenKeyboard-Bridge.exe is running in the tray.'
            : isVia
            ? 'Connected to a VIA/QMK Raw HID keyboard (UsagePage 0xFF60). Changes apply immediately.'
            : 'Connect any VIA / Vial / Keychron QMK keyboard via USB to write live keymaps.'
        }
      </div>
    </div>
  `;

  const gridEl = document.getElementById('viaKeycodeGrid');
  const searchEl = document.getElementById('viaSearchInp');
  const selLabelEl = document.getElementById('viaSelectedLabel');

  function renderKeycodeTiles() {
    const q = (searchEl?.value || '').trim().toLowerCase();
    const list = QMK_KEYCODES.filter((k) => {
      if (selectedViaCat !== 'all' && categorizeKeycode(k) !== selectedViaCat) return false;
      if (q && !k.label.toLowerCase().includes(q) && !k.code.toString(16).includes(q)) return false;
      return true;
    });
    gridEl.innerHTML = list
      .map(
        (k) => `
          <button class="keymap-tile ${k.code === selectedViaKeycode ? 'active' : ''}" data-kc="${k.code}">
            <span>${k.label}</span>
            <span class="keymap-tile-hex">0x${k.code.toString(16).padStart(4, '0').toUpperCase()}</span>
          </button>
        `
      )
      .join('');
    gridEl.querySelectorAll('[data-kc]').forEach((tile) => {
      tile.addEventListener('click', () => {
        selectedViaKeycode = parseInt(tile.dataset.kc, 10) || 0;
        const found = QMK_KEYCODES.find((x) => x.code === selectedViaKeycode);
        if (selLabelEl && found) selLabelEl.textContent = found.label;
        renderKeycodeTiles();
      });
    });
  }

  renderKeycodeTiles();
  if (searchEl) searchEl.addEventListener('input', renderKeycodeTiles);

  deckPrimary.querySelectorAll('[data-via-layer]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedViaLayer = parseInt(btn.dataset.viaLayer, 10) || 0;
      deckPrimary.querySelectorAll('[data-via-layer]').forEach((b) => b.classList.toggle('active', b === btn));
    });
  });

  deckPrimary.querySelectorAll('[data-via-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedViaCat = btn.dataset.viaCat;
      deckPrimary.querySelectorAll('[data-via-cat]').forEach((b) => b.classList.toggle('active', b === btn));
      renderKeycodeTiles();
    });
  });

  deckPrimary.querySelectorAll('[data-gkey-slot]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedCorsairGSlot = btn.dataset.gkeySlot;
      selectedViaKeycode = corsairGKeyBindings[selectedCorsairGSlot] || 0x0068;
      renderKeymapTab(scopeLabel);
    });
  });

  const btnBindG = document.getElementById('btnBindCorsairGKey');
  if (btnBindG) {
    btnBindG.addEventListener('click', async () => {
      corsairGKeyBindings[selectedCorsairGSlot] = selectedViaKeycode;
      saveCorsairGKeysLocal();
      await syncCorsairGKeysToBridge();
      const found = QMK_KEYCODES.find((x) => x.code === selectedViaKeycode);
      const shortG = selectedCorsairGSlot.replace('Corsair', '');
      showToast(
        hid.bridgeAvailable
          ? `Bound ${shortG} → ${found?.label || 'Key'} (live in OpenKeyboard Bridge)!`
          : `Saved ${shortG} → ${found?.label || 'Key'} (run OpenKeyboard-Bridge.exe for OS-wide G-key output).`,
        'success'
      );
      renderKeymapTab(scopeLabel);
    });
  }

  const probeBtn = document.getElementById('btnProbeVia');
  if (probeBtn) {
    probeBtn.addEventListener('click', async () => {
      if (!hid.isConnected || hid.activeDriver !== 'via') {
        showToast('Connect a VIA/QMK keyboard first to probe VIA protocol version.', 'warn');
        return;
      }
      try {
        await hid.probeViaKeyboard();
        showToast('Probed VIA protocol & layer count — check WebHID Log for RX bytes!', 'success');
      } catch (err) {
        showToast(`VIA probe failed: ${err.message}`, 'warn');
      }
    });
  }

  const applyViaBtn = document.getElementById('btnApplyViaKey');
  if (applyViaBtn) {
    applyViaBtn.addEventListener('click', async () => {
      const layer = selectedViaLayer;
      const row = parseInt(document.getElementById('viaRowInp').value, 10) || 0;
      const col = parseInt(document.getElementById('viaColInp').value, 10) || 0;
      const kc = selectedViaKeycode;
      try {
        const res = await hid.sendViaKeycode(layer, row, col, kc);
        showToast(
          res.simulated
            ? `Simulated VIA keymap write L${layer} (${row},${col}) in Demo Mode.`
            : `Sent VIA keycode 0x${kc.toString(16).toUpperCase()} to Layer ${layer} (${row},${col})!`,
          res.simulated ? 'info' : 'success'
        );
      } catch (err) {
        showToast(`VIA keycode write failed: ${err.message}`, 'warn');
      }
    });
  }
}

function renderPresetsTab() {
  deckPrimary.innerHTML = `
    <div class="panel-header">
      <div>
        <h2 class="panel-title">Pro Presets &amp; Profile Backup</h2>
        <p class="panel-subtitle">Apply tuned templates to <strong>${store.activeProfile.name}</strong> or share profiles as JSON.</p>
      </div>
      <div style="display:flex; gap:8px; flex-wrap:wrap;">
        <button id="btnCopyPreset" class="btn btn-secondary">Copy Preset</button>
        <button id="btnPastePreset" class="btn btn-secondary">Paste Preset</button>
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

  document.getElementById('btnCopyPreset').addEventListener('click', async () => {
    const json = store.exportActiveProfile();
    try {
      await navigator.clipboard.writeText(json);
      showToast('Copied active profile JSON to clipboard — paste it anywhere to share!', 'success', 4200);
    } catch {
      showToast('Clipboard blocked by browser — use Export JSON instead.', 'warn');
    }
  });

  document.getElementById('btnPastePreset').addEventListener('click', async () => {
    let text = '';
    try {
      text = await navigator.clipboard.readText();
    } catch {
      text = window.prompt('Paste an OpenKeyboard profile JSON below:') || '';
    }
    if (!text.trim()) {
      showToast('Clipboard was empty. Copy a shared OpenKeyboard preset JSON first.', 'info');
      return;
    }
    try {
      store.importProfileJson(text);
      showToast(`Loaded shared preset "${store.activeProfile.name}"!`, 'success');
    } catch (err) {
      showToast(err.message || 'Clipboard does not contain a valid OpenKeyboard preset JSON.', 'warn', 5000);
    }
  });

  document.getElementById('btnExportJson').addEventListener('click', () => {
    const json = store.exportActiveProfile();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `openkeyboard-${store.activeProfile.name.toLowerCase().replace(/\s+/g, '-')}.json`;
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
  const model = KEYBOARD_MODELS[store.state.modelId] || KEYBOARD_MODELS.apex_pro_mini;
  if (activeKeyboardName) {
    activeKeyboardName.textContent =
      (hid.isConnected && hid.connectedName) ||
      store.state.activeKeyboardName ||
      model.name;
  }
  dirtyDot.classList.toggle('hidden', !store.state.dirty);

  const count = store.state.selectedKeys.length;
  selectionSummary.textContent =
    count === 0 ? 'All Keys (global)' : `${count} key${count === 1 ? '' : 's'} selected`;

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

// (Keyboard layout automatically follows the connected or chosen keyboard)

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

/* ==================== Device Verification / Report Modal ==================== */
function openVerifyModal() {
  const dev = hid.activeDeviceMeta;
  if (!dev) {
    showToast('Connect a USB keyboard first to submit a verification report.', 'warn');
    return;
  }
  verifyDeviceInfo.innerHTML = `
    <div style="display:flex; align-items:center; justify-content:space-between; gap:8px;">
      <strong>${dev.displayName || dev.productName || 'USB Keyboard'}</strong>
      <span class="${dev.status === 'verified' ? 'badge-verified' : 'badge-untested'}">${dev.status === 'verified' ? 'VERIFIED' : 'TESTING'}</span>
    </div>
    <div class="mono" style="font-size:11px; color:var(--text-secondary);">
      VID:PID ${dev.vidPid} · Driver: ${(dev.driver || 'unknown').toUpperCase()} · UsagePage ${dev.usagePageHex}
    </div>
  `;
  verifyModal.classList.remove('hidden');
}

if (btnVerifyDevice) btnVerifyDevice.addEventListener('click', openVerifyModal);
if (btnCloseVerifyModal) btnCloseVerifyModal.addEventListener('click', () => verifyModal.classList.add('hidden'));
if (btnCancelVerify) btnCancelVerify.addEventListener('click', () => verifyModal.classList.add('hidden'));
if (verifyModal) {
  verifyModal.addEventListener('click', (ev) => {
    if (ev.target === verifyModal) verifyModal.classList.add('hidden');
  });
}
if (btnSubmitVerify) {
  btnSubmitVerify.addEventListener('click', () => {
    const url = buildVerificationIssueUrl({
      device: hid.activeDeviceMeta,
      appVersion: APP_VERSION,
      checks: {
        connect: document.getElementById('chkVerifyConnect').value,
        actuation: document.getElementById('chkVerifyActuation').value,
        rgb: document.getElementById('chkVerifyRgb').value,
        keymap: document.getElementById('chkVerifyKeymap').value,
      },
      notes: document.getElementById('verifyNotesInput').value,
      recentLogs: hid.logs,
    });
    window.open(url, '_blank', 'noopener');
    verifyModal.classList.add('hidden');
    showToast('Opened pre-filled GitHub verification report — thank you for testing!', 'success');
  });
}

/* ==================== Bridge Device Picker Modal ==================== */
async function openBridgePicker() {
  bridgeModal.classList.remove('hidden');
  btnFallbackWebHid.classList.toggle('hidden', !hid.isWebHidSupported);
  bridgeDeviceList.innerHTML = `<div style="color:var(--text-secondary); padding:16px; text-align:center;">Scanning all USB keyboards (SteelSeries, VIA/QMK, Keychron, Wooting)...</div>`;

  try {
    const rawDevices = await hid.listBridgeDevices(0);
    const showAll = bridgeShowAllToggle.checked;
    const list = showAll
      ? rawDevices.map(classifyHidInterface).sort((a, b) => b.score - a.score)
      : groupSupportedKeyboards(rawDevices);

    if (list.length === 0) {
      bridgeDeviceList.innerHTML = `
        <div style="color:var(--text-secondary); padding:18px 12px; text-align:center; line-height:1.6;">
          <div style="font-weight:700; color:var(--text-primary); margin-bottom:4px;">No supported USB keyboards detected</div>
          <div>Plug in a SteelSeries Apex Pro, VIA/Vial/QMK, Keychron, or Wooting keyboard (or toggle <strong>Show all raw HID interfaces</strong> below) and click <strong>Rescan USB</strong>.</div>
        </div>
      `;
      return;
    }

    bridgeDeviceList.innerHTML = '';

    list.forEach((dev) => {
      const btn = document.createElement('button');
      const isVerified = dev.status === 'verified';
      btn.className = `bridge-device-row ${isVerified ? 'recommended' : ''}`;
      const drvLabel = (dev.driver || 'RAW HID').toUpperCase();
      btn.innerHTML = `
        <div>
          <div class="bridge-dev-name">
            <span>${dev.displayName || dev.productName || 'USB HID Device'}</span>
            <span class="${isVerified ? 'badge-verified' : 'badge-untested'}">${isVerified ? 'VERIFIED' : 'TESTING'}</span>
            <span class="badge-rec">${drvLabel}</span>
          </div>
          <div class="bridge-dev-meta">
            ${dev.vidPid} · UsagePage ${dev.usagePageHex} · Feat ${dev.featureReportLength}B / Out ${dev.outputReportLength}B${
              dev.interfaceCount > 1 ? ` · Best of ${dev.interfaceCount} HID interfaces` : ''
            }
          </div>
        </div>
        <span class="chip-btn">Connect</span>
      `;
      btn.addEventListener('click', async () => {
        const res = hid.connectBridgeDevice(dev);
        const inferredModel = inferModelForDevice(dev, res.detectedModelId);
        store.setModel(inferredModel, dev.displayName || res.productName);
        bridgeModal.classList.add('hidden');
        enterConfigurator();
        showToast(
          `Connected to ${res.productName} (${res.driver.toUpperCase()} · ${res.status.toUpperCase()})`,
          res.status === 'verified' ? 'success' : 'info'
        );
        if (res.driver === 'steelseries') {
          await syncFromKeyboard(true);
        } else if (res.driver === 'via') {
          store.setTab('keymap');
          await hid.probeViaKeyboard().catch(() => {});
        } else if (res.driver === 'royuan') {
          await hid.probeRoyuanKeyboard().catch(() => {});
        } else if (res.driver === 'corsair') {
          await initConnectedCorsair();
        }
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
      let latestTag = '';
      let downloadUrl = 'https://github.com/bobcodeemail/OpenKeyboard/releases/latest/download/OpenKeyboard-Bridge.exe';

      // Use raw version.json first to avoid unauthenticated GitHub API 60 req/hr 403 rate limits
      try {
        const manifestRes = await fetch(`${VERSION_MANIFEST_URL}?t=${Date.now()}`, { cache: 'no-store' });
        if (manifestRes.ok) {
          const manifest = await manifestRes.json();
          latestTag = manifest.tag || manifest.version || '';
          if (manifest.downloadUrl) downloadUrl = manifest.downloadUrl;
        }
      } catch {
        // fall through to GitHub API fallback
      }

      if (!latestTag) {
        const res = await fetch(GITHUB_RELEASES_API, { headers: { Accept: 'application/vnd.github+json' } });
        if (!res.ok) throw new Error(`Update server HTTP ${res.status}`);
        const data = await res.json();
        latestTag = data.tag_name || '';
      }

      if (isNewerSemver(latestTag, APP_VERSION)) {
        // If Local HID Bridge is running, pull & install directly over the existing OpenKeyboard.exe!
        const bridgeUp = hid.bridgeAvailable || (['localhost', '127.0.0.1'].includes(window.location.hostname) && await hid.probeBridge());
        if (bridgeUp) {
          btnCheckUpdates.textContent = `Installing ${latestTag}...`;
          btnCheckUpdates.classList.add('active');
          const updRes = await fetch(`${hid.bridgeUrl}/api/bridge/update`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ downloadUrl }),
          });
          if (!updRes.ok) throw new Error(`Bridge update HTTP ${updRes.status}`);
          showToast(`Downloading & installing ${latestTag} over OpenKeyboard-Bridge.exe — restarting automatically...`, 'success', 5000);
          setTimeout(() => window.location.reload(), 5500);
        } else {
          // Pure web mode: reload to pull the latest deployed web version
          btnCheckUpdates.textContent = `Updating to ${latestTag}...`;
          showToast(`New version ${latestTag} available — refreshing app...`, 'success');
          setTimeout(() => window.location.reload(), 900);
        }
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

// Connect / Disconnect USB (WebHID-first on remote Chromium so user gesture never expires; Bridge-first on localhost/Firefox!)
btnConnectHid.addEventListener('click', async () => {
  if (hid.isConnected) {
    await stopRgbStream();
    await hid.disconnect();
    showToast('Disconnected from USB keyboard.', 'info');
    return;
  }

  const isLocalOrigin = ['localhost', '127.0.0.1'].includes(window.location.hostname);

  // On openkeyboard.app in Chrome/Brave/Edge, call WebHID IMMEDIATELY on click so the user gesture never expires!
  if (!isLocalOrigin && hid.isWebHidSupported && !hid.bridgeAvailable) {
    try {
      const res = await hid.connectWebHid();
      if (!res) {
        showToast('No keyboard selected. Plug in via USB (not Bluetooth) and close vendor software. On Firefox, run OpenKeyboard-Bridge.exe.', 'info', 0);
        return;
      }
      store.setModel(inferModelForDevice(res, res.detectedModelId), res.productName);
      if (res.driver === 'corsair') initConnectedCorsair();
      else if (res.driver === 'razer') store.setTab('rgb');
      else if (res.driver === 'via') store.setTab('keymap');
      showToast(`Connected to ${res.productName} via WebHID!`, 'success');
    } catch (err) {
      showToast(err.message || 'WebHID connection cancelled or blocked. Close vendor software and retry, or run OpenKeyboard-Bridge.exe.', 'warn', 0);
    }
    return;
  }

  // On localhost or Firefox (no WebHID), probe Local HID Bridge
  const bridgeUp = await hid.probeBridge();
  if (bridgeUp) {
    openBridgePicker();
    return;
  }

  // Fallback to WebHID if available
  try {
    const res = await hid.connectWebHid();
    if (!res) return;
    store.setModel(inferModelForDevice(res, res.detectedModelId), res.productName);
    showToast(`Connected to ${res.productName} via WebHID!`, 'success');
  } catch (err) {
    showToast(err.message || 'Could not connect. On Firefox, download and run OpenKeyboard-Bridge.exe (see Download Bridge above).', 'warn', 0);
  }
});

// Save to Keyboard
btnSaveKeyboard.addEventListener('click', async () => {
  btnSaveKeyboard.blur();
  try {
    await stopRgbStream();
    const liveMap = keyboardView.getLiveRgbMap();
    const res = await hid.flashProfile(store.state.modelId, store.activeProfile, liveMap);
    store.markSaved();
    const corsairPid = hid.bridgeDevice?.productId || hid.device?.productId || 0;
    const isCorsairHwAnim = hid.activeDriver === 'corsair' && (corsairPid === 0x1b49 || corsairPid === 0x1b55);
    if (!res.simulated && ['wave', 'breathe', 'orange_pulse'].includes(store.activeProfile.rgb?.mode) && !isCorsairHwAnim) {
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

let metaReleaseTimer = null;
window.addEventListener('keydown', (ev) => {
  // Prevent Spacebar from accidentally re-clicking a focused button (like Save to Keyboard) while testing keys
  if (ev.code === 'Space' && document.activeElement?.tagName === 'BUTTON') {
    ev.preventDefault();
    document.activeElement.blur();
  }
  if (!store.state.liveKeyTest) return;
  if (['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
  keyboardView.setKeyPressed(ev.code, true);
  visualizer.triggerKeyPress(true);

  // Windows swallows keyup for MetaLeft/MetaRight when opening the Start menu — auto-clear cleanly
  if (ev.code === 'MetaLeft' || ev.code === 'MetaRight') {
    if (metaReleaseTimer) clearTimeout(metaReleaseTimer);
    metaReleaseTimer = setTimeout(() => {
      keyboardView.setKeyPressed(ev.code, false);
      visualizer.triggerKeyPress(false);
    }, 220);
  }
});

window.addEventListener('keyup', (ev) => {
  if (!store.state.liveKeyTest) return;
  keyboardView.setKeyPressed(ev.code, false);
  visualizer.triggerKeyPress(false);
});

// Clear stuck pressed keys when OS shortcuts (Win key, Win+Shift+S, Alt+Tab) steal or return window focus
const clearStuckKeys = () => {
  keyboardView.clearAllPressedKeys();
  visualizer.triggerKeyPress(false);
};
window.addEventListener('blur', clearStuckKeys);
window.addEventListener('focus', clearStuckKeys);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) clearStuckKeys();
});

// Live Corsair G1–G6 key highlight (WebHID inputreport + Bridge /api/corsair/gkeys polling)
hid.onGKey((gStates) => {
  if (!store.state.liveKeyTest) return;
  for (const st of gStates) {
    keyboardView.setKeyPressed(st.code, st.pressed);
  }
});

let lastBridgeGMask = 0;
setInterval(async () => {
  if (!store.state.liveKeyTest || !hid.isConnected || hid.transport !== 'bridge' || hid.activeDriver !== 'corsair') return;
  try {
    const res = await fetch(`${hid.bridgeUrl}/api/corsair/gkeys`);
    if (!res.ok) return;
    const data = await res.json();
    const mask = data.mask || 0;
    if (mask !== lastBridgeGMask) {
      for (let i = 0; i < 6; i++) {
        keyboardView.setKeyPressed(`CorsairG${i + 1}`, (mask & (1 << i)) !== 0);
      }
      lastBridgeGMask = mask;
    }
  } catch {
    // ignore
  }
}, 90);

/* ==================== Landing Screen & 3D Rotating Carousel ==================== */
const SHOWCASE_KEYBOARDS = [
  {
    name: 'SteelSeries Apex Pro Mini',
    modelId: 'apex_pro_mini',
    status: 'verified',
    image: './assets/keyboards/apex-pro-mini.png',
  },
  {
    name: 'SteelSeries Apex Pro TKL',
    modelId: 'apex_pro_tkl',
    status: 'untested',
    image: './assets/keyboards/apex-pro-tkl.png',
  },
  {
    name: 'Wooting 60HE+',
    modelId: 'wooting_60he',
    status: 'untested',
    image: './assets/keyboards/wooting-60he.png',
  },
  {
    name: 'Keychron Q1 HE (VIA/QMK)',
    modelId: 'keychron_q1_he',
    status: 'untested',
    image: './assets/keyboards/keychron-q1-he.png',
  },
  {
    name: 'VIA / Vial Custom QMK',
    modelId: 'custom_qmk',
    status: 'untested',
    image: './assets/keyboards/custom-qmk.png',
  },
];

function inferModelForDevice(dev, detectedModelId) {
  if (detectedModelId && KEYBOARD_MODELS[detectedModelId]) return detectedModelId;
  const label = `${dev?.displayName || ''} ${dev?.productName || ''}`.toLowerCase();
  if (label.includes('k95')) return 'corsair_k95_platinum';
  if (label.includes('k65')) return 'corsair_tkl';
  if (label.includes('corsair') || label.includes('k70') || label.includes('k68') || label.includes('k55') || label.includes('strafe') || dev?.driver === 'corsair') return 'corsair_full';
  if (label.includes('attack') || label.includes('x68') || label.includes('x65') || label.includes('r82') || dev?.driver === 'royuan') return 'attack_shark_x68he';
  if (label.includes('wooting')) return 'wooting_60he';
  if (label.includes('keychron') || label.includes('q1') || label.includes('75')) return 'keychron_q1_he';
  if (label.includes('tkl')) return 'apex_pro_tkl';
  if (label.includes('full')) return 'apex_pro_full';
  if (dev?.driver === 'via') return 'custom_qmk';
  return 'apex_pro_mini';
}

let carouselIndex = 0;
let carouselTimer = null;

function buildMiniKeyboardSvg(kb) {
  const W = 236;
  const H = 96;
  const padX = 10;
  const padY = 10;
  const gap = 3;
  const keyW = (W - padX * 2 - gap * (kb.cols - 1)) / kb.cols;
  const keyH = (H - padY * 2 - gap * (kb.rows - 1)) / kb.rows;

  let rects = '';
  for (let r = 0; r < kb.rows; r++) {
    for (let c = 0; c < kb.cols; c++) {
      // Skip spacebar middle slots for authentic look
      if (r === kb.rows - 1 && c >= 4 && c <= 8) continue;
      const isSpace = r === kb.rows - 1 && c === 3;
      const w = isSpace ? keyW * 6 + gap * 5 : keyW;
      const x = padX + c * (keyW + gap);
      const y = padY + r * (keyH + gap);
      const isHighlight = (r === 1 && c === 2) || (r === 2 && c >= 1 && c <= 3);
      const fill = isHighlight ? kb.accent : '#232836';
      const stroke = isHighlight ? kb.accent2 : 'rgba(255,255,255,0.09)';
      rects += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${keyH.toFixed(1)}" rx="2.5" fill="${fill}" stroke="${stroke}" stroke-width="0.7" />`;
    }
  }

  return `
    <svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" fill="none" aria-hidden="true">
      <rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="9" fill="#10131b" stroke="url(#grad_${kb.name.replace(/\W+/g, '')})" stroke-width="1.3" />
      <defs>
        <linearGradient id="grad_${kb.name.replace(/\W+/g, '')}" x1="0" y1="0" x2="${W}" y2="${H}" gradientUnits="userSpaceOnUse">
          <stop stop-color="${kb.accent}" stop-opacity="0.85" />
          <stop offset="1" stop-color="${kb.accent2}" stop-opacity="0.65" />
        </linearGradient>
      </defs>
      ${rects}
    </svg>
  `;
}

function renderCarousel() {
  if (!kbCarouselTrack) return;
  if (kbCarouselTrack.children.length === 0) {
    SHOWCASE_KEYBOARDS.forEach((kb, idx) => {
      const card = document.createElement('div');
      card.className = 'carousel-kb-card';
      card.innerHTML = `<img src="${kb.image}" alt="${kb.name}" class="carousel-kb-img" draggable="false" />`;
      card.addEventListener('click', () => {
        if (idx === carouselIndex) {
          store.setModel(kb.modelId, kb.name);
          enterConfigurator();
        } else {
          carouselIndex = idx;
          updateCarouselPositions();
        }
      });
      kbCarouselTrack.appendChild(card);
    });
  }
  updateCarouselPositions();
}

function updateCarouselPositions() {
  const n = SHOWCASE_KEYBOARDS.length;
  const cards = kbCarouselTrack.children;
  for (let i = 0; i < n; i++) {
    let diff = (i - carouselIndex + n) % n;
    if (diff > Math.floor(n / 2)) diff -= n;

    const card = cards[i];
    const abs = Math.abs(diff);
    const tx = diff * 215;
    const scale = abs === 0 ? 1.08 : abs === 1 ? 0.84 : 0.66;
    const opacity = abs === 0 ? 1 : abs === 1 ? 0.58 : 0.22;
    const rotateY = diff * -16;
    const zIndex = 10 - abs;

    card.style.transform = `translateX(${tx}px) scale(${scale}) rotateY(${rotateY}deg)`;
    card.style.opacity = String(opacity);
    card.style.zIndex = String(zIndex);
    card.classList.toggle('is-center', abs === 0);
  }

  const active = SHOWCASE_KEYBOARDS[carouselIndex];
  if (carouselActiveName) carouselActiveName.textContent = active.name;
  if (carouselActiveBadge) {
    carouselActiveBadge.textContent = active.status === 'verified' ? 'VERIFIED' : 'TESTING';
    carouselActiveBadge.className = active.status === 'verified' ? 'badge-verified' : 'badge-untested';
  }
}

function startCarouselLoop() {
  if (carouselTimer) clearInterval(carouselTimer);
  carouselTimer = setInterval(() => {
    if (landingScreen && !landingScreen.classList.contains('hidden')) {
      carouselIndex = (carouselIndex + 1) % SHOWCASE_KEYBOARDS.length;
      updateCarouselPositions();
    }
  }, 3600);
}

function setViewHash(hash, pushHistory = true) {
  if (!pushHistory) return;
  if (window.location.hash !== hash) {
    history.pushState({ hash }, '', hash);
  }
}

function enterConfigurator(pushHistory = true) {
  if (landingScreen) landingScreen.classList.add('hidden');
  if (downloadScreen) downloadScreen.classList.add('hidden');
  if (devicesScreen) devicesScreen.classList.add('hidden');
  if (donateScreen) donateScreen.classList.add('hidden');
  if (appShell) appShell.classList.remove('hidden');
  setViewHash('#/app', pushHistory);
  renderAll();
}

function showLanding(pushHistory = true) {
  if (appShell) appShell.classList.add('hidden');
  if (downloadScreen) downloadScreen.classList.add('hidden');
  if (devicesScreen) devicesScreen.classList.add('hidden');
  if (donateScreen) donateScreen.classList.add('hidden');
  if (landingScreen) landingScreen.classList.remove('hidden');
  setViewHash('#/', pushHistory);
  scanLandingUsbDevices();
}

function showDownload(pushHistory = true) {
  if (appShell) appShell.classList.add('hidden');
  if (landingScreen) landingScreen.classList.add('hidden');
  if (devicesScreen) devicesScreen.classList.add('hidden');
  if (donateScreen) donateScreen.classList.add('hidden');
  if (downloadScreen) {
    downloadScreen.classList.remove('hidden');
    downloadScreen.scrollTop = 0;
  }
  setViewHash('#/download', pushHistory);
  loadBridgeHash();
}

let activeDeviceFilter = 'all';
function renderSupportedDevicesList() {
  if (!devicesCatalogGrid) return;
  const q = (deviceSearchInput?.value || '').trim().toLowerCase();

  const entries = [
    ...Object.entries(DEVICE_CATALOG).map(([vidPid, info]) => ({
      vidPid,
      name: info.name,
      driver: info.driver,
      status: info.status,
      capabilities: info.capabilities,
    })),
    {
      vidPid: 'UsagePage 0xFF60',
      name: 'VIA / Vial / QMK Keyboards (Keychron, NuPhy, Custom)',
      driver: 'via',
      status: 'untested',
      capabilities: { actuation: false, rapidTrigger: false, socd: false, rgb: true, keymap: true },
    },
  ];

  const filtered = entries.filter((item) => {
    if (activeDeviceFilter === 'verified' && item.status !== 'verified') return false;
    if (activeDeviceFilter === 'untested' && item.status === 'verified') return false;
    if (q && !`${item.name} ${item.vidPid} ${item.driver}`.toLowerCase().includes(q)) return false;
    return true;
  });

  if (filtered.length === 0) {
    devicesCatalogGrid.innerHTML = `<div style="color:var(--text-muted); padding:20px;">No keyboards match "${q}".</div>`;
    return;
  }

  devicesCatalogGrid.innerHTML = filtered
    .map((item) => {
      const isVer = item.status === 'verified';
      const caps = [];
      if (item.capabilities.actuation) caps.push('Actuation');
      if (item.capabilities.rapidTrigger) caps.push('Rapid Trigger');
      if (item.capabilities.socd) caps.push('Rapid Tap');
      if (item.capabilities.keymap) caps.push('Keymaps');
      if (item.capabilities.rgb) caps.push('Lighting');
      return `
        <div class="device-catalog-card ${isVer ? 'verified' : ''}">
          <div class="device-catalog-top">
            <span class="device-catalog-name">${item.name}</span>
            <span class="${isVer ? 'badge-verified' : 'badge-untested'}">${isVer ? 'VERIFIED' : 'TESTING'}</span>
          </div>
          <div class="device-catalog-meta">${item.vidPid} · ${item.driver.toUpperCase()}</div>
          <div class="device-cap-row">
            ${caps.map((c) => `<span class="device-cap-pill">${c}</span>`).join('')}
          </div>
        </div>
      `;
    })
    .join('');
}

function showDevices(pushHistory = true) {
  if (appShell) appShell.classList.add('hidden');
  if (landingScreen) landingScreen.classList.add('hidden');
  if (downloadScreen) downloadScreen.classList.add('hidden');
  if (donateScreen) donateScreen.classList.add('hidden');
  if (devicesScreen) {
    devicesScreen.classList.remove('hidden');
    devicesScreen.scrollTop = 0;
  }
  setViewHash('#/devices', pushHistory);
  renderSupportedDevicesList();
}

function showDonate(pushHistory = true) {
  if (appShell) appShell.classList.add('hidden');
  if (landingScreen) landingScreen.classList.add('hidden');
  if (downloadScreen) downloadScreen.classList.add('hidden');
  if (devicesScreen) devicesScreen.classList.add('hidden');
  if (donateScreen) {
    donateScreen.classList.remove('hidden');
    donateScreen.scrollTop = 0;
  }
  setViewHash('#/donate', pushHistory);
}

function syncViewFromLocation() {
  const h = (window.location.hash || '').toLowerCase();
  if (h === '#/app') enterConfigurator(false);
  else if (h === '#/devices') showDevices(false);
  else if (h === '#/download') showDownload(false);
  else if (h === '#/donate') showDonate(false);
  else showLanding(false);
}

window.addEventListener('popstate', syncViewFromLocation);
window.addEventListener('hashchange', syncViewFromLocation);

async function loadBridgeHash() {
  if (!bridgeSha256El) return;
  try {
    const res = await fetch(`${VERSION_MANIFEST_URL}?t=${Date.now()}`, { cache: 'no-store' });
    if (res.ok) {
      const m = await res.json();
      if (m.sha256) {
        bridgeSha256El.textContent = m.sha256;
        return;
      }
    }
  } catch {
    // ignore
  }
  bridgeSha256El.textContent = 'Check GitHub Releases page for the latest SHA-256 hash.';
}

async function scanLandingUsbDevices() {
  const isLocalOrigin = ['localhost', '127.0.0.1'].includes(window.location.hostname);

  // Only probe localhost:8080 automatically when served locally by OpenKeyboard Bridge.
  // On openkeyboard.app, wait until the user clicks Connect so the browser never shows
  // an unsolicited "access other apps and services on this device" prompt on page load!
  if (!isLocalOrigin) {
    if (landingBridgePill && landingBridgeText) {
      landingBridgePill.classList.remove('online');
      landingBridgeText.textContent = hid.isWebHidSupported
        ? 'WebHID Ready'
        : 'Firefox · Requires Bridge';
    }
    if (landingDetectedWrap) landingDetectedWrap.classList.add('hidden');
    return;
  }

  const bridgeUp = await hid.probeBridge();
  if (landingBridgePill && landingBridgeText) {
    landingBridgePill.classList.toggle('online', bridgeUp);
    landingBridgeText.textContent = bridgeUp
      ? 'Bridge Online (Firefox Ready)'
      : hid.isWebHidSupported
      ? 'WebHID Ready'
      : 'Start OpenKeyboard-Bridge.exe';
  }

  if (!bridgeUp || !landingDetectedWrap || !landingDetectedList) return;
  try {
    const raw = await hid.listBridgeDevices(0);
    const keyboards = groupSupportedKeyboards(raw);
    if (keyboards.length === 0) {
      landingDetectedWrap.classList.add('hidden');
      return;
    }

    landingDetectedList.innerHTML = '';
    keyboards.forEach((dev) => {
      const btn = document.createElement('button');
      const isVer = dev.status === 'verified';
      btn.className = 'detected-usb-card';
      btn.innerHTML = `
        <span>${dev.displayName || dev.productName}</span>
        <span class="${isVer ? 'badge-verified' : 'badge-untested'}">${isVer ? 'VERIFIED' : 'TESTING'}</span>
        <span class="badge-rec">${(dev.driver || 'HID').toUpperCase()}</span>
      `;
      btn.addEventListener('click', async () => {
        const res = hid.connectBridgeDevice(dev);
        const inferredModel = inferModelForDevice(dev, res.detectedModelId);
        store.setModel(inferredModel, dev.displayName || res.productName);
        enterConfigurator();
        showToast(`Connected to ${res.productName}!`, isVer ? 'success' : 'info');
        if (res.driver === 'steelseries') await syncFromKeyboard(true);
        else if (res.driver === 'via') {
          store.setTab('keymap');
          await hid.probeViaKeyboard().catch(() => {});
        } else if (res.driver === 'corsair') {
          await initConnectedCorsair();
        }
      });
      landingDetectedList.appendChild(btn);
    });
    landingDetectedWrap.classList.remove('hidden');
  } catch {
    landingDetectedWrap.classList.add('hidden');
  }
}

function enterDemoWithActiveCarousel() {
  if (!hid.isConnected) {
    const active = SHOWCASE_KEYBOARDS[carouselIndex];
    if (active) store.setModel(active.modelId, active.name);
  }
  enterConfigurator();
}

if (btnLandingOpenApp) btnLandingOpenApp.addEventListener('click', enterDemoWithActiveCarousel);
if (btnHeroDemo) btnHeroDemo.addEventListener('click', enterDemoWithActiveCarousel);
if (btnBackHome) btnBackHome.addEventListener('click', showLanding);
if (btnTopHome) btnTopHome.addEventListener('click', showLanding);
if (btnTopDownload) btnTopDownload.addEventListener('click', showDownload);
if (btnNavDevices) btnNavDevices.addEventListener('click', showDevices);
if (btnFooterDevices) btnFooterDevices.addEventListener('click', showDevices);
if (btnDlDevices) btnDlDevices.addEventListener('click', showDevices);
if (btnHeroGetBridge) btnHeroGetBridge.addEventListener('click', showDownload);
if (btnNavDownload) btnNavDownload.addEventListener('click', showDownload);
if (btnNavDonate) btnNavDonate.addEventListener('click', showDonate);
if (btnDlLogoHome) btnDlLogoHome.addEventListener('click', showLanding);
if (btnDlBackHome) btnDlBackHome.addEventListener('click', showLanding);
if (btnDlDonate) btnDlDonate.addEventListener('click', showDonate);
if (btnDlOpenApp) btnDlOpenApp.addEventListener('click', enterDemoWithActiveCarousel);
if (btnDlHeroOpenApp) btnDlHeroOpenApp.addEventListener('click', enterDemoWithActiveCarousel);
if (btnDevLogoHome) btnDevLogoHome.addEventListener('click', showLanding);
if (btnDevBackHome) btnDevBackHome.addEventListener('click', showLanding);
if (btnDevDownload) btnDevDownload.addEventListener('click', showDownload);
if (btnDevDonate) btnDevDonate.addEventListener('click', showDonate);
if (btnDevTryDemo) btnDevTryDemo.addEventListener('click', enterDemoWithActiveCarousel);
if (btnDonLogoHome) btnDonLogoHome.addEventListener('click', showLanding);
if (btnDonBackHome) btnDonBackHome.addEventListener('click', showLanding);
if (btnDonDevices) btnDonDevices.addEventListener('click', showDevices);
if (btnDonDownload) btnDonDownload.addEventListener('click', showDownload);
if (btnDonOpenApp) btnDonOpenApp.addEventListener('click', enterDemoWithActiveCarousel);
if (btnDonHeroApp) btnDonHeroApp.addEventListener('click', enterDemoWithActiveCarousel);
if (btnDonViewDevices) btnDonViewDevices.addEventListener('click', showDevices);
if (deviceSearchInput) deviceSearchInput.addEventListener('input', renderSupportedDevicesList);
if (deviceFilterPills) {
  deviceFilterPills.querySelectorAll('[data-dev-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeDeviceFilter = btn.dataset.devFilter;
      deviceFilterPills.querySelectorAll('[data-dev-filter]').forEach((b) => b.classList.toggle('active', b === btn));
      renderSupportedDevicesList();
    });
  });
}
if (btnCopyHash && bridgeSha256El) {
  btnCopyHash.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(bridgeSha256El.textContent.trim());
      showToast('Copied SHA-256 checksum to clipboard.', 'success');
    } catch {
      showToast('Select and copy the hash manually.', 'info');
    }
  });
}
if (btnHeroConnect) {
  btnHeroConnect.addEventListener('click', async () => {
    const isLocalOrigin = ['localhost', '127.0.0.1'].includes(window.location.hostname);

    // On openkeyboard.app in Chrome/Brave/Edge, call WebHID IMMEDIATELY on click so user gesture never expires!
    if (!isLocalOrigin && hid.isWebHidSupported && !hid.bridgeAvailable) {
      try {
        const res = await hid.connectWebHid();
        if (!res) {
          showToast('No keyboard selected. Plug in via USB (not Bluetooth) and close vendor software. On Firefox, run OpenKeyboard-Bridge.exe.', 'info', 0);
          return;
        }
        store.setModel(inferModelForDevice(res, res.detectedModelId), res.productName);
        if (res.driver === 'razer') store.setTab('rgb');
        else if (res.driver === 'via') store.setTab('keymap');
        enterConfigurator();
        if (res.driver === 'corsair') initConnectedCorsair();
        showToast(`Connected to ${res.productName} via WebHID!`, 'success');
      } catch (err) {
        showToast(err.message || 'WebHID connection cancelled or blocked. Close vendor software and retry, or run OpenKeyboard-Bridge.exe.', 'warn', 0);
      }
      return;
    }

    const bridgeUp = await hid.probeBridge();
    if (bridgeUp) {
      openBridgePicker();
    } else {
      try {
        const res = await hid.connectWebHid();
        if (!res) return;
        store.setModel(inferModelForDevice(res, res.detectedModelId), res.productName);
        if (res.driver === 'razer') store.setTab('rgb');
        else if (res.driver === 'via') store.setTab('keymap');
        enterConfigurator();
        if (res.driver === 'corsair') initConnectedCorsair();
        showToast(`Connected to ${res.productName} via WebHID!`, 'success');
      } catch (err) {
        showToast(err.message || 'On Firefox, download and run OpenKeyboard-Bridge.exe to connect via Local HID Bridge.', 'warn', 0);
      }
    }
  });
}

// Initial boot
hid.log('info', 'OpenKeyboard initialized.');
renderCarousel();
startCarouselLoop();
syncViewFromLocation();
renderAll();
