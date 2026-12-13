/**
 * SteelSeries Apex Pro family keyboard definitions.
 * Note on OmniPoint magnetic switches:
 *  - Apex Pro TKL / Full-Size: The 61-key main block uses OmniPoint Hall-effect
 *    adjustable magnetic switches (0.1mm - 4.0mm + Rapid Trigger). F-row, nav
 *    cluster, arrows, and numpad use standard mechanical switches.
 *  - Apex Pro Mini (60%): All 61 keys are OmniPoint magnetic switches.
 */

export const STEELSERIES_VID = 0x1038;

export const KNOWN_PIDS = {
  0x1610: { modelId: 'apex_pro_full', name: 'Apex Pro (Full-Size Wired)' },
  0x1614: { modelId: 'apex_pro_tkl', name: 'Apex Pro TKL (Original)' },
  0x161e: { modelId: 'apex_pro_mini', name: 'Apex Pro Mini (Wired)' },
  0x1620: { modelId: 'apex_pro_mini', name: 'Apex Pro Mini Wireless' },
  0x1628: { modelId: 'apex_pro_tkl', name: 'Apex Pro TKL (2023 Wired)' },
  0x1630: { modelId: 'apex_pro_tkl', name: 'Apex Pro TKL (2023 Wireless)' },
  0x162a: { modelId: 'apex_pro_mini', name: 'Apex Pro Mini (Wired Alt)' },
  0x162c: { modelId: 'apex_pro_mini', name: 'Apex Pro Mini (Wireless Alt)' },
  0x1642: { modelId: 'apex_pro_tkl', name: 'Apex Pro TKL Gen 3' },
  0x1644: { modelId: 'apex_pro_full', name: 'Apex Pro Gen 3' },
};

// Helper to create key descriptors cleanly
const k = (code, label, hid, w = 1, omni = true) => ({ code, label, hid, w, omni });
const sp = (w = 0.5) => ({ spacer: true, w });

// Shared 60% OmniPoint core rows
const ROW_NUM = [
  k('Backquote', '`', 0x35), k('Digit1', '1', 0x1e), k('Digit2', '2', 0x1f),
  k('Digit3', '3', 0x20), k('Digit4', '4', 0x21), k('Digit5', '5', 0x22),
  k('Digit6', '6', 0x23), k('Digit7', '7', 0x24), k('Digit8', '8', 0x25),
  k('Digit9', '9', 0x26), k('Digit0', '0', 0x27), k('Minus', '-', 0x2d),
  k('Equal', '=', 0x2e), k('Backspace', 'Bksp', 0x2a, 2),
];

const ROW_QWERTY = [
  k('Tab', 'Tab', 0x2b, 1.5), k('KeyQ', 'Q', 0x14), k('KeyW', 'W', 0x1a),
  k('KeyE', 'E', 0x08), k('KeyR', 'R', 0x15), k('KeyT', 'T', 0x17),
  k('KeyY', 'Y', 0x1c), k('KeyU', 'U', 0x18), k('KeyI', 'I', 0x0c),
  k('KeyO', 'O', 0x12), k('KeyP', 'P', 0x13), k('BracketLeft', '[', 0x2f),
  k('BracketRight', ']', 0x30), k('Backslash', '\\', 0x31, 1.5),
];

const ROW_HOME = [
  k('CapsLock', 'Caps', 0x39, 1.75), k('KeyA', 'A', 0x04), k('KeyS', 'S', 0x16),
  k('KeyD', 'D', 0x07), k('KeyF', 'F', 0x09), k('KeyG', 'G', 0x0a),
  k('KeyH', 'H', 0x0b), k('KeyJ', 'J', 0x0d), k('KeyK', 'K', 0x0e),
  k('KeyL', 'L', 0x0f), k('Semicolon', ';', 0x33), k('Quote', "'", 0x34),
  k('Enter', 'Enter', 0x28, 2.25),
];

const ROW_BOTTOM = [
  k('ShiftLeft', 'LShift', 0xe1, 2.25), k('KeyZ', 'Z', 0x1d), k('KeyX', 'X', 0x1b),
  k('KeyC', 'C', 0x06), k('KeyV', 'V', 0x19), k('KeyB', 'B', 0x05),
  k('KeyN', 'N', 0x11), k('KeyM', 'M', 0x10), k('Comma', ',', 0x36),
  k('Period', '.', 0x37), k('Slash', '/', 0x38), k('ShiftRight', 'RShift', 0xe5, 2.75),
];

const ROW_MODS = [
  k('ControlLeft', 'LCtrl', 0xe0, 1.25), k('MetaLeft', 'Win', 0xe3, 1.25),
  k('AltLeft', 'LAlt', 0xe2, 1.25), k('Space', 'Space', 0x2c, 6.25),
  k('AltRight', 'RAlt', 0xe6, 1.25), k('FnKey', 'SS', 0xf0, 1.25),
  k('ContextMenu', 'Menu', 0x65, 1.25), k('ControlRight', 'RCtrl', 0xe4, 1.25),
];

const F_ROW_TKL = [
  k('Escape', 'Esc', 0x29, 1, false), sp(1),
  k('F1', 'F1', 0x3a, 1, false), k('F2', 'F2', 0x3b, 1, false),
  k('F3', 'F3', 0x3c, 1, false), k('F4', 'F4', 0x3d, 1, false), sp(0.5),
  k('F5', 'F5', 0x3e, 1, false), k('F6', 'F6', 0x3f, 1, false),
  k('F7', 'F7', 0x40, 1, false), k('F8', 'F8', 0x41, 1, false), sp(0.5),
  k('F9', 'F9', 0x42, 1, false), k('F10', 'F10', 0x43, 1, false),
  k('F11', 'F11', 0x44, 1, false), k('F12', 'F12', 0x45, 1, false), sp(0.35),
  k('PrintScreen', 'Prt', 0x46, 1, false), k('ScrollLock', 'Scr', 0x47, 1, false),
  k('Pause', 'Pse', 0x48, 1, false),
];

const ROW_MODS_FN = [
  k('ControlLeft', 'LCtrl', 0xe0, 1.25), k('MetaLeft', 'Win', 0xe3, 1.25),
  k('AltLeft', 'LAlt', 0xe2, 1.25), k('Space', 'Space', 0x2c, 6.25),
  k('AltRight', 'RAlt', 0xe6, 1.25), k('FnKey', 'Fn', 0xf0, 1.25),
  k('ContextMenu', 'Menu', 0x65, 1.25), k('ControlRight', 'RCtrl', 0xe4, 1.25),
];

export const KEYBOARD_MODELS = {
  apex_pro_tkl: {
    id: 'apex_pro_tkl',
    brand: 'SteelSeries',
    name: 'Apex Pro TKL (2023)',
    subtitle: 'OmniPoint 2.0 · 80% Tenkeyless · OLED Smart Display',
    hasOled: true,
    layoutClass: 'layout-tkl',
    pids: [0x1628, 0x1630, 0x1614],
    rows: [
      F_ROW_TKL,
      [...ROW_NUM, sp(0.35), k('Insert', 'Ins', 0x49, 1, false), k('Home', 'Hm', 0x4a, 1, false), k('PageUp', 'PgU', 0x4b, 1, false)],
      [...ROW_QWERTY, sp(0.35), k('Delete', 'Del', 0x4c, 1, false), k('End', 'End', 0x4d, 1, false), k('PageDown', 'PgD', 0x4e, 1, false)],
      [...ROW_HOME],
      [...ROW_BOTTOM, sp(1.35), k('ArrowUp', '↑', 0x52, 1, false)],
      [...ROW_MODS, sp(0.35), k('ArrowLeft', '←', 0x50, 1, false), k('ArrowDown', '↓', 0x51, 1, false), k('ArrowRight', '→', 0x4f, 1, false)],
    ],
  },

  apex_pro_mini: {
    id: 'apex_pro_mini',
    brand: 'SteelSeries',
    name: 'Apex Pro Mini (60%)',
    subtitle: 'OmniPoint 2.0 · 60% Compact · All 61 Magnetic Keys',
    hasOled: false,
    layoutClass: 'layout-mini',
    pids: [0x161e, 0x1620, 0x162a, 0x162c],
    rows: [
      [k('Escape', 'Esc', 0x29), ...ROW_NUM.slice(1)],
      ROW_QWERTY,
      ROW_HOME,
      ROW_BOTTOM,
      ROW_MODS,
    ],
  },

  wooting_60he: {
    id: 'wooting_60he',
    brand: 'Wooting',
    name: 'Wooting 60HE+',
    subtitle: 'Lekker Hall-Effect · 60% Compact · Rapid Trigger',
    hasOled: false,
    layoutClass: 'layout-mini',
    pids: [0x1310, 0x1312],
    rows: [
      [k('Escape', 'Esc', 0x29), ...ROW_NUM.slice(1)],
      ROW_QWERTY,
      ROW_HOME,
      ROW_BOTTOM,
      ROW_MODS_FN,
    ],
  },

  keychron_q1_he: {
    id: 'keychron_q1_he',
    brand: 'Keychron',
    name: 'Keychron Q1 HE (75%)',
    subtitle: 'Gateron Magnetic · 75% Exploded · VIA / QMK',
    hasOled: false,
    layoutClass: 'layout-tkl',
    pids: [],
    rows: [
      [
        k('Escape', 'Esc', 0x29), sp(0.35),
        k('F1', 'F1', 0x3a), k('F2', 'F2', 0x3b), k('F3', 'F3', 0x3c), k('F4', 'F4', 0x3d), sp(0.25),
        k('F5', 'F5', 0x3e), k('F6', 'F6', 0x3f), k('F7', 'F7', 0x40), k('F8', 'F8', 0x41), sp(0.25),
        k('F9', 'F9', 0x42), k('F10', 'F10', 0x43), k('F11', 'F11', 0x44), k('F12', 'F12', 0x45), sp(0.25),
        k('Delete', 'Del', 0x4c),
      ],
      [...ROW_NUM, sp(0.25), k('Home', 'Hm', 0x4a)],
      [...ROW_QWERTY, sp(0.25), k('PageUp', 'PgU', 0x4b)],
      [...ROW_HOME, sp(0.25), k('PageDown', 'PgD', 0x4e)],
      [
        k('ShiftLeft', 'LShift', 0xe1, 2.25), k('KeyZ', 'Z', 0x1d), k('KeyX', 'X', 0x1b),
        k('KeyC', 'C', 0x06), k('KeyV', 'V', 0x19), k('KeyB', 'B', 0x05),
        k('KeyN', 'N', 0x11), k('KeyM', 'M', 0x10), k('Comma', ',', 0x36),
        k('Period', '.', 0x37), k('Slash', '/', 0x38), k('ShiftRight', 'RShift', 0xe5, 1.75),
        sp(0.25), k('ArrowUp', '↑', 0x52), sp(0.25), k('End', 'End', 0x4d),
      ],
      [
        k('ControlLeft', 'LCtrl', 0xe0, 1.25), k('MetaLeft', 'Win', 0xe3, 1.25),
        k('AltLeft', 'LAlt', 0xe2, 1.25), k('Space', 'Space', 0x2c, 6.25),
        k('AltRight', 'RAlt', 0xe6, 1), k('FnKey', 'Fn', 0xf0, 1), k('ControlRight', 'RCtrl', 0xe4, 1),
        sp(0.25), k('ArrowLeft', '←', 0x50), k('ArrowDown', '↓', 0x51), k('ArrowRight', '→', 0x4f),
      ],
    ],
  },

  attack_shark_x68he: {
    id: 'attack_shark_x68he',
    brand: 'Attack Shark',
    name: 'Attack Shark X68 HE',
    subtitle: 'Hall-Effect Magnetic · 65% (68 Keys) · Rapid Trigger',
    hasOled: false,
    layoutClass: 'layout-mini',
    pids: [0x502d, 0x5026],
    rows: [
      [k('Escape', 'Esc', 0x29), ...ROW_NUM.slice(1), k('Delete', 'Del', 0x4c)],
      [...ROW_QWERTY, k('PageUp', 'PgU', 0x4b)],
      [...ROW_HOME, k('PageDown', 'PgD', 0x4e)],
      [
        k('ShiftLeft', 'LShift', 0xe1, 2.25), k('KeyZ', 'Z', 0x1d), k('KeyX', 'X', 0x1b),
        k('KeyC', 'C', 0x06), k('KeyV', 'V', 0x19), k('KeyB', 'B', 0x05),
        k('KeyN', 'N', 0x11), k('KeyM', 'M', 0x10), k('Comma', ',', 0x36),
        k('Period', '.', 0x37), k('Slash', '/', 0x38), k('ShiftRight', 'RShift', 0xe5, 1.75),
        k('ArrowUp', '↑', 0x52), k('End', 'End', 0x4d),
      ],
      [
        k('ControlLeft', 'LCtrl', 0xe0, 1.25), k('MetaLeft', 'Win', 0xe3, 1.25),
        k('AltLeft', 'LAlt', 0xe2, 1.25), k('Space', 'Space', 0x2c, 6.25),
        k('AltRight', 'RAlt', 0xe6, 1), k('FnKey', 'Fn', 0xf0, 1), k('ControlRight', 'RCtrl', 0xe4, 1),
        k('ArrowLeft', '←', 0x50), k('ArrowDown', '↓', 0x51), k('ArrowRight', '→', 0x4f),
      ],
    ],
  },

  custom_qmk: {
    id: 'custom_qmk',
    brand: 'VIA / QMK',
    name: 'Custom 65% QMK',
    subtitle: 'VIA / Vial Raw HID · 65% Compact + Arrows',
    hasOled: false,
    layoutClass: 'layout-mini',
    pids: [],
    rows: [
      [k('Escape', 'Esc', 0x29), ...ROW_NUM.slice(1), k('Delete', 'Del', 0x4c)],
      [...ROW_QWERTY, k('PageUp', 'PgU', 0x4b)],
      [...ROW_HOME, k('PageDown', 'PgD', 0x4e)],
      [
        k('ShiftLeft', 'LShift', 0xe1, 2.25), k('KeyZ', 'Z', 0x1d), k('KeyX', 'X', 0x1b),
        k('KeyC', 'C', 0x06), k('KeyV', 'V', 0x19), k('KeyB', 'B', 0x05),
        k('KeyN', 'N', 0x11), k('KeyM', 'M', 0x10), k('Comma', ',', 0x36),
        k('Period', '.', 0x37), k('Slash', '/', 0x38), k('ShiftRight', 'RShift', 0xe5, 1.75),
        k('ArrowUp', '↑', 0x52), k('End', 'End', 0x4d),
      ],
      [
        k('ControlLeft', 'LCtrl', 0xe0, 1.25), k('MetaLeft', 'Win', 0xe3, 1.25),
        k('AltLeft', 'LAlt', 0xe2, 1.25), k('Space', 'Space', 0x2c, 6.25),
        k('AltRight', 'RAlt', 0xe6, 1), k('FnKey', 'Fn', 0xf0, 1), k('ControlRight', 'RCtrl', 0xe4, 1),
        k('ArrowLeft', '←', 0x50), k('ArrowDown', '↓', 0x51), k('ArrowRight', '→', 0x4f),
      ],
    ],
  },

  apex_pro_full: {
    id: 'apex_pro_full',
    brand: 'SteelSeries',
    name: 'Apex Pro Full-Size',
    subtitle: 'OmniPoint · 100% Full Layout · Numpad + OLED Display',
    hasOled: true,
    layoutClass: 'layout-full',
    pids: [0x1610],
    rows: [
      [...F_ROW_TKL, sp(0.35), sp(4)],
      [
        ...ROW_NUM, sp(0.35),
        k('Insert', 'Ins', 0x49, 1, false), k('Home', 'Hm', 0x4a, 1, false), k('PageUp', 'PgU', 0x4b, 1, false), sp(0.35),
        k('NumLock', 'Num', 0x53, 1, false), k('NumpadDivide', '/', 0x54, 1, false), k('NumpadMultiply', '*', 0x55, 1, false), k('NumpadSubtract', '-', 0x56, 1, false),
      ],
      [
        ...ROW_QWERTY, sp(0.35),
        k('Delete', 'Del', 0x4c, 1, false), k('End', 'End', 0x4d, 1, false), k('PageDown', 'PgD', 0x4e, 1, false), sp(0.35),
        k('Numpad7', '7', 0x5f, 1, false), k('Numpad8', '8', 0x60, 1, false), k('Numpad9', '9', 0x61, 1, false), k('NumpadAdd', '+', 0x57, 1, false),
      ],
      [
        ...ROW_HOME, sp(3.7),
        k('Numpad4', '4', 0x5c, 1, false), k('Numpad5', '5', 0x5d, 1, false), k('Numpad6', '6', 0x5e, 1, false), k('NumpadAdd2', '+', 0x57, 1, false),
      ],
      [
        ...ROW_BOTTOM, sp(1.35),
        k('ArrowUp', '↑', 0x52, 1, false), sp(1.35),
        k('Numpad1', '1', 0x59, 1, false), k('Numpad2', '2', 0x5a, 1, false), k('Numpad3', '3', 0x5b, 1, false), k('NumpadEnter', 'Ent', 0x58, 1, false),
      ],
      [
        ...ROW_MODS, sp(0.35),
        k('ArrowLeft', '←', 0x50, 1, false), k('ArrowDown', '↓', 0x51, 1, false), k('ArrowRight', '→', 0x4f, 1, false), sp(0.35),
        k('Numpad0', '0', 0x62, 2, false), k('NumpadDecimal', '.', 0x63, 1, false), k('NumpadEnter2', 'Ent', 0x58, 1, false),
      ],
    ],
  },

  corsair_k95_platinum: {
    id: 'corsair_k95_platinum',
    brand: 'Corsair',
    name: 'Corsair K95 RGB Platinum',
    subtitle: 'Full-Size + G1–G6 Macro Column + 19-Zone LightEdge RGB',
    hasOled: false,
    layoutClass: 'layout-full',
    pids: [0x1b2d, 0x1b82, 0x1b11],
    rows: [
      [
        k('CorsairG1', 'G1', 0x68), sp(0.25),
        k('Escape', 'Esc', 0x29), sp(1),
        k('F1', 'F1', 0x3a), k('F2', 'F2', 0x3b), k('F3', 'F3', 0x3c), k('F4', 'F4', 0x3d), sp(0.5),
        k('F5', 'F5', 0x3e), k('F6', 'F6', 0x3f), k('F7', 'F7', 0x40), k('F8', 'F8', 0x41), sp(0.5),
        k('F9', 'F9', 0x42), k('F10', 'F10', 0x43), k('F11', 'F11', 0x44), k('F12', 'F12', 0x45), sp(0.35),
        k('PrintScreen', 'Prt', 0x46), k('ScrollLock', 'Scr', 0x47), k('Pause', 'Pse', 0x48), sp(0.35), sp(4),
      ],
      [
        k('CorsairG2', 'G2', 0x69), sp(0.25),
        ...ROW_NUM, sp(0.35),
        k('Insert', 'Ins', 0x49), k('Home', 'Hm', 0x4a), k('PageUp', 'PgU', 0x4b), sp(0.35),
        k('NumLock', 'Num', 0x53), k('NumpadDivide', '/', 0x54), k('NumpadMultiply', '*', 0x55), k('NumpadSubtract', '-', 0x56),
      ],
      [
        k('CorsairG3', 'G3', 0x6a), sp(0.25),
        ...ROW_QWERTY, sp(0.35),
        k('Delete', 'Del', 0x4c), k('End', 'End', 0x4d), k('PageDown', 'PgD', 0x4e), sp(0.35),
        k('Numpad7', '7', 0x5f), k('Numpad8', '8', 0x60), k('Numpad9', '9', 0x61), k('NumpadAdd', '+', 0x57),
      ],
      [
        k('CorsairG4', 'G4', 0x6b), sp(0.25),
        ...ROW_HOME, sp(3.7),
        k('Numpad4', '4', 0x5c), k('Numpad5', '5', 0x5d), k('Numpad6', '6', 0x5e), k('NumpadAdd2', '+', 0x57),
      ],
      [
        k('CorsairG5', 'G5', 0x6c), sp(0.25),
        ...ROW_BOTTOM, sp(1.35),
        k('ArrowUp', '↑', 0x52), sp(1.35),
        k('Numpad1', '1', 0x59), k('Numpad2', '2', 0x5a), k('Numpad3', '3', 0x5b), k('NumpadEnter', 'Ent', 0x58),
      ],
      [
        k('CorsairG6', 'G6', 0x6d), sp(0.25),
        ...ROW_MODS_FN, sp(0.35),
        k('ArrowLeft', '←', 0x50), k('ArrowDown', '↓', 0x51), k('ArrowRight', '→', 0x4f), sp(0.35),
        k('Numpad0', '0', 0x62, 2), k('NumpadDecimal', '.', 0x63), k('NumpadEnter2', 'Ent', 0x58),
      ],
    ],
  },

  corsair_full: {
    id: 'corsair_full',
    brand: 'Corsair',
    name: 'Corsair K70 / Strafe Full-Size',
    subtitle: '100% Full-Size Mechanical · Per-Key RGB Lighting',
    hasOled: false,
    layoutClass: 'layout-full',
    pids: [0x1b49, 0x1b6b, 0x1b55, 0x1b33, 0x1b38, 0x1b13, 0x1b4f, 0x1b20, 0x1b48, 0x1b3d],
    rows: [
      [
        k('Escape', 'Esc', 0x29), sp(1),
        k('F1', 'F1', 0x3a), k('F2', 'F2', 0x3b), k('F3', 'F3', 0x3c), k('F4', 'F4', 0x3d), sp(0.5),
        k('F5', 'F5', 0x3e), k('F6', 'F6', 0x3f), k('F7', 'F7', 0x40), k('F8', 'F8', 0x41), sp(0.5),
        k('F9', 'F9', 0x42), k('F10', 'F10', 0x43), k('F11', 'F11', 0x44), k('F12', 'F12', 0x45), sp(0.35),
        k('PrintScreen', 'Prt', 0x46), k('ScrollLock', 'Scr', 0x47), k('Pause', 'Pse', 0x48), sp(0.35), sp(4),
      ],
      [
        ...ROW_NUM, sp(0.35),
        k('Insert', 'Ins', 0x49), k('Home', 'Hm', 0x4a), k('PageUp', 'PgU', 0x4b), sp(0.35),
        k('NumLock', 'Num', 0x53), k('NumpadDivide', '/', 0x54), k('NumpadMultiply', '*', 0x55), k('NumpadSubtract', '-', 0x56),
      ],
      [
        ...ROW_QWERTY, sp(0.35),
        k('Delete', 'Del', 0x4c), k('End', 'End', 0x4d), k('PageDown', 'PgD', 0x4e), sp(0.35),
        k('Numpad7', '7', 0x5f), k('Numpad8', '8', 0x60), k('Numpad9', '9', 0x61), k('NumpadAdd', '+', 0x57),
      ],
      [
        ...ROW_HOME, sp(3.7),
        k('Numpad4', '4', 0x5c), k('Numpad5', '5', 0x5d), k('Numpad6', '6', 0x5e), k('NumpadAdd2', '+', 0x57),
      ],
      [
        ...ROW_BOTTOM, sp(1.35),
        k('ArrowUp', '↑', 0x52), sp(1.35),
        k('Numpad1', '1', 0x59), k('Numpad2', '2', 0x5a), k('Numpad3', '3', 0x5b), k('NumpadEnter', 'Ent', 0x58),
      ],
      [
        ...ROW_MODS_FN, sp(0.35),
        k('ArrowLeft', '←', 0x50), k('ArrowDown', '↓', 0x51), k('ArrowRight', '→', 0x4f), sp(0.35),
        k('Numpad0', '0', 0x62, 2), k('NumpadDecimal', '.', 0x63), k('NumpadEnter2', 'Ent', 0x58),
      ],
    ],
  },

  corsair_tkl: {
    id: 'corsair_tkl',
    brand: 'Corsair',
    name: 'Corsair K65 RGB TKL',
    subtitle: '80% Tenkeyless Mechanical · Per-Key RGB Lighting',
    hasOled: false,
    layoutClass: 'layout-tkl',
    pids: [0x1b17, 0x1b37, 0x1b39],
    rows: [
      [
        k('Escape', 'Esc', 0x29), sp(1),
        k('F1', 'F1', 0x3a), k('F2', 'F2', 0x3b), k('F3', 'F3', 0x3c), k('F4', 'F4', 0x3d), sp(0.5),
        k('F5', 'F5', 0x3e), k('F6', 'F6', 0x3f), k('F7', 'F7', 0x40), k('F8', 'F8', 0x41), sp(0.5),
        k('F9', 'F9', 0x42), k('F10', 'F10', 0x43), k('F11', 'F11', 0x44), k('F12', 'F12', 0x45), sp(0.35),
        k('PrintScreen', 'Prt', 0x46), k('ScrollLock', 'Scr', 0x47), k('Pause', 'Pse', 0x48),
      ],
      [...ROW_NUM, sp(0.35), k('Insert', 'Ins', 0x49), k('Home', 'Hm', 0x4a), k('PageUp', 'PgU', 0x4b)],
      [...ROW_QWERTY, sp(0.35), k('Delete', 'Del', 0x4c), k('End', 'End', 0x4d), k('PageDown', 'PgD', 0x4e)],
      [...ROW_HOME],
      [...ROW_BOTTOM, sp(1.35), k('ArrowUp', '↑', 0x52)],
      [...ROW_MODS_FN, sp(0.35), k('ArrowLeft', '←', 0x50), k('ArrowDown', '↓', 0x51), k('ArrowRight', '→', 0x4f)],
    ],
  },
};

export function getAllKeys(modelId) {
  const model = KEYBOARD_MODELS[modelId] || KEYBOARD_MODELS.apex_pro_tkl;
  const keys = [];
  for (const row of model.rows) {
    for (const item of row) {
      if (!item.spacer) keys.push(item);
    }
  }
  return keys;
}

export function getOmniKeys(modelId) {
  return getAllKeys(modelId).filter((key) => key.omni);
}

export function findKeyDef(modelId, code) {
  return getAllKeys(modelId).find((key) => key.code === code) || null;
}
