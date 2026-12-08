/**
 * Attack Shark / ROYUAN (VID 0x3151, UsagePage 0xFFFF) HID Protocol Driver
 *
 * Implements the 64-byte HID Feature Report protocol (Report ID 0x00) used by
 * Attack Shark Hall-Effect & mechanical keyboards (X68 HE, X68 Pro HE, X65 HE,
 * R82 HE, R85 HE, K85, K86, X85 Pro, and compatible ROYUAN gen2 boards).
 *
 * Checksums:
 *  - Bit7: 0xFF - (sum(buf[0..6]) & 0xFF) stored at buf[7]
 *  - Bit8: 0xFF - (sum(buf[0..7]) & 0xFF) stored at buf[8] (LED commands)
 */

export const ROYUAN_VID = 0x3151;
export const ROYUAN_USAGE_PAGE = 0xffff;

export const ROYUAN_CMD = {
  SET_LEDPARAM: 0x07,
  GET_LEDPARAM: 0x87,
  IDENTIFY: 0x8f,
  GET_REVISION: 0x80,
  SET_MAGNETIC: 0x65,
  GET_MAGNETIC: 0xe5,
};

export const ROYUAN_MAG_SUBOP = {
  ACTUATION_TRAVEL: 0,
  RELEASE_TRAVEL: 1,
  RT_PRESS_STEP: 2,
  RT_RELEASE_STEP: 3,
  KEY_MODE: 7, // bit 7 (0x80) = Rapid Trigger enabled
};

function applyBit7Checksum(buf) {
  let sum = 0;
  for (let i = 0; i <= 6; i++) sum += buf[i];
  buf[7] = (0xff - (sum & 0xff)) & 0xff;
  return buf;
}

function applyBit8Checksum(buf) {
  let sum = 0;
  for (let i = 0; i <= 7; i++) sum += buf[i];
  buf[8] = (0xff - (sum & 0xff)) & 0xff;
  return buf;
}

/**
 * Identify probe (0x8F, Bit7 checksum) -> reply contains 32-bit LE device ID.
 */
export function buildRoyuanIdentifyPacket() {
  const buf = new Uint8Array(64);
  buf[0] = ROYUAN_CMD.IDENTIFY;
  return applyBit7Checksum(buf);
}

/**
 * Convert mm (0.1..4.0) to ROYUAN gen2 v3.00+ u16 count (0.01 mm units: 0.2mm -> 20, 1.8mm -> 180).
 */
function mmToRoyuanUnits(mm) {
  const clamped = Math.max(0.1, Math.min(4.0, Number(mm) || 1.8));
  return Math.round(clamped * 100);
}

/**
 * Build paged 0x65 write-all packets for a 128-slot u16 magnetic column (5 pages: 28+28+28+28+16 values).
 */
function buildMagneticU16ColumnPackets(subop, values128, labelPrefix) {
  const packets = [];
  const totalPages = 5;
  for (let page = 0; page < totalPages; page++) {
    const buf = new Uint8Array(64);
    const isLast = page === totalPages - 1 ? 1 : 0;
    buf[0] = ROYUAN_CMD.SET_MAGNETIC;
    buf[1] = subop & 0xff;
    buf[2] = 0x01; // write all
    buf[3] = page & 0xff;
    buf[4] = isLast;
    applyBit7Checksum(buf);

    const startSlot = page * 28;
    const count = isLast ? 16 : 28;
    for (let i = 0; i < count; i++) {
      const val = values128[startSlot + i] ?? 180;
      buf[8 + i * 2] = val & 0xff;
      buf[9 + i * 2] = (val >>> 8) & 0xff;
    }

    packets.push({
      label: `${labelPrefix} (0x65 subop=${subop} page ${page + 1}/${totalPages})`,
      data: buf,
      forceFeature: true,
      targetLength: 65,
      delayAfterMs: 20,
      silent: page > 0 && page < totalPages - 1,
    });
  }
  return packets;
}

/**
 * Build paged 0x65 write-all packets for a 128-slot u8 magnetic column (3 pages: 56+56+16 bytes).
 */
function buildMagneticU8ColumnPackets(subop, values128, labelPrefix) {
  const packets = [];
  const totalPages = 3;
  for (let page = 0; page < totalPages; page++) {
    const buf = new Uint8Array(64);
    const isLast = page === totalPages - 1 ? 1 : 0;
    buf[0] = ROYUAN_CMD.SET_MAGNETIC;
    buf[1] = subop & 0xff;
    buf[2] = 0x01; // write all
    buf[3] = page & 0xff;
    buf[4] = isLast;
    applyBit7Checksum(buf);

    const startSlot = page * 56;
    const count = isLast ? 16 : 56;
    for (let i = 0; i < count; i++) {
      buf[8 + i] = (values128[startSlot + i] ?? 0) & 0xff;
    }

    packets.push({
      label: `${labelPrefix} (0x65 subop=${subop} page ${page + 1}/${totalPages})`,
      data: buf,
      forceFeature: true,
      targetLength: 65,
      delayAfterMs: 20,
      silent: page === 1,
    });
  }
  return packets;
}

/**
 * Build SET_LEDPARAM (0x07, Bit8 checksum) packet.
 * Format: [0x07, mode, speed(inverted 4..0), brightness(0..4), flags(7=fixed RGB, 8=rainbow), R, G, B, ck8]
 */
export function buildRoyuanLedPacket(profile) {
  const rgb = profile.rgb || { mode: 'static', brightness: 100, speed: 50, primaryColor: '#ff5500' };
  const clean = (rgb.primaryColor || '#ff5500').replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) || 0;
  const g = parseInt(clean.slice(2, 4), 16) || 0;
  const b = parseInt(clean.slice(4, 6), 16) || 0;

  const brightLevel = Math.max(0, Math.min(4, Math.round(((rgb.brightness ?? 100) / 100) * 4)));
  const speedHost = Math.max(0, Math.min(4, Math.round(((rgb.speed ?? 50) / 100) * 4)));
  const speedWire = 4 - speedHost; // gen2 speed is a frame divider (0 = fastest, 4 = slowest)

  // Mode & flags nibble: 0x07 = fixed custom RGB, 0x08 = rainbow/dazzle
  let mode = 1; // Always-on static
  let flags = 0x07; // Fixed RGB color
  if (rgb.mode === 'breathe') {
    mode = 2;
    flags = 0x07;
  } else if (rgb.mode === 'wave') {
    mode = 4;
    flags = 0x08;
  }

  const buf = new Uint8Array(64);
  buf[0] = ROYUAN_CMD.SET_LEDPARAM;
  buf[1] = mode & 0xff;
  buf[2] = speedWire & 0xff;
  buf[3] = brightLevel & 0xff;
  buf[4] = flags & 0xff;
  buf[5] = r & 0xff;
  buf[6] = g & 0xff;
  buf[7] = b & 0xff;
  applyBit8Checksum(buf);

  return {
    label: `Attack Shark LED (0x07 mode=${mode} flags=0x0${flags.toString(16)} RGB=#${clean.toUpperCase()} bright=${brightLevel}/4)`,
    data: buf,
    forceFeature: true,
    targetLength: 65,
    delayAfterMs: 20,
  };
}

/**
 * Build full Attack Shark / ROYUAN magnetic switch + lighting flash sequence.
 */
export function buildRoyuanFlashPackets(omniKeys, profile) {
  const defaultAct = mmToRoyuanUnits(profile.defaults?.actuation ?? 1.8);
  const defaultRtOn = Boolean(profile.defaults?.rapidTrigger);
  const defaultRtSens = mmToRoyuanUnits(profile.defaults?.rtSensitivity ?? 0.2);

  const actSlots = new Uint16Array(128).fill(defaultAct);
  const rtPressSlots = new Uint16Array(128).fill(defaultRtSens);
  const rtReleaseSlots = new Uint16Array(128).fill(defaultRtSens);
  const modeSlots = new Uint8Array(128).fill(defaultRtOn ? 0x80 : 0x00);

  // Fill matrix slots from active profile keys (mapped sequentially across active keys)
  for (let i = 0; i < Math.min(omniKeys.length, 128); i++) {
    const keyDef = omniKeys[i];
    const cfg = profile.keys[keyDef.code] || profile.defaults;
    if (!cfg) continue;
    actSlots[i] = mmToRoyuanUnits(cfg.actuation);
    const sens = mmToRoyuanUnits(cfg.rtSensitivity ?? 0.2);
    rtPressSlots[i] = sens;
    rtReleaseSlots[i] = sens;
    modeSlots[i] = cfg.rapidTrigger ? 0x80 : 0x00;
  }

  return [
    ...buildMagneticU16ColumnPackets(ROYUAN_MAG_SUBOP.ACTUATION_TRAVEL, actSlots, 'Attack Shark Actuation'),
    ...buildMagneticU16ColumnPackets(ROYUAN_MAG_SUBOP.RT_PRESS_STEP, rtPressSlots, 'Attack Shark RT Press'),
    ...buildMagneticU16ColumnPackets(ROYUAN_MAG_SUBOP.RT_RELEASE_STEP, rtReleaseSlots, 'Attack Shark RT Release'),
    ...buildMagneticU8ColumnPackets(ROYUAN_MAG_SUBOP.KEY_MODE, modeSlots, 'Attack Shark RT Mode'),
    buildRoyuanLedPacket(profile),
  ];
}
