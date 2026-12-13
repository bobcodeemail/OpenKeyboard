/**
 * Corsair CUE / Legacy RGB Keyboard HID Protocol Driver (VID 0x1B1C, UsagePage 0xFFC2)
 *
 * Implements the 64-byte HID Output Report protocol documented by OpenRGB & ckb-next
 * (`CorsairPeripheralController`) for Corsair K95 RGB Platinum (1B1C:1B2D), K95 RGB,
 * K70 RGB / LUX / MK.2 / Rapidfire, K68 RGB, K65 RGB / LUX / Rapidfire, Strafe, & K55 RGB:
 *
 *  - Firmware Info Probe:   [0x0E, 0x01, ...] -> deviceType @0x13 (0xC0=KB), layout @0x16 (0x00=ANSI, 0x01=ISO)
 *  - Special Function Mode: [0x07, 0x04, 0x02] (Software) / [0x07, 0x04, 0x01] (Hardware)
 *  - Lighting Control:      [0x07, 0x05, 0x02, 0x00, brightness(0..3)]
 *  - Extended Init (K95P/K70MK2/K68/K55): [0x07, 0x05, 0x08, 0x00, 0x01] + 4 x [0x07, 0x40, 0x1E, 0x00, id, 0xC0...]
 *  - 24-bit Per-Key Stream: 3 x [0x7F, pktId(1..3), len(60/60/48 or 24), 0x00, data...]
 *                           + [0x07, 0x28, ch(1=R,2=G,3=B), 0x03, finish(1,1,2)] per channel
 *  - Onboard Hardware FX:   "lght_00.d" ([0x07, 0x17, 0x05, 0x00, ...]) + mode stream + commit (0x09 / 0x08)
 */

export const CORSAIR_VID = 0x1b1c;
export const CORSAIR_USAGE_PAGE = 0xffc2;

const CORSAIR_CMD_WRITE = 0x07;
const CORSAIR_CMD_READ = 0x0e;
const CORSAIR_CMD_STREAM = 0x7f;

// PIDs requiring SpecialFunctionControl + SetupK55AndK95LightingControl handshake
const EXTENDED_INIT_PIDS = new Set([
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

// PIDs using 168-byte channel buffers (3rd stream chunk = 48B instead of 24B) for G-keys + LightEdge
const EXTENDED_168_PIDS = new Set([
  0x1b2d, // K95 RGB Platinum (G1..G6 + 19-LED LightEdge bar)
  0x1b82, // K95 RGB Platinum SE
  0x1b11, // K95 RGB (G1..G18)
]);

const K70_MK2_ISO_PIDS = new Set([0x1b33, 0x1b38, 0x1b49, 0x1b6b, 0x1b55, 0x1b48]);

const SKIPPED_IDS_K95_PLAT_ANSI = [0x31, 0x3f, 0x41, 0x42, 0x51, 0x53, 0x55, 0x6f, 0x7e, 0x7f, 0x80, 0x81];
const SKIPPED_IDS_K95_PLAT_ISO = [0x3f, 0x41, 0x42, 0x50, 0x53, 0x55, 0x6f, 0x78, 0x7e, 0x7f, 0x80, 0x81];
const SKIPPED_IDS_K70_MK2_ISO = [0x3f, 0x41, 0x42, 0x50, 0x53, 0x55, 0x6f, 0x78, 0x79, 0x7a, 0x7b, 0x7c, 0x7d, 0x7e, 0x7f, 0x80, 0x81];

/**
 * Exact DOM key code -> Corsair 168-slot RGB matrix index (0..167)
 * Verified against OpenRGB `RGBController_CorsairPeripheral.cpp` (`keys_k95_plat` / `keys_k70_mk2`).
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

// Extra top-deck / ISO / media / LightEdge LED indices so no physical LED is left dark
const EXTRA_MEDIA_LEDS = [8, 20, 32, 44, 47, 56, 59, 68, 125, 137];
const LIGHTEDGE_LEDS = [
  144, 145, 146, 158, 160, 147, 148, 149, 150, 151,
  152, 153, 154, 155, 159, 162, 161, 156, 157,
];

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
  buf[1] = 0x01;             // CORSAIR_PROPERTY_FIRMWARE_INFO
  return buf;
}

/**
 * Parse 64-byte (or 65-byte with leading reportId) reply from Firmware Info (0x0E 0x01).
 */
export function parseCorsairFirmwareReply(bytes) {
  if (!bytes || bytes.length < 24) return null;
  // Detect whether reply starts with 0x0E directly (WebHID inputreport) or [0x00, 0x0E] (Bridge)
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
 * Build software-control mode handshake packets (`SwitchMode(true)` in OpenRGB).
 */
export function buildCorsairSoftwareInitPackets({ pid = 0x1b2d, isIso = false, brightnessPct = 100 } = {}) {
  const packets = [];
  const needsExtended = EXTENDED_INIT_PIDS.has(pid);

  if (needsExtended) {
    const spec = new Uint8Array(64);
    spec[0] = CORSAIR_CMD_WRITE; // 0x07
    spec[1] = 0x04;              // SPECIAL_FUNCTION
    spec[2] = 0x02;              // SOFTWARE
    packets.push({
      label: 'Corsair Special Function -> Software (0x07 0x04 0x02)',
      data: spec,
      forceFeature: false,
      targetLength: 65,
      delayAfterMs: 8,
    });
  }

  const lightCtrl = new Uint8Array(64);
  lightCtrl[0] = CORSAIR_CMD_WRITE; // 0x07
  lightCtrl[1] = 0x05;              // LIGHTING_CONTROL
  lightCtrl[2] = 0x02;              // SOFTWARE
  lightCtrl[4] = brightnessPctToCorsairHw(brightnessPct);
  packets.push({
    label: `Corsair Lighting Control -> Software (0x07 0x05 0x02, bright=${lightCtrl[4]})`,
    data: lightCtrl,
    forceFeature: false,
    targetLength: 65,
    delayAfterMs: 8,
  });

  if (needsExtended) {
    const extInit = new Uint8Array(64);
    extInit[0] = CORSAIR_CMD_WRITE;
    extInit[1] = 0x05;
    extInit[2] = 0x08;
    extInit[4] = 0x01;
    packets.push({
      label: 'Corsair Extended Lighting Init (0x07 0x05 0x08)',
      data: extInit,
      forceFeature: false,
      targetLength: 65,
      delayAfterMs: 8,
    });

    const skipped = isIso
      ? (K70_MK2_ISO_PIDS.has(pid) ? SKIPPED_IDS_K70_MK2_ISO : SKIPPED_IDS_K95_PLAT_ISO)
      : SKIPPED_IDS_K95_PLAT_ANSI;

    let identifier = 0;
    for (let pktIdx = 0; pktIdx < 4; pktIdx++) {
      const mapPkt = new Uint8Array(64);
      mapPkt[0] = CORSAIR_CMD_WRITE; // 0x07
      mapPkt[1] = 0x40;
      mapPkt[2] = 0x1e;              // 30 entries
      for (let j = 0; j < 30; j++) {
        for (let s = 0; s < skipped.length; s++) {
          if (identifier === skipped[s]) {
            identifier++;
          }
        }
        mapPkt[4 + 2 * j] = identifier & 0xff;
        mapPkt[4 + 2 * j + 1] = 0xc0;
        identifier++;
      }
      packets.push({
        label: `Corsair Key Identifier Table ${pktIdx + 1}/4 (${isIso ? 'ISO' : 'ANSI'})`,
        data: mapPkt,
        forceFeature: false,
        targetLength: 65,
        delayAfterMs: 6,
        silent: true,
      });
    }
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
    delayAfterMs: 4,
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
    delayAfterMs: finishVal === 2 ? 8 : 4,
    silent,
  };
}

/**
 * Build Direct 24-bit Per-Key RGB packets (`SetLEDsKeyboardFull` or 3-zone K55 `0x25`).
 */
export function buildCorsairDirectRgbPackets(profile, liveColorMap = null, options = {}) {
  const pid = options.pid || 0x1b2d;
  const isIso = Boolean(options.isIso);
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
    ? buildCorsairSoftwareInitPackets({ pid, isIso, brightnessPct: rgb.brightness ?? 100 })
    : [];

  // K55 RGB (0x1B3D) uses 3-zone packet (0x07 0x25)
  if (pid === 0x1b3d) {
    const right = rgb.mode === 'cyberpunk' ? secondary : primary;
    const zBuf = new Uint8Array(64);
    zBuf[0] = CORSAIR_CMD_WRITE;
    zBuf[1] = 0x25; // SUBMIT_KBZONES_COLOR_24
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

  // Seed active keys from liveColorMap (already brightness-scaled) or per-key profile colors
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

  // Mirror ANSI Backslash / Quote & Left Shift onto ISO # (16) and ISO \<> (114) so ISO-ES/UK/DE boards have zero dark keys!
  setLed(16, { r: red[102] || primary.r, g: grn[102] || primary.g, b: blu[102] || primary.b });
  if (!liveColorMap || !liveColorMap.has('IntlBackslash')) {
    setLed(114, { r: red[4] || primary.r, g: grn[4] || primary.g, b: blu[4] || primary.b });
  }

  // Light top media/lock/profile buttons and K95 Platinum 19-LED LightEdge bar cleanly
  for (const mIdx of EXTRA_MEDIA_LEDS) {
    setLed(mIdx, primary);
  }
  LIGHTEDGE_LEDS.forEach((edgeIdx, i) => {
    const useRight = rgb.mode === 'cyberpunk' && i >= Math.floor(LIGHTEDGE_LEDS.length / 2);
    setLed(edgeIdx, useRight ? secondary : primary);
  });

  const tailLen = EXTENDED_168_PIDS.has(pid) ? 48 : 24;

  // Channel 1: Red
  packets.push(buildStreamPacket(1, red.subarray(0, 60), 'Corsair Stream Red 1/3', true));
  packets.push(buildStreamPacket(2, red.subarray(60, 120), 'Corsair Stream Red 2/3', true));
  packets.push(buildStreamPacket(3, red.subarray(120, 120 + tailLen), 'Corsair Stream Red 3/3', true));
  packets.push(buildSubmitChannelPacket(1, 3, 1, true));

  // Channel 2: Green
  packets.push(buildStreamPacket(1, grn.subarray(0, 60), 'Corsair Stream Green 1/3', true));
  packets.push(buildStreamPacket(2, grn.subarray(60, 120), 'Corsair Stream Green 2/3', true));
  packets.push(buildStreamPacket(3, grn.subarray(120, 120 + tailLen), 'Corsair Stream Green 3/3', true));
  packets.push(buildSubmitChannelPacket(2, 3, 1, true));

  // Channel 3: Blue + final commit (finishVal = 2)
  packets.push(buildStreamPacket(1, blu.subarray(0, 60), 'Corsair Stream Blue 1/3', true));
  packets.push(buildStreamPacket(2, blu.subarray(60, 120), 'Corsair Stream Blue 2/3', true));
  packets.push(buildStreamPacket(3, blu.subarray(120, 120 + tailLen), 'Corsair Stream Blue 3/3', true));
  packets.push(buildSubmitChannelPacket(3, 3, 2, silent));

  return packets;
}

/**
 * Build Onboard Hardware Animation packets (`SetHardwareMode` + `SwitchMode(false)` in OpenRGB)
 * so Rainbow Wave / Breathing run natively on the Corsair keyboard MCU with no background software!
 */
export function buildCorsairHardwareModePackets(profile) {
  const rgb = profile.rgb || { mode: 'wave', brightness: 100, speed: 50, primaryColor: '#ff5500', secondaryColor: '#00d2ff' };
  const hwBright = brightnessPctToCorsairHw(rgb.brightness ?? 100);
  // OpenRGB speed: 0x01 (slow), 0x02 (medium), 0x03 (fast)
  const spdPct = rgb.speed ?? 50;
  const hwSpeed = spdPct <= 35 ? 0x01 : spdPct <= 72 ? 0x02 : 0x03;

  const isWave = rgb.mode === 'wave';
  const modeVal = isWave ? 0x03 : 0x01; // 0x03 = Rainbow Wave, 0x01 = Color Pulse / Breathing
  const c1 = parseHexRgb(rgb.primaryColor || '#ff5500', 1);
  const c2 = parseHexRgb(rgb.secondaryColor || rgb.primaryColor || '#ff5500', 1);

  const packets = [];

  // 1. Set hardware brightness (07 05 02 00 <bright>)
  const pBright = new Uint8Array(64);
  pBright[0] = CORSAIR_CMD_WRITE;
  pBright[1] = 0x05;
  pBright[2] = 0x02;
  pBright[4] = hwBright;
  packets.push({ label: `Corsair HW Brightness (${hwBright}/3)`, data: pBright, forceFeature: false, targetLength: 65, delayAfterMs: 10 });

  // 2. Open onboard lighting file "lght_00.d" (07 17 05 00 6C 67 68 74 5F 30 30 2E 64)
  const pFile = new Uint8Array(64);
  pFile[0] = CORSAIR_CMD_WRITE;
  pFile[1] = 0x17;
  pFile[2] = 0x05;
  const fileBytes = [0x6c, 0x67, 0x68, 0x74, 0x5f, 0x30, 0x30, 0x2e, 0x64]; // "lght_00.d"
  pFile.set(fileBytes, 4);
  packets.push({ label: 'Corsair Open Onboard Slot "lght_00.d"', data: pFile, forceFeature: false, targetLength: 65, delayAfterMs: 12 });

  // 3. Stream hardware mode descriptor (7F 01 0D 00 <mode> <speed> <colorMode> <dir> 00 R1 G1 B1 FF R2 G2 B2 FF)
  const pMode = new Uint8Array(64);
  pMode[0] = CORSAIR_CMD_STREAM;
  pMode[1] = 0x01;
  pMode[2] = 0x0d;
  pMode[4] = modeVal;
  pMode[5] = hwSpeed;
  pMode[7] = 0x01; // direction: right
  if (isWave) {
    pMode[6] = 0x01; // random/rainbow colors
  } else {
    pMode[6] = 0x03; // mode-specific colors
    pMode[9] = c1.r;  pMode[10] = c1.g; pMode[11] = c1.b; pMode[12] = 0xff;
    pMode[13] = c2.r; pMode[14] = c2.g; pMode[15] = c2.b; pMode[16] = 0xff;
  }
  packets.push({
    label: `Corsair Stream Hardware FX (${isWave ? 'Rainbow Wave' : 'Color Pulse'})`,
    data: pMode,
    forceFeature: false,
    targetLength: 65,
    delayAfterMs: 12,
  });

  // 4. Stop stream & commit (07 17 09, then 07 17 08)
  const pCommit1 = new Uint8Array(64);
  pCommit1[0] = CORSAIR_CMD_WRITE; pCommit1[1] = 0x17; pCommit1[2] = 0x09;
  packets.push({ label: 'Corsair Commit Onboard FX (0x07 0x17 0x09)', data: pCommit1, forceFeature: false, targetLength: 65, delayAfterMs: 15 });

  const pCommit2 = new Uint8Array(64);
  pCommit2[0] = CORSAIR_CMD_WRITE; pCommit2[1] = 0x17; pCommit2[2] = 0x08;
  packets.push({ label: 'Corsair Finalize Onboard FX (0x07 0x17 0x08)', data: pCommit2, forceFeature: false, targetLength: 65, delayAfterMs: 15 });

  // 5. Switch back to Hardware playback mode (07 04 01)
  const pHw = new Uint8Array(64);
  pHw[0] = CORSAIR_CMD_WRITE; pHw[1] = 0x04; pHw[2] = 0x01;
  packets.push({ label: 'Corsair Switch -> Hardware Playback (0x07 0x04 0x01)', data: pHw, forceFeature: false, targetLength: 65, delayAfterMs: 10 });

  return packets;
}

/**
 * Full Save-to-Keyboard sequence for Corsair keyboards:
 *  - Static / Cyberpunk Split -> Direct 24-bit per-key colors (with software init)
 *  - Rainbow Wave / Breathing / Pulse -> Saved natively to onboard `lght_00.d` hardware playback!
 */
export function buildCorsairFlashPackets(profile, liveColorMap = null, options = {}) {
  const mode = profile.rgb?.mode || 'static';
  if (['wave', 'breathe', 'orange_pulse'].includes(mode)) {
    return buildCorsairHardwareModePackets(profile);
  }
  return buildCorsairDirectRgbPackets(profile, liveColorMap, { ...options, includeInit: true, silent: false });
}
