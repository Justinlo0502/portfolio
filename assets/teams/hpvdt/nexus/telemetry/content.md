# Telemetry transmitter

> Mirrors the live page /teams/hpvdt/telemetry. Edit anything here, then ask Claude to run `/update-asset-content-all`. Photos and videos are markers (Figure 1, Video 1...), not pictures.

**Summary:** The bike's end of the radio link. Takes data from the motherboard over UART and sends it to the chase crew on a 2.4 GHz radio.

**Details**
- Team: hpvdt
- Cover: teams/hpvdt/nexus/telemetry/assembled.JPEG
- Cover description: The assembled telemetry transmitter with its nRF24L01 radio and SMA antenna connector
- Repository: https://github.com/hpvdt/typhoon_telemetry
- Board caption: The telemetry transmitter, layer by layer. The nRF24 module plugs into the header that hangs off the right-hand edge.
- Facts:
  - MCU: STM32F103C8
  - Radio: nRF24L01+ (2.4 GHz)

---

The bike's end of the radio link. An STM32F103C8 takes data from the motherboard over UART (a 4-pin JST-EH) and passes it to a plug-in nRF24L01+ radio module on 2.4 GHz. There's an STDC14 header for the ST-Link debugger, an 8 MHz resonator, three status LEDs on PWM pins and a solder jumper where you might expect a reset button. The Rev 1 schematic adds a 3.3 V power LED and a second jumper, but the Rev 1 board itself never changed.

> **REVIEW:** the KiCad footprint is the generic 2x4 nRF24L01 header, so the files can't confirm the PA/LNA version or the SMA connector. The photo seems to show an SMA. Was it the PA/LNA module?

> **Before/after** · `nexus/telemetry/telemetry_layout.PNG` (KiCad) → `nexus/telemetry/assembled.JPEG` (Assembled): Drag across, from the KiCad layout to the real board. In the layout: STM32 in the middle, debug header on the left, radio header on the right. Assembled, the radio module and its SMA connector hang off the edge.

> **Video 1** · `nexus/telemetry/demo.MP4` · not uploaded yet · upright: The telemetry board alive on the bench.
