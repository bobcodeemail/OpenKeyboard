# Supported HID Protocols

Technical notes on the USB HID protocols implemented in OpenKeyboard.

## 1. SteelSeries Apex Pro (`VID 0x1038`, `UsagePage 0xFFC0`)

- **Verified hardware:** Apex Pro Mini Wired (`1038:161E`)
- **Reports:** 64-byte Output Reports (`reportId = 0x00`) and 512-byte Feature Reports (`reportId = 0x00`)
- **Onboard profile read (`0x83`):** 512B Feature Report `[0x83, 0x01, slot(0x80..0x84), lenLo, lenHi, offLo, offHi]` followed by `GetFeature`.
- **Onboard profile flash:**
  1. `OUT 64B`: `02 01 <slot>` (erases STM32 flash sector; wait for `inputreport` ACK + settle)
  2. `FEAT 512B`: 23 × 500-byte chunks `03 01 <slot> F4 01 offLo offHi <data>` (11,500B total)
  3. `OUT 64B`: `B1`, `B2`, `34`, `90` (finalize & reload)
- **Decoded offsets (11,500B blob):**
  - `0x0312` (786..853): Primary actuation (`~56.5 × mm`)
  - `0x0358` (856..923): Release / hysteresis
  - `0x042A` (1066..1133): Rapid Trigger enable (`0x00` / `0x02`)
  - `0x0470` (1136..1203): Rapid Trigger sensitivity (`0x01..0x28` = `0.1–4.0 mm`)
  - `0x0690` (1680): Rapid Tap (SOCD) enable (`0x00` / `0x01`)
  - `0x2C22` (11298..11301): STM32 Hardware 32-bit Word CRC32 (`poly 0x04C11DB7`, init `0xFFFFFFFF`, no xorOut, over bytes `2..11297`, little-endian)
- **Direct per-key lighting (`0x40`):** 512B Feature Report `[0x40, count, hid1, R1, G1, B1, ...]`.

## 2. Attack Shark / ROYUAN (`VID 0x3151`, `UsagePage 0xFFFF`)

- **Models:** X68 HE / R82 HE (`3151:502D`), X68 Pro HE (`3151:5026`), X85 Pro (`3151:5002` / `3151:5006`), K86 (`3151:4015`), and compatible `0x3151` ROYUAN gen2 boards.
- **Reports:** 64-byte Feature Reports (`reportId = 0x00`) in both directions.
- **Checksums:** `0xFF - (sum & 0xFF)` — Bit7 covers bytes `0..6` (stored at byte `7`), Bit8 covers bytes `0..7` (stored at byte `8`, used by `0x07`).
- **Opcodes:**
  - `0x8F` (Identify): returns 32-bit LE device ID.
  - `0x8A` (`GET_KEYMATRIX`): 8 × 64B pages mapping the 126-slot (`21 × 6`) physical matrix to USB HID keycodes.
  - `0x65` (`SET_MULTI`): paged 126-slot writes (`subop 0` actuation, `1` release, `2` RT press, `3` RT release in `0.01 mm` u16 units; `7` mode byte with bit 7 `0x80` = RT on). Wait ~320 ms after `isLast = 1` for flash commit.
  - `0x07` (`SET_LEDPARAM`, Bit8): `[0x07, mode, speed(4..0), brightness(0..4), flags(0x07 fixed / 0x08 rainbow), R, G, B, ck8]`.

## 3. Razer (`VID 0x1532`)

- **Models:** Huntsman V3 Pro (`02A6` / `02CF`), Huntsman V3 Pro TKL (`02A7` / `02D0`), Huntsman V3 Pro Mini (`02B0`), Huntsman Mini Analog (`0282`).
- **Reports:** 90-byte HID Feature Reports (`reportId = 0x00`), XOR CRC over bytes `2..87` stored at byte `88`.
- **Commands:** Class `0x0F` Command `0x04` (Extended Matrix Brightness), Class `0x0F` Command `0x02` (Extended Matrix Static / Breathing / Wave), Class `0x00` Command `0x81` (Firmware Version).

## 4. Corsair CUE (`VID 0x1B1C`, `UsagePage 0xFFC2`)

- **Models:** K95 RGB Platinum (`1B1C:1B2D` / `1B82`), K95 RGB (`1B11`), K70 RGB MK.2 (`1B49` / `1B6B` / `1B55`), K70 LUX RGB (`1B33`), K70 RGB Rapidfire (`1B38`), K70 RGB (`1B13`), K68 RGB (`1B4F`), K65 RGB / LUX / Rapidfire (`1B17` / `1B37` / `1B39`), Strafe RGB / MK.2 (`1B20` / `1B48`), K55 RGB (`1B3D`).
- **Reports:** 64-byte HID Output Reports (`reportId = 0x00`) on `UsagePage 0xFFC2` (Interface 1).
- **Commands:**
  - `0x0E 0x01` (Read Firmware Info): returns device type `@0x13` (`0xC0` = keyboard), firmware version `@0x07..0x08`, and physical layout `@0x16` (`0x00` = ANSI, `0x01` = ISO).
  - `0x07 0x04 0x02` / `0x07 0x05 0x02 0x00 <brightness 0..3>`: switch to software lighting mode (+ `0x07 0x05 0x08` and 4 × `0x07 0x40 0x1E` key-identifier tables on K95 Platinum / K70 MK.2 / K68 / K55).
  - `0x7F <pktId 1..3> <len> 0x00 <60/48/24B>` + `0x07 0x28 <ch 1..3> 0x03 <finish 1|2>`: stream 24-bit per-key RGB channels across up to 168 LED slots (including G1–G6 and the 19-LED LightEdge bar).
  - `0x07 0x17 0x05` (`"lght_00.d"`) + `0x7F 0x01 0x0D` + `0x07 0x17 0x09` / `0x08` + `0x07 0x04 0x01`: save onboard hardware Rainbow Wave / Color Pulse animations.

## 5. VIA / Vial / QMK (`UsagePage 0xFF60`, `Usage 0x61`)

- **Reports:** 32-byte Output / Input Reports.
- **Opcodes:** `0x01` Get Protocol Version, `0x11` Get Layer Count, `0x05` Dynamic Keymap Set Keycode, `0x07` Lighting Value.
