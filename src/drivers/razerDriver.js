/**
 * Razer Keyboard HID Protocol Driver (VID 0x1532)
 *
 * Implements the standard 90-byte Razer HID Feature Report protocol (Report ID 0x00)
 * documented by OpenRazer for Huntsman V3 Pro / TKL / Mini & Huntsman Mini Analog:
 *   [0]      status (0x00 = new command)
 *   [1]      transaction_id (0x1F / 0x3F)
 *   [2..3]   remaining_packets (u16 BE)
 *   [4]      protocol_type (0x00)
 *   [5]      data_size (args length)
 *   [6]      command_class
 *   [7]      command_id
 *   [8..87]  arguments (80 bytes)
 *   [88]     crc (XOR of bytes 2..87)
 *   [89]     reserved (0x00)
 */

export const RAZER_VID = 0x1532;

export function buildRazerReport(commandClass, commandId, args = [], transactionId = 0x1f) {
  const buf = new Uint8Array(90);
  buf[0] = 0x00; // status: new command
  buf[1] = transactionId & 0xff;
  buf[2] = 0x00; // remaining hi
  buf[3] = 0x00; // remaining lo
  buf[4] = 0x00; // protocol_type
  buf[5] = args.length & 0xff;
  buf[6] = commandClass & 0xff;
  buf[7] = commandId & 0xff;

  for (let i = 0; i < Math.min(args.length, 80); i++) {
    buf[8 + i] = args[i] & 0xff;
  }

  let crc = 0;
  for (let i = 2; i <= 87; i++) {
    crc ^= buf[i];
  }
  buf[88] = crc & 0xff;
  buf[89] = 0x00;
  return buf;
}

/**
 * Query firmware version (Class 0x00, Command 0x81)
 */
export function buildRazerFirmwarePacket() {
  return {
    label: 'Razer Query Firmware (0x00 0x81)',
    data: buildRazerReport(0x00, 0x81, [0x00, 0x00]),
    forceFeature: true,
    targetLength: 91,
    delayAfterMs: 30,
  };
}

/**
 * Set Chroma Extended Matrix Brightness (Class 0x0F, Command 0x04)
 * args: [varstore=0x01, led_id=0x05 (backlight), brightness(0..255)]
 */
export function buildRazerBrightnessPacket(brightnessPct = 100) {
  const level = Math.max(0, Math.min(255, Math.round((brightnessPct / 100) * 255)));
  return {
    label: `Razer Brightness (${brightnessPct}%)`,
    data: buildRazerReport(0x0f, 0x04, [0x01, 0x05, level]),
    forceFeature: true,
    targetLength: 91,
    delayAfterMs: 25,
  };
}

/**
 * Set Chroma Extended Matrix Effect (Class 0x0F, Command 0x02)
 * Static: [varstore=0x01, led=0x05, effect=0x01, 0x00, 0x00, 0x01, R, G, B]
 * Wave:   [varstore=0x01, led=0x05, effect=0x04, direction=0x01, 0x28]
 */
export function buildRazerLedPacket(profile) {
  const rgb = profile.rgb || { mode: 'static', brightness: 100, primaryColor: '#ff5500' };
  const clean = (rgb.primaryColor || '#ff5500').replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) || 0;
  const g = parseInt(clean.slice(2, 4), 16) || 0;
  const b = parseInt(clean.slice(4, 6), 16) || 0;

  if (rgb.mode === 'wave') {
    return {
      label: 'Razer Chroma Wave (0x0F 0x02)',
      data: buildRazerReport(0x0f, 0x02, [0x01, 0x05, 0x04, 0x01, 0x28]),
      forceFeature: true,
      targetLength: 91,
      delayAfterMs: 25,
    };
  }

  if (rgb.mode === 'breathe') {
    return {
      label: `Razer Chroma Breathing (#${clean.toUpperCase()})`,
      data: buildRazerReport(0x0f, 0x02, [0x01, 0x05, 0x02, 0x01, 0x00, 0x01, r, g, b]),
      forceFeature: true,
      targetLength: 91,
      delayAfterMs: 25,
    };
  }

  return {
    label: `Razer Chroma Static (#${clean.toUpperCase()})`,
    data: buildRazerReport(0x0f, 0x02, [0x01, 0x05, 0x01, 0x00, 0x00, 0x01, r, g, b]),
    forceFeature: true,
    targetLength: 91,
    delayAfterMs: 25,
  };
}

export function buildRazerFlashPackets(profile) {
  const rgb = profile.rgb || { brightness: 100 };
  return [
    buildRazerBrightnessPacket(rgb.brightness ?? 100),
    buildRazerLedPacket(profile),
  ];
}
