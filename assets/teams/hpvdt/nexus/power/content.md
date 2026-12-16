# Power meter

> Mirrors the live page /teams/hpvdt/power-meter. Edit anything here, then ask Claude to run `/update-asset-content-all`. Photos and videos are markers (Figure 1, Video 1...), not pictures.

**Summary:** Lives on the crank. A strain gauge measures pedalling force, a gyro measures how fast the crank turns, and the ESP32 sends power and cadence over Bluetooth.

**Details**
- Team: hpvdt
- Cover: teams/hpvdt/nexus/power/frankenstein.JPEG
- Cover description: The power meter prototype, bodge wires and all
- Repository: https://github.com/hpvdt/typhoon_power_monitor
- Board caption: The power meter from the first battery-powered board to Rev 5, the long strip the team built after the HX711 moved off the board.
- Facts:
  - MCU: ESP32-S3-WROOM-1
  - Sensing: ADS131M03 / HX711, ICM-42670-P
  - Link: BLE cycling power

---

It lives on the crank. A strain gauge in a Wheatstone bridge measures how hard the rider pushes. An ICM-42670-P gyro measures how fast the crank turns. Torque times angular velocity is power. The first boards read the bridge with an ADS131M03, a 24-bit simultaneous-sampling ADC, sharing an SPI bus with the gyro and an ESP32-S3. The very first board had its own battery input and an MCP1825S LDO. The prototype after it, below, dropped those and ran off 3.3 V jumpered from a dev board, picking up a few bodge wires on the way. The latest revision (Rev 4) swaps the ADC for an HX711 load-cell amplifier (only channel A is used, on its own two-wire bus), takes power only from USB-C, and breaks the signals out on a 12-pin JST connector.

Rev 5, the newest in the repo, is a long, narrow 30 × 77 mm board. The battery is back: a 3.7 V cell on a JST-PH connector, through a Schottky diode and a SOT-223 regulator. The HX711 now sits off the board on a 5-pin JST, and an ESP-PROG header joins USB-C for programming.

> **Figure 1** · `nexus/power/frankenstein.JPEG` · inset: The power meter prototype, bodge wires and a through-hole resistor included.

The ESP32 advertises the standard Bluetooth cycling power profile, so any bike computer can read it. Our test script reads the Cycling Power Measurement characteristic and works out cadence from the cumulative crank revolutions and the last crank event time. That time counts in 1/1024 s and wraps every 64 seconds, so the script has to handle the overflow.

> **REVIEW:** how was Rev 4 flashed? Its USB data lines seem to go to IO9/IO10 rather than the S3's native USB pins (IO19/IO20).
