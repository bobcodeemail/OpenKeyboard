# OpenKeyboard

A web configurator for Hall-effect and VIA/QMK keyboards, built so you don't have to install heavy vendor software just to change actuation, Rapid Trigger, or keymaps.

Try it at **[openkeyboard.app](https://openkeyboard.app)**.

## How it works

- **Chrome / Edge / Brave:** Connects directly in the browser over WebHID — nothing to install.
- **Firefox (or background helper):** Download **`OpenKeyboard.exe`** from [Releases](https://github.com/bobcodeemail/OpenKeyboard/releases/latest). It sits in the Windows system tray and bridges local USB HID access to your browser.

Close any existing vendor keyboard software before connecting so it doesn't hold the USB interface.

## Supported keyboards

| Keyboard / Protocol | Driver | Status | What works |
|---|---|---|---|
| SteelSeries Apex Pro Mini Wired (`1038:161E`) | `steelseries` | Verified | Actuation (`0.1–4.0 mm`), Rapid Trigger, Rapid Tap (SOCD), onboard Config 1–5 read/write, static per-key lighting |
| Attack Shark / ROYUAN (`3151:*`, e.g. X68 HE, X68 Pro HE, R82 HE, X85 Pro, K86) | `royuan` | Untested | Actuation (`0.1–4.0 mm`), Rapid Trigger press/release & toggle (`0x65`), static lighting (`0x07`), device identify (`0x8F`) |
| VIA / Vial / QMK (`UsagePage 0xFF60 / 0x61`) | `via` | Untested | Keymaps & layers, protocol probe |
| SteelSeries Apex Pro Mini Wireless / TKL / Gen 3 | `steelseries` | Untested | Read-modify-write onboard flash |
| Wooting 60HE / 80HE / Two HE (`31E3:*`) | `wooting` | Untested | Detection & testing |

*Note: Animated RGB effects require the OpenKeyboard Bridge desktop helper to stay running in the background.*

## Testing an untested board

Untested boards are tagged **UNTESTED** in the device picker. If you try one out, use the **Verify / Report** button in the top bar — it opens a pre-filled GitHub issue with your VID/PID and what worked so we can mark it verified.
