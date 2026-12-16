# Roll-over detection

> Mirrors the live page /teams/hpvdt/roll-over. Edit anything here, then ask Claude to run `/update-asset-content-all`. Photos and videos are markers (Figure 1, Video 1...), not pictures.

**Summary:** Tracks how far the bike leans and lights up to eight LEDs to show it. Started as my breadboard prototype and ended up inside the lighting board.

**Details**
- Team: hpvdt
- Repository: https://github.com/hpvdt/nexus_roll_over_detection
- Board caption: The roll-over board, Rev 2: ATtiny1616, BMI323 and the row of eight LEDs.
- Facts:
  - MCU: ATtiny1616
  - Sensing: BMI323 IMU
  - LEDs: TLC5917 driver

---

You know when people say "when I was 5 years old I was playing lego and that made me fall in love with engineering"? Well, this was my lego. My first real embedded development.

My first circuit, grown up. The PCB version swapped the Arduino and MPU6050 for an ATtiny1616 and a Bosch BMI323 IMU on SPI. A TLC5917 constant-current driver runs eight LEDs that show which way and how far the rider is leaning. A TPSM861253 buck module brings the 2S LiFePO4 pack (6.4 V nominal) down to 3.3 V, and the ATtiny is programmed over UPDI.

> **REVIEW:** the Rev 2 silkscreen credits Daniel D and Oliver C as designers. If the PCB was theirs and the breadboard prototype was yours, I'll reword "My first circuit, grown up". Also, the 2S LiFePO4 pack isn't stated in the files; confirm it.

In the latest lighting board this circuit became a sheet of its own on the ESP32. The firmware fuses the gyro and accelerometer with a complementary filter (the integrated gyro rate, nudged towards the accelerometer's angle) and lights the LEDs in 5° steps, from ±10° out to past ±25°.
