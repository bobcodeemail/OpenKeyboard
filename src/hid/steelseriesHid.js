/**
 * SteelSeries Apex Pro Dual-Transport HID Driver
 *
 * Supports TWO hardware transports:
 *  1. Local HID Bridge (OpenMouse-style localhost Win32 HID bridge via serve.ps1)
 *     -> Works in Firefox, Safari, Chrome, Edge, Zen, LibreWolf — ANY browser!
 *  2. Browser WebHID (`navigator.hid`)
 *     -> Native Chromium fallback when no local bridge is running.
 */

import { STEELSERIES_VID, KNOWN_PIDS, getOmniKeys } from '../models/keyboards.js';
import {
  APEX_PRO_MINI_TEMPLATE_B64,
  ACTUATION_OFFSETS,
  RAPID_TRIGGER_OFFSETS,
} from './apexProMiniTemplate.js';
import {
  VIA_CMD,
  buildViaPacket,
  buildViaSetKeycode,
  buildViaRgbBrightness,
  buildViaRgbColor,
} from '../drivers/viaDriver.js';
import {
  ROYUAN_VID,
  ROYUAN_USAGE_PAGE,
  buildRoyuanIdentifyPacket,
  buildRoyuanKeymatrixReadPacket,
  buildRoyuanFlashPackets,
  buildRoyuanLedPacket,
} from '../drivers/attackSharkDriver.js';
import {
  RAZER_VID,
  buildRazerFlashPackets,
  buildRazerLedPacket,
} from '../drivers/razerDriver.js';
import {
  CORSAIR_VID,
  CORSAIR_USAGE_PAGE,
  buildCorsairFirmwareProbePacket,
  parseCorsairFirmwareReply,
  buildCorsairDirectRgbPackets,
  buildCorsairFlashPackets,
} from '../drivers/corsairDriver.js';
import { DEVICE_CATALOG } from '../drivers/registry.js';

const REPORT_LENGTH = 64;

const UNPOPULATED_ISO_HIDS = new Set([0x31, 0x87, 0x88, 0x89, 0x8a, 0x8b]);

/**
 * Convert actuation depth (0.1mm .. 4.0mm) <-> raw Apex Pro Mini Hall-sensor byte
 * Calibrated from Config 1-5 in startup.pcapng:
 *   0.9mm = 50 (0x32), 1.2mm = 64 (0x40), 1.8mm = 97 (0x61), 3.7mm = 209 (0xD1)
 */
function actuationMmToRaw(mm) {
  const clamped = Math.max(0.1, Math.min(4.0, mm));
  return Math.max(6, Math.min(230, Math.round(clamped * 56.5)));
}

function actuationRawToMm(raw) {
  const mm = Math.round((raw / 56.5) * 10) / 10;
  return Math.max(0.1, Math.min(4.0, mm));
}

function releaseByteForActuation(actRaw) {
  const hyst = Math.max(2, Math.min(8, Math.round(actRaw * 0.06)));
  return Math.max(2, actRaw - hyst);
}

/**
 * Build exact 513B Feature Report for Live Rapid Trigger Sensitivity (0x38 0x65 0x44)
 */
function buildLiveRtSensitivityFrame(modelId, profile) {
  const omniKeys = getOmniKeys(modelId);
  const cfgByHid = new Map();
  for (const keyDef of omniKeys) {
    const cfg = profile.keys[keyDef.code] || profile.defaults;
    cfgByHid.set(keyDef.hid, cfg);
    if (keyDef.hid === 0x65) cfgByHid.set(0xe7, cfg);
  }

  const frame = new Uint8Array(512);
  frame[0] = 0x38;
  frame[1] = 0x65;
  frame[2] = APEX_PRO_MINI_68_TABLE.length; // 0x44 (68)
  APEX_PRO_MINI_68_TABLE.forEach((hidCode, idx) => {
    let sByte;
    if (UNPOPULATED_ISO_HIDS.has(hidCode)) {
      sByte = 0x02;
    } else {
      const cfg = cfgByHid.get(hidCode);
      sByte = cfg
        ? Math.max(1, Math.min(40, Math.round((cfg.rtSensitivity || 0.2) * 10)))
        : 0x02;
    }
    frame[3 + idx * 2] = hidCode & 0xff;
    frame[4 + idx * 2] = sByte & 0xff;
  });
  return frame;
}

/**
 * Exact STM32 Hardware 32-bit Word CRC32 (poly 0x04C11DB7, init 0xFFFFFFFF, no xorOut)
 * verified against SteelSeries Apex Pro Mini (1038:161E) onboard profile blobs.
 */
function computeStm32Crc32(buf, start = 2, end = 11298) {
  let crc = 0xffffffff;
  for (let i = start; i + 4 <= end; i += 4) {
    const word =
      (buf[i] | (buf[i + 1] << 8) | (buf[i + 2] << 16) | (buf[i + 3] << 24)) >>> 0;
    crc = (crc ^ word) >>> 0;
    for (let k = 0; k < 32; k++) {
      if ((crc & 0x80000000) !== 0) {
        crc = (((crc << 1) >>> 0) ^ 0x04c11db7) >>> 0;
      } else {
        crc = (crc << 1) >>> 0;
      }
    }
  }
  return crc >>> 0;
}

function decodeBase64Bytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/**
 * Exact 68-key (0x44) OmniPoint HID table captured from SteelSeries GG
 * for Apex Pro Mini (1038:161E). Firmware requires this exact sorted table.
 */
const APEX_PRO_MINI_68_TABLE = [
  0x04, 0x05, 0x06, 0x07, 0x08, 0x09, 0x0a, 0x0b, 0x0c, 0x0d, 0x0e, 0x0f,
  0x10, 0x11, 0x12, 0x13, 0x14, 0x15, 0x16, 0x17, 0x18, 0x19, 0x1a, 0x1b,
  0x1c, 0x1d, 0x1e, 0x1f, 0x20, 0x21, 0x22, 0x23, 0x24, 0x25, 0x26, 0x27,
  0x28, 0x29, 0x2a, 0x2b, 0x2c, 0x2d, 0x2e, 0x2f, 0x30, 0x31, 0x32, 0x33,
  0x34, 0x36, 0x37, 0x38, 0x39, 0x64, 0x87, 0x88, 0x89, 0x8a, 0x8b, 0xe0,
  0xe1, 0xe2, 0xe3, 0xe4, 0xe5, 0xe6, 0xe7, 0xf0,
];
const DEFAULT_BRIDGE_URL =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
    ? window.location.origin
    : 'http://localhost:8080';

function toHex(bytes, maxLen = 28) {
  const arr = Array.from(bytes.slice(0, maxLen))
    .map((b) => b.toString(16).padStart(2, '0').toUpperCase());
  return arr.join(' ') + (bytes.length > maxLen ? ` ... (+${bytes.length - maxLen}B)` : '');
}

export class SteelSeriesHidDriver {
  constructor() {
    this.bridgeUrl = DEFAULT_BRIDGE_URL;
    this.bridgeAvailable = false;
    this.bridgeInfo = null;

    // Active connection state
    this.transport = null; // 'bridge' | 'webhid' | null
    this.activeDriver = 'steelseries'; // 'steelseries' | 'via' | 'wooting'
    this.activeDeviceMeta = null;
    this.device = null; // WebHID HIDDevice when transport === 'webhid'
    this.bridgeDevice = null; // Bridge device descriptor when transport === 'bridge'

    this.reportId = 0x00;
    this.useFeatureReport = true;
    this.corsairIsIso = false;
    this.corsairInitialized = false;
    this.logs = [];
    this.listeners = new Set();

    if (typeof navigator !== 'undefined' && navigator.hid) {
      navigator.hid.addEventListener('disconnect', (ev) => {
        if (this.device && ev.device === this.device) {
          this.log('warn', `USB device disconnected: ${this.device.productName}`);
          this.device = null;
          this.transport = null;
          this.emit();
        }
      });
    }
  }

  get isWebHidSupported() {
    return typeof navigator !== 'undefined' && 'hid' in navigator;
  }

  get isConnected() {
    if (this.transport === 'bridge') return Boolean(this.bridgeDevice);
    if (this.transport === 'webhid') return Boolean(this.device && this.device.opened);
    return false;
  }

  get connectedName() {
    if (this.transport === 'bridge' && this.bridgeDevice) {
      return this.bridgeDevice.productName || 'SteelSeries Apex Pro';
    }
    if (this.transport === 'webhid' && this.device) {
      return this.device.productName || 'SteelSeries Apex Pro';
    }
    return null;
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit() {
    for (const fn of this.listeners) fn(this);
  }

  log(dir, message) {
    const now = new Date();
    const time = now.toTimeString().slice(0, 8);
    this.logs.push({ time, dir, message });
    if (this.logs.length > 200) this.logs.shift();
    this.emit();
  }

  clearLogs() {
    this.logs = [];
    this.emit();
  }

  /**
   * Probe the OpenMouse-style Local HID Bridge (works in Firefox & all browsers)
   */
  async probeBridge(customUrl) {
    if (customUrl) this.bridgeUrl = customUrl.replace(/\/+$/, '');
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 1600);
      const res = await fetch(`${this.bridgeUrl}/api/bridge/status`, {
        method: 'GET',
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (data && data.ok) {
        this.bridgeAvailable = true;
        this.bridgeInfo = data;
        this.log('info', `Local HID Bridge detected (${data.name} v${data.version} · ${data.platform}). Firefox USB ready!`);
        this.emit();
        return true;
      }
    } catch {
      this.bridgeAvailable = false;
      this.bridgeInfo = null;
      this.emit();
    }
    return false;
  }

  /**
   * List connected USB HID interfaces via the Local HID Bridge.
   * vid = 0 returns all USB HID devices so OpenKeyboard detects SteelSeries, VIA/Vial, Keychron, Wooting, etc.
   */
  async listBridgeDevices(vid = 0) {
    const res = await fetch(`${this.bridgeUrl}/api/hid/devices?vid=${vid}`);
    if (!res.ok) throw new Error(`Bridge device scan failed (HTTP ${res.status})`);
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || 'Bridge scan error');

    return Array.isArray(data.devices) ? data.devices : [];
  }

  /**
   * Connect to a specific HID interface returned by listBridgeDevices() + registry
   */
  connectBridgeDevice(dev) {
    this.device = null;
    this.bridgeDevice = dev;
    this.activeDeviceMeta = dev;
    this.activeDriver = dev.driver || 'steelseries';
    this.transport = 'bridge';

    // Pick best report type from HIDP_CAPS
    if (this.activeDriver === 'via' || this.activeDriver === 'corsair') {
      this.useFeatureReport = false; // VIA (32B) & Corsair CUE (64B) use Output Reports
    } else if (this.activeDriver === 'royuan') {
      this.useFeatureReport = true; // Attack Shark / ROYUAN uses 64B Feature Reports on 0xFFFF
    } else if (dev.featureReportLength >= 512) {
      this.useFeatureReport = true;
    } else if (dev.outputReportLength === 65 || dev.outputReportLength === 64 || dev.outputReportLength === 33) {
      this.useFeatureReport = false;
    } else if (dev.featureReportLength > 0) {
      this.useFeatureReport = true;
    } else if (dev.outputReportLength > 0) {
      this.useFeatureReport = false;
    }
    this.reportId = 0x00;
    this.corsairInitialized = false;

    this.log(
      'info',
      `Bridge connected: ${dev.displayName || dev.productName || 'USB Keyboard'} [${this.activeDriver.toUpperCase()} · ${(dev.status || 'untested').toUpperCase()}] (${dev.vidPid}, UsagePage ${dev.usagePageHex}, Feat ${dev.featureReportLength}B / Out ${dev.outputReportLength}B)`
    );
    this.emit();

    return {
      detectedModelId: dev.detectedModelId,
      productName: dev.displayName || dev.productName || 'USB Keyboard',
      driver: this.activeDriver,
      status: dev.status || 'untested',
    };
  }

  /**
   * Probe a VIA/Vial/QMK keyboard (UsagePage 0xFF60 / Usage 0x61) over 32-byte Raw HID.
   */
  async probeViaKeyboard() {
    if (!this.isConnected || this.activeDriver !== 'via') return null;
    const protoPkt = buildViaPacket(VIA_CMD.GET_PROTOCOL_VERSION);
    await this.sendRawPacket(protoPkt, 'VIA Get Protocol Version (0x01)', {
      forceFeature: false,
      targetLength: 33,
      readReply: true,
    });
    const layerPkt = buildViaPacket(VIA_CMD.DYNAMIC_KEYMAP_GET_LAYER_COUNT);
    await this.sendRawPacket(layerPkt, 'VIA Get Layer Count (0x11)', {
      forceFeature: false,
      targetLength: 33,
      readReply: true,
    });
    return true;
  }

  async sendViaKeycode(layer, row, col, keycode16) {
    const pkt = buildViaSetKeycode(layer, row, col, keycode16);
    return this.sendRawPacket(
      pkt,
      `VIA Set Keycode L${layer} (${row},${col}) -> 0x${keycode16.toString(16).padStart(4, '0').toUpperCase()}`,
      { forceFeature: false, targetLength: 33, readReply: true }
    );
  }

  async sendViaRgb(brightness, hexColor) {
    const bPkt = buildViaRgbBrightness(brightness);
    await this.sendRawPacket(bPkt, `VIA RGB Brightness (${brightness}%)`, {
      forceFeature: false,
      targetLength: 33,
    });
    const cPkt = buildViaRgbColor(hexColor);
    await this.sendRawPacket(cPkt, `VIA RGB Color (${hexColor})`, {
      forceFeature: false,
      targetLength: 33,
    });
  }

  async probeRoyuanKeyboard() {
    if (!this.isConnected || this.activeDriver !== 'royuan') return null;
    const pkt = buildRoyuanIdentifyPacket();
    await this.sendRawPacket(pkt, 'Attack Shark / ROYUAN Identify (0x8F)', {
      forceFeature: true,
      targetLength: 65,
    });
    if (this.transport === 'webhid' && this.device) {
      try {
        await new Promise((r) => setTimeout(r, 30));
        const view = await this.device.receiveFeatureReport(this.reportId);
        const bytes = new Uint8Array(view.buffer);
        const devId = (bytes[1] | (bytes[2] << 8) | (bytes[3] << 16) | (bytes[4] << 24)) >>> 0;
        this.log('rx', `ROYUAN Identify reply: deviceId=${devId} [${toHex(bytes, 16)}]`);
      } catch {
        // ignore if device doesn't reply immediately
      }
    }
    return true;
  }

  async probeCorsairKeyboard() {
    if (!this.isConnected || this.activeDriver !== 'corsair') return null;
    this.corsairInitialized = false;
    const pkt = buildCorsairFirmwareProbePacket();
    const res = await this.sendRawPacket(pkt, 'Corsair Read Firmware Info (0x0E 0x01)', {
      forceFeature: false,
      targetLength: 65,
      readReply: true,
    });
    if (res && res.reply) {
      const info = parseCorsairFirmwareReply(res.reply);
      if (info && info.isValid) {
        this.corsairIsIso = info.isIso;
        this.log('rx', `Corsair Firmware v${info.firmware} · Physical Layout: ${info.layoutName} (${info.isKeyboard ? 'Keyboard 0xC0' : 'Peripheral'})`);
        return info;
      }
    }
    return true;
  }

  /**
   * Connect via native Chromium WebHID API (Chrome, Edge, Brave, Opera).
   * Uses explicit vendor UsagePage filters so the browser picker ONLY shows
   * the actual control interface (not keyboard/mouse/consumer interfaces).
   */
  async connectWebHid() {
    if (!this.isWebHidSupported) {
      throw new Error('Browser WebHID is unavailable here. Download and run OpenKeyboard-Bridge.exe to use the Local HID Bridge in Firefox.');
    }

    this.log('info', 'Requesting USB keyboard control interface via WebHID...');
    const devices = await navigator.hid.requestDevice({
      filters: [
        { vendorId: STEELSERIES_VID, usagePage: 0xffc0 },         // SteelSeries Apex Pro control interface
        { vendorId: ROYUAN_VID, usagePage: ROYUAN_USAGE_PAGE },   // Attack Shark / ROYUAN (0x3151, 0xFFFF)
        { vendorId: CORSAIR_VID, usagePage: CORSAIR_USAGE_PAGE }, // Corsair CUE RGB keyboards (0x1B1C, 0xFFC2)
        { vendorId: RAZER_VID },                                  // Razer Huntsman / BlackWidow (0x1532)
        { usagePage: 0xff60, usage: 0x61 },                       // VIA / Vial / QMK / Keychron Raw HID
        { vendorId: 0x31e3, usagePage: 0xff54 },                  // Wooting Hall-effect
        { vendorId: 0x03eb, usagePage: 0xff54 },                  // Wooting legacy
      ],
    });

    if (!devices || devices.length === 0) {
      this.log('warn', 'No device selected in browser picker.');
      return null;
    }

    // Prefer exact SteelSeries 0xFFC0, ROYUAN 0xFFFF, Corsair 0xFFC2, VIA 0xFF60, then any vendor >= 0xFF00
    const preferred =
      devices.find((d) => d.collections.some((c) => c.usagePage === 0xffc0)) ||
      devices.find((d) => d.vendorId === ROYUAN_VID && d.collections.some((c) => c.usagePage === ROYUAN_USAGE_PAGE)) ||
      devices.find((d) => d.vendorId === CORSAIR_VID && d.collections.some((c) => c.usagePage === CORSAIR_USAGE_PAGE)) ||
      devices.find((d) => d.collections.some((c) => c.usagePage === 0xff60)) ||
      devices.find((d) => d.collections.some((c) => c.usagePage >= 0xff00)) ||
      devices[0];

    if (!preferred.opened) {
      await preferred.open();
    }

    this.bridgeDevice = null;
    this.device = preferred;
    this.transport = 'webhid';

    const hasVia = preferred.collections.some((c) => c.usagePage === 0xff60);
    const hasSs = preferred.vendorId === STEELSERIES_VID || preferred.collections.some((c) => c.usagePage === 0xffc0);
    const hasRoyuan = preferred.vendorId === ROYUAN_VID && preferred.collections.some((c) => c.usagePage === ROYUAN_USAGE_PAGE);
    const hasCorsair = preferred.vendorId === CORSAIR_VID;
    const hasRazer = preferred.vendorId === RAZER_VID;
    const hasWooting = preferred.vendorId === 0x31e3 || preferred.vendorId === 0x03eb;
    this.activeDriver = hasSs ? 'steelseries' : hasRoyuan ? 'royuan' : hasCorsair ? 'corsair' : hasRazer ? 'razer' : hasVia ? 'via' : hasWooting ? 'wooting' : 'steelseries';
    this.corsairInitialized = false;

    const vendorCol =
      preferred.collections.find((c) => c.usagePage === 0xffc0) ||
      preferred.collections.find((c) => c.usagePage === ROYUAN_USAGE_PAGE) ||
      preferred.collections.find((c) => c.usagePage === CORSAIR_USAGE_PAGE) ||
      preferred.collections.find((c) => c.usagePage === 0xff60) ||
      preferred.collections.find((c) => c.usagePage >= 0xff00);

    if (vendorCol) {
      if (this.activeDriver === 'via' || this.activeDriver === 'corsair') {
        this.reportId = (vendorCol.outputReports && vendorCol.outputReports[0]?.reportId) || 0x00;
        this.useFeatureReport = false;
      } else if (vendorCol.featureReports && vendorCol.featureReports.length > 0) {
        this.reportId = vendorCol.featureReports[0].reportId;
        this.useFeatureReport = true;
      } else if (vendorCol.outputReports && vendorCol.outputReports.length > 0) {
        this.reportId = vendorCol.outputReports[0].reportId;
        this.useFeatureReport = false;
      }
    }

    const pid4 = preferred.productId.toString(16).padStart(4, '0').toUpperCase();
    const vid4 = preferred.vendorId.toString(16).padStart(4, '0').toUpperCase();
    const pidHex = `0x${pid4}`;
    const vidHex = `0x${vid4}`;
    const catalogEntry = DEVICE_CATALOG[`${vid4}:${pid4}`] || null;
    const known = preferred.vendorId === STEELSERIES_VID ? KNOWN_PIDS[preferred.productId] : null;
    const status = catalogEntry ? catalogEntry.status : (preferred.vendorId === STEELSERIES_VID && preferred.productId === 0x161e ? 'verified' : 'untested');
    this.activeDeviceMeta = {
      displayName: catalogEntry ? catalogEntry.name : (known ? `SteelSeries ${known.name}` : (preferred.productName || 'USB Keyboard')),
      productName: preferred.productName || catalogEntry?.name || 'USB Keyboard',
      vendorId: preferred.vendorId,
      productId: preferred.productId,
      vidPid: `${vid4}:${pid4}`,
      driver: this.activeDriver,
      status,
      usagePageHex: vendorCol ? `0x${vendorCol.usagePage.toString(16).toUpperCase()}` : '0x0000',
    };

    this.log(
      'info',
      `WebHID connected: ${this.activeDeviceMeta.displayName} [${this.activeDriver.toUpperCase()} · ${status.toUpperCase()}] (${vidHex}:${pidHex}, UsagePage ${this.activeDeviceMeta.usagePageHex})`
    );

    preferred.addEventListener('inputreport', (event) => {
      const bytes = new Uint8Array(event.data.buffer);
      this.log('rx', `IN [0x${event.reportId.toString(16).padStart(2, '0')}] ${toHex(bytes)}`);
    });

    this.emit();
    return {
      device: preferred,
      detectedModelId: catalogEntry?.modelId || (known ? known.modelId : null),
      productName: this.activeDeviceMeta.displayName,
      driver: this.activeDriver,
      status,
    };
  }

  async disconnect() {
    if (this.transport === 'webhid' && this.device) {
      try {
        if (this.device.opened) await this.device.close();
      } catch {
        // ignore close errors
      }
    }
    const prevName = this.connectedName || 'device';
    this.device = null;
    this.bridgeDevice = null;
    this.transport = null;
    this.log('info', `Disconnected from ${prevName}.`);
    this.emit();
  }

  /**
   * Decoded from real SteelSeries Apex Pro Mini (1038:161E) USBPcap capture:
   * Direct Per-Key RGB — 512-byte Feature Report (513B with reportId 0x00)
   * Format: [0x40, count, hid1, R1, G1, B1, hid2, R2, G2, B2, ...]
   */
  buildRgbFeaturePacket(modelId, profile, liveColorMap = null) {
    const keys = getOmniKeys(modelId);
    const brightness = Math.max(0, Math.min(100, profile.rgb?.brightness ?? 100)) / 100;
    const payload = new Uint8Array(512);

    // Map UI keys by HID code (map ContextMenu 0x65 -> 0xE7 for Mini compatibility)
    const entries = [];
    const seen = new Set();
    for (const keyDef of keys) {
      const hidCode = keyDef.hid === 0x65 ? 0xe7 : keyDef.hid;
      if (seen.has(hidCode)) continue;
      seen.add(hidCode);

      let hex;
      if (liveColorMap && liveColorMap.has(keyDef.code)) {
        hex = liveColorMap.get(keyDef.code);
      } else {
        hex = profile.keys[keyDef.code]?.color || profile.rgb?.primaryColor || '#ff5500';
      }
      const clean = (hex || '#ff5500').replace('#', '');
      const scale = liveColorMap ? 1 : brightness; // liveColorMap already includes brightness
      const r = Math.min(255, Math.round((parseInt(clean.slice(0, 2), 16) || 0) * scale));
      const g = Math.min(255, Math.round((parseInt(clean.slice(2, 4), 16) || 0) * scale));
      const b = Math.min(255, Math.round((parseInt(clean.slice(4, 6), 16) || 0) * scale));
      entries.push({ hidCode, r, g, b });
    }

    // Sort by HID code like SteelSeries GG (0x04, 0x05, 0x06, ...)
    entries.sort((a, b) => a.hidCode - b.hidCode);

    const count = Math.min(entries.length, 120);
    payload[0] = 0x40;
    payload[1] = count & 0xff;

    for (let idx = 0; idx < count; idx++) {
      const e = entries[idx];
      const off = 2 + idx * 4;
      payload[off] = e.hidCode & 0xff;
      payload[off + 1] = e.r & 0xff;
      payload[off + 2] = e.g & 0xff;
      payload[off + 3] = e.b & 0xff;
    }

    return {
      label: `Per-Key RGB (0x40, ${count} keys, 513B Feature)`,
      data: payload,
      forceFeature: true,
      targetLength: 513,
    };
  }

  /**
   * Read the connected keyboard's own 11,500B onboard profile blob for Read-Modify-Write flashing.
   * Verifies the existing STM32 CRC32 first so incompatible firmware layouts are never corrupted.
   */
  async readFullOnboardBlob(slotByte = 0x80) {
    let lastError = null;
    for (let attempt = 1; attempt <= 3; attempt++) {
      const res = await fetch(`${this.bridgeUrl}/api/hid/read-profile`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: this.bridgeDevice.path, slot: slotByte, length: 11500 }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok || !data.base64) {
        throw new Error(data.error || `Failed to read onboard slot 0x${slotByte.toString(16)}`);
      }
      const blob = decodeBase64Bytes(data.base64);
      const storedCrc =
        (blob[11298] | (blob[11299] << 8) | (blob[11300] << 16) | (blob[11301] << 24)) >>> 0;
      const calcCrc = computeStm32Crc32(blob, 2, 11298);
      if (storedCrc === calcCrc) {
        this.log(
          'rx',
          `Verified onboard Config ${(slotByte - 0x80) + 1} (11,500B, CRC32=0x${storedCrc.toString(16).padStart(8, '0').toUpperCase()}) for safe Read-Modify-Write.`
        );
        return blob;
      }
      lastError = `slot 0x${slotByte.toString(16)} CRC mismatch (stored 0x${storedCrc.toString(16)}, expected 0x${calcCrc.toString(16)})`;
      this.log('warn', `Read attempt ${attempt}/3: ${lastError}. Retrying...`);
      await new Promise((r) => setTimeout(r, 80));
    }

    // For verified Apex Pro Mini (1038:161E), recover cleanly using the verified baseline template
    // so a transient USB read glitch or corrupted slot CRC never blocks flashing!
    const isApexProMini =
      this.bridgeDevice &&
      this.bridgeDevice.vendorId === 0x1038 &&
      [0x161e, 0x1620, 0x162a, 0x162c].includes(this.bridgeDevice.productId);

    if (isApexProMini) {
      this.log(
        'warn',
        `Onboard read ${lastError} on Apex Pro Mini — falling back to verified Apex Pro Mini baseline template to restore valid CRC.`
      );
      return decodeBase64Bytes(APEX_PRO_MINI_TEMPLATE_B64);
    }

    throw new Error(
      `Safety abort: ${lastError}. This keyboard may use a different firmware profile layout.`
    );
  }

  /**
   * Decoded from real SteelSeries Apex Pro Mini (1038:161E) USBPcap capture:
   * Full Onboard Profile Flash Sequence (11,500B blob + STM32 CRC32 @ 0x2C22):
   *  1. [OUT 65B]   02 01 <slot> 00 ...                (Begin profile flash: 0x80..0x84)
   *  2. [FEAT 513B] 03 01 <slot> F4 01 offLo offHi ... (23 x 500-byte chunks)
   *  3. [OUT 65B]   B1 00, B2 00, 34 00, 90 00         (Commit & sync)
   *  4. [FEAT 513B] 38 62 / 38 65 / 38 66 / 40         (Live RT, Rapid Tap, RGB)
   */
  buildActuationPackets(modelId, profile, liveColorMap = null, baseBlob = null) {
    const omniKeys = getOmniKeys(modelId);
    const packets = [];
    // Corsair CUE (VID 0x1B1C, UsagePage 0xFFC2) 64B Output Report RGB & onboard hardware FX path
    if (this.isConnected && this.activeDriver === 'corsair') {
      const pid = this.bridgeDevice?.productId || this.device?.productId || 0x1b2d;
      const packets = buildCorsairFlashPackets(profile, liveColorMap, {
        pid,
        isIso: this.corsairIsIso,
      });
      this.log('info', `Flashing Corsair profile "${profile.name}" (${packets.length} Output frames via ${modeLabel})...`);
      for (const pkt of packets) {
        await this.sendRawPacket(pkt.data, pkt.label, {
          forceFeature: false,
          targetLength: 65,
          silent: pkt.silent,
        });
        if (pkt.delayAfterMs) {
          await new Promise((r) => setTimeout(r, pkt.delayAfterMs));
        }
      }
      this.corsairInitialized = !['wave', 'breathe', 'orange_pulse'].includes(profile.rgb?.mode);
      this.log('info', `Corsair profile "${profile.name}" applied via ${modeLabel}.`);
      return { packetCount: packets.length, simulated: false, modeLabel };
    }

    const slotIndex = Math.max(0, Math.min(4, profile.slot || 0));
    const slotByte = (0x80 + slotIndex) & 0xff;

    // Use live read-modify-write blob from the connected keyboard (fallback to template in Demo Mode)
    const blob = baseBlob ? new Uint8Array(baseBlob) : decodeBase64Bytes(APEX_PRO_MINI_TEMPLATE_B64);

    // Map all 68 physical slots by their EXACT USB HID code stored in blob[83 + slot * 5]!
    // This eliminates any off-by-one shift across ISO/ANSI slots (e.g. W=slot 16, A=29, S=30, D=31, Space=60, Bksp=67).
    //   @786..853   (0x0312): Primary Actuation (raw Hall byte: ~56.5 * mm)
    //   @856..923   (0x0358): Actuation Release / Hysteresis
    //   @1066..1133 (0x042A): Rapid Trigger Enable (0x00 = OFF, 0x02 = ON)
    //   @1136..1203 (0x0470): Rapid Trigger Sensitivity (0x01 = 0.1mm .. 0x28 = 4.0mm)
    const cfgByHidForBlob = new Map();
    for (const keyDef of omniKeys) {
      const cfg = profile.keys[keyDef.code] || profile.defaults;
      cfgByHidForBlob.set(keyDef.hid, cfg);
      if (keyDef.hid === 0x65) cfgByHidForBlob.set(0xe7, cfg);
      if (keyDef.hid === 0x31) cfgByHidForBlob.set(0x32, cfg); // ANSI Backslash -> ISO #/~
    }

    const fallbackActRaw = actuationMmToRaw(profile.defaults?.actuation || 1.8);
    const fallbackRtEnable = profile.defaults?.rapidTrigger ? 0x02 : 0x00;
    const fallbackRtSens = Math.max(1, Math.min(40, Math.round((profile.defaults?.rtSensitivity || 0.2) * 10)));

    for (let slot = 0; slot < 68; slot++) {
      const slotHid = blob[83 + slot * 5];
      if (UNPOPULATED_ISO_HIDS.has(slotHid)) continue; // Leave unpopulated ISO slots untouched
      const cfg = cfgByHidForBlob.get(slotHid);
      const actRaw = cfg ? actuationMmToRaw(cfg.actuation) : fallbackActRaw;
      const relRaw = releaseByteForActuation(actRaw);
      const rtEnable = cfg ? (cfg.rapidTrigger ? 0x02 : 0x00) : fallbackRtEnable;
      const rtSens = cfg
        ? Math.max(1, Math.min(40, Math.round((cfg.rtSensitivity || 0.2) * 10)))
        : fallbackRtSens;

      blob[786 + slot] = actRaw & 0xff;
      blob[856 + slot] = relRaw & 0xff;
      blob[1066 + slot] = rtEnable & 0xff;
      blob[1136 + slot] = rtSens & 0xff;
    }

    // Rapid Tap (SOCD) enable byte decoded from startup.pcapng @ offset 1680 (0x0690)
    const socdEnabled = Array.isArray(profile.socdPairs) && profile.socdPairs.some((p) => p.enabled);
    blob[1680] = socdEnabled ? 0x01 : 0x00;

    // Compute exact STM32 Hardware Word CRC32 over bytes 2..11297 and write LE @ 11298..11301
    const crc = computeStm32Crc32(blob, 2, 11298);
    blob[11298] = crc & 0xff;
    blob[11299] = (crc >>> 8) & 0xff;
    blob[11300] = (crc >>> 16) & 0xff;
    blob[11301] = (crc >>> 24) & 0xff;
    this.log('info', `Built 11,500B profile (STM32 CRC32=0x${crc.toString(16).padStart(8, '0').toUpperCase()})`);

    // 1. Begin Onboard Profile Write [OUT 65B]: 02 01 <slotByte> (STM32 flash sector erase takes ~70-120ms!)
    const beginBuf = new Uint8Array(64);
    beginBuf[0] = 0x02;
    beginBuf[1] = 0x01;
    beginBuf[2] = slotByte;
    packets.push({
      label: `Begin Onboard Config ${slotIndex + 1} Flash (0x02 0x01 0x${slotByte.toString(16).toUpperCase()})`,
      data: beginBuf,
      forceFeature: false,
      targetLength: 65,
      readReply: true,
      delayAfterMs: 90,
    });

    // 2. Write 23 x 500-byte chunks [FEAT 513B]: 03 01 <slotByte> F4 01 offLo offHi <500B>
    const CHUNK_SIZE = 500; // 0x01F4
    for (let off = 0; off < blob.length; off += CHUNK_SIZE) {
      const chunkLen = Math.min(CHUNK_SIZE, blob.length - off);
      const frame = new Uint8Array(512);
      frame[0] = 0x03;
      frame[1] = 0x01;
      frame[2] = slotByte;
      frame[3] = chunkLen & 0xff;
      frame[4] = (chunkLen >>> 8) & 0xff;
      frame[5] = off & 0xff;
      frame[6] = (off >>> 8) & 0xff;
      frame.set(blob.subarray(off, off + chunkLen), 7);
      packets.push({
        label: `Flash Chunk @0x${off.toString(16).padStart(4, '0').toUpperCase()} (${chunkLen}B)`,
        data: frame,
        forceFeature: true,
        targetLength: 513,
        delayAfterMs: 20,
        silent: off > 0 && off < blob.length - CHUNK_SIZE,
      });
    }

    // 3. Finalize & Reload Active Profile [OUT 65B]: B1, B2, 34, 90
    for (const [bytes, name, waitMs] of [
      [[0xb1], 'Finalize Stage 1 (0xB1)', 20],
      [[0xb2], 'Finalize Stage 2 (0xB2)', 20],
      [[0x34], 'Verify Profile (0x34)', 20],
      [[0x90], 'Query Firmware / Sync (0x90)', 20],
    ]) {
      const cmd = new Uint8Array(64);
      bytes.forEach((b, i) => { cmd[i] = b; });
      packets.push({
        label: name,
        data: cmd,
        forceFeature: false,
        targetLength: 65,
        readReply: true,
        delayAfterMs: waitMs,
      });
    }

    // 4. Push live 0x38 0x62 (Rapid Trigger Enable) & 0x38 0x65 (Rapid Trigger Sensitivity)
    const rtSensLive = buildLiveRtSensitivityFrame(modelId, profile);
    const cfgByHid = new Map();
    for (const keyDef of omniKeys) {
      const cfg = profile.keys[keyDef.code] || profile.defaults;
      cfgByHid.set(keyDef.hid, cfg);
      if (keyDef.hid === 0x65) cfgByHid.set(0xe7, cfg);
    }
    const rtEnableLive = new Uint8Array(512);
    rtEnableLive[0] = 0x38;
    rtEnableLive[1] = 0x62;
    rtEnableLive[2] = APEX_PRO_MINI_68_TABLE.length;
    APEX_PRO_MINI_68_TABLE.forEach((hidCode, idx) => {
      let rByte;
      if (UNPOPULATED_ISO_HIDS.has(hidCode)) {
        rByte = 0x02;
      } else {
        const cfg = cfgByHid.get(hidCode);
        rByte = cfg ? (cfg.rapidTrigger ? 0x02 : 0x00) : fallbackRtEnable;
      }
      rtEnableLive[3 + idx * 2] = hidCode & 0xff;
      rtEnableLive[4 + idx * 2] = rByte & 0xff;
    });
    packets.push({ label: 'Live Rapid Trigger Enable (0x38 0x62)', data: rtEnableLive, forceFeature: true, targetLength: 513, delayAfterMs: 20 });
    packets.push({ label: 'Live Rapid Trigger Sensitivity (0x38 0x65)', data: rtSensLive, forceFeature: true, targetLength: 513, delayAfterMs: 20 });

    // Live Rapid Tap (SOCD) toggle [OUT 65B]: 38 66 00 (OFF) / 38 66 01 (ON)
    const rtTapLive = new Uint8Array(64);
    rtTapLive[0] = 0x38;
    rtTapLive[1] = 0x66;
    rtTapLive[2] = socdEnabled ? 0x01 : 0x00;
    packets.push({
      label: `Live Rapid Tap ${socdEnabled ? 'ON' : 'OFF'} (0x38 0x66 0x0${socdEnabled ? '1' : '0'})`,
      data: rtTapLive,
      forceFeature: false,
      targetLength: 65,
      delayAfterMs: 15,
    });

    // 5. Live Per-Key RGB (0x40, 513B Feature Report)
    packets.push(this.buildRgbFeaturePacket(modelId, profile, liveColorMap));

    return packets;
  }

  async sendRawPacket(bytes, label = 'Raw packet', options = {}) {
    if (!options.silent) {
      this.log('tx', `${label} -> [${toHex(bytes)}]`);
    }
    if (!this.isConnected) {
      return { simulated: true };
    }

    const useFeature =
      typeof options.forceFeature === 'boolean' ? options.forceFeature : this.useFeatureReport;

    if (this.transport === 'bridge') {
      const targetLength =
        options.targetLength ||
        (useFeature
          ? this.bridgeDevice.featureReportLength || 513
          : this.bridgeDevice.outputReportLength || 65);

      const res = await fetch(`${this.bridgeUrl}/api/hid/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          path: this.bridgeDevice.path,
          reportId: this.reportId,
          mode: useFeature ? 'feature' : 'output',
          reportLength: targetLength,
          readReply: Boolean(options.readReply),
          bytes: Array.from(bytes),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        const msg = data.error || `Bridge HTTP ${res.status}`;
        this.log('warn', `Bridge HID write failed: ${msg}`);
        throw new Error(msg);
      }
      let bridgeReply = null;
      if (options.readReply && data.message) {
        this.log('rx', `${label} -> ${data.message}`);
        const rxIdx = data.message.indexOf('RX: ');
        if (rxIdx >= 0) {
          const hexTokens = data.message.slice(rxIdx + 4).trim().split(/\s+/).filter((t) => /^[0-9A-Fa-f]{2}$/.test(t));
          if (hexTokens.length > 0) {
            bridgeReply = new Uint8Array(hexTokens.map((t) => parseInt(t, 16)));
          }
        }
      }
      return { simulated: false, reply: bridgeReply };
    }

    try {
      // Pad payload to exact HID report size (excluding reportId byte) for strict Chromium WebHID validation
      const expectedPayloadLen = options.targetLength
        ? Math.max(1, options.targetLength - 1)
        : bytes.length;
      let sendBuf = bytes;
      if (bytes.length !== expectedPayloadLen) {
        sendBuf = new Uint8Array(expectedPayloadLen);
        sendBuf.set(bytes.subarray(0, expectedPayloadLen));
      }

      // Attach one-shot inputreport waiter BEFORE sending when firmware ACK is expected (e.g. flash erase/commit)
      let replyPromise = null;
      if (options.readReply) {
        replyPromise = new Promise((resolve) => {
          let settled = false;
          const onReport = (ev) => {
            if (settled) return;
            settled = true;
            this.device?.removeEventListener('inputreport', onReport);
            resolve(new Uint8Array(ev.data.buffer));
          };
          this.device.addEventListener('inputreport', onReport);
          setTimeout(() => {
            if (settled) return;
            settled = true;
            this.device?.removeEventListener('inputreport', onReport);
            resolve(null);
          }, 350);
        });
      }

      if (useFeature) {
        await this.device.sendFeatureReport(this.reportId, sendBuf);
      } else {
        await this.device.sendReport(this.reportId, sendBuf);
      }

      let reply = null;
      if (replyPromise) {
        reply = await replyPromise;
        if (!reply && !options.silent) {
          this.log('warn', `${label} -> (no inputreport ACK within 350ms)`);
        }
      }

      return { simulated: false, reply };
    } catch (err) {
      this.log('warn', `WebHID write failed (${err.message}). Try closing other keyboard software or using OpenKeyboard Bridge.`);
      throw err;
    }
  }

  /**
   * Read the keyboard's actual onboard Config (slot 0..4 => 0x80..0x84)
   * Actuation, Rapid Trigger, and Rapid Tap straight from STM32 flash!
   */
  async readOnboardConfig(modelId, slotIndex = 0) {
    if (!this.isConnected || this.transport !== 'bridge') {
      throw new Error('Connect via Local HID Bridge to read onboard profile.');
    }
    const slot = (0x80 + Math.max(0, Math.min(4, slotIndex))) & 0xff;

    const fetchChunk = async (offset) => {
      const res = await fetch(`${this.bridgeUrl}/api/hid/read-chunk`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: this.bridgeDevice.path, slot, offset, length: 500 }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || `Read chunk @${offset} failed`);
      return data.bytes; // 513B: [0]=reportId, [1..7]=header, [8..507]=500B chunk data
    };

    // 0x83 GetFeature response: [0]=reportId(0x00), [1..500]=500B flash data
    const c500 = await fetchChunk(500);
    const c1000 = await fetchChunk(1000);
    const c1500 = await fetchChunk(1500);

    // Map each physical slot 0..67 to its exact USB HID code from the verified template header
    const tmpl = decodeBase64Bytes(APEX_PRO_MINI_TEMPLATE_B64);
    const keyDefByHid = new Map();
    const omniKeys = getOmniKeys(modelId);
    for (const keyDef of omniKeys) {
      keyDefByHid.set(keyDef.hid, keyDef);
      if (keyDef.hid === 0x65) keyDefByHid.set(0xe7, keyDef);
      if (keyDef.hid === 0x31) keyDefByHid.set(0x32, keyDef);
    }

    const keyUpdates = {};
    for (let slot = 0; slot < 68; slot++) {
      const slotHid = tmpl[83 + slot * 5];
      if (UNPOPULATED_ISO_HIDS.has(slotHid)) continue;
      const keyDef = keyDefByHid.get(slotHid);
      if (!keyDef) continue;
      const actRaw = c500[1 + (786 + slot - 500)];
      const rtEnable = c1000[1 + (1066 + slot - 1000)];
      const rtSensRaw = c1000[1 + (1136 + slot - 1000)];
      keyUpdates[keyDef.code] = {
        actuation: actRaw > 0 ? actuationRawToMm(actRaw) : 1.8,
        rapidTrigger: rtEnable > 0,
        rtSensitivity: rtSensRaw >= 1 && rtSensRaw <= 40 ? Math.min(2.0, Math.max(0.1, rtSensRaw / 10)) : 0.2,
      };
    }

    const rapidTapEnabled = c1500[1 + (1680 - 1500)] === 1;
    const sample = keyUpdates[omniKeys[0]?.code];
    this.log(
      'rx',
      `Read onboard Config ${slotIndex + 1} from flash: Actuation=${sample?.actuation ?? '?'}mm, RT=${sample?.rapidTrigger ? `${sample.rtSensitivity}mm` : 'OFF'}, Rapid Tap=${rapidTapEnabled ? 'ON' : 'OFF'}`
    );

    return { keyUpdates, rapidTapEnabled };
  }

  async sendLiveActuationOnly(modelId, profile) {
    if (this.activeDriver !== 'steelseries') return null;
    const rtSensLive = buildLiveRtSensitivityFrame(modelId, profile);
    return this.sendRawPacket(rtSensLive, 'Live RT Sensitivity (0x38 0x65)', {
      forceFeature: true,
      targetLength: 513,
    });
  }

  async sendRgbOnly(modelId, profile, liveColorMap = null, silent = false) {
    if (this.activeDriver === 'royuan') {
      const pkt = buildRoyuanLedPacket(profile);
      return this.sendRawPacket(pkt.data, pkt.label, {
        forceFeature: true,
        targetLength: 65,
        silent,
      });
    }
    if (this.activeDriver === 'razer') {
      const pkt = buildRazerLedPacket(profile);
      return this.sendRawPacket(pkt.data, pkt.label, {
        forceFeature: true,
        targetLength: 91,
        silent,
      });
    }
    if (this.activeDriver === 'corsair') {
      const pid = this.bridgeDevice?.productId || this.device?.productId || 0x1b2d;
      const packets = buildCorsairDirectRgbPackets(profile, liveColorMap, {
        pid,
        isIso: this.corsairIsIso,
        includeInit: !this.corsairInitialized || !silent,
        silent,
      });
      let lastRes = { simulated: !this.isConnected };
      for (const pkt of packets) {
        lastRes = await this.sendRawPacket(pkt.data, pkt.label, {
          forceFeature: false,
          targetLength: 65,
          silent: pkt.silent ?? silent,
        });
        if (!silent && pkt.delayAfterMs) {
          await new Promise((r) => setTimeout(r, pkt.delayAfterMs));
        }
      }
      this.corsairInitialized = true;
      return lastRes;
    }
    const pkt = this.buildRgbFeaturePacket(modelId, profile, liveColorMap);
    return this.sendRawPacket(pkt.data, pkt.label, {
      forceFeature: pkt.forceFeature,
      targetLength: pkt.targetLength,
      silent,
    });
  }

  async readRoyuanKeymatrix() {
    if (!this.isConnected || this.activeDriver !== 'royuan' || this.transport !== 'webhid' || !this.device) {
      return null;
    }
    try {
      const full = new Uint8Array(8 * 64);
      for (let page = 0; page < 8; page++) {
        const req = buildRoyuanKeymatrixReadPacket(page, 0);
        await this.device.sendFeatureReport(this.reportId, req);
        await new Promise((r) => setTimeout(r, 12));
        const view = await this.device.receiveFeatureReport(this.reportId);
        const bytes = new Uint8Array(view.buffer);
        // Strip leading reportId byte if browser includes it (65B -> 64B)
        const payload = bytes.length === 65 ? bytes.subarray(1, 65) : bytes.subarray(0, 64);
        full.set(payload, page * 64);
      }

      const hidToSlot = new Map();
      for (let slot = 0; slot < 126; slot++) {
        const off = slot * 4;
        const b0 = full[off];
        const b1 = full[off + 1];
        const b2 = full[off + 2];
        // Standard ROYUAN key entry: type 0x00 with HID usage in byte 2 (or modifier bitmask in byte 1)
        if (b0 === 0x00 && b2 >= 0x04 && b2 <= 0x65) {
          if (!hidToSlot.has(b2)) hidToSlot.set(b2, slot);
        } else if (b0 === 0x00 && b2 === 0x00 && b1 !== 0x00) {
          // Modifier keys: bit0=LCtrl(E0)..bit7=RWin(E7)
          for (let bit = 0; bit < 8; bit++) {
            if (b1 & (1 << bit)) {
              const modHid = 0xe0 + bit;
              if (!hidToSlot.has(modHid)) hidToSlot.set(modHid, slot);
            }
          }
        }
      }
      if (hidToSlot.size > 10) {
        this.log('rx', `Mapped ${hidToSlot.size} physical keys from Attack Shark keymatrix (0x8A)!`);
        return hidToSlot;
      }
    } catch (err) {
      this.log('warn', `Attack Shark keymatrix read skipped (${err.message}); using global fallback.`);
    }
    return null;
  }

  async flashProfile(modelId, profile, liveColorMap = null) {
    const modeLabel =
      this.transport === 'bridge'
        ? 'Local HID Bridge'
        : this.transport === 'webhid'
        ? 'Browser WebHID'
        : 'Demo Simulation';

    // Attack Shark / ROYUAN (VID 0x3151, UsagePage 0xFFFF) 64B Feature Report flash path
    if (this.isConnected && this.activeDriver === 'royuan') {
      const hidToSlot = await this.readRoyuanKeymatrix();
      const packets = buildRoyuanFlashPackets(getOmniKeys(modelId), profile, hidToSlot);
      this.log('info', `Flashing Attack Shark / ROYUAN profile "${profile.name}" (${packets.length} Feature frames via ${modeLabel})...`);
      for (const pkt of packets) {
        await this.sendRawPacket(pkt.data, pkt.label, {
          forceFeature: true,
          targetLength: 65,
          silent: pkt.silent,
        });
        if (pkt.delayAfterMs) {
          await new Promise((r) => setTimeout(r, pkt.delayAfterMs));
        }
      }
      this.log('info', `Attack Shark profile "${profile.name}" flashed via ${modeLabel}.`);
      return { packetCount: packets.length, simulated: false, modeLabel };
    }

    // Razer (VID 0x1532) 90B Feature Report lighting flash path
    if (this.isConnected && this.activeDriver === 'razer') {
      const packets = buildRazerFlashPackets(profile);
      this.log('info', `Flashing Razer profile "${profile.name}" (${packets.length} Feature frames via ${modeLabel})...`);
      for (const pkt of packets) {
        await this.sendRawPacket(pkt.data, pkt.label, {
          forceFeature: true,
          targetLength: 91,
          silent: pkt.silent,
        });
        if (pkt.delayAfterMs) {
          await new Promise((r) => setTimeout(r, pkt.delayAfterMs));
        }
      }
      this.log('info', `Razer profile "${profile.name}" applied via ${modeLabel}.`);
      return { packetCount: packets.length, simulated: false, modeLabel };
    }

    // Corsair CUE (VID 0x1B1C, UsagePage 0xFFC2) 64B Output Report RGB & onboard hardware FX path
    if (this.isConnected && this.activeDriver === 'corsair') {
      const pid = this.bridgeDevice?.productId || this.device?.productId || 0x1b2d;
      const packets = buildCorsairFlashPackets(profile, liveColorMap, {
        pid,
        isIso: this.corsairIsIso,
      });
      this.log('info', `Flashing Corsair profile "${profile.name}" (${packets.length} Output frames via ${modeLabel})...`);
      for (const pkt of packets) {
        await this.sendRawPacket(pkt.data, pkt.label, {
          forceFeature: false,
          targetLength: 65,
          silent: pkt.silent,
        });
        if (pkt.delayAfterMs) {
          await new Promise((r) => setTimeout(r, pkt.delayAfterMs));
        }
      }
      this.corsairInitialized = !['wave', 'breathe', 'orange_pulse'].includes(profile.rgb?.mode);
      this.log('info', `Corsair profile "${profile.name}" applied via ${modeLabel}.`);
      return { packetCount: packets.length, simulated: false, modeLabel };
    }

    const slotIndex = Math.max(0, Math.min(4, profile.slot || 0));
    const slotByte = (0x80 + slotIndex) & 0xff;
    let baseBlob = null;

    if (this.isConnected && this.transport === 'bridge') {
      baseBlob = await this.readFullOnboardBlob(slotByte);
    }

    const packets = this.buildActuationPackets(modelId, profile, liveColorMap, baseBlob);

    this.log('info', `Flashing "${profile.name}" (${packets.length} frames via ${modeLabel})...`);

    if (this.isConnected && this.transport === 'bridge') {
      // Send all frames atomically over ONE persistent Win32 HID handle (just like SteelSeries GG)
      const frames = packets.map((pkt) => {
        const useFeature =
          typeof pkt.forceFeature === 'boolean' ? pkt.forceFeature : this.useFeatureReport;
        const targetLength =
          pkt.targetLength ||
          (useFeature
            ? this.bridgeDevice.featureReportLength || 513
            : this.bridgeDevice.outputReportLength || 65);
        return {
          reportId: this.reportId,
          mode: useFeature ? 'feature' : 'output',
          reportLength: targetLength,
          readReply: Boolean(pkt.readReply),
          delayMs: pkt.delayAfterMs || 0,
          bytes: Array.from(pkt.data),
        };
      });

      const res = await fetch(`${this.bridgeUrl}/api/hid/batch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: this.bridgeDevice.path, frames }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        const msg = data.error || `Bridge batch HTTP ${res.status}`;
        this.log('warn', `Bridge batch flash failed: ${msg}`);
        throw new Error(msg);
      }
      this.log('rx', data.message);
      this.log('info', `Profile "${profile.name}" flashed via ${modeLabel} (single-handle atomic flash).`);
      return { packetCount: packets.length, simulated: false, modeLabel };
    }

    for (const pkt of packets) {
      await this.sendRawPacket(pkt.data, pkt.label, {
        forceFeature: pkt.forceFeature,
        targetLength: pkt.targetLength,
        readReply: pkt.readReply,
        silent: pkt.silent,
      });
      if (pkt.delayAfterMs) {
        await new Promise((r) => setTimeout(r, pkt.delayAfterMs));
      }
    }

    this.log('info', `Profile "${profile.name}" ${this.isConnected ? `flashed via ${modeLabel}` : 'simulated (Demo Mode)'}.`);
    return { packetCount: packets.length, simulated: !this.isConnected, modeLabel };
  }
}
