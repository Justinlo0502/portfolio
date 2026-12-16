# Lighting system

> Mirrors the live page /teams/hpvdt/lighting. Edit anything here, then ask Claude to run `/update-asset-content-all`. Photos and videos are markers (Figure 1, Video 1...), not pictures.

**Summary:** Runs the bike's headlights, driving lights, turn signals and brake lights from a 12.8 V LiFePO4 pack, and includes the roll-over circuit.

**Details**
- Team: hpvdt
- Repository: https://github.com/hpvdt/nexus_lighting
- Board caption: The lighting board, version 3 and version 4. The roll-over LEDs sit in a straight row on v4.
- Facts:
  - MCU: ESP32-S3-WROOM-1
  - Outputs: 5 switched channels (4 low-side, 1 high-side)

---

Version 4 runs the bike's road lights from a 12.8 V LiFePO4 pack. An ESP32-S3 switches four fused low-side MOSFET channels for the headlights, driving lights and left and right turn signals, plus a high-side switch for the brake lights, which run straight off the battery. A 12 V LDO feeds the headlights and turn signals, a separate regulator feeds the driving lights, TLV761 LDOs make 5 V and 3.3 V, and a TPS2116 power mux picks between USB and battery for the logic. An SN65HVD230 connects it to the CAN bus, and the roll-over circuit (BMI323 and TLC5917) rides along on the same board.

This board was mostly Cheryl's. I helped out quite a bit on the early revisions, and the latest revisions are Cheryl and Georgia's work.

It was meant as a more creative way to put lights on the bike so we could ride at night, but we never found a "beater bike" to actually put the system on.
