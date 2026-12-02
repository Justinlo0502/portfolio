---
company: Engineering Design Lab
about: A Toronto engineering firm that designs and prototypes electric vehicles, vehicle subsystems and autonomy for OEMs, startups and government programs.
role: Embedded Systems Engineering Intern
location: Toronto, ON
start: 2025-05-01
end: 2025-08-31
domain: both
summary: Built a cellular telemetry module for the company's vehicle control unit, from the RF board to the firmware, and wrote the first steering controller for an electric vehicle.
highlights:
  - Designed and revised a 6-layer RF cellular module PCB in KiCad, adding fleet-management connectivity to the vehicle control unit (VCU).
  - Wrote Zephyr RTOS firmware on the nRF SDK that parses GNSS data in real time and sends telemetry to an MQTT broker over cellular, with a 2.3 s average time to first fix.
  - Kept RF traces at about 50 Ω using a VNA and Smith-chart analysis, with via stitching and ground-plane keep-outs for signal integrity.
  - Programmed the first revision of an EV steering system on an STM32G431, with closed-loop control of linear actuators using encoder feedback.
tools: [KiCad, Zephyr RTOS, nRF SDK, MQTT, VNA, STM32, PlatformIO]
# Vector trace of EDL's logo (the only copy was 300 px wide). Swap in an official SVG if EDL can send one.
logo: ./edl-logo.svg
# A deeper maroon than EDL's bright logo red, to sit with the rest of the palette.
brand: { bg: '#6e1e2c', ink: '#f6eee6', accent: '#e7c7a0', logoBg: '#f6eee6' }
links:
  - label: engdesignlab.com
    url: https://www.engdesignlab.com/
draft: false
---
