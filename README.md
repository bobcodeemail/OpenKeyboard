# Apexility — Open Web Configurator for SteelSeries Apex Pro

A lightweight, Wootility-style web configurator for **SteelSeries Apex Pro** magnetic keyboards — works in **Firefox, Chrome, Edge, Opera, and any modern browser** on Windows with **zero dependencies** (no Python, no Node.js, no SteelSeries GG required).

## Quick Start (Windows — Single File!)

1. Download **`Apexility.exe`** from [Releases](https://github.com/bobcodeemail/apexility/releases/latest) — no zip, no installer, no dependencies!
2. **Exit SteelSeries GG** from the system tray (so GG doesn't overwrite your RGB or lock the USB interface).
3. Double-click **`Apexility.exe`** — it runs silently in the **Windows System Tray**, serves the embedded web configurator on `http://localhost:8080`, and opens your browser automatically.
4. Click the orange **Apexility** icon in your system tray anytime to see live device/RGB status, reopen the web UI, toggle **Start with Windows**, stop animated RGB, or exit.
5. In the browser, click **Connect USB** and select your SteelSeries Apex Pro keyboard.

## Features

- **Per-Key Actuation (`0.1 mm – 4.0 mm`)** with live heatmap and real-time switch visualizer
- **Rapid Trigger** (per-key enable + sensitivity)
- **Rapid Tap (SOCD)** live hardware toggle + onboard flash save
- **Per-Key RGB & Live Animated Effects** (Static, Rainbow Wave, Breathing, Cyberpunk Split, SteelSeries Orange Pulse)
- **All 5 Onboard Config Slots (`Config 1 – Config 5`)** with automatic two-way sync from the keyboard's flash memory
- **Safe Read-Modify-Write Flashing** — reads your keyboard's existing onboard profile first, verifies its STM32 CRC32 checksum, patches only Actuation / Rapid Trigger / Rapid Tap, and writes it back without touching your keybinds or layout (ANSI / ISO UK / etc.)

## Compatibility & Testing

- **Verified Working:** SteelSeries Apex Pro Mini Wired (`VID 0x1038 / PID 0x161E`)
- **Experimental (2022/2023 OmniPoint 2.0):** Apex Pro Mini Wireless (`0x1620` / `0x162C`), Apex Pro TKL 2023 (`0x1628` / `0x1630`). Because Apexility verifies the onboard STM32 CRC32 before flashing, it will safely abort rather than corrupting an incompatible firmware layout.
- **If you're testing on another Apex Pro model:** open the **WebHID Log** tab and share the log lines (PID, UsagePage, and any CRC/RX output) so we can add support for your model!
