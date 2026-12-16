# Motherboard

> Mirrors the live page /teams/hpvdt/motherboard. Edit anything here, then ask Claude to run `/update-asset-content-all`. Photos and videos are markers (Figure 1, Video 1...), not pictures.

**Summary:** The hub of Nexus. Charges and protects the battery, makes the 3.3 V and 5 V rails, powers the other boards and gathers their data over CAN and UART.

**Details**
- Team: hpvdt
- Cover description: The assembled Typhoon motherboard (silkscreen V2.0, J. Lo) with its ESP32-S3 module, USB-C, XT30 battery connector and JST headers
- Repository: https://github.com/hpvdt/typhoon_motherboard
- Board caption: The motherboard, Rev 0 and Rev 1, layer by layer. Note the copper cut back from under the ESP32's antenna on every layer.
- Facts:
  - MCU: ESP32-S3-WROOM-1
  - Power: BQ25895 charger, 2× TPS63802
  - Bus: CAN (SN65HVD233), UART

---

The motherboard acts as the brain of the whole system. It holds the battery, powers every other board and collects their data. The whole point of this project was to divide the workload and let each one of those members learn, hence there is one MCU in each board.

It runs on an ESP32-S3-WROOM-1 module (the N4R8 variant, with 8 MB of PSRAM) because it needs Bluetooth for the power meter and plenty of headroom.

When the system matures, the plan is to put the motherboard directly in contact with all the other sensors, all reporting to one ESP32 running multiple threads in FreeRTOS. The ESP32 will be able to handle the bandwidth of the data, even with a wireless connection to the power monitor.

## First idea

This was very early into my PCB designing career, and as you can tell it looks very funny with the mickey mouse ears. We didn't end up putting this through production because there were a lot of physical violations.

> **Figure 1** · `nexus/motherboard/photos/photos/asset/first_idea.PNG` · inset: My first motherboard design. Oh, how far we've come.

## Rev 0

This was the first batch of boards that I sent to JLCPCB for production, and I was really excited for it when it came... just to find out I'd swapped polarities on batteries, forgot differential routing on USB signals, wrong ports to the ESP...

TL;DR: this board ended up being a very expensive coaster.

The failure of this board also fortified my verification process, as well as knowing what to check, how to check and when to check. All my later boards have seen much success.

Rev 0 took a single lithium cell through an XT30 connector. A TPS63060 buck-boost made 5 V from it and an MCP1825S LDO made 3.3 V. Schottky diodes ORed the battery and USB-C supplies so that plugging in a cable with the battery connected couldn't fry anything. Four 2-pin JST connectors handed 5 V out to the other boards, and each board regulates its own rail locally. An SN65HVD233 CAN transceiver and a 4-pin UART header to the telemetry board carried the data, so CAN was there from the very first revision. The ESP32 only had one spare UART, so the programming header shares its pins with the CAN transceiver. The schematic warns you never to plug in both at once.

> **Figures 2–3, side by side**
> - **Figure 2** · `nexus/motherboard/photos/photos/asset/rev0_3d.png`: Rev 0 in 3D: the ESP32-S3 module, with a keep-out zone under its antenna.
> - **Figure 3** · `nexus/motherboard/photos/photos/asset/rev0_layout.png`: Rev 0 copper, with the ground pours cut back around the antenna.

## Rev 1

Rev 1 packs in even more features, including a battery pack that charges itself through the battery management system (tested and validated in the lab). I'm very proud of that one, because we can only afford to put this system in a very limited space, so everything has to be small. A small battery means a short life, so this was crucial. Building the charging in also cuts down the number of boards we need during development.

Rev 1 rebuilt the power side. A TI BQ25895 charger now sits between USB-C and the battery. It charges the cell, runs the board from USB when one is plugged in, and watches battery temperature through a 10 kΩ NTC thermistor. The ESP32 drives it over I2C, with the charge-enable, OTG, interrupt and ship-mode pins wired to GPIOs. Two TPS63802 buck-boost converters run off the system rail. Their feedback dividers (511k/91k and 806k/91k) set them to 3.3 V and 5 V, so both rails stay put as the cell drains from 4.2 V to below 3.3 V. A USBLC6-2 protects the USB data lines, an SMBJ5.0A TVS diode protects VBUS, and eight spare GPIOs come out to a header for whatever comes next.

> **Figure 4** · `nexus/motherboard/photos/photos/asset/rev1_schematics.png`: The Rev 1 schematic: charger, two buck-boost rails, CAN, USB protection and the ESP32.

> **Video 1** · `nexus/motherboard/photos/photos/asset/battery_working.MP4` · not uploaded yet · upright: The motherboard running off a single lithium cell on the bench.

> **TODO(Justin):** anything from bring-up worth telling? First power-on, a bodge, a fried part.
