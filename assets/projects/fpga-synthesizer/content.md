# FPGA Music Synthesizer

> Mirrors the live page /projects/fpga-synthesizer. Edit anything here, then ask Claude to run `/update-asset-content-all`. Photos and videos are markers (Figure 1, Video 1...), not pictures.

**Deck:** Twelve keys, four waveforms, a tilt-to-bend pitch wheel, and not a single processor.

**Summary:** A 12-note polyphonic synthesizer written in Verilog on a DE1-SoC with my partner Olivia Di Nardo, played from a 3D-printed keyboard. Pitch bend comes from a tilting accelerometer dial, a switchable low-pass filter softens the square waves, and there's a (mostly) self-playing song mode.

**Details**
- Role: Waveforms, filter, pitch bend and its UART receiver, the physical keyboard
- Date: 2024-11-26
- Status: complete
- Context: ECE241 Digital Systems, University of Toronto
- Tools: Verilog, Quartus Prime, ModelSim, Cyclone V, Arduino
- Facts:
  - Clock: 50 MHz
  - Polyphony: 12 notes, all at once
  - Range: C4 to B5, two octaves
  - Waveforms: 50% square, 25% square, quiet square, 12.5% pulse
  - FPGA: Cyclone V (DE1-SoC)
  - Audio: WM8731 codec, 32-bit signed samples
  - Pitch bend: GY-521 accelerometer → Arduino → 9600-baud UART
- Links:
  - Verilog source: https://github.com/Justinlo0502/FPGA_minor

---

The idea was simple: a playable instrument made entirely out of digital logic. No soft processor, no C, just Verilog. Every key is a wire into the FPGA, and every note that's held down gets its own little circuit generating its own wave, so all twelve can sound at the same time.

I built it with my partner Olivia Di Nardo. She did the note selection, the GPIO integration, chords and the song-playing state machine; I did the waveform generator, the low-pass filter, the pitch bend system with its UART receiver, and the physical keyboard.

> **Figure 1** · `overview.jpeg`: I apologize for the messy background, but this is the whole ensemble together: keyboard, pitch-bend dial, Arduino and the DE1-SoC.

## First sound

Each note has a 19-bit half-period constant for its octave. At 50 MHz, a C4 (261.6 Hz) is about 95,500 clock cycles per half period. A phase counter per note counts up to the full period and a comparator decides whether the output is high or low, which makes changing the wave's shape later a one-line change. Twelve of these run in parallel, their outputs are summed into one 32-bit sample, and the Altera University Program audio controller pushes that out of the board's WM8731 codec.

The first prototype was exactly that and nothing else: jumper wires on a breadboard standing in for keys. For a while it could only play one note at a time, thanks to a logic error in how the inputs were read. Fixing that is when it became an instrument.

> **Videos, side by side**
> - **Video 1** · `note_production_prototype.MP4` · [YouTube](https://youtube.com/shorts/e93nqZxZgYw) · upright · with sound: First notes: breadboard jumpers as keys, straight into the FPGA.
> - **Video 2** · `pitch_bending_prototype.MP4` · [YouTube](https://youtube.com/shorts/M_X3W6jt9Ic) · upright · with sound: Pitch bend prototype. The number on the seven-segment display is the tilt value arriving over UART.

## Shaping the sound

The plan was square, sawtooth and a mock sine. Then the sawtooth and sine maths (division, mostly) ate through the FPGA's logic blocks and the design stopped fitting. So the shapes became things you can make with shifts and comparisons: a 50% square, a 25% square, a quieter 50% square at a quarter of the amplitude, and a short 12.5% pulse, picked with two switches. Changing the duty cycle changes the harmonics, so each one has its own timbre (and its own loudness, which turned out to be the cheapest volume control there is).

There's also a low-pass filter on the summed output: a moving average blended with the live sample, with three switches choosing one of eight blends between "untouched" and "all average". More average means softer edges and a mellower tone.

> **Figure 2** · `fitgure_x.jpeg`: My partner Olivia at the bench. There were so many components we barely had space to write.

## Bending notes with a dial

This was the fun part. I first tried bit-banging I2C to the accelerometer straight from the FPGA, sank too much time into it, and switched plans: an Arduino reads a GY-521 accelerometer over I2C, maps its Y-axis tilt to a number from 0 to 200 and sends it to the FPGA as a single byte at 9600 baud. The sensor sits on a 3D-printed dial, so turning the dial tilts the sensor.

On the FPGA side I wrote the UART receiver from scratch: a three-flop synchroniser on the input, then a four-state FSM (idle, start bit, data bits, stop bit) that samples each bit in the middle. The first version kept reading values shooting up to the top of the byte out of nowhere. The fix was to only start a frame on a real falling edge of the line, so noise in the idle state couldn't fake a start bit. The received value also shows up on the seven-segment display, which made debugging a lot less guesswork.

With pitch bend switched on, every note's period is scaled by `(200 − tilt) / 100`, so level is no change and turning the dial either way bends the whole chord up or down.

> **Figure 3** · `pitch_bender_contraption.jpeg`: The pitch bend contraption: the accelerometer on its dial inside a box, the Arduino below, and the DE1-SoC in the corner.

## A real keyboard

Breadboard jumpers are not an instrument, so the final version got a 3D-printed keyboard. Thanks to my good friends in Mech, [Ella](https://sites.google.com/view/ella-thompson-engineering/home) and [Stacy](https://www.linkedin.com/in/anastasiapol/), who printed the parts and gave me free SolidWorks lessons along the way. The printer ran out of blue filament halfway through, so the keys came out half blue, half pink. Brutal.

> **Figure 4** · `3d_rendition_of_piano_keys.jpeg` · tall: The keys in SolidWorks, before the pink happened.

The electronics underneath are, how should I put it... budget. With a tight budget and not many conductors to spare, I hot-glued foil-wrapped pegs under each key. Press a key and its peg touches a grounded sheet of aluminium foil below, closing a simple switch into the FPGA's GPIO header through a soldered protoboard.

> **Figures 5–5, side by side**
> - **Figure 5** · `protoboard.JPEG`: The wiring harness: twelve keys plus ground, soldered onto a protoboard so they plug straight into the GPIO header.
> - **Video 3** · `vivalavida.MP4` · [YouTube](https://youtube.com/shorts/Kah0u86y_4g) · upright · with sound: The finished keyboard playing Viva la Vida.

It's not the most reliable switch ever made, as I found out while trying to record something cool. (I swear I usually only need one take.)

> **Video 4** · `BLOOPERLOL-foundouttheresahardwarebug.MP4` · [YouTube](https://youtube.com/shorts/Ck4buuAePAM) · upright · with sound: Found a hardware bug. Live.

## It plays itself, mostly

Flip the mode switch and a small sequencer takes over: Olivia's note decoder and song player run through the opening of the Super Mario Bros theme at 100 BPM, with play and pause on a push button, through the same tone generator. "Mostly" because it never quite transitioned between notes the way we wanted, and the higher notes of the melody don't sound. Finishing it is first on the list.

| Input | Does |
|---|---|
| KEY[0] | Reset |
| KEY[1] | Play / pause the song |
| SW[9:8] | Octave |
| SW[7] | Pitch bend on |
| SW[6:5] | Waveform |
| SW[4] | Filter on |
| SW[3:1] | Filter strength |
| SW[0] | Keyboard or song player |
| GPIO × 12 | Notes C through B |

## Next time

Make the waveform logic small enough to bring back the sawtooth and sine, finish the song player, smooth out the pitch sensing, add more octaves, and maybe a loop pedal or a backing track. Also better mechanical work, and not nearly frying the DE1-SoC again.

> **TODO(Justin):** a line or two in your own voice about what you learned, or what it felt like to hear the first chord.
