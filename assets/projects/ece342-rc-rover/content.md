# RC Rover Controller

> Mirrors the live page /projects/ece342-rc-rover. Edit anything here, then ask Claude to run `/update-asset-content-all`. Photos and videos are markers (Figure 1, Video 1...), not pictures.

**Deck:** A mecanum-wheel rover and the custom handheld controller that drives it, over a 2.4 GHz link we wrote from the registers up.

**Summary:** A wireless teleoperated rover for ECE342. I designed the controller, a custom STM32F446 board with joysticks, an IMU, an OLED and its own battery charging, and wrote its firmware; Michael built the mecanum rover and the radio protocol. It won the course's Certificate of Technical Merit.

**Details**
- Role: Controller PCB, controller firmware and drivers
- Date: 2026-04-03
- Status: complete
- Context: ECE342 Computer Hardware, University of Toronto
- Tools: KiCad, C, STM32CubeIDE, PlatformIO
- Facts:
  - MCU: STM32F446ZE (Nucleo-144 on a custom carrier)
  - Radio: nRF24L01+, 2.4 GHz, 32-byte packets
  - Inputs: Two thumb joysticks, three slide pots, rotary encoder, four buttons
  - Sensing: MPU6050 IMU, INA219 current monitor
  - Display: SSD1306 OLED over I2C
  - Power: 18650 cells, two TP4057 chargers, two TPS54302 bucks, USB-C
  - Rover: Four mecanum wheels, inverse kinematics, HC-SR04 ultrasonic
- Links:
  - Source and KiCad files: https://github.com/Justinlo0502/ece342_RCRover_Controller

---

The course didn't require us to make any hardware at all. A dev board, some breakouts and a breadboard would have passed. But my teammate [Michael Cheng](https://www.linkedin.com/in/chenghymichael/) and I decided we wanted to take it further: a proper rover with mecanum wheels, and a handheld controller that actually feels like a controller, on its own PCB.

The split was clean. I owned the controller: board, drivers and the control loop. Michael owned the rover: chassis, motor drivers, the kinematics and the radio protocol between the two.

> **Figure 1** · `Block Diagram (final).jpg`: The whole system. Rover on the left, controller on the right. Red is power, orange is user interface, yellow actuators, green sensors, blue wireless.

## The controller board

The controller is a carrier board for an STM32F446ZE Nucleo, which saved us from laying out the MCU itself and let me spend the board on everything around it:

- **Inputs.** Two thumb joysticks, three linear slide potentiometers, a rotary encoder for menu navigation and four buttons.
- **Sensing.** An MPU6050 IMU, so you can drive by tilting the controller, and an INA219 current monitor watching the controller's own power draw.
- **Output.** An SSD1306 OLED showing joystick values and the rover's distance readings, plus a buzzer driven through a small MOSFET.
- **Power.** 18650 lithium cells with two TP4057 charge chips, USB-C in, and two TPS54302 buck converters for the rails. It charges like a real gadget.

Layout went power management first, then the MCU connections, then the radio, display and inputs, and finally silkscreen for V1. Coming off a summer of embedded work, I pretty much peaked at PCB making here. It's also the last PCB I've done in a while.

> **3D board** · `rover-controller`: The controller board taken apart. The Nucleo plugs into the middle, with a joystick on either side and the four buttons in a diamond on the right, like a real gamepad.

> **Figure 2** · `controller.jpg`: The finished controller: the Nucleo in the middle, two joysticks, three slide pots, the OLED, and two 18650s up top.

> **TODO(Justin):** your final report is only on your computer (it has student numbers, so it stays out of the public repo). Let Claude read C:\workdir\portfolio\assets\projects\ece342-rc-rover\Final Report (submission).pdf from your computer to fold its technical points in here.

## Drivers from the datasheet

Most of the controller firmware is register-level code written from datasheets rather than vendor libraries:

| Peripheral | How |
|---|---|
| INA219 current monitor | Bare-metal I2C register reads for bus and shunt voltage |
| MPU6050 IMU | A 14-byte burst read starting at register 0x3B |
| Joysticks and slide pots | ADC in continuous scan mode, DMA filling a buffer, no CPU involved |
| Rotary encoder | TIM4 in quadrature encoder mode |
| Buzzer | TIM2 PWM with the frequency changed on the fly |
| Buttons | EXTI interrupts |
| nRF24L01+ radio | Register-level SPI driver for TX/RX setup and transceive |

Before the board was ready, we wrote two little PlatformIO simulators, a fake controller and a fake rover, so the radio protocol could be tested on dev boards while the real hardware was still being assembled.

## Driving sideways

> **Figure 3** · `rover.jpg`: Michael's rover mid-build: mecanum wheels, a second Nucleo on the top deck, and a breadboard of motor drivers in between.

Mecanum wheels have rollers set at 45°, so by spinning each of the four wheels at a different speed the rover can drive forward, sideways, diagonally or spin on the spot. The controller sends the operator's intent (x, y and rotation, from the joysticks or from tilting the controller) in a 32-byte packet, and the rover turns that into four wheel speeds with an inverse kinematics model: a small matrix-vector multiply, normalised, then written out as PWM.

> **Video 1** · `rover-driving.mp4` · [YouTube](https://youtu.be/FFlN9ymrcJ8): Driving around the lab.

## One radio, two directions

The nRF24L01+ is half duplex: it can talk or listen, not both. Control packets get priority, so the controller streams drive commands and, when it wants telemetry, sets a request flag in the control packet. Both sides then flip modes, the rover sends back its ultrasonic distance reading, and both flip back. Each mode switch costs about a millisecond, so a sensor round trip takes roughly 2.2 ms, and telemetry runs at about 10 Hz while control packets keep flowing.

The actual bottleneck turned out to be the screen. A full OLED frame is 1 KB over 400 kHz I2C, which in theory allows about 43 fps, but each update blocks the CPU for 20 to 25 ms, so we rate-limited it to every 100 ms. Moving the screen to DMA is the obvious next fix.

> **Dropdown: What we'd fix: the radio has no security at all**
>
> The only check on an incoming packet is the sender's address, with auto-ack turned off. Anyone on the same nRF24 channel could take over the rover. A shared key and sequence numbers that drop out-of-order packets would close most of that. On the rover side, the control packet handling is cheap enough to move from polling into an interrupt handler.

## Demo and a fancy certificate

The two-way radio link came together two days before the demo, and it worked: both control modes, every peripheral, no noticeable lag from stick to wheels. The project was awarded the course's Certificate of Technical Merit (such a fancy certificate, right?). Jokes aside, I really enjoyed this one, especially building it with such an old friend.

> **Video 2** · `gyro-controller-demo.mp4` · [YouTube](https://youtu.be/2BM1bPkWGG8): The demo: the controller steering the rover with the joysticks, then by tilting it in the gyroscope modes.

> **Dropdown: Fun fact**
>
> Michael and I have been schoolmates since Grade 7 in Hong Kong. Somehow we both ended up in the same program halfway across the world.
