# HPVDT

> Mirrors the live page /teams/hpvdt. Edit anything here, then ask Claude to run `/update-asset-content-all`. Photos and videos are markers (Figure 1, Video 1...), not pictures.

**Summary:** Nexus, the electrical system for our human-powered speedbikes. A family of small boards around an ESP32-S3 motherboard, for power, speed, cadence, lighting, roll-over warning and a radio link to the chase crew.

**Details**
- Role: Head of Electronics, Technical Director
- From: 2023-09-01
- To: 2026-04-30
- Tools: KiCad, ESP32-S3, STM32, C/C++, CAN, BLE, nRF24
- Full name: University of Toronto Human Powered Vehicle Design Team
- Links:
  - Team website: https://hpvdt.ca/
  - Team GitHub: https://github.com/hpvdt

> **REVIEW:** you said you're not on the team anymore, so I ended it when your PEY started. Change the month if that's off.

---

HPVDT designs and builds fully faired, human-powered vehicles that chase speed records. Everything electrical on our speedbikes belongs to one system we call **Nexus**: a family of small boards around a central motherboard, all talking over CAN, UART and Bluetooth. I ended up leading the electronics team as Head of Electronics and Technical Director. It didn't start anywhere near electronics, though.

## Racing at Waterford

The photo at the top is the team at Waterford Hills Road Racing, with three of our speedbikes up front. And here are a few of me in the bike.

> **Figures 1–3, side by side**
> - **Figure 1** · `inbike2.jpg`: Me in the bike, with the team around it at the start.
> - **Figure 2** · `inbike3.jpg`: Getting a push off.
> - **Figure 3** · `inbike_1.jpg`: Rolling down the track.

> **Figure 4** · `otw_waterford.JPEG`: On the way to Waterford, one of our speedbikes in the back of the truck.

> **TODO(Justin):** one or two lines on the Waterford race. Which year, how the team did, and how riding the bike yourself felt.

## Splinters first

I started out on the structures team, where I had some fun with composites like carbon fibre (by which I mean getting splinters) and learned way more about how bikes work and their mechanical parts. At the time the team was also building a human-powered aircraft, and I helped manufacture the ribs and spars for its wings.

## My first circuit

Soon after, I joined the electronics team and got my hands on electronics for the first time in my life: a roll-over detection circuit. This simple circuit is what paved the way to my inevitable move into the hardware and electrical world.

> **Video 1** · `nexus/rollover/prototype_demo.MP4` · [YouTube](https://youtube.com/shorts/u8FNEK_VzuM) · upright: The roll-over detection prototype on a breadboard. Tip it, and the lights react.

The prototype (February 2024) is an Arduino Nano reading an MPU6050 over I2C twenty times a second. Lean past about ten degrees in any direction and a pair of LEDs, blue and white, left and right, lights up to show which way you're going over. ([code](https://github.com/Justinlo0502/roll_detection))

> **TODO(Justin):** what was it for in the vehicle? A warning for the rider, or a signal to the chase car? Did it ever ride in Typhoon or the aircraft?

## Boards after boards

After that there was no going back. Designing PCBs after PCBs, frying FETs after FETs, ordering wrong boards after boards (the list of things that went wrong goes on for quite a while). That roll-over circuit grew into Nexus: every board in it laid out in KiCad, assembled and reflowed by the team, and revised every season.

> **Figure 5** · `nexus/typhoon_og_boards.PNG`: Most of Nexus side by side in KiCad, before the ratsnest got tidied up: downlink and motherboard on top, power meter and telemetry in the middle, and speed and cadence at the bottom.

The motherboard sits in the middle. The speed and cadence board and the power meter feed it data. A telemetry radio sends that data to the chase crew, who receive it on the downlink board. The lighting system, with the roll-over detection folded in, looks after the rider. The block diagram also has a Raspberry Pi real-time display, GPS and collision detection, which are still on the to-do list.

> **REVIEW:** I wrote each board's section below from its KiCad schematic, netlist and firmware in your Desktop\UofT\hpvdt folder. Most boards were team efforts. Say which ones you designed yourself, which ones you led or reviewed, and I'll add a line to each.

## Nexus, board by board

Every board in Nexus has its own page, with the story of how it came together and an exploded view drawn straight from its KiCad files: parts, silkscreen, solder mask, each copper layer and the core, stacked in their real positions. They're all at the bottom of this page.

## The people

Most importantly, I'm so proud of the culture I helped build on this team, and of being able to pass down the mentorship torch. I wouldn't be where I am without the amazing mentorship from the team's alumni, like [Jaden](https://www.linkedin.com/in/jaden-stanshall/), [Aryan](https://www.linkedin.com/in/aryan-gh0sh) and especially [Savo](https://savobajic.ca/) (check out his website for even cooler engineering stuff). I can't name all of you, but the people on this team showed me how to be a better leader and a better person.

A lot of the first-years who joined my team have grown into distinguished engineers and later Heads of Electronics themselves, and I'm so proud to have been a small part of their engineering journey. Shout-out to [Oliver](https://www.linkedin.com/in/oliver-cai813/) (Head of Electronics 2T5–6), [Cheryl](https://www.linkedin.com/in/cheryl-chen-ee/) and [Noah](https://www.linkedin.com/in/noah-richards-673070308/) (Heads of Electronics 2T7–8), [Daniel](https://www.linkedin.com/in/daniel-dot/), [Georgia](https://www.linkedin.com/in/georgiazh/) and [Lara](https://www.linkedin.com/in/lara-askovic/). We still keep in touch even though I'm not on the team anymore.
