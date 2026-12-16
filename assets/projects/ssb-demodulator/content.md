# SSB Quadrature Demodulator

> Mirrors the live page /projects/ssb-demodulator. Edit anything here, then ask Claude to run `/update-asset-content-all`. Photos and videos are markers (Figure 1, Video 1...), not pictures.

**Deck:** Throwing away half a radio signal on purpose, with op-amps and a 90° phase shift.

**Summary:** Our team's audio subsystem for a 20 m single-sideband radio, the part that takes the I and Q signals and keeps only the sideband you asked for. Simulated in LTspice, laid out in Altium, soldered by hand and debugged on the bench until both sidebands showed up where they should.

**Details**
- Role: Filter and phase-shift design, PCB layout, bring-up
- Date: 2025-04-01
- Status: complete
- Context: ECE295 Hardware Design and Communication, University of Toronto
- Tools: LTspice, Altium Designer, TLV2372 op-amps, SDR software
- Facts:
  - Band: 20 m amateur band, tested at 14.080 MHz
  - Topology: I/Q paths, band-pass filters, two first-order all-pass networks, summing amp
  - Op-amp: TI TLV2372, rail-to-rail
  - Audio band: About 100 Hz to 4 kHz
  - PCB: Through-hole daughterboard on the course motherboard, Altium
- Links:
  - Repository: https://github.com/Justinlo0502/teamb10_demodulator

> **REVIEW:** I'm fairly sure this was ECE295 (Hardware Design and Communication), Winter 2025: your LTspice work lives in Desktop/UofT/Winter2025/ECE295 and the board says "Subsystem B, Team B10". Correct if not.

---

> **Figure 1** · `team_photo.jpeg`: The team, dressed up for the final demo.

> **REVIEW:** the teamb10_demodulator repo on GitHub is empty, so this is written from your LTspice files, the board itself and the photos. Check every technical claim.

A normal AM radio signal is wasteful. It sends the carrier plus two mirror-image copies of your voice, one above the carrier and one below. Single sideband (SSB) throws away the carrier and one of the copies, so all the power goes into the one that carries information. Ham radio operators love it. Students taking a radio course learn to love it, eventually.

Our team's job in the course radio was Subsystem B: the audio end of the receiver. The RF front end hands us two copies of the downconverted signal, I (in phase) and Q (90° behind it). Our board turns that pair into one clean audio signal containing only the sideband you picked.

> **Figure 2** · `LSB_supression.JPEG`: The money shot. One tone transmitted as lower sideband, one as upper, sitting on opposite sides of 14.080 MHz on the spectrum analyser, exactly where they should be.

## The trick: phase, not filters

You could try to cut one sideband away with a very sharp filter, but at audio frequencies the two sidebands sit right next to each other and the filter would have to be absurdly steep. The phasing method does it with arithmetic instead:

1. Band-pass both I and Q to the voice band, roughly 100 Hz to 4 kHz.
2. Shift one path by an extra 90° relative to the other, across that whole band. This is the Hilbert transform part.
3. Add the two paths. The sideband you want lines up and doubles. The other one arrives exactly out of phase and cancels. Subtract instead of add and you get the other sideband.

Step 2 is the hard part. A single RC network only gives you 90° at one frequency. So we used a pair of first-order op-amp all-pass filters, one in each path. An all-pass passes every frequency at the same gain and only bends the phase, and with the two corner frequencies spread apart (one low, one near the top of the voice band) the *difference* between the two paths stays close to 90° over the whole range. My LTspice sweep for it literally has the note "we want Vout2 to lag Vout1 by 90 degrees" written next to the schematic.

> **TODO(Justin):** a screenshot of the LTspice phase-difference plot (double-all-pass.asc or BP_filter_simulation/Draft9.asc) would be perfect here. Drop it in assets/projects/ssb-demodulator/ and tell me the name.

## Simulate, then simulate again

Everything started in LTspice: the band-pass filter went through nine drafts, plus separate sims for the op-amp choice (we landed on the TLV2372, rail-to-rail on a single supply), the summing amplifier and the unity-gain buffers. A second revision in April reworked the buffers and the filter after bench testing showed what the first board actually did.

> **REVIEW:** I read "rev2.0" in your folder as a second board revision after testing. If it was just a second round of sims, say so.

## The board

The radio is built as one big motherboard with a slot per subsystem, so each team designs a daughterboard that has to fit its footprint and pinout. Ours carries both op-amp paths, the all-pass networks, the summing stage and a trimmer for balancing the two paths, all through-hole so it could be soldered (and re-soldered) by hand.

> **Figures 3–3, side by side**
> - **Figure 3** · `half_assembled_board.JPEG`: Subsystem B, half assembled.

## Bring-up, a.k.a. the long part

A phasing demodulator is unforgiving: the unwanted sideband only cancels if the two paths arrive at the summer with the same amplitude and a 90° phase difference. A few percent of gain mismatch or a few degrees of phase error and some of it leaks through. So bring-up went stage by stage with the scope: signal generator into the input, check the band-pass response, check the phase of each all-pass path, then trim the gains until the two paths matched.

> **Figures 4–5, side by side**
> - **Figure 4** · `frankensteiin.JPEG`: The make-do board. After five hours of probing we found an op-amp trace on the wrong net, so we cut the op-amp legs and wired them to a protoboard. Not pretty, but it worked.
> - **Figure 5** · `debugging.JPEG`: Debugging on the motherboard with jumpers everywhere.

> **Figure 6** · `duru_dean_working.JPEG`: Lab hours. Teammates at the bench, laptop and multimeter out.

The worst bug took about five hours of probing to find: one of the op-amp traces had been hooked up to the wrong net on the board. We didn't want to give up on the board, so we cut the op-amp's legs, soldered wires onto them and ran them to a protoboard, a make-do board bolted onto the real one. It's not pretty, but it was necessary, and it worked.

> **TODO(Justin):** name your teammates here if you want to credit them (the board silkscreen lists three names).

## On the air

With the subsystems integrated, the full radio could transmit and receive on the 20 m band. We talked into the handset and watched our own signal appear on an SDR waterfall, then flipped between upper and lower sideband and watched the signal jump to the other side of the carrier.

> **Figure 7** · `integrated_board_with_other_subsystems.JPEG`: The whole stack on the bench: motherboard, our subsystem and the neighbouring boards, wired to a breadboard for testing.

> **REVIEW:** the old page said "over 5 dB sideband rejection" and "Python scripts drove the lab instruments to sweep the frequency response". I couldn't find either in your files. Keep them only if they're true, with the measured number.

> **TODO(Justin):** write it under a "## What I'd tell myself before starting" heading here: one or two honest lessons, in your voice. e.g. how much of analog design is matching and trimming, or what you'd change in the layout.
