# Contributing to OpenKeyboard

Contributions are welcome — whether you're testing an untested keyboard, adding a new vendor driver, or fixing a UI bug.

## Testing an untested keyboard

Every keyboard in `src/drivers/registry.js` is tagged `verified` or `untested`.

1. Connect your keyboard at [openkeyboard.app](https://openkeyboard.app) (or [test.openkeyboard.app](https://test.openkeyboard.app) for staging).
2. Test actuation, Rapid Trigger, lighting, and/or keymaps on a spare onboard profile.
3. Click **Verify / Report** in the top bar — it opens a pre-filled GitHub issue with your VID:PID, driver, and recent WebHID logs.

## Adding a new keyboard or vendor driver

1. **Driver module:** Add a transport-independent packet builder under `src/drivers/<vendor>Driver.js`.
2. **Registry entry:** Register known VID:PIDs, UsagePages, and capabilities in `src/drivers/registry.js` with `status: 'untested'` until verified on physical hardware.
3. **Layout:** If the board uses a new physical form factor, add it to `src/models/keyboards.js`.
4. **Transport wiring:** Add the WebHID `requestDevice` filter and flash dispatch in `src/hid/steelseriesHid.js`, and embed the new JS file in `build-exe.ps1`.
5. **Protocol notes:** Document packet formats, checksums, and verified PIDs in `docs/PROTOCOLS.md`.

## Safety rules for onboard flash

- Never flash an unknown firmware layout without verifying an existing checksum/CRC first.
- Keep `status: 'untested'` on any PID that has not been tested on real hardware.
- Avoid writing to bootloader or firmware-update opcodes.
