/**
 * VIA / QMK Raw HID Protocol Codec (UsagePage 0xFF60, Usage 0x61 — 32-byte reports)
 *
 * Works across 1,000+ QMK/VIA/Vial keyboards (Keychron, Akko, MonsGeek, NuPhy,
 * Glorious, Meletrix, Mode, and custom mechanical keyboards).
 */

export const VIA_CMD = {
  GET_PROTOCOL_VERSION: 0x01,
  GET_KEYBOARD_VALUE: 0x02,
  SET_KEYBOARD_VALUE: 0x03,
  DYNAMIC_KEYMAP_GET_KEYCODE: 0x04,
  DYNAMIC_KEYMAP_SET_KEYCODE: 0x05,
  LIGHTING_SET_VALUE: 0x07,
  LIGHTING_GET_VALUE: 0x08,
  LIGHTING_SAVE: 0x09,
  DYNAMIC_KEYMAP_GET_LAYER_COUNT: 0x11,
};

// QMK RGB Matrix VIA channel/value IDs (VIA v3 / QMK standard)
export const VIA_RGB_ID = {
  BRIGHTNESS: 0x01,
  EFFECT: 0x02,
  EFFECT_SPEED: 0x03,
  COLOR: 0x04,
};

export const QMK_KEYCODES = [
  { code: 0x0000, label: 'KC_NO (Disabled)' },
  { code: 0x0001, label: 'KC_TRNS (Transparent)' },
  { code: 0x0004, label: 'A' }, { code: 0x0005, label: 'B' }, { code: 0x0006, label: 'C' },
  { code: 0x0007, label: 'D' }, { code: 0x0008, label: 'E' }, { code: 0x0009, label: 'F' },
  { code: 0x000a, label: 'G' }, { code: 0x000b, label: 'H' }, { code: 0x000c, label: 'I' },
  { code: 0x000d, label: 'J' }, { code: 0x000e, label: 'K' }, { code: 0x000f, label: 'L' },
  { code: 0x0010, label: 'M' }, { code: 0x0011, label: 'N' }, { code: 0x0012, label: 'O' },
  { code: 0x0013, label: 'P' }, { code: 0x0014, label: 'Q' }, { code: 0x0015, label: 'R' },
  { code: 0x0016, label: 'S' }, { code: 0x0017, label: 'T' }, { code: 0x0018, label: 'U' },
  { code: 0x0019, label: 'V' }, { code: 0x001a, label: 'W' }, { code: 0x001b, label: 'X' },
  { code: 0x001c, label: 'Y' }, { code: 0x001d, label: 'Z' },
  { code: 0x001e, label: '1' }, { code: 0x001f, label: '2' }, { code: 0x0020, label: '3' },
  { code: 0x0021, label: '4' }, { code: 0x0022, label: '5' }, { code: 0x0023, label: '6' },
  { code: 0x0024, label: '7' }, { code: 0x0025, label: '8' }, { code: 0x0026, label: '9' },
  { code: 0x0027, label: '0' },
  { code: 0x0028, label: 'Enter' }, { code: 0x0029, label: 'Escape' },
  { code: 0x002a, label: 'Backspace' }, { code: 0x002b, label: 'Tab' },
  { code: 0x002c, label: 'Space' }, { code: 0x0039, label: 'Caps Lock' },
  { code: 0x003a, label: 'F1' }, { code: 0x003b, label: 'F2' }, { code: 0x003c, label: 'F3' },
  { code: 0x003d, label: 'F4' }, { code: 0x003e, label: 'F5' }, { code: 0x003f, label: 'F6' },
  { code: 0x0040, label: 'F7' }, { code: 0x0041, label: 'F8' }, { code: 0x0042, label: 'F9' },
  { code: 0x0043, label: 'F10' }, { code: 0x0044, label: 'F11' }, { code: 0x0045, label: 'F12' },
  { code: 0x0068, label: 'F13' }, { code: 0x0069, label: 'F14' }, { code: 0x006a, label: 'F15' },
  { code: 0x006b, label: 'F16' }, { code: 0x006c, label: 'F17' }, { code: 0x006d, label: 'F18' },
  { code: 0x0046, label: 'Print Screen' }, { code: 0x0049, label: 'Insert' }, { code: 0x004a, label: 'Home' },
  { code: 0x004b, label: 'Page Up' }, { code: 0x004c, label: 'Delete' }, { code: 0x004d, label: 'End' },
  { code: 0x004e, label: 'Page Down' },
  { code: 0x00e0, label: 'Left Ctrl' }, { code: 0x00e1, label: 'Left Shift' },
  { code: 0x00e2, label: 'Left Alt' }, { code: 0x00e3, label: 'Left Win/GUI' },
  { code: 0x00e4, label: 'Right Ctrl' }, { code: 0x00e5, label: 'Right Shift' },
  { code: 0x00e6, label: 'Right Alt' }, { code: 0x00e7, label: 'Right Win/GUI' },
  { code: 0x004f, label: 'Right Arrow' }, { code: 0x0050, label: 'Left Arrow' },
  { code: 0x0051, label: 'Down Arrow' }, { code: 0x0052, label: 'Up Arrow' },
  { code: 0x00a8, label: 'Mute' }, { code: 0x00a9, label: 'Vol Up' }, { code: 0x00aa, label: 'Vol Down' },
  { code: 0x00ae, label: 'Play/Pause' }, { code: 0x00ab, label: 'Next Track' }, { code: 0x00ac, label: 'Prev Track' },
  { code: 0x5221, label: 'MO(1) — Hold Layer 1' },
  { code: 0x5222, label: 'MO(2) — Hold Layer 2' },
];

export function buildViaPacket(cmd, ...args) {
  const buf = new Uint8Array(32);
  buf[0] = cmd & 0xff;
  args.forEach((v, idx) => {
    if (1 + idx < 32) buf[1 + idx] = v & 0xff;
  });
  return buf;
}

export function buildViaSetKeycode(layer, row, col, keycode16) {
  return buildViaPacket(
    VIA_CMD.DYNAMIC_KEYMAP_SET_KEYCODE,
    layer & 0xff,
    row & 0xff,
    col & 0xff,
    (keycode16 >> 8) & 0xff,
    keycode16 & 0xff
  );
}

export function buildViaRgbBrightness(percent) {
  const val = Math.max(0, Math.min(255, Math.round((percent / 100) * 255)));
  return buildViaPacket(VIA_CMD.LIGHTING_SET_VALUE, 0x03, VIA_RGB_ID.BRIGHTNESS, val);
}

export function buildViaRgbColor(hex) {
  const clean = (hex || '#ff5500').replace('#', '');
  const r = (parseInt(clean.slice(0, 2), 16) || 0) / 255;
  const g = (parseInt(clean.slice(2, 4), 16) || 0) / 255;
  const b = (parseInt(clean.slice(4, 6), 16) || 0) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h = (h * 60 + 360) % 360;
  }
  const s = max === 0 ? 0 : d / max;
  const viaHue = Math.round((h / 360) * 255);
  const viaSat = Math.round(s * 255);
  return buildViaPacket(VIA_CMD.LIGHTING_SET_VALUE, 0x03, VIA_RGB_ID.COLOR, viaHue, viaSat);
}
