# Heart-rate sensor

> Mirrors the live page /teams/hpvdt/heart-rate. Edit anything here, then ask Claude to run `/update-asset-content-all`. Photos and videos are markers (Figure 1, Video 1...), not pictures.

**Summary:** An analog prototype that reads the rider's pulse optically with an IR LED, a photodiode and a chain of op-amp stages.

**Details**
- Team: hpvdt
- Repository: https://github.com/hpvdt/heart-rate-sensor-prototype
- Board caption: The heart-rate prototype: IR LED, photodiode and the op-amp chain.
- Facts:
  - Analog: LMV358 op-amps

---

An analog prototype that reads the rider's pulse optically. An IR LED shines into the skin and a photodiode picks up the tiny change in reflected light with each heartbeat. LMV358 op-amp stages amplify and filter that signal. A peak detector and comparator then turn it into a clean pulse output for a microcontroller to count. It was simulated in LTspice before it was laid out, and powered from USB-C.
