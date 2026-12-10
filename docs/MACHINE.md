# The emulated KIM

What the KIMulator is a model of: the machine, its memory map, each part it emulates, the pad and its codes, and
the breadboard on the bus. Using the app is in [APP.md](APP.md); the command line is in
[COMMAND-LINE.md](COMMAND-LINE.md).

## What This Is

A faithful emulation of a KIM **as it is actually built**: a 65C02, 32 KB of RAM,
32 KB of BIOS ROM, a Serial Card, and — the thing that makes it a KIM — a
**Keypad Card** carrying its own PIA, its own 8 KB ROM and its own vectors. It
boots into the **KC Monitor**, not into BASIC.

Four things on screen, and one of them is a slot you can wire a circuit into:

| Panel | What it is |
|---|---|
| **Terminal** | 40×24, white on black. Exactly what the serial port sees, in both directions |
| **LCD** | The KIM's 16×2 HD44780 LCD, drawn as a real dot-matrix panel — the unlit dots included |
| **Keys** | The KIM's 24-key pad, laid out and colored like the real one |
| **Breadboard** | A slot on the bus at `$9400` where a breadboard circuit is wired. First one: eight LEDs behind a 74HC373 latch |

**There is no cartridge slot.** The Keypad Card *is* this machine's cartridge and
it is soldered in, so "Load Cart" does not exist here in any form — not on the
toolbar, not as a CLI flag, not as an embed parameter. What you can load is a
BIOS, a binary at an address, and the Keypad Card's own firmware.

Deliberately absent, because a KIM has none of it: video, sound, storage, a
real-time clock, RAM banks, joysticks, the matrix keyboard, and BASIC. That is
[AC6502-EMULATOR](https://github.com/AC6502/AC6502-EMULATOR)'s job — same family,
different machine.

## Memory Map

The Keypad Card overlays the top of the address space, so it is decoded
**before** ROM:

```
$0000–$7FFF   RAM                     32 KB SRAM
$8000–$9FFF   I/O slots               eight 1 KB windows
$A000–$B7FF   BIOS Kernal             from BIOS.bin, still callable
$B800–$BFFF   CP437 character set     from BIOS.bin, still readable
$C000–$DFFF   PIA (65C21)             mirrored every 4 bytes — A0=RS0, A1=RS1
$E000–$FFF9   Keypad Card ROM         AT28C64, 8 KB — KC Monitor
$FFFA–$FFFF   CPU vectors             the Keypad Card's own
```

Of the eight I/O slots only two are ever filled:

| Slot | Window | Fitted |
|---|---|---|
| `io5` | `$9000–$93FF` | **Serial Card** (or the **Serial Card Pro**) — Rockwell R6551 ACIA. Toggleable; `KC Monitor.asm` guards every ACIA access on `HW_PRESENT & HW_SC`, so unfitting it is the only way to exercise the keypad-only path the firmware supports |
| `io6` | `$9400–$97FF` | **The breadboard** — empty, or whatever you wire to it |

Program space is `$0800–$7FFF`. Below it is the machine's own workspace — zero
page, the stack, the 256-byte input buffer at `$0200`, and `KERNAL_VARS` at
`$0300` (whose first two bytes are `IRQ_PTR`). Nothing stops you writing there,
exactly as nothing stops you on the bench.

## Hardware Emulation

| Component | Details |
|---|---|
| **CPU** | W65C02S, cycle-accurate, IRQ / NMI, full opcode set including the `WAI` / `STP` halt states. PHI2 is 1 MHz, the AC6502 standard; 2 MHz in Settings or with `--freq 2`, untested on the KIM |
| **RAM** | 32 KB, flat. No banks, and no persistence: a real KIM loses its RAM when you switch it off |
| **ROM** | 32 KB BIOS (bundled, replaceable) + the Keypad Card's 8 KB AT28C64 (bundled, replaceable) |
| **PIA** | 65C21 — Port A carries the keypad code (`PA0–PA4`) and the LCD control lines (`PA5`=RS, `PA6`=R/W, `PA7`=E); Port B is the LCD data bus. CA1 is the keypad's data-available interrupt, CA2 the encoder's output enable |
| **Keypad** | MM74C922 extended to 24 keys with a 74HC00. Scanning, debounce and encoding are all in hardware — and **releases are ignored**, because the encoder reports the press and nothing else |
| **LCD** | 16×2 HD44780 with the A00 font — DDRAM, CGRAM, entry mode, display shift, cursor and blink |
| **Serial** | Rockwell R6551 ACIA — configurable baud/parity/data/stop, 19200 8-N-1 by default |
| **Breadboard** | Whatever is wired to `$9400`. Shipped: the KIM Demo's eight LEDs behind a 74HC373 latch |

## The Pad

Twenty-four Cherry MX switches in a 4×6 grid, with the encoder's code beside each
key:

| | | | |
|---|---|---|---|
| `ESC` $10 | `INS` $11 | `PGUP` $12 | `A` $13 |
| `▲` $14 | `DEL` $15 | `PGDN` $16 | `B` $17 |
| `7` $07 | `8` $08 | `9` $09 | `C` $0F |
| `4` $04 | `5` $05 | `6` $06 | `D` $0E |
| `1` $01 | `2` $02 | `3` $03 | `E` $0D |
| `◄` $00 | `0` $0A | `►` $0B | `F` $0C |

The display and the pad are one card, and the UI draws them as one: same width,
the same space between them as there is between two keycaps, no divider across
them, and centered together in their panel.

**The code is not the value.** `0` is `$0A`, `$00` is the left arrow, and `C`–`F`
run backwards — the encoder numbers the switches in the order they sit on the
board. One table (`src/core/KeypadMap.ts`) is shared by the UI, the CLI, the
embed and the tests, so there is exactly one place that can be wrong.

Keying a program in is the machine's own way in, and it works with no Serial Card
at all:

| Step | Keys |
|---|---|
| Go to an address | `0` `8` `0` `0` |
| Enter data-edit mode | `INS` |
| Key a byte, then step on | `A` `9` `►` |
| Leave data-edit mode | `INS` |
| Run from the current address | `▲` |
| Stop, back to the monitor | `ESC` |

`▲` runs the program **as a subroutine**, so an `RTS` comes back to the monitor.
The serial monitor's `XXXX R` does the same — both consoles agree about what
running a program means — see [Command Line](COMMAND-LINE.md).

## The Breadboard

`io6` — `$9400–$97FF` — is where a breadboard gets wired, and it is the address
both AC6502-DOCS type-in cards write to. The breadboard ships with the **KIM Demo**: eight
LEDs behind a 74HC373 latch, bit 7 leftmost. A write anywhere in the window
latches the byte and lights the lamps.

**Reads return open bus**, and that is not a shortcut. A 74HC373 has no read
strobe, and a latch that read back would pass the BIOS's `ProbeGPIO` DDR test and
set `HW_GPIO` on a machine with no VIA in it. Open bus is the last byte on the
data bus, as on the board, which has no pull-ups: a read of `$9400` gives the
address's high byte, `$94`, and so does every empty slot (`$98` at `$981B`), as
the real KIM shows.

The registry (`src/core/breadboard/registry.ts`) is a built-in list rather than a
plug-in interface. A circuit is an `IO` implementation plus five fields, so
opening it up later is a decision rather than a rewrite.
