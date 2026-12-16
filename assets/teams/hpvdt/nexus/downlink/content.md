# Downlink

> Mirrors the live page /teams/hpvdt/downlink. Edit anything here, then ask Claude to run `/update-asset-content-all`. Photos and videos are markers (Figure 1, Video 1...), not pictures.

**Summary:** The chase crew's end. A Raspberry Pi HAT with its own STM32 and nRF24 radio, power for the Pi, and buttons for a safe boot and shutdown.

**Details**
- Team: hpvdt
- Repository: https://github.com/hpvdt/downlink
- Board caption: The downlink HAT, both revisions, shaped to sit on a Raspberry Pi's 40-pin header.
- Facts:
  - MCU: STM32F103C8
  - Host: Raspberry Pi (40-pin HAT)

---

The chase crew's end of the link, built as a Raspberry Pi HAT. Another STM32F103C8 and nRF24L01 receive the data and pass it to the Pi over UART. A TPS563208 buck converter powers the Pi from a battery. The Pi's own 3.3 V runs the STM32 normally; an AZ1117 only takes over when the board is on USB without a Pi. A divider lets the STM32 measure the battery voltage. Two buttons handle a safe boot and a safe shutdown (the boot one simply grounds the Pi's GPIO3, which wakes it in hardware), and a 4-pin header brings out the Pi's I2C, labelled "meant for touchscreen". The repo notes one mystery: the STM32's USB never worked when the chip was soldered to this board, though the same code worked on a dev board. Nobody found the root cause, so the boards carried on as Pi HATs.
