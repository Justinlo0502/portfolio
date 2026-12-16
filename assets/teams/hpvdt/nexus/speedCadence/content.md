# Speed and cadence

> Mirrors the live page /teams/hpvdt/speed-cadence. Edit anything here, then ask Claude to run `/update-asset-content-all`. Photos and videos are markers (Figure 1, Video 1...), not pictures.

**Summary:** Counts wheel turns with a Hall-effect sensor, turns them into km/h and RPM, and puts the result on the CAN bus.

**Details**
- Team: hpvdt
- Repository: https://github.com/hpvdt/typhoon_speed_cadence
- Board caption: Speed and cadence, version 1 (Hall switch on the board) and version 2 (off-board sensor, buck module and CAN terminator).
- Facts:
  - MCU: STM32F103C8
  - Bus: CAN (TCAN3414)

---

A Hall-effect sensor pulses once per wheel turn. The first version used an STM32F072 with the Hall switch (an AH1912) right on the board, a TJA1051 CAN transceiver and a TS2940 LDO, and it brought out USB data. Version 2 moved to an STM32F103C8, a TCAN3414 CAN transceiver with a 120 Ω terminator, and a TPSM861253 buck module for 3.3 V. It also added a polyfuse, a 3-pin header for an off-board Hall sensor and an I2C header for an OLED.

The firmware timestamps each pulse and ignores any that come faster than 3000 RPM (a 20 ms gap), which filters out noise. It averages the gaps between the rest, turns them into RPM and then into km/h using the wheel radius, and shows the result on an SSD1306 display.

> **Video 1** · `nexus/speedCadence/prototype_demo.MP4` · [YouTube](https://youtu.be/z33CJc0vdfo): Speed sensing on the breadboard, with the readout on a little OLED.
