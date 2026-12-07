# OpenKeyboard — Universal Web Configurator for Keyboards

A lightweight, Wootility-style universal web configurator + native Windows System Tray HID Bridge (`OpenKeyboard.exe`) — works in **Firefox, Chrome, Edge, Opera, and any modern browser** with **zero dependencies**.

## Quick Start (Windows — Single File!)

1. Download **`OpenKeyboard.exe`** from [Releases](https://github.com/bobcodeemail/OpenKeyboard/releases/latest) — no zip, no installer, no dependencies!
2. If using a SteelSeries keyboard, exit **SteelSeries GG** from the system tray so it doesn't overwrite RGB or lock the USB interface.
3. Double-click **`OpenKeyboard.exe`** — it runs silently in the **Windows System Tray**, serves the embedded web UI on `http://localhost:8080`, and opens your browser automatically.
4. Click **Connect USB** and select your keyboard.

## Supported Ecosystems & Verification Status

| Ecosystem / Keyboard | Driver | Status | Features |
|---|---|---|---|
| **SteelSeries Apex Pro Mini Wired (`1038:161E`)** | `steelseries` | ✅ **VERIFIED** | Actuation (`0.1–4.0 mm`), Rapid Trigger, Rapid Tap (SOCD), Per-Key & 25 FPS Animated RGB, Config 1–5 Flash Read/Write |
| **VIA / Vial / QMK Keyboards (`UsagePage 0xFF60 / 0x61`, 1,500+ boards)** | `via` | ⚠️ **UNTESTED** | Keymap & Layers (`0x05`), VIA Protocol Probe (`0x01`/`0x11`), QMK RGB Matrix |
| **SteelSeries Apex Pro Mini Wireless / TKL 2023 / Gen 3** | `steelseries` | ⚠️ **UNTESTED** | Safe CRC32-verified Read-Modify-Write flash + Live RGB |
| **Wooting 60HE / 60HE+ / 80HE / Two HE (`31E3:*`)** | `wooting` | ⚠️ **UNTESTED** | Detection & community verification ready |

## Help Verify Your Keyboard!
Every **UNTESTED** keyboard shows an amber **`UNTESTED`** badge in the device picker and a **`⚠ Untested · Verify / Report`** button in the top bar. Click it after testing to send a one-click pre-filled GitHub verification report with your VID/PID and test results!
