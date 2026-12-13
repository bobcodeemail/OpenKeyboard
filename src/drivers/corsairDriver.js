/**
 * Corsair CUE / NXP RGB Keyboard HID Protocol Driver (VID 0x1B1C, UsagePage 0xFFC2)
 *
 * Implements the 64-byte HID Output Report protocol documented by ckb-next & OpenRGB:
 *  - Firmware Info Probe:   [0x0E, 0x01, ...] -> deviceType @0x13 (0xC0=KB), layout @0x16 (0x00=ANSI, 0x01=ISO)
 *  - Hardware Top-Row Mode: [0x07, 0x04, 0x01] x2 (keeps Profile, Brightness, Win-Lock & HW macros working!)
 *  - Per-Key Input Table:   6 x [0x07, 0x40, count, 0x00, keyIdx, action...] across N_KEYS_HW = 152 keys:
 *      * k=70 (profswitch) -> ACT_NEXT  (0x03)
 *      * k=71 (light)      -> ACT_LIGHT (0x01)
 *      * k=96 (lock)       -> ACT_LOCK  (0x08)
 *      * k=120..125 (G1-6) -> IN_HID | IN_CORSAIR (0xC0) so G1-G6 fire 0x03 input events for remapping!
 *      * k=132..135 (MR/M) -> ACT_MR_RING..ACT_M3 (0x09..0x0C)
 *      * all other keys    -> IN_HID (0x80) native NKRO USB HID keystrokes
 *  - Lighting Control:      [0x07, 0x05, 0x02, 0x00, brightness(0..3)] + [0x07, 0x05, 0x08, 0x00, 0x01] (LightEdge)
 *  - 24-bit Per-Key Stream: 3 x [0x7F, pktId(1..3), len(60/60/48 or 24), 0x00, data...]
 *                           + [0x07, 0x28, ch(1=R,2=G,3=B), 0x03, finish(1,1,2)] per channel
 */

export const CORSAIR_VID = 0x1b1c;
export const CORSAIR_USAGE_PAGE = 0xffc2;

const CORSAIR_CMD_WRITE = 0x07;
const CORSAIR_CMD_READ = 0x0e;
const CORSAIR_CMD_STREAM = 0x7f;

// ckb-next key input flags (src/daemon/device.h)
const IN_HID = 0x80;
const IN_CORSAIR = 0x40;
const ACT_LIGHT = 0x01;
const ACT_NEXT = 0x03;
const ACT_LOCK = 0x08;
const ACT_MR_RING = 0x09;
const ACT_M1 = 0x0a;
const ACT_M2 = 0x0b;
const ACT_M3 = 0x0c;
const N_KEYS_HW = 152;

// PIDs with LightEdge / extended lighting submode (0x07 0x05 0x08 0x00 0x01)
const EXTENDED_LIGHTING_PIDS = new Set([
  0x1b2d, // K95 RGB Platinum
  0x1b82, // K95 RGB Platinum SE
  0x1b49, // K70 RGB MK.2
  0x1b6b, // K70 RGB MK.2 SE
  0x1b55, // K70 RGB MK.2 Low Profile
  0x1b38, // K70 RGB Rapidfire
  0x1b48, // Strafe RGB MK.2
  0x1b4f, // K68 RGB
  0x1b3d, // K55 RGB (3-zone)
]);

// PIDs using 168-byte channel buffers (3rd stream chunk = 48B instead of 24B) for G-keys + 19-LED LightEdge
const EXTENDED_168_PIDS = new Set([
  0x1b2d, // K95 RGB Platinum
  0x1b82, // K95 RGB Platinum SE
  0x1b11, // K95 RGB
]);

// Only K70 RGB MK.2 / LP support the `lght_00.d` hardware mode file (OpenRGB CorsairPeripheralControllerDetect.cpp:135)
const SUPPORTS_LGHT00_HW_PIDS = new Set([0x1b49, 0x1b55]);

/**
 * Exact DOM key code -> Corsair 168-slot RGB matrix index (0..167)
 * Verified against OpenRGB `RGBController_CorsairPeripheral.cpp` (`keys_k95_plat`) & `ckb-next` (`keymap.c`).
 */
export const CODE_TO_CORSAIR_LED = {
  Escape: 0,
  Backquote: 1,
  Tab: 2,
  CapsLock: 3,
  ShiftLeft: 4,
  ControlLeft: 5,
  F12: 6,
  Equal: 7,
  Numpad7: 9,
  CorsairG1: 10, // 0x0A
  F1: 12,
  Digit1: 13,
  KeyQ: 14,
  KeyA: 15,
  MetaLeft: 17,
  PrintScreen: 18,
  Numpad8: 21,
  CorsairG2: 22, // 0x16
  F2: 24,
  Digit2: 25,
  KeyW: 26,
  KeyS: 27,
  KeyZ: 28,
  AltLeft: 29,
  ScrollLock: 30,
  Backspace: 31,
  Numpad9: 33,
  CorsairG3: 34, // 0x22
  F3: 36,
  Digit3: 37,
  KeyE: 38,
  KeyD: 39,
  KeyX: 40,
  Pause: 42,
  Delete: 43,
  CorsairG4: 46, // 0x2E
  F4: 48,
  Digit4: 49,
  KeyR: 50,
  KeyF: 51,
  KeyC: 52,
  Space: 53,
  Insert: 54,
  End: 55,
  Numpad4: 57,
  CorsairG5: 58, // 0x3A
  F5: 60,
  Digit5: 61,
  KeyT: 62,
  KeyG: 63,
  KeyV: 64,
  Home: 66,
  PageDown: 67,
  Numpad5: 69,
  CorsairG6: 70, // 0x46
  F6: 72,
  Digit6: 73,
  KeyY: 74,
  KeyH: 75,
  KeyB: 76,
  PageUp: 78,
  ShiftRight: 79,
  NumLock: 80,
  Numpad6: 81,
  F7: 84,
  Digit7: 85,
  KeyU: 86,
  KeyJ: 87,
  KeyN: 88,
  AltRight: 89,
  BracketRight: 90,
  ControlRight: 91,
  NumpadDivide: 92,
  Numpad1: 93,
  F8: 96,
  Digit8: 97,
  KeyI: 98,
  KeyK: 99,
  KeyM: 100,
  MetaRight: 101,
  FnKey: 101,
  Backslash: 102,
  ArrowUp: 103,
  NumpadMultiply: 104,
  Numpad2: 105,
  F9: 108,
  Digit9: 109,
  KeyO: 110,
  KeyL: 111,
  Comma: 112,
  ContextMenu: 113,
  IntlBackslash: 114,
  ArrowLeft: 115,
  NumpadSubtract: 116,
  Numpad3: 117,
  F10: 120,
  Digit0: 121,
  KeyP: 122,
  Semicolon: 123,
  Period: 124,
  Enter: 126,
  ArrowDown: 127,
  NumpadAdd: 128,
  NumpadAdd2: 128,
  Numpad0: 129,
  F11: 132,
  Minus: 133,
  BracketLeft: 134,
  Quote: 135,
  Slash: 136,
  ArrowRight: 139,
  NumpadEnter: 140,
  NumpadEnter2: 140,
  NumpadDecimal: 141,
};

export const EXTRA_MEDIA_LEDS = [8, 20, 32, 44, 47, 56, 59, 68, 125, 137];
export const LIGHTEDGE_LEDS = [
  144, 145, 146, 158, 160, 147, 148, 149, 150, 151,
  152, 153, 154, 155, 159, 162, 161, 156, 157,
];

// Default G1-G6 virtual key mappings (QMK/USB HID keycodes -> translated to Win32 VK by Bridge)
export const DEFAULT_CORSAIR_GKEYS = {
  CorsairG1: 0x0068, // F13
  CorsairG2: 0x0069, // F14
  CorsairG3: 0x006a, // F15
  CorsairG4: 0x006b, // F16
  CorsairG5: 0x006c, // F17
  CorsairG6: 0x006d, // F18
};

function parseHexRgb(hex, scale = 1) {
  const clean = String(hex || '#ff5500').replace('#', '');
  const r = Math.min(255, Math.max(0, Math.round((parseInt(clean.slice(0, 2), 16) || 0) * scale)));
  const g = Math.min(255, Math.max(0, Math.round((parseInt(clean.slice(2, 4), 16) || 0) * scale)));
  const b = Math.min(255, Math.max(0, Math.round((parseInt(clean.slice(4, 6), 16) || 0) * scale)));
  return { r, g, b };
}

function brightnessPctToCorsairHw(pct = 100) {
  if (pct <= 5) return 0x00;
  if (pct <= 38) return 0x01;
  if (pct <= 72) return 0x02;
  return 0x03;
}

/**
 * 64-byte Output Report to query Corsair firmware version & physical layout (ANSI vs ISO).
 */
export function buildCorsairFirmwareProbePacket() {
  const buf = new Uint8Array(64);
  buf[0] = CORSAIR_CMD_READ; // 0x0E
  buf[1] = 0x01;             // FIELD_IDENT
  return buf;
}

/**
 * Parse 64-byte (or 65-byte with leading reportId) reply from Firmware Info (0x0E 0x01).
 */
export function parseCorsairFirmwareReply(bytes) {
  if (!bytes || bytes.length < 24) return null;
  const off = bytes[0] === CORSAIR_CMD_READ ? 0 : bytes[1] === CORSAIR_CMD_READ ? 1 : 0;
  const devType = bytes[0x13 + off];
  const minor = bytes[0x07 + off];
  const major = bytes[0x08 + off];
  const layoutByte = bytes[0x16 + off];
  const layoutNames = { 0x00: 'ANSI', 0x01: 'ISO', 0x02: 'ABNT', 0x03: 'JIS', 0x04: 'DUBEOLSIK' };
  return {
    isValid: devType === 0xc0 || devType === 0xc1 || devType === 0xc2,
    isKeyboard: devType === 0xc0,
    firmware: `${major}.${minor.toString(16).padStart(2, '0')}`,
    layoutByte,
    layoutName: layoutNames[layoutByte] || 'ANSI',
    isIso: layoutByte === 0x01,
  };
}

/**
 * Decode a 64-byte Corsair proprietary input packet (`bytes[0] === 0x03`, `CORSAIR_IN`)
 * and return an array of `{ code: 'CorsairG1'..'CorsairG6', pressed: boolean }` states.
 * In ckb-next `keymap.c`, g1..g6 occupy indices 120..125 (byte 15 of the 19-byte key bitfield, bits 0..5).
 */
export function parseCorsairGKeyInputReport(bytes) {
  if (!bytes || bytes.length < 18) return null;
  const off = bytes[0] === 0x03 ? 1 : (bytes[0] === 0x00 && bytes[1] === 0x03 ? 2 : -1);
  if (off < 0 || off + 15 >= bytes.length) return null;
  const gMask = bytes[off + 15]; // bits 0..5 = k=120..125 (G1..G6)
  return [
    { code: 'CorsairG1', pressed: (gMask & 0x01) !== 0 },
    { code: 'CorsairG2', pressed: (gMask & 0x02) !== 0 },
    { code: 'CorsairG3', pressed: (gMask & 0x04) !== 0 },
    { code: 'CorsairG4', pressed: (gMask & 0x08) !== 0 },
    { code: 'CorsairG5', pressed: (gMask & 0x10) !== 0 },
    { code: 'CorsairG6', pressed: (gMask & 0x20) !== 0 },
  ];
}

function actionForCorsairKeyIndex(k, enableSoftwareGKeys = true) {
  if (k === 70) return ACT_NEXT;                    // Profile switch button -> native hardware profile cycle!
  if (k === 71) return ACT_LIGHT;                   // Brightness button -> native hardware brightness cycle!
  if (k === 96) return ACT_LOCK;                    // Win-Lock button -> native hardware Windows key lock!
  if (k === 132) return ACT_MR_RING;                // MR button
  if (k === 133) return ACT_M1;                     // M1 button
  if (k === 134) return ACT_M2;                     // M2 button
  if (k === 135) return ACT_M3;                     // M3 button
  if (k >= 120 && k <= 125 && enableSoftwareGKeys) {
    return IN_HID | IN_CORSAIR;                     // G1..G6 -> emit 0x03 Corsair input events for remapping!
  }
  return IN_HID;                                    // Standard keys -> pure hardware NKRO HID input!
}

/**
 * Build software-lighting init packets while PRESERVING hardware Profile, Brightness, and Win-Lock buttons!
 * (Fixes OpenRGB's `07 04 02` + all-`0xC0` table bug that disabled top-row hardware buttons.)
 */
export function buildCorsairSoftwareInitPackets({ pid = 0x1b2d, brightnessPct = 100, enableSoftwareGKeys = true } = {}) {
  const packets = [];
  const needsExtended = EXTENDED_LIGHTING_PIDS.has(pid);

  if (needsExtended) {
    // 1. Always set top-row Special Function mode to HARDWARE (07 04 01, sent twice per ckb-next device_keyboard.c:61)
    //    so physical Profile, Brightness, and Win-Lock buttons ALWAYS work natively on the keyboard!
    for (let rep = 0; rep < 2; rep++) {
      const spec = new Uint8Array(64);
      spec[0] = CORSAIR_CMD_WRITE; // 0x07
      spec[1] = 0x04;              // FIELD_SPECIAL
      spec[2] = 0x01;              // MODE_HARDWARE
      packets.push({
        label: 'Corsair Special Function -> Hardware (0x07 0x04 0x01)',
        data: spec,
        forceFeature: false,
        targetLength: 65,
        delayAfterMs: 12,
        silent: rep > 0,
      });
    }

    // 2. Program all 152 hardware key indices (`FIELD_KEYINPUT = 0x40`) with native ACT_NEXT / ACT_LIGHT / ACT_LOCK
    //    so Profile, Brightness, and Win-Lock ALWAYS function natively in hardware!
    for (let k = 0; k < N_KEYS_HW; ) {
      const mapPkt = new Uint8Array(64);
      mapPkt[0] = CORSAIR_CMD_WRITE; // 0x07
      mapPkt[1] = 0x40;              // FIELD_KEYINPUT
      let pair = 0;
      for (; pair < 30 && k < N_KEYS_HW; pair++, k++) {
        mapPkt[4 + pair * 2] = k & 0xff;
        mapPkt[5 + pair * 2] = actionForCorsairKeyIndex(k, enableSoftwareGKeys) & 0xff;
      }
      mapPkt[2] = pair & 0xff;
      packets.push({
        label: `Corsair Key Action Table (${k - pair}..${k - 1})`,
        data: mapPkt,
        forceFeature: false,
        targetLength: 65,
        delayAfterMs: 6,
        silent: true,
      });
    }
  }

  // 3. Commit key input table & switch LIGHTING (0x05) to Software 24-bit Direct control
  const lightCtrl = new Uint8Array(64);
  lightCtrl[0] = CORSAIR_CMD_WRITE; // 0x07
  lightCtrl[1] = 0x05;              // FIELD_LIGHTING
  lightCtrl[2] = 0x02;              // MODE_SOFTWARE
  lightCtrl[4] = brightnessPctToCorsairHw(brightnessPct);
  packets.push({
    label: `Corsair Lighting Control -> Software (0x07 0x05 0x02, bright=${lightCtrl[4]})`,
    data: lightCtrl,
    forceFeature: false,
    targetLength: 65,
    delayAfterMs: 10,
  });

  if (needsExtended) {
    // Enable K95 Platinum LightEdge / extended zone direct lighting
    const extInit = new Uint8Array(64);
    extInit[0] = CORSAIR_CMD_WRITE;
    extInit[1] = 0x05;
    extInit[2] = 0x08;
    extInit[4] = 0x01;
    packets.push({
      label: 'Corsair LightEdge Zone Enable (0x07 0x05 0x08)',
      data: extInit,
      forceFeature: false,
      targetLength: 65,
      delayAfterMs: 8,
    });
  }

  return packets;
}

function buildStreamPacket(packetId, slice, label, silent = true) {
  const buf = new Uint8Array(64);
  buf[0] = CORSAIR_CMD_STREAM; // 0x7F
  buf[1] = packetId & 0xff;
  buf[2] = slice.length & 0xff;
  buf[3] = 0x00;
  buf.set(slice, 4);
  return {
    label,
    data: buf,
    forceFeature: false,
    targetLength: 65,
    delayAfterMs: 3,
    silent,
  };
}

function buildSubmitChannelPacket(channel, packetCount, finishVal, silent = true) {
  const buf = new Uint8Array(64);
  buf[0] = CORSAIR_CMD_WRITE; // 0x07
  buf[1] = 0x28;              // SUBMIT_KEYBOARD_COLOR_24
  buf[2] = channel & 0xff;    // 1=Red, 2=Green, 3=Blue
  buf[3] = packetCount & 0xff;
  buf[4] = finishVal & 0xff;  // 1=stage, 2=commit & display
  return {
    label: `Corsair Submit 24-bit Channel ${channel} (finish=${finishVal})`,
    data: buf,
    forceFeature: false,
    targetLength: 65,
    delayAfterMs: finishVal === 2 ? 6 : 3,
    silent,
  };
}

/**
 * Build Direct 24-bit Per-Key RGB packets (`SetLEDsKeyboardFull` or 3-zone K55 `0x25`).
 */
export function buildCorsairDirectRgbPackets(profile, liveColorMap = null, options = {}) {
  const pid = options.pid || 0x1b2d;
  const includeInit = options.includeInit !== false;
  const silent = Boolean(options.silent);

  const rgb = profile.rgb || {
    mode: 'static',
    brightness: 100,
    primaryColor: '#ff5500',
    secondaryColor: '#00d2ff',
  };
  const scale = Math.max(0, Math.min(100, rgb.brightness ?? 100)) / 100;
  const primary = parseHexRgb(rgb.primaryColor || '#ff5500', scale);
  const secondary = parseHexRgb(rgb.secondaryColor || '#00d2ff', scale);

  const packets = includeInit
    ? buildCorsairSoftwareInitPackets({ pid, brightnessPct: rgb.brightness ?? 100 })
    : [];

  if (pid === 0x1b3d) {
    const right = rgb.mode === 'cyberpunk' ? secondary : primary;
    const zBuf = new Uint8Array(64);
    zBuf[0] = CORSAIR_CMD_WRITE;
    zBuf[1] = 0x25;
    zBuf[4] = primary.r; zBuf[5] = primary.g; zBuf[6] = primary.b;
    zBuf[7] = primary.r; zBuf[8] = primary.g; zBuf[9] = primary.b;
    zBuf[10] = right.r;  zBuf[11] = right.g;  zBuf[12] = right.b;
    packets.push({
      label: 'Corsair K55 3-Zone RGB (0x07 0x25)',
      data: zBuf,
      forceFeature: false,
      targetLength: 65,
      silent,
    });
    return packets;
  }

  const red = new Uint8Array(168);
  const grn = new Uint8Array(168);
  const blu = new Uint8Array(168);

  const setLed = (idx, c) => {
    if (idx < 0 || idx >= 168) return;
    red[idx] = c.r;
    grn[idx] = c.g;
    blu[idx] = c.b;
  };

  for (const [code, ledIdx] of Object.entries(CODE_TO_CORSAIR_LED)) {
    let c;
    if (liveColorMap && liveColorMap.has(code)) {
      c = parseHexRgb(liveColorMap.get(code), 1);
    } else if (profile.keys && profile.keys[code]?.color) {
      c = parseHexRgb(profile.keys[code].color, scale);
    } else {
      c = primary;
    }
    setLed(ledIdx, c);
  }

  // Mirror ANSI Backslash & Left Shift onto ISO # (16 / 0x72=114) so ISO-ES/UK/DE boards have zero dark keys
  setLed(16, { r: red[102] || primary.r, g: grn[102] || primary.g, b: blu[102] || primary.b });
  setLed(0x72, { r: red[102] || primary.r, g: grn[102] || primary.g, b: blu[102] || primary.b });
  if (!liveColorMap || !liveColorMap.has('IntlBackslash')) {
    setLed(114, { r: red[4] || primary.r, g: grn[4] || primary.g, b: blu[4] || primary.b });
  }

  for (const mIdx of EXTRA_MEDIA_LEDS) {
    setLed(mIdx, primary);
  }

  // Color the 19-LED LightEdge bar dynamically across columns so Wave/Breathe/Cyberpunk animate the top bar too!
  const sampleLeft = liveColorMap?.get('Escape') ? parseHexRgb(liveColorMap.get('Escape'), 1) : primary;
  const sampleMid = liveColorMap?.get('F6') ? parseHexRgb(liveColorMap.get('F6'), 1) : primary;
  const sampleRight = liveColorMap?.get('Backspace')
    ? parseHexRgb(liveColorMap.get('Backspace'), 1)
    : (rgb.mode === 'cyberpunk' ? secondary : primary);
  LIGHTEDGE_LEDS.forEach((edgeIdx, i) => {
    const c = i < 6 ? sampleLeft : i < 13 ? sampleMid : sampleRight;
    setLed(edgeIdx, c);
  });

  const tailLen = EXTENDED_168_PIDS.has(pid) ? 48 : 24;

  packets.push(buildStreamPacket(1, red.subarray(0, 60), 'Corsair Stream Red 1/3', true));
  packets.push(buildStreamPacket(2, red.subarray(60, 120), 'Corsair Stream Red 2/3', true));
  packets.push(buildStreamPacket(3, red.subarray(120, 120 + tailLen), 'Corsair Stream Red 3/3', true));
  packets.push(buildSubmitChannelPacket(1, 3, 1, true));

  packets.push(buildStreamPacket(1, grn.subarray(0, 60), 'Corsair Stream Green 1/3', true));
  packets.push(buildStreamPacket(2, grn.subarray(60, 120), 'Corsair Stream Green 2/3', true));
  packets.push(buildStreamPacket(3, grn.subarray(120, 120 + tailLen), 'Corsair Stream Green 3/3', true));
  packets.push(buildSubmitChannelPacket(2, 3, 1, true));

  packets.push(buildStreamPacket(1, blu.subarray(0, 60), 'Corsair Stream Blue 1/3', true));
  packets.push(buildStreamPacket(2, blu.subarray(60, 120), 'Corsair Stream Blue 2/3', true));
  packets.push(buildStreamPacket(3, blu.subarray(120, 120 + tailLen), 'Corsair Stream Blue 3/3', true));
  packets.push(buildSubmitChannelPacket(3, 3, 2, silent));

  return packets;
}

/**
 * Build Onboard Static Color save packets (`savergb_kb` in ckb-next `led_keyboard.c`: `0x07 0x14 0x03 0x01 0x01 <mode> <ch>`)
 * so static per-key colors persist to the keyboard's active hardware profile slot!
 */
export function buildCorsairSaveHardwareColorsPackets(profile, liveColorMap = null, slotIndex = 0) {
  const rgb = profile.rgb || { brightness: 100, primaryColor: '#ff5500', secondaryColor: '#00d2ff' };
  const scale = Math.max(0, Math.min(100, rgb.brightness ?? 100)) / 100;
  const primary = parseHexRgb(rgb.primaryColor || '#ff5500', scale);

  const red = new Uint8Array(144);
  const grn = new Uint8Array(144);
  const blu = new Uint8Array(144);

  for (const [code, ledIdx] of Object.entries(CODE_TO_CORSAIR_LED)) {
    if (ledIdx >= 144) continue;
    const c = (liveColorMap && liveColorMap.has(code))
      ? parseHexRgb(liveColorMap.get(code), 1)
      : (profile.keys && profile.keys[code]?.color)
      ? parseHexRgb(profile.keys[code].color, scale)
      : primary;
    red[ledIdx] = c.r;
    grn[ledIdx] = c.g;
    blu[ledIdx] = c.b;
  }

  const hwModeSlot = Math.max(1, Math.min(3, (slotIndex % 3) + 1));
  const packets = [];
  const channels = [
    { id: 1, arr: red, name: 'Red' },
    { id: 2, arr: grn, name: 'Green' },
    { id: 3, arr: blu, name: 'Blue' },
  ];

  for (const ch of channels) {
    packets.push(buildStreamPacket(1, ch.arr.subarray(0, 60), `Corsair HW Save ${ch.name} 1/3`, true));
    packets.push(buildStreamPacket(2, ch.arr.subarray(60, 120), `Corsair HW Save ${ch.name} 2/3`, true));
    packets.push(buildStreamPacket(3, ch.arr.subarray(120, 144), `Corsair HW Save ${ch.name} 3/3`, true));
    const saveCmd = new Uint8Array(64);
    saveCmd[0] = CORSAIR_CMD_WRITE; // 0x07
    saveCmd[1] = 0x14;              // FIELD_KB_HWCLR
    saveCmd[2] = 0x03;
    saveCmd[3] = 0x01;
    saveCmd[4] = 0x01;
    saveCmd[5] = hwModeSlot;
    saveCmd[6] = ch.id;
    packets.push({
      label: `Corsair Save Hardware Color ${ch.name} (Slot ${hwModeSlot})`,
      data: saveCmd,
      forceFeature: false,
      targetLength: 65,
      delayAfterMs: 25,
      silent: ch.id < 3,
    });
  }

  return packets;
}

export function buildCorsairHardwareModePackets(profile) {
  const rgb = profile.rgb || { mode: 'wave', brightness: 100, speed: 50, primaryColor: '#ff5500', secondaryColor: '#00d2ff' };
  const hwBright = brightnessPctToCorsairHw(rgb.brightness ?? 100);
  const spdPct = rgb.speed ?? 50;
  const hwSpeed = spdPct <= 35 ? 0x01 : spdPct <= 72 ? 0x02 : 0x03;
  const isWave = rgb.mode === 'wave';
  const modeVal = isWave ? 0x03 : 0x01;
  const c1 = parseHexRgb(rgb.primaryColor || '#ff5500', 1);
  const c2 = parseHexRgb(rgb.secondaryColor || rgb.primaryColor || '#ff5500', 1);

  const packets = [];
  const pBright = new Uint8Array(64);
  pBright[0] = CORSAIR_CMD_WRITE; pBright[1] = 0x05; pBright[2] = 0x02; pBright[4] = hwBright;
  packets.push({ label: `Corsair HW Brightness (${hwBright}/3)`, data: pBright, forceFeature: false, targetLength: 65, delayAfterMs: 10 });

  const pFile = new Uint8Array(64);
  pFile[0] = CORSAIR_CMD_WRITE; pFile[1] = 0x17; pFile[2] = 0x05;
  pFile.set([0x6c, 0x67, 0x68, 0x74, 0x5f, 0x30, 0x30, 0x2e, 0x64], 4);
  packets.push({ label: 'Corsair Open Onboard Slot "lght_00.d"', data: pFile, forceFeature: false, targetLength: 65, delayAfterMs: 12 });

  const pMode = new Uint8Array(64);
  pMode[0] = CORSAIR_CMD_STREAM; pMode[1] = 0x01; pMode[2] = 0x0d;
  pMode[4] = modeVal; pMode[5] = hwSpeed; pMode[7] = 0x01;
  if (isWave) {
    pMode[6] = 0x01;
  } else {
    pMode[6] = 0x03;
    pMode[9] = c1.r; pMode[10] = c1.g; pMode[11] = c1.b; pMode[12] = 0xff;
    pMode[13] = c2.r; pMode[14] = c2.g; pMode[15] = c2.b; pMode[16] = 0xff;
  }
  packets.push({ label: `Corsair Stream Hardware FX (${isWave ? 'Rainbow Wave' : 'Color Pulse'})`, data: pMode, forceFeature: false, targetLength: 65, delayAfterMs: 12 });

  const pCommit1 = new Uint8Array(64);
  pCommit1[0] = CORSAIR_CMD_WRITE; pCommit1[1] = 0x17; pCommit1[2] = 0x09;
  packets.push({ label: 'Corsair Commit Onboard FX (0x07 0x17 0x09)', data: pCommit1, forceFeature: false, targetLength: 65, delayAfterMs: 15 });

  const pCommit2 = new Uint8Array(64);
  pCommit2[0] = CORSAIR_CMD_WRITE; pCommit2[1] = 0x17; pCommit2[2] = 0x08;
  packets.push({ label: 'Corsair Finalize Onboard FX (0x07 0x17 0x08)', data: pCommit2, forceFeature: false, targetLength: 65, delayAfterMs: 15 });

  const pHw = new Uint8Array(64);
  pHw[0] = CORSAIR_CMD_WRITE; pHw[1] = 0x04; pHw[2] = 0x01;
  packets.push({ label: 'Corsair Switch -> Hardware Playback (0x07 0x04 0x01)', data: pHw, forceFeature: false, targetLength: 65, delayAfterMs: 10 });

  return packets;
}

/**
 * Full Save-to-Keyboard sequence for Corsair keyboards:
 *  - K70 RGB MK.2 (0x1B49 / 0x1B55) supports `lght_00.d` hardware animations.
 *  - K95 RGB Platinum (0x1B2D) & all other boards apply full 24-bit per-key RGB (and save static colors to `0x14` HW slot + stream dynamic FX live!).
 */
export function buildCorsairFlashPackets(profile, liveColorMap = null, options = {}) {
  const pid = options.pid || 0x1b2d;
  const mode = profile.rgb?.mode || 'static';
  if (SUPPORTS_LGHT00_HW_PIDS.has(pid) && ['wave', 'breathe', 'orange_pulse'].includes(mode)) {
    return buildCorsairHardwareModePackets(profile);
  }
  const direct = buildCorsairDirectRgbPackets(profile, liveColorMap, { ...options, includeInit: true, silent: false });
  if (!['wave', 'breathe', 'orange_pulse'].includes(mode) && pid !== 0x1b3d) {
    return [...buildCorsairSaveHardwareColorsPackets(profile, liveColorMap, profile.slot || 0), ...direct];
  }
  return direct;
}
