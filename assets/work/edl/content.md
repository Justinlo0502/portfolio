# Engineering Design Lab

> Mirrors the live page /experience/edl. Edit anything here, then ask Claude to run `/update-asset-content-all`. Photos and videos are markers (Figure 1, Video 1...), not pictures.

**Summary:** Built a cellular telemetry module for the company's vehicle control unit, from the RF board to the firmware, and wrote the first steering controller for an electric vehicle.

**Details**
- Role: Embedded Systems Engineering Intern
- Location: Toronto, ON
- From: 2025-05-01
- To: 2025-08-31
- Tools: KiCad, Zephyr RTOS, nRF SDK, MQTT, VNA, STM32, PlatformIO
- About the company: A Toronto engineering firm that designs and prototypes electric vehicles, vehicle subsystems and autonomy for OEMs, startups and government programs.
- Highlights: Designed and revised a 6-layer RF cellular module PCB in KiCad, adding fleet-management connectivity to the vehicle control unit (VCU)., Wrote Zephyr RTOS firmware on the nRF SDK that parses GNSS data in real time and sends telemetry to an MQTT broker over cellular, with a 2.3 s average time to first fix., Kept RF traces at about 50 Ω using a VNA and Smith-chart analysis, with via stitching and ground-plane keep-outs for signal integrity., Programmed the first revision of an EV steering system on an STM32G431, with closed-loop control of linear actuators using encoder feedback.
- Links:
  - engdesignlab.com: https://www.engdesignlab.com/

---

## At the bench

The cellular module is a small board that plugs into the vehicle control unit and gives it a modem and GNSS, so a fleet of vehicles can report where they are and how they're doing.

> **Figures 1–3, side by side**
> - **Figure 1** · `vcu_ccm_assembled_1.JPEG`: The cellular connectivity module, assembled and seated on the VCU.
> - **Figure 2** · `vcu_ccm_assembled_back.JPEG`: The back of the module, with the SIM holder.
> - **Figure 3** · `vcu_ccn_assembled_2.JPEG`: Side view: the module stacked on the VCU connector.

> **Figure 4** · `vcu_cmm_pcb_footprint.png` · inset: Part of the six-layer layout in KiCad.

> **3D board** · ``: The cellular module, Rev 3, taken apart: modem and SIM on the back, GNSS and antenna on the front, and six copper layers in between.

> **Video 1** · `walle-1a-4wheelspin.MP4` · not uploaded yet: Wall-E 1A spinning all four wheels on the stand.

> **REVIEW:** check that these photos are fine to show publicly (they're EDL hardware), and tell me what Wall-E 1A is so the clip caption says it properly.
