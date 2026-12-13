/**
 * OpenKeyboard Multi-Vendor Device & Driver Registry
 *
 * Classifies USB HID interfaces across open & community-supported ecosystems:
 *  - SteelSeries Apex Pro (VID 0x1038, UsagePage 0xFFC0)
 *  - VIA / Vial / QMK Raw HID (ANY VID exposing UsagePage 0xFF60, Usage 0x61 — 1,500+ boards!)
 *  - Keychron HE / QMK (VID 0x3434)
 *  - Wooting Analog / HE (VID 0x31E3 / 0x03EB)
 *
 * Every keyboard is explicitly tagged as `verified` or `untested` so testers can
 * verify hardware support and send a one-click GitHub notification.
 */

export const GITHUB_REPO = 'bobcodeemail/OpenKeyboard';

export const VENDOR_NAMES = {
  0x1038: 'SteelSeries',
  0x1532: 'Razer',
  0x1b1c: 'Corsair',
  0x3434: 'Keychron',
  0x31e3: 'Wooting',
  0x03eb: 'Wooting / Atmel',
  0x19f5: 'NuPhy',
  0x3151: 'Attack Shark / ROYUAN',
  0x320f: 'Glorious',
  0xfeed: 'QMK / Custom',
  0x4b42: 'KBDFans',
  0x04d8: 'Microchip / Custom QMK',
};

/**
 * Known specific VID:PID entries with verification status.
 * Add newly verified keyboards here as community reports come in!
 */
export const DEVICE_CATALOG = {
  // ---- SteelSeries Apex Pro Family ----
  '1038:161E': {
    name: 'SteelSeries Apex Pro Mini (Wired)',
    driver: 'steelseries',
    modelId: 'apex_pro_mini',
    status: 'verified',
    capabilities: { actuation: true, rapidTrigger: true, socd: true, rgb: true, keymap: false, onboardProfiles: true },
  },
  '1038:1620': {
    name: 'SteelSeries Apex Pro Mini Wireless',
    driver: 'steelseries',
    modelId: 'apex_pro_mini',
    status: 'untested',
    capabilities: { actuation: true, rapidTrigger: true, socd: true, rgb: true, keymap: false, onboardProfiles: true },
  },
  '1038:1628': {
    name: 'SteelSeries Apex Pro TKL (2023 Wired)',
    driver: 'steelseries',
    modelId: 'apex_pro_tkl',
    status: 'untested',
    capabilities: { actuation: true, rapidTrigger: true, socd: true, rgb: true, keymap: false, onboardProfiles: true },
  },
  '1038:1630': {
    name: 'SteelSeries Apex Pro TKL (2023 Wireless)',
    driver: 'steelseries',
    modelId: 'apex_pro_tkl',
    status: 'untested',
    capabilities: { actuation: true, rapidTrigger: true, socd: true, rgb: true, keymap: false, onboardProfiles: true },
  },
  '1038:1610': {
    name: 'SteelSeries Apex Pro (Full-Size)',
    driver: 'steelseries',
    modelId: 'apex_pro_full',
    status: 'untested',
    capabilities: { actuation: true, rapidTrigger: false, socd: false, rgb: true, keymap: false, onboardProfiles: false },
  },
  '1038:1614': {
    name: 'SteelSeries Apex Pro TKL (Original)',
    driver: 'steelseries',
    modelId: 'apex_pro_tkl',
    status: 'untested',
    capabilities: { actuation: true, rapidTrigger: false, socd: false, rgb: true, keymap: false, onboardProfiles: false },
  },
  '1038:1642': {
    name: 'SteelSeries Apex Pro TKL Gen 3',
    driver: 'steelseries',
    modelId: 'apex_pro_tkl',
    status: 'untested',
    capabilities: { actuation: true, rapidTrigger: true, socd: true, rgb: true, keymap: false, onboardProfiles: false },
  },

  // ---- Wooting Hall-Effect Family ----
  '31E3:1310': {
    name: 'Wooting 60HE (ARM)',
    driver: 'wooting',
    modelId: 'apex_pro_mini',
    status: 'untested',
    capabilities: { actuation: true, rapidTrigger: true, socd: true, rgb: true, keymap: true, onboardProfiles: true },
  },
  '31E3:1312': {
    name: 'Wooting 60HE+',
    driver: 'wooting',
    modelId: 'apex_pro_mini',
    status: 'untested',
    capabilities: { actuation: true, rapidTrigger: true, socd: true, rgb: true, keymap: true, onboardProfiles: true },
  },
  '31E3:1400': {
    name: 'Wooting 80HE',
    driver: 'wooting',
    modelId: 'apex_pro_tkl',
    status: 'untested',
    capabilities: { actuation: true, rapidTrigger: true, socd: true, rgb: true, keymap: true, onboardProfiles: true },
  },
  '31E3:1220': {
    name: 'Wooting Two HE',
    driver: 'wooting',
    modelId: 'apex_pro_full',
    status: 'untested',
    capabilities: { actuation: true, rapidTrigger: true, socd: true, rgb: true, keymap: true, onboardProfiles: true },
  },

  // ---- Attack Shark / ROYUAN Family (VID 0x3151, UsagePage 0xFFFF) ----
  '3151:502D': {
    name: 'Attack Shark X68 HE / R82 HE',
    driver: 'royuan',
    modelId: 'attack_shark_x68he',
    status: 'untested',
    capabilities: { actuation: true, rapidTrigger: true, socd: true, rgb: true, keymap: false, onboardProfiles: true },
  },
  '3151:5026': {
    name: 'Attack Shark X68 Pro HE',
    driver: 'royuan',
    modelId: 'attack_shark_x68he',
    status: 'untested',
    capabilities: { actuation: true, rapidTrigger: true, socd: true, rgb: true, keymap: false, onboardProfiles: true },
  },
  '3151:5002': {
    name: 'Attack Shark X85 Pro (Wired)',
    driver: 'royuan',
    modelId: 'keychron_q1_he',
    status: 'untested',
    capabilities: { actuation: false, rapidTrigger: false, socd: false, rgb: true, keymap: false, onboardProfiles: true },
  },
  '3151:5006': {
    name: 'Attack Shark X85 Pro (2.4G)',
    driver: 'royuan',
    modelId: 'keychron_q1_he',
    status: 'untested',
    capabilities: { actuation: false, rapidTrigger: false, socd: false, rgb: true, keymap: false, onboardProfiles: true },
  },
  '3151:4015': {
    name: 'Attack Shark K86',
    driver: 'royuan',
    modelId: 'keychron_q1_he',
    status: 'untested',
    capabilities: { actuation: false, rapidTrigger: false, socd: false, rgb: true, keymap: false, onboardProfiles: true },
  },

  // ---- Razer Huntsman Analog / V3 Pro Family (VID 0x1532) ----
  '1532:02A6': {
    name: 'Razer Huntsman V3 Pro',
    driver: 'razer',
    modelId: 'apex_pro_full',
    status: 'untested',
    capabilities: { actuation: false, rapidTrigger: false, socd: false, rgb: true, keymap: false, onboardProfiles: false },
  },
  '1532:02CF': {
    name: 'Razer Huntsman V3 Pro 8KHz',
    driver: 'razer',
    modelId: 'apex_pro_full',
    status: 'untested',
    capabilities: { actuation: false, rapidTrigger: false, socd: false, rgb: true, keymap: false, onboardProfiles: false },
  },
  '1532:02A7': {
    name: 'Razer Huntsman V3 Pro TKL',
    driver: 'razer',
    modelId: 'apex_pro_tkl',
    status: 'untested',
    capabilities: { actuation: false, rapidTrigger: false, socd: false, rgb: true, keymap: false, onboardProfiles: false },
  },
  '1532:02D0': {
    name: 'Razer Huntsman V3 Pro TKL 8KHz',
    driver: 'razer',
    modelId: 'apex_pro_tkl',
    status: 'untested',
    capabilities: { actuation: false, rapidTrigger: false, socd: false, rgb: true, keymap: false, onboardProfiles: false },
  },
  '1532:02B0': {
    name: 'Razer Huntsman V3 Pro Mini',
    driver: 'razer',
    modelId: 'apex_pro_mini',
    status: 'untested',
    capabilities: { actuation: false, rapidTrigger: false, socd: false, rgb: true, keymap: false, onboardProfiles: false },
  },
  '1532:0282': {
    name: 'Razer Huntsman Mini Analog',
    driver: 'razer',
    modelId: 'apex_pro_mini',
    status: 'untested',
    capabilities: { actuation: false, rapidTrigger: false, socd: false, rgb: true, keymap: false, onboardProfiles: false },
  },

  // ---- Corsair CUE RGB Keyboard Family (VID 0x1B1C, UsagePage 0xFFC2) ----
  '1B1C:1B2D': {
    name: 'Corsair K95 RGB Platinum',
    driver: 'corsair',
    modelId: 'corsair_k95_platinum',
    status: 'untested',
    capabilities: { actuation: false, rapidTrigger: false, socd: false, rgb: true, keymap: false, onboardProfiles: true },
  },
  '1B1C:1B82': {
    name: 'Corsair K95 RGB Platinum SE',
    driver: 'corsair',
    modelId: 'corsair_k95_platinum',
    status: 'untested',
    capabilities: { actuation: false, rapidTrigger: false, socd: false, rgb: true, keymap: false, onboardProfiles: true },
  },
  '1B1C:1B11': {
    name: 'Corsair K95 RGB',
    driver: 'corsair',
    modelId: 'corsair_k95_platinum',
    status: 'untested',
    capabilities: { actuation: false, rapidTrigger: false, socd: false, rgb: true, keymap: false, onboardProfiles: true },
  },
  '1B1C:1B49': {
    name: 'Corsair K70 RGB MK.2',
    driver: 'corsair',
    modelId: 'corsair_full',
    status: 'untested',
    capabilities: { actuation: false, rapidTrigger: false, socd: false, rgb: true, keymap: false, onboardProfiles: true },
  },
  '1B1C:1B6B': {
    name: 'Corsair K70 RGB MK.2 SE',
    driver: 'corsair',
    modelId: 'corsair_full',
    status: 'untested',
    capabilities: { actuation: false, rapidTrigger: false, socd: false, rgb: true, keymap: false, onboardProfiles: true },
  },
  '1B1C:1B55': {
    name: 'Corsair K70 RGB MK.2 Low Profile',
    driver: 'corsair',
    modelId: 'corsair_full',
    status: 'untested',
    capabilities: { actuation: false, rapidTrigger: false, socd: false, rgb: true, keymap: false, onboardProfiles: true },
  },
  '1B1C:1B38': {
    name: 'Corsair K70 RGB Rapidfire',
    driver: 'corsair',
    modelId: 'corsair_full',
    status: 'untested',
    capabilities: { actuation: false, rapidTrigger: false, socd: false, rgb: true, keymap: false, onboardProfiles: true },
  },
  '1B1C:1B33': {
    name: 'Corsair K70 LUX RGB',
    driver: 'corsair',
    modelId: 'corsair_full',
    status: 'untested',
    capabilities: { actuation: false, rapidTrigger: false, socd: false, rgb: true, keymap: false, onboardProfiles: true },
  },
  '1B1C:1B13': {
    name: 'Corsair K70 RGB',
    driver: 'corsair',
    modelId: 'corsair_full',
    status: 'untested',
    capabilities: { actuation: false, rapidTrigger: false, socd: false, rgb: true, keymap: false, onboardProfiles: true },
  },
  '1B1C:1B4F': {
    name: 'Corsair K68 RGB',
    driver: 'corsair',
    modelId: 'corsair_full',
    status: 'untested',
    capabilities: { actuation: false, rapidTrigger: false, socd: false, rgb: true, keymap: false, onboardProfiles: true },
  },
  '1B1C:1B17': {
    name: 'Corsair K65 RGB',
    driver: 'corsair',
    modelId: 'corsair_tkl',
    status: 'untested',
    capabilities: { actuation: false, rapidTrigger: false, socd: false, rgb: true, keymap: false, onboardProfiles: true },
  },
  '1B1C:1B37': {
    name: 'Corsair K65 LUX RGB',
    driver: 'corsair',
    modelId: 'corsair_tkl',
    status: 'untested',
    capabilities: { actuation: false, rapidTrigger: false, socd: false, rgb: true, keymap: false, onboardProfiles: true },
  },
  '1B1C:1B39': {
    name: 'Corsair K65 RGB Rapidfire',
    driver: 'corsair',
    modelId: 'corsair_tkl',
    status: 'untested',
    capabilities: { actuation: false, rapidTrigger: false, socd: false, rgb: true, keymap: false, onboardProfiles: true },
  },
  '1B1C:1B20': {
    name: 'Corsair Strafe RGB',
    driver: 'corsair',
    modelId: 'corsair_full',
    status: 'untested',
    capabilities: { actuation: false, rapidTrigger: false, socd: false, rgb: true, keymap: false, onboardProfiles: true },
  },
  '1B1C:1B48': {
    name: 'Corsair Strafe RGB MK.2',
    driver: 'corsair',
    modelId: 'corsair_full',
    status: 'untested',
    capabilities: { actuation: false, rapidTrigger: false, socd: false, rgb: true, keymap: false, onboardProfiles: true },
  },
  '1B1C:1B3D': {
    name: 'Corsair K55 RGB',
    driver: 'corsair',
    modelId: 'corsair_full',
    status: 'untested',
    capabilities: { actuation: false, rapidTrigger: false, socd: false, rgb: true, keymap: false, onboardProfiles: true },
  },
};

export function toHex4(n) {
  return (n >>> 0).toString(16).padStart(4, '0').toUpperCase();
}

/**
 * Inspect a raw HID interface descriptor from the Bridge and classify it.
 */
export function classifyHidInterface(dev) {
  const vidHex = toHex4(dev.vendorId);
  const pidHex = toHex4(dev.productId);
  const key = `${vidHex}:${pidHex}`;
  const catalog = DEVICE_CATALOG[key] || null;
  const vendorName = VENDOR_NAMES[dev.vendorId] || dev.manufacturer || `VID 0x${vidHex}`;

  const isViaRawHid = dev.usagePage === 0xff60 && dev.usage === 0x61;
  const isSteelSeriesControl = dev.vendorId === 0x1038 && dev.usagePage === 0xffc0;
  const isRoyuanControl =
    dev.vendorId === 0x3151 &&
    dev.usagePage === 0xffff &&
    (dev.usage === 0x02 || dev.usage === 0x01 || dev.featureReportLength >= 64);
  const isRazerControl =
    dev.vendorId === 0x1532 &&
    (dev.featureReportLength >= 90 || dev.usagePage >= 0xff00);
  const isCorsairControl =
    dev.vendorId === 0x1b1c &&
    dev.usagePage === 0xffc2 &&
    dev.outputReportLength >= 64;
  const isWootingControl =
    (dev.vendorId === 0x31e3 || dev.vendorId === 0x03eb) &&
    (dev.usagePage === 0xff55 || dev.usagePage === 0xff54 || dev.usagePage === 0xff00);
  const isStdKeyboard = dev.usagePage === 0x0001 && dev.usage === 0x0006;

  let driver = catalog ? catalog.driver : null;
  let status = catalog ? catalog.status : 'untested';
  let capabilities = catalog
    ? { ...catalog.capabilities }
    : { actuation: false, rapidTrigger: false, socd: false, rgb: true, keymap: true, onboardProfiles: false };

  if (isViaRawHid) {
    driver = 'via';
    const isHeName = /HE|Hall|Magnetic/i.test(dev.productName || '');
    capabilities = {
      actuation: isHeName,
      rapidTrigger: isHeName,
      socd: isHeName,
      rgb: true,
      keymap: true,
      onboardProfiles: false,
    };
  } else if (!driver && isSteelSeriesControl) {
    driver = 'steelseries';
  } else if (!driver && isRoyuanControl) {
    driver = 'royuan';
    capabilities = { actuation: true, rapidTrigger: true, socd: true, rgb: true, keymap: false, onboardProfiles: true };
  } else if (!driver && isRazerControl) {
    driver = 'razer';
    capabilities = { actuation: false, rapidTrigger: false, socd: false, rgb: true, keymap: false, onboardProfiles: false };
  } else if (!driver && isCorsairControl) {
    driver = 'corsair';
    capabilities = { actuation: false, rapidTrigger: false, socd: false, rgb: true, keymap: false, onboardProfiles: true };
  } else if (!driver && isWootingControl) {
    driver = 'wooting';
    capabilities = { actuation: true, rapidTrigger: true, socd: true, rgb: true, keymap: true, onboardProfiles: true };
  }

  // Score how suitable this interface is as the primary control endpoint
  let score = 0;
  if (isSteelSeriesControl) score += 120;
  if (isViaRawHid) score += 115;
  if (isCorsairControl) score += 113;
  if (isRoyuanControl) score += 112;
  if (isRazerControl) score += 111;
  if (isWootingControl) score += 110;
  if (dev.usagePage >= 0xff00) score += 40;
  if (dev.outputReportLength >= 32) score += 30;
  if (dev.featureReportLength >= 32) score += 25;
  if (dev.outputReportLength === 0 && dev.featureReportLength === 0) score -= 60;

  return {
    ...dev,
    vidHex: `0x${vidHex}`,
    pidHex: `0x${pidHex}`,
    vidPid: key,
    usagePageHex: `0x${toHex4(dev.usagePage)}`,
    usageHex: `0x${(dev.usage >>> 0).toString(16).padStart(2, '0').toUpperCase()}`,
    vendorName,
    displayName: catalog?.name || dev.productName || `${vendorName} Keyboard (${key})`,
    detectedModelId: catalog?.modelId || (/mini|60/i.test(dev.productName || '') ? 'apex_pro_mini' : 'apex_pro_tkl'),
    driver,
    status, // 'verified' | 'untested'
    capabilities,
    isViaRawHid,
    isSteelSeriesControl,
    isWootingControl,
    isStdKeyboard,
    isVendor: dev.usagePage >= 0xff00,
    score,
  };
}

/**
 * Group raw HID interfaces by physical VID:PID, keep only supported keyboards,
 * and pick the single best control interface for each physical board.
 */
export function groupSupportedKeyboards(rawDevices) {
  const classified = rawDevices.map(classifyHidInterface);
  const byVidPid = new Map();

  for (const d of classified) {
    if (!byVidPid.has(d.vidPid)) byVidPid.set(d.vidPid, []);
    byVidPid.get(d.vidPid).push(d);
  }

  const results = [];
  for (const group of byVidPid.values()) {
    const hasDriver = group.some((d) => Boolean(d.driver));
    const hasStdKb = group.some((d) => d.isStdKeyboard);
    const hasKnownName = group.some((d) => /apex|wooting|keychron|nuphy|akko|monsgeek|attack\s*shark|razer|huntsman|blackwidow|corsair|k95|k70|k65|k68|k55|strafe|x68|x65|x85|k85|k86|r82|r85|qmk|via|vial|keyboard/i.test(d.productName || ''));

    // Exclude headsets/mice (e.g. SteelSeries Arctis 7 or Corsair mice/headset stands have no keyboard collection and aren't in catalog)
    if (!hasDriver && !(hasStdKb && hasKnownName)) continue;
    if ((group[0].vendorId === 0x1038 || group[0].vendorId === 0x1b1c) && !hasStdKb && !DEVICE_CATALOG[group[0].vidPid]) continue;

    const ranked = group.slice().sort((a, b) => b.score - a.score);
    const best = ranked[0];
    // Only list if the best interface has a matched driver or writable vendor endpoint
    if (!best.driver && !best.isVendor) continue;

    results.push({
      ...best,
      interfaceCount: group.length,
    });
  }

  // Sort verified keyboards first, then by score
  return results.sort((a, b) => {
    if (a.status === 'verified' && b.status !== 'verified') return -1;
    if (b.status === 'verified' && a.status !== 'verified') return 1;
    return b.score - a.score;
  });
}

/**
 * Build a pre-filled GitHub Issue URL that notifies the maintainer when a tester
 * verifies (or reports an issue with) an untested keyboard!
 */
export function buildVerificationIssueUrl({ device, appVersion, checks, notes, recentLogs }) {
  const devName = device?.displayName || device?.productName || 'Unknown Keyboard';
  const vidPid = device?.vidPid || 'Unknown VID:PID';
  const driver = device?.driver || 'unknown';
  const allPassed = Object.values(checks).some((v) => v === 'works') && !Object.values(checks).includes('broken');

  const title = `[Device Verification] ${devName} (${vidPid}) — ${allPassed ? 'Works!' : 'Needs Fix'}`;

  const fmt = (val) => (val === 'works' ? '✅ Works' : val === 'broken' ? '❌ Broken' : '➖ Not Tested');
  const logBlock = (recentLogs || [])
    .slice(-15)
    .map((l) => `[${l.time}] ${l.dir.toUpperCase()} ${l.message}`)
    .join('\n');

  const body = [
    `### Keyboard Verification Report (OpenKeyboard v${appVersion})`,
    '',
    `- **Device:** ${devName}`,
    `- **VID:PID:** \`${vidPid}\``,
    `- **Driver:** \`${driver}\``,
    `- **Interface:** UsagePage \`${device?.usagePageHex || '?'}\` / Usage \`${device?.usageHex || '?'}\` (Feat ${device?.featureReportLength ?? '?'}B / Out ${device?.outputReportLength ?? '?'}B)`,
    `- **Browser / OS:** ${navigator.userAgent}`,
    '',
    '### Feature Results',
    `- **Detection & Connect:** ${fmt(checks.connect)}`,
    `- **Actuation / Rapid Trigger:** ${fmt(checks.actuation)}`,
    `- **Per-Key / Effect RGB:** ${fmt(checks.rgb)}`,
    `- **Keymap / Layers (VIA/QMK):** ${fmt(checks.keymap)}`,
    '',
    '### Notes from Tester',
    notes?.trim() || '_No extra notes._',
    '',
    '### Recent HID Log',
    '```text',
    logBlock || '(empty)',
    '```',
  ].join('\n');

  const params = new URLSearchParams({
    title,
    body,
    labels: 'device-verification',
  });
  return `https://github.com/${GITHUB_REPO}/issues/new?${params.toString()}`;
}
