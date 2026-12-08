/**
 * Reactive state store for OpenKeyboard.
 * Persists profiles and keyboard selection to localStorage.
 */

import { getOmniKeys } from '../models/keyboards.js';

const STORAGE_KEY = 'openkeyboard_state_v1';

export const FPS_CLUSTER = [
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'ControlLeft',
  'KeyQ', 'KeyE', 'KeyR', 'KeyC', 'Digit1', 'Digit2', 'Digit3',
];

export const WASD_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD'];
export const MODIFIER_KEYS = [
  'ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight',
  'AltLeft', 'AltRight', 'MetaLeft', 'CapsLock', 'Tab', 'Space',
];

function createDefaultKeyConfig(actuation = 1.8, rapidTrigger = false, rtSensitivity = 0.2, continuousRt = false, color = '#ff5500') {
  return {
    actuation,
    rapidTrigger,
    rtSensitivity,
    rtReleaseSensitivity: rtSensitivity,
    separateRt: false,
    continuousRt,
    color,
  };
}

function makePresetProfile(slot, name, modelId, configFn, rgbMode = 'static') {
  const keys = {};
  for (const keyDef of getOmniKeys(modelId)) {
    keys[keyDef.code] = configFn(keyDef.code);
  }
  return {
    slot,
    name,
    defaults: createDefaultKeyConfig(1.8, false, 0.2, false, '#ff5500'),
    keys,
    rgb: {
      mode: rgbMode, // 'static' | 'wave' | 'breathe' | 'cyberpunk' | 'orange_pulse'
      brightness: 100,
      speed: 50,
      primaryColor: '#ff5500',
      secondaryColor: '#00d2ff',
    },
    socdPairs: slot === 0
      ? [{ id: 'socd_ad', keyA: 'KeyA', keyB: 'KeyD', mode: 'last_input', enabled: true }]
      : [],
  };
}

export function createInitialProfiles(modelId = 'apex_pro_tkl') {
  return [
    makePresetProfile(0, 'Tactical FPS', modelId, (code) => {
      if (WASD_KEYS.includes(code)) return createDefaultKeyConfig(0.2, true, 0.1, true, '#00d2ff');
      if (FPS_CLUSTER.includes(code)) return createDefaultKeyConfig(0.4, true, 0.2, false, '#ff5500');
      return createDefaultKeyConfig(1.6, false, 0.3, false, '#1e293b');
    }, 'static'),
    makePresetProfile(1, 'Rhythm / Rapid', modelId, (code) => {
      if (['KeyZ', 'KeyX', 'KeyA', 'KeyS'].includes(code)) {
        return createDefaultKeyConfig(0.1, true, 0.1, true, '#ff2e93');
      }
      return createDefaultKeyConfig(2.0, false, 0.3, false, '#1f1633');
    }, 'static'),
    makePresetProfile(2, 'Everyday Typing', modelId, () => createDefaultKeyConfig(2.4, false, 0.4, false, '#f8fafc'), 'breathe'),
    makePresetProfile(3, 'Custom 1', modelId, (code) => {
      if (WASD_KEYS.includes(code)) return createDefaultKeyConfig(0.8, true, 0.3, false, '#ff6b1a');
      return createDefaultKeyConfig(1.8, false, 0.3, false, '#00d2ff');
    }, 'wave'),
    makePresetProfile(4, 'Custom 2', modelId, () => createDefaultKeyConfig(1.8, false, 0.2, false, '#a855f7'), 'static'),
  ];
}

export const QUICK_PRESETS = [
  {
    id: 'valorant_pro',
    title: 'Tactical Shooter (Valorant / CS2)',
    desc: 'Instant 0.1 mm press on WASD with Rapid Trigger for crisp stops, plus A/D opposing-key priority.',
    meta: 'WASD 0.1 mm · Rapid Trigger On · A/D Priority',
    apply(profile, modelId) {
      for (const k of getOmniKeys(modelId)) {
        if (WASD_KEYS.includes(k.code)) {
          profile.keys[k.code] = createDefaultKeyConfig(0.1, true, 0.1, true);
        } else if (FPS_CLUSTER.includes(k.code)) {
          profile.keys[k.code] = createDefaultKeyConfig(0.4, true, 0.2, false);
        } else {
          profile.keys[k.code] = createDefaultKeyConfig(1.8, false, 0.3, false);
        }
      }
      profile.socdPairs = [
        { id: 'socd_ad', keyA: 'KeyA', keyB: 'KeyD', mode: 'last_input', enabled: true },
      ];
    },
  },
  {
    id: 'apex_movement',
    title: 'Fast Movement FPS (Apex / Overwatch)',
    desc: 'Light 0.2 mm actuation on movement, jump, and crouch keys with quick 0.15 mm reset.',
    meta: 'Movement Keys 0.2 mm · Rapid Trigger 0.15 mm',
    apply(profile, modelId) {
      for (const k of getOmniKeys(modelId)) {
        if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'ControlLeft', 'KeyC'].includes(k.code)) {
          profile.keys[k.code] = createDefaultKeyConfig(0.2, true, 0.15, true);
        } else {
          profile.keys[k.code] = createDefaultKeyConfig(1.2, false, 0.25, false);
        }
      }
    },
  },
  {
    id: 'typing_safe',
    title: 'Everyday Typing & Coding',
    desc: 'Prevents accidental keypresses with a comfortable 2.4 mm depth across all keys and Rapid Trigger off.',
    meta: 'All Keys 2.4 mm · Rapid Trigger Off',
    apply(profile, modelId) {
      for (const k of getOmniKeys(modelId)) {
        profile.keys[k.code] = createDefaultKeyConfig(2.4, false, 0.4, false);
      }
      profile.socdPairs = [];
    },
  },
  {
    id: 'all_hair_trigger',
    title: 'Ultra-Light Hair Trigger (All Keys)',
    desc: 'Sets every magnetic key to the lightest 0.1 mm press with continuous Rapid Trigger enabled.',
    meta: 'All Magnetic Keys 0.1 mm · Rapid Trigger Max',
    apply(profile, modelId) {
      for (const k of getOmniKeys(modelId)) {
        profile.keys[k.code] = createDefaultKeyConfig(0.1, true, 0.1, true);
      }
    },
  },
];

export class AppStore {
  constructor() {
    this.listeners = new Set();
    const saved = this.load();
    this.state = saved || {
      modelId: 'apex_pro_mini',
      activeKeyboardName: 'SteelSeries Apex Pro Mini',
      activeTab: 'actuation',
      activeProfileIndex: 0,
      profiles: createInitialProfiles('apex_pro_mini'),
      selectedKeys: ['KeyW', 'KeyA', 'KeyS', 'KeyD'],
      dirty: false,
      liveKeyTest: true,
    };
    this.ensureModelKeys(this.state.modelId);
  }

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed.profiles || !Array.isArray(parsed.profiles)) return null;
      const legacyNameMap = {
        'FPS Comp': 'Tactical FPS',
        'Rapid osu!': 'Rhythm / Rapid',
        'Typing': 'Everyday Typing',
        'Config 4': 'Custom 1',
        'Config 5': 'Custom 2',
      };
      for (const prof of parsed.profiles) {
        if (prof && legacyNameMap[prof.name]) {
          prof.name = legacyNameMap[prof.name];
        }
      }
      return {
        modelId: parsed.modelId || 'apex_pro_mini',
        activeKeyboardName: parsed.activeKeyboardName || '',
        activeTab: 'actuation',
        activeProfileIndex: parsed.activeProfileIndex || 0,
        profiles: parsed.profiles,
        selectedKeys: ['KeyW', 'KeyA', 'KeyS', 'KeyD'],
        dirty: false,
        liveKeyTest: true,
      };
    } catch {
      return null;
    }
  }

  persist() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          modelId: this.state.modelId,
          activeKeyboardName: this.state.activeKeyboardName || '',
          activeProfileIndex: this.state.activeProfileIndex,
          profiles: this.state.profiles,
        })
      );
    } catch {
      // ignore storage quota errors
    }
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit() {
    this.persist();
    for (const fn of this.listeners) fn(this.state);
  }

  get activeProfile() {
    return this.state.profiles[this.state.activeProfileIndex];
  }

  ensureModelKeys(modelId) {
    const omni = getOmniKeys(modelId);
    // Ensure all 5 onboard SteelSeries Config slots (0..4 => 0x80..0x84) exist
    while (this.state.profiles.length < 5) {
      const slot = this.state.profiles.length;
      this.state.profiles.push(
        makePresetProfile(slot, `Config ${slot + 1}`, modelId, () => createDefaultKeyConfig(1.8, false, 0.2, false, '#ff5500'), 'static')
      );
    }
    this.state.profiles.forEach((p, idx) => {
      p.slot = idx;
    });
    for (const profile of this.state.profiles) {
      if (!profile.rgb) {
        profile.rgb = {
          mode: 'static',
          brightness: 100,
          speed: 50,
          primaryColor: '#ff5500',
          secondaryColor: '#00d2ff',
        };
      }
      for (const k of omni) {
        if (!profile.keys[k.code]) {
          profile.keys[k.code] = createDefaultKeyConfig(1.8, false, 0.2, false, '#ff5500');
        } else if (!profile.keys[k.code].color) {
          profile.keys[k.code].color = '#ff5500';
        }
      }
    }
  }

  updateRgb(patch, silent = false) {
    this.activeProfile.rgb = { ...this.activeProfile.rgb, ...patch };
    this.state.dirty = true;
    if (!silent) this.emit();
  }

  setAllKeyColors(hexColor) {
    const profile = this.activeProfile;
    for (const k of getOmniKeys(this.state.modelId)) {
      if (!profile.keys[k.code]) profile.keys[k.code] = createDefaultKeyConfig();
      profile.keys[k.code].color = hexColor;
    }
    profile.rgb.primaryColor = hexColor;
    this.state.dirty = true;
    this.emit();
  }

  setModel(modelId, displayName = '') {
    this.state.modelId = modelId;
    if (displayName) this.state.activeKeyboardName = displayName;
    this.ensureModelKeys(modelId);
    const valid = new Set(getOmniKeys(modelId).map((k) => k.code));
    this.state.selectedKeys = this.state.selectedKeys.filter((c) => valid.has(c));
    this.emit();
  }

  setActiveKeyboardName(name) {
    this.state.activeKeyboardName = name || '';
    this.emit();
  }

  setTab(tab) {
    this.state.activeTab = tab;
    this.emit();
  }

  setActiveProfile(index) {
    this.state.activeProfileIndex = index;
    this.emit();
  }

  setSelectedKeys(codes) {
    const valid = new Set(getOmniKeys(this.state.modelId).map((k) => k.code));
    this.state.selectedKeys = [...new Set(codes)].filter((c) => valid.has(c));
    this.emit();
  }

  toggleKeySelection(code, additive = false) {
    const valid = new Set(getOmniKeys(this.state.modelId).map((k) => k.code));
    if (!valid.has(code)) return;

    if (!additive) {
      this.state.selectedKeys = [code];
    } else {
      const idx = this.state.selectedKeys.indexOf(code);
      if (idx >= 0) {
        this.state.selectedKeys.splice(idx, 1);
      } else {
        this.state.selectedKeys.push(code);
      }
    }
    this.emit();
  }

  updateSelectedKeys(patch, silent = false) {
    const profile = this.activeProfile;
    const targets =
      this.state.selectedKeys.length > 0
        ? this.state.selectedKeys
        : getOmniKeys(this.state.modelId).map((k) => k.code);

    for (const code of targets) {
      const current = profile.keys[code] || createDefaultKeyConfig();
      profile.keys[code] = { ...current, ...patch };
    }
    this.state.dirty = true;
    if (!silent) this.emit();
  }

  getTargetConfig() {
    const profile = this.activeProfile;
    const code = this.state.selectedKeys[0] || 'KeyW';
    return profile.keys[code] || profile.defaults;
  }

  /**
   * Inspect all selected keys (or all magnetic keys if none selected) so the UI
   * can accurately display "Mixed" when keys have different actuation or Rapid Trigger values.
   */
  getSelectionStats() {
    const profile = this.activeProfile;
    const targets =
      this.state.selectedKeys.length > 0
        ? this.state.selectedKeys
        : getOmniKeys(this.state.modelId).map((k) => k.code);

    let actMin = Infinity;
    let actMax = -Infinity;
    let rtOnCount = 0;
    let rtOffCount = 0;
    let rtSensMin = Infinity;
    let rtSensMax = -Infinity;

    for (const code of targets) {
      const cfg = profile.keys[code] || profile.defaults;
      if (!cfg) continue;
      if (cfg.actuation < actMin) actMin = cfg.actuation;
      if (cfg.actuation > actMax) actMax = cfg.actuation;
      if (cfg.rapidTrigger) rtOnCount++;
      else rtOffCount++;
      const s = cfg.rtSensitivity ?? 0.2;
      if (s < rtSensMin) rtSensMin = s;
      if (s > rtSensMax) rtSensMax = s;
    }

    if (!isFinite(actMin)) {
      actMin = actMax = profile.defaults.actuation;
      rtSensMin = rtSensMax = profile.defaults.rtSensitivity;
    }

    return {
      count: targets.length,
      actMixed: Math.abs(actMax - actMin) >= 0.05,
      actMin,
      actMax,
      rtMixed: rtOnCount > 0 && rtOffCount > 0,
      rtSensMixed: Math.abs(rtSensMax - rtSensMin) >= 0.02,
      rtSensMin,
      rtSensMax,
    };
  }

  applyQuickPreset(presetId) {
    const preset = QUICK_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    preset.apply(this.activeProfile, this.state.modelId);
    this.state.dirty = true;
    this.emit();
  }

  addSocdPair(keyA, keyB, mode = 'last_input') {
    if (!keyA || !keyB || keyA === keyB) return;
    const profile = this.activeProfile;
    const exists = profile.socdPairs.some(
      (p) => (p.keyA === keyA && p.keyB === keyB) || (p.keyA === keyB && p.keyB === keyA)
    );
    if (exists) return;
    profile.socdPairs.push({
      id: `socd_${Date.now()}`,
      keyA,
      keyB,
      mode,
      enabled: true,
    });
    this.state.dirty = true;
    this.emit();
  }

  removeSocdPair(id) {
    const profile = this.activeProfile;
    profile.socdPairs = profile.socdPairs.filter((p) => p.id !== id);
    this.state.dirty = true;
    this.emit();
  }

  toggleSocdPair(id) {
    const pair = this.activeProfile.socdPairs.find((p) => p.id === id);
    if (!pair) return;
    pair.enabled = !pair.enabled;
    this.state.dirty = true;
    this.emit();
  }

  markSaved() {
    this.state.dirty = false;
    this.emit();
  }

  exportActiveProfile() {
    return JSON.stringify(
      {
        app: 'OpenKeyboard',
        version: 1,
        modelId: this.state.modelId,
        profile: this.activeProfile,
      },
      null,
      2
    );
  }

  importProfileJson(jsonText) {
    const parsed = JSON.parse(jsonText);
    const incoming = parsed.profile || parsed;
    if (!incoming || !incoming.keys) {
      throw new Error('Invalid OpenKeyboard profile JSON.');
    }
    const slot = this.activeProfile.slot;
    this.state.profiles[this.state.activeProfileIndex] = {
      slot,
      name: incoming.name || `Imported ${slot + 1}`,
      defaults: incoming.defaults || createDefaultKeyConfig(),
      keys: incoming.keys,
      socdPairs: Array.isArray(incoming.socdPairs) ? incoming.socdPairs : [],
    };
    this.ensureModelKeys(this.state.modelId);
    this.state.dirty = true;
    this.emit();
  }
}
