# PCB Christmas Ornaments

> Mirrors the live page /projects/christmas_ornament. Edit anything here, then ask Claude to run `/update-asset-content-all`. Photos and videos are markers (Figure 1, Video 1...), not pictures.

**Deck:** Broke student, lots of friends, one KiCad file. Christmas gifts that blink.

**Summary:** Little tree-shaped circuit boards with eight blinking LEDs, an ATtiny1616 and a mode button, designed in KiCad and built in a batch as Christmas presents.

**Details**
- Role: Design, PCB layout, assembly, firmware
- Date: 2024-12-20
- Status: complete
- Context: Personal
- Tools: KiCad, ATtiny1616, UPDI, Arduino
- Facts:
  - MCU: ATtiny1616, 3 × 3 mm QFN
  - LEDs: 8 × 3 mm, each on its own pin
  - Controls: One MODE button, power on/off jumper
  - Power: Battery pack, 3 V
  - Programming: UPDI, through an Arduino
  - Board: 2-layer, 1.6 mm, all SMD parts on the back
- Links:
  - KiCad files: https://github.com/Justinlo0502/christmas-ornament
  - The project that started it (Savo Bajic): https://savobajic.ca/projects/personal/ornaments/

---

I was very much into PCBs at the time, and my bank account was running extremely thin (thanks, Toronto) right when Christmas gifts were due. Then I read about my mentor [Savo](https://savobajic.ca/projects/personal/ornaments/)'s PCB ornaments and found my answer. It was also the perfect excuse to practise soldering and to learn firmware on the ATtiny family.

> **Figures 1–1, side by side**
> - **Video 1** · `demo.MP4` · [YouTube](https://youtube.com/shorts/pCDcHsYlt9M) · upright · with sound: The finished tree, lit up.
> - **Figure 1** · `howdoesitlook.JPEG`: First board off the line. Hand-wired to the programmer, checking how it looks.

## The circuit

There isn't much to it, which is the point. An ATtiny1616 sits on the back of the tree, right at its centre, with eight LEDs on the front as the ornaments. Each LED has its own GPIO pin and its own 330 Ω resistor, so every light can be switched on its own. One push button, MODE on the schematic and SETTINGS on the back silkscreen, pulls a pin high against a 10 kΩ pull-down to cycle through patterns. Power comes straight from a 2-pin battery header through a small ON/OFF jumper, with no regulator and not a single capacitor on the board. A three-pin header brings out UPDI, the ATtiny's one-wire programming and debug interface.

The board itself is the tree. Every track runs on the bottom copper, and the front is one big ground pour. The wavy garland across the front is silkscreen, not copper, finished off with "MERRY CHRISTMAS! -J. Lo". All the surface-mount parts (the ATtiny and nine 0603 resistors) sit on the back, so one stencil covers the whole batch, and only the through-hole LEDs poke out the front.

> **3D board** · `christmas-ornament`: The ornament taken apart, from the LEDs on the front down to the ATtiny and resistors on the back. The front copper is a ground pour; every track is on the bottom.

> **REVIEW:** the KiCad file has a +3V0 rail and a 2-pin battery header, and the photos show AA holders. If that's 2 × AA, say so in the specs.

## Built in a batch

Nobody wants to hand-solder a 3 × 3 mm QFN fifteen times, so these were built like a tiny production run: boards taped down to the bench, a stencil over them, solder paste squeegeed through, parts placed, then reflow.

> **REVIEW:** I'm assuming reflow (hot plate or oven) from the stencil photo. Correct me if you hand-soldered them or used hot air.

> **Figures 2–3, side by side**
> - **Figure 2** · `soldermask.JPEG`: The paste stencil lifted off a batch of boards taped down for printing.
> - **Figure 3** · `programmingsetup.JPEG`: Programming setup: the layout on screen, an Arduino on the bench working as the UPDI programmer.

## Firmware

An Arduino Uno doubles as a UPDI programmer, so flashing each ornament takes three wires and a click.

> **TODO(Justin):** the firmware isn't in the GitHub repo or on your Desktop that I could find. What patterns did you write, and how does MODE switch them? Did you use sleep modes to stretch the batteries? If you can find the code, push it to the christmas-ornament repo and I'll write this section up properly.

> **Figure 4** · `programmingsetup2.jpg` · tall: Flashing one more tree straight off the breadboard.

> **TODO(Justin):** write it under a "## Merry Christmas" heading here: who got them and how they went down. Did anyone hang it on a real tree? Any that didn't survive the trip?
