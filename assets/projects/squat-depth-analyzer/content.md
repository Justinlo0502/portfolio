# Squat Depth Analyzer

> Mirrors the live page /projects/squat-depth-analyzer. Edit anything here, then ask Claude to run `/update-asset-content-all`. Photos and videos are markers (Figure 1, Video 1...), not pictures.

**Deck:** Did that rep count? A sensor on my thigh, a soft-core CPU and three judges' lights on a VGA screen.

**Summary:** A powerlifting squat judge on the DE1-SoC, nicknamed Go Deeper Please. An accelerometer on the lifter's thigh measures depth, a Nios V soft processor runs the meet commands and the three judges' lights, and a stick figure on a VGA monitor copies every rep.

**Details**
- Role: Sensor interface, Arduino-to-FPGA link, graphics
- Date: 2025-04-01
- Status: complete
- Context: ECE243 Computer Organization, University of Toronto
- Tools: C, Nios V, DE1-SoC, Arduino, MPU6050
- Facts:
  - CPU: Nios V soft processor on the DE1-SoC
  - Display: VGA, 320×240, RGB565, double-buffered
  - Sensor: MPU6050 (GY-521) on the thigh, read by an Arduino
  - Link: 8-bit parallel bus into a memory-mapped GPIO port
  - Judging: Three switches, two of three white lights to pass
- Links:
  - GitHub: https://github.com/Justinlo0502/go-deeper-please

> **REVIEW:** your partner shows up on GitHub as "wenjiajz". Add their name (and a link if they want one) in the intro.

---

In a powerlifting meet a squat only counts if your hip crease drops below the top of your knee. Three judges decide by eye, and for anyone watching from the back of the room it can be hard to tell. My partner and I wanted a machine that measures it, shows it, and runs the meet like the real thing: the commands, the lights, and the verdict.

> **Video 1** · `IMG_7211.MP4` · [YouTube](https://youtu.be/4yGAEIf0-HU): My friend Jimmy testing it in the lab. Sensor on the thigh, verdict on the monitor behind him.

The brave tester is my friend [Jimmy](https://www.linkedin.com/in/jimmy-zhou-33326b1b3/), who lent us his thighs for science.

## The plan

> **Figure 1** · `block-diagram.png` · inset: Our proposal's block diagram. Sensor to Arduino, Arduino to the DE1-SoC, then a depth analyser feeding the stick figure and the judges' lights. One detail changed on the way: the UART link.

An MPU6050 accelerometer straps to the lifter's thigh. When you stand, the thigh is vertical; at parallel it's horizontal. So the angle of the thigh against gravity is all you need, and you can get it from the accelerometer alone with one `atan2` of two axes. An Arduino reads the sensor at about 20 Hz, does that maths and hands the angle to the FPGA.

## Eight wires instead of a UART

The proposal said UART. What we built is simpler and, for this, better: eight Arduino pins wired straight into the DE1-SoC's GPIO port, one bit each. The Arduino writes the angle as a single byte (0 to 180°), and on the FPGA side the Nios V program just reads the GPIO data register whenever it wants the latest value. No baud rates, no framing, no buffering, and the processor never waits.

## Running the meet

The program on the Nios V is a little state machine that follows a real meet: **READY → SQUAT → RISE → RACK → JUDGES**, advanced with a push button, so a lifter who can't hear the head judge can still follow the commands on screen. While you lift, it tracks whether you've gone below parallel at any point. At the end, three switches act as the three judges, each showing a white or red light, and two of three white lights means the lift is approved, same as the rules.

## Drawing it from scratch

There's no graphics library on the board, so every pixel is ours, written straight into the VGA pixel buffer at 320×240 in 16-bit colour:

- **Lines** with Bresenham's algorithm, thickened by drawing a few offset copies.
- **Filled circles** for the head and the judges' lights, using the midpoint circle algorithm and its eight-way symmetry.
- **Text** from a hand-written 8×8 bitmap font, one byte per row.
- **Double buffering.** Draw the whole frame into the back buffer, then wait for vertical sync and swap, so the animation never tears.

The stick figure is a tiny bit of forward kinematics. The feet are fixed, and the measured thigh angle sets the ankle, knee and hip angles, so the calf, thigh and torso fold together like a real squat. When you pass parallel, a blue line appears at knee height.

> **TODO(Justin):** write it under a "## What I learned" heading here: a line or two in your voice. Did it judge your real squats correctly? Anything that surprised you about sensor noise or placement?
