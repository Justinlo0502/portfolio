# Humber

> Mirrors the live page /projects/humber-riscv. Edit anything here, then
> ask Claude to run `/update-asset-content-all`. Photos are markers
> (Figure 1, Figure 2...), not pictures.

**Deck:** Two RISC-V cores of my own, sharing memory without lying to each other.

**Summary:** A dual-core, cache-coherent RISC-V (RV32IMA) system in SystemVerilog for the DE1-SoC, built from the public specs. The core is the foundation; the memory system is the point. In progress.

**Details**
- Date: November 2026
- Status: in-progress
- Context: Personal
- Role: Architecture, RTL, verification
- Tools: SystemVerilog, Verilator, Quartus Prime, Spike, SymbiYosys
- Facts:
  - ISA: RV32IMA, machine mode
  - Core: 5-stage, in order
  - Caches: Private L1 per core, write-back
  - Coherence: Snooping bus, MSI then MESI
  - Target: DE1-SoC (Cyclone V)
  - Verification: Verilator unit tests, riscv-tests, Spike lockstep, formal
- Links:
  - Repository: https://github.com/Justinlo0502/humber-rv32im

---

A RISC-V core in Verilog is probably the most common hardware project there is, and most of them stop at a five-stage pipeline in simulation. So in Humber the core is only the foundation. The headline is the memory system: two of my own cores, each with its own write-back cache, kept consistent by a coherence protocol I design, running on a real FPGA.

The name is the Humber River in Toronto, where I paddle.

## The plan

1. **A quick core.** A 5-stage, in-order RV32IM pipeline that passes the official riscv-tests, runs in lockstep against the Spike reference simulator, and boots CoreMark on the DE1-SoC, loaded by the board's ARM side.
2. **Caches and atomics.** Instruction and data caches for one core, plus the A extension: LR/SC reservations and atomic memory operations.
3. **Two coherent cores.** A shared snooping bus with a round-robin arbiter, an MSI protocol first and MESI after, with the protocol's core rules proven formally (one writer or many readers, never both).
4. **Measure everything.** Memory-model litmus tests running on the hardware with outcome histograms, a measured MSI-versus-MESI comparison on the same workloads, and the Fmax cost of adding coherence.

## Where it is now

Stage one, block by block. Each piece gets its own Verilator testbench before it joins the pipeline:

- **Smoke test.** A counter in simulation and on the board, to prove the Verilator and Quartus flows work end to end.
- **ALU** with its opcode set and a testbench.
- **Register file**, 32 × 32 bits with x0 hard-wired to zero, block diagram and testbench.
- **Decoder** for the RV32IM instruction formats, verified.
- **Immediate generator** for every immediate type, verified.

Next up is wiring them into the pipeline: forwarding, the load-use stall and branch flushing.

> **TODO(Justin):** this page becomes the build log as Humber lands. Waveform screenshots, the regfile block diagram (docs/core/regfile/regfile.png in the repo), and the first time it runs a real program on the board would all fit here.
