# OpenKeyboard

<p>
  <a href="https://github.com/bobcodeemail/OpenKeyboard/releases/latest"><img src="https://img.shields.io/github/v/release/bobcodeemail/OpenKeyboard?label=release&color=ff5500" alt="Latest release"/></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/bobcodeemail/OpenKeyboard" alt="License"/></a>
  <a href="https://github.com/bobcodeemail/OpenKeyboard/stargazers"><img src="https://img.shields.io/github/stars/bobcodeemail/OpenKeyboard" alt="Stars"/></a>
</p>

OpenKeyboard is a browser-based configurator for Hall-effect and VIA/QMK keyboards.

Connect a keyboard, adjust actuation point, Rapid Trigger, Rapid Tap (SOCD), keymaps, and lighting without installing separate vendor software for every brand.

<a href="https://openkeyboard.app/"><img src=".github/assets/launch-card.svg" width="520" alt="Launch OpenKeyboard"/></a>

Works directly in Chromium-based browsers (Chrome, Edge, Brave) over WebHID, and in Firefox via the optional Windows Bridge helper.

- **Production:** [openkeyboard.app](https://openkeyboard.app/) (`main` branch)
- **Staging:** [test.openkeyboard.app](https://test.openkeyboard.app/) (`staging` branch)

## Supported keyboards

View the live, searchable list of **Verified** and **Testing** keyboards (with VID:PID and capabilities) on **[openkeyboard.app/#/devices](https://openkeyboard.app/#/devices)**.

Close any existing vendor keyboard software before connecting so it doesn't hold the USB interface. If you test a **Testing** board, click **Verify / Report** in the top bar to open a pre-filled GitHub issue with your VID:PID and results.

## OpenKeyboard Bridge

`OpenKeyboard-Bridge.exe` is an optional single-file Windows system tray helper ([latest release](https://github.com/bobcodeemail/OpenKeyboard/releases/latest)):

- Runs quietly in the system tray on `localhost:8080` without auto-opening browser tabs.
- Enables USB HID access in **Firefox** and other browsers without WebHID.
- Keeps background animated lighting running if enabled.

## Project structure

| Path | What lives there |
| --- | --- |
| `index.html` | Landing page, Bridge download page, and configurator UI shell |
| `styles/main.css` | Design tokens, keyboard stage, telemetry, and responsive mobile layout |
| `src/app.js` | Main application controller, tabs, sliders, and device picker |
| `src/drivers/registry.js` | Multi-vendor VID/PID catalog, interface scoring, and verification report builder |
| `src/drivers/attackSharkDriver.js` | Attack Shark / ROYUAN (`0x3151`, `0xFFFF`) 64B Feature Report driver |
| `src/drivers/razerDriver.js` | Razer (`0x1532`) 90B Feature Report Chroma lighting driver |
| `src/drivers/viaDriver.js` | VIA / Vial / QMK (`0xFF60`) 32B Raw HID keymap driver |
| `src/hid/steelseriesHid.js` | Dual-transport HID client (WebHID + Local Bridge) & SteelSeries Apex Pro flasher |
| `src/models/keyboards.js` | Interactive physical keyboard layouts (60%, 65%, 75%, TKL, Full-Size) |
| `src/state/store.js` | Reactive profile state store & JSON import/export |
| `src/ui/keyboardView.js` | Interactive keyboard canvas, actuation heatmap, and marquee selection |
| `src/ui/switchVisualizer.js` | HiDPI Hall-effect switch cross-section and real-time travel graph |
| `bridge/ApexilityTray.cs` | Standalone C# Windows System Tray HID Bridge & self-updater |
| `build-exe.ps1` | Zero-dependency compiler script producing single-file `OpenKeyboard-Bridge.exe` |
| `docs/PROTOCOLS.md` | Wire-level HID protocol documentation |

## Building from source

The web app is plain static HTML/CSS/ES modules — no bundler or `npm install` required.

To compile the standalone Windows Bridge (`OpenKeyboard-Bridge.exe`) using the built-in .NET compiler on Windows:

```powershell
powershell -ExecutionPolicy Bypass -File .\build-exe.ps1
```

## Adding a keyboard or driver

See [CONTRIBUTING.md](CONTRIBUTING.md) and [docs/PROTOCOLS.md](docs/PROTOCOLS.md) for driver structure, safe flash rules, and how to submit a hardware verification report.

## License

[MIT](LICENSE)
